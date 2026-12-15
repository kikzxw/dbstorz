const sessionCookie='__Host-dbmember'
const hex=bytes=>Array.from(new Uint8Array(bytes),v=>v.toString(16).padStart(2,'0')).join('')
const sha=async value=>hex(await crypto.subtle.digest('SHA-256',enc.encode(value)))
const equal=(a,b)=>{if(a.length!==b.length)return false;let d=0;for(let i=0;i<a.length;i++)d|=a.charCodeAt(i)^b.charCodeAt(i);return d===0}
const random=()=>hex(crypto.getRandomValues(new Uint8Array(32)))
const error=(message,status=400)=>json({message},status)
const query=(db,sql,...args)=>db.prepare(sql).bind(...args)
const withCookie=(name,token,seconds)=>new Response('{}',{headers:{'Cache-Control':'no-store','Set-Cookie':name+'='+token+'; Path=/; Max-Age='+seconds+'; HttpOnly; Secure; SameSite=Lax'}})
async function ensureSchema(db){
 const row=await db.prepare("SELECT COUNT(*) AS n FROM sqlite_master WHERE (type='table' AND name IN ('members','sessions','cart_items','demo_orders','attempts','member_access','activity','order_lines','store_owner','crypto_orders')) OR (type='trigger' AND name IN ('checkout_clear','cart_insert','cart_delete','order_snapshot','crypto_order_clear'))").first()
 if(row.n!==15)await db.batch(schema.map(sql=>db.prepare(sql)))
}
async function allowed(req,db){
 await ensureSchema(db)
 const now=Math.floor(Date.now()/1000),bucket=Math.floor(now/600)
 const key=await sha((req.headers.get('CF-Connecting-IP')||'local')+':'+bucket)
 const result=await query(db,'INSERT INTO attempts VALUES(?,1,?) ON CONFLICT(key) DO UPDATE SET attempts=attempts+1 RETURNING attempts',key,600*(bucket+1)).first()
 if(result.attempts===1)await db.batch([db.prepare("DELETE FROM activity WHERE created_at<datetime('now','-90 days')"),query(db,'DELETE FROM attempts WHERE expires_at<=?',now),query(db,'DELETE FROM sessions WHERE expires_at<=?',now)])
 return result.attempts<=20
}
async function member(req,db){
 const token=req.headers.get('Cookie')?.match(/(?:^|; *)__Host-dbmember=([0-9a-f]{64})(?:;|$)/)?.[1]
 if(!token)return null
 await ensureSchema(db)
 return query(db,"SELECT m.id,m.username,s.token_hash,CASE WHEN m.id=(SELECT member_id FROM store_owner WHERE singleton=1) THEN 'owner' ELSE coalesce(a.role,'member') END role FROM sessions s JOIN members m ON m.id=s.member_id LEFT JOIN member_access a ON a.member_id=m.id WHERE s.token_hash=? AND s.expires_at>unixepoch() AND coalesce(a.suspended,0)=0",await sha(token)).first()
}
async function authenticate(req,env,action){
 const db=env.DB
 if(!env.MEMBER_PEPPER||env.MEMBER_PEPPER.length<32)return error('Accès membres non configuré.',503)
 if(!await allowed(req,db))return error('Trop de tentatives. Réessaie dans dix minutes.',429)
 const {username,password}=await req.json()
 if(typeof username!=='string'||!/^[a-zA-Z0-9_]{3,24}$/.test(username)||typeof password!=='string'||password.length<12||password.length>128)return error('Pseudo de 3 à 24 caractères et mot de passe de 12 à 128 caractères requis.')
 const name=username.toLowerCase(),row=await query(db,'SELECT * FROM members WHERE username=?',name).first()
 const salt=row?.salt||random()
 const key=await crypto.subtle.importKey('raw',enc.encode(env.MEMBER_PEPPER),{name:'HMAC',hash:'SHA-256'},false,['sign'])
 const secret=hex(await crypto.subtle.sign('HMAC',key,enc.encode(password)))
 const hash=await derive(salt,secret)
 let id
 if(action==='register'){
 const created=await query(db,'INSERT INTO members(username,salt,password_hash) VALUES(?,?,?) ON CONFLICT(username) DO NOTHING RETURNING id',name,salt,hash).first()
 if(!created)return error('Ce pseudo est indisponible.',409)
 id=created.id
 }else{
 if(!row||!equal(hash,row.password_hash))return error('Identifiants incorrects.',401)
 if(await query(db,'SELECT 1 FROM member_access WHERE member_id=? AND suspended=1',row.id).first())return error('Compte suspendu.',403)
 id=row.id
 }
 const old=await member(req,db)
 if(old)await query(db,'DELETE FROM sessions WHERE token_hash=?',old.token_hash).run()
 const token=random()
 await db.batch([query(db,'INSERT INTO sessions VALUES(?,?,unixepoch()+604800)',await sha(token),id),logEntry(db,id,action)])
 return withCookie(sessionCookie,token,604800)
}
function details(items,k){
 if(typeof k!=='string'||!/^\d{1,16}:[a-zA-Z0-9_-]{1,24}$/.test(k))return null
 const [id,e]=k.split(':'),x=items.find(a=>a.live&&String(a.id)===id)
 if(!x||!Object.hasOwn(x.formats,e))return null
 const url=x.formats[e]
 const paths=url.startsWith('/base-')&&['CSV','TSV'].includes(e)?Object.keys(binary).filter(p=>p.startsWith(url.split('.')[0]+'.')&&p.endsWith('.'+e.toLowerCase())):[url]
 return {price:Math.round(x.price*100),paths}
}
function downloadName(item,path){
 if(!path.startsWith('/media/'))return path.split('/').pop()||'fichier'
 const stem=item.name.normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-zA-Z0-9]+/g,'-').replace(/^-+|-+$/g,'').slice(0,64)||'fichier'
 const extension={DB:'db',SQL:'sql',SQLite:'sql',MySQL:'sql',PostgreSQL:'sql',JSONL:'jsonl',MD:'md'}[item.format]||item.format.toLowerCase()
 return stem+'.'+extension
}
async function orderFiles(order,env){
 const paths=JSON.parse(order.files),items=JSON.parse(order.items||'[]')
 return Promise.all(paths.map(async path=>{
  const item=items.find(line=>line.paths?.includes(path))
  let size=Object.hasOwn(binary,path)?Math.floor(binary[path].replace(/=+$/,'').length*3/4):Object.hasOwn(files,path)?enc.encode(files[path]).length:null
  let available=Object.hasOwn(binary,path)||Object.hasOwn(files,path)
  if(/^\/media\/[a-f0-9-]+\.bin$/.test(path)){
   const object=await env.MEDIA.getWithMetadata(path.slice(1),'stream')
   available=!!object.value
   size=object.metadata?.size??null
  }
  return {path,name:item?downloadName(item,path):path.split('/').pop()||'fichier',size,available}
 }))
}
function cartSnapshot(catalog,keys){
 const lines=[]
 let totalCents=0
 for(const key of keys){
  const detail=details(catalog,key)
  if(!detail||!Number.isSafeInteger(detail.price))return null
  const [id,format]=key.split(':')
  const product=catalog.find(item=>String(item.id)===id)
  if(!product)return null
  totalCents+=detail.price
  lines.push({key,name:product.name,format,cents:detail.price,paths:detail.paths})
 }
 if(!Number.isSafeInteger(totalCents)||totalCents<1)return null
 return {lines,paths:[...new Set(lines.flatMap(line=>line.paths))],totalCents}
}
async function verifyPaymentOrder(env,id){
 const db=env.DB
 let order=await query(db,'SELECT * FROM crypto_orders WHERE id=?',id).first()
 if(!order||order.status!=='pending')return order
 const now=Math.floor(Date.now()/1000)
 const gate=await query(db,'UPDATE crypto_orders SET last_checked_at=? WHERE id=? AND status=? AND (last_checked_at IS NULL OR last_checked_at<=?)',now,id,'pending',now-30).run()
 if(gate.meta.changes!==1)return query(db,'SELECT * FROM crypto_orders WHERE id=?',id).first()
 const stale=Math.floor(Date.now()/1000)-Math.floor(Date.parse(order.created_at.replace(' ','T')+'Z')/1000)>=cryptoOrderTtl
 try{
  const result=await inspectCryptoTransaction(order)
  if(!result.found){
   const status=stale?'expired':'pending'
   const note=stale?'Délai de vérification dépassé. Contacte le support pour vérifier cette transaction.':'Hash pas encore visible sur le réseau. Nouvelle vérification automatique en cours.'
   await query(db,'UPDATE crypto_orders SET status=?,confirmations=0,verification_error=? WHERE id=? AND status=?',status,note,id,'pending').run()
  }else if(!result.valid){
   const [updated]=await db.batch([
    query(db,"UPDATE crypto_orders SET status='rejected',confirmations=?,verification_error=? WHERE id=? AND status='pending'",result.confirmations,result.reason,id),
    query(db,"INSERT INTO activity(member_id,event,detail) SELECT member_id,'payment',? FROM crypto_orders WHERE id=? AND status='rejected' AND changes()=1",id+' · rejected',id)
   ])
   if(updated.meta.changes!==1)return query(db,'SELECT * FROM crypto_orders WHERE id=?',id).first()
  }else if(result.confirmations>=result.required){
   const [updated]=await db.batch([
    query(db,"UPDATE crypto_orders SET status='paid',confirmations=?,verified_at=CURRENT_TIMESTAMP,verification_error=NULL WHERE id=? AND status='pending'",result.confirmations,id),
    query(db,"INSERT INTO activity(member_id,event,detail) SELECT member_id,'payment',? FROM crypto_orders WHERE id=? AND status='paid' AND changes()=1",id+' · paid · auto',id)
   ])
   if(updated.meta.changes!==1)return query(db,'SELECT * FROM crypto_orders WHERE id=?',id).first()
  }else{
   const status=stale?'expired':'pending'
   const note=stale?'Délai de vérification dépassé. Contacte le support pour vérifier cette transaction.':null
   await query(db,'UPDATE crypto_orders SET status=?,confirmations=?,verification_error=? WHERE id=? AND status=?',status,result.confirmations,note,id,'pending').run()
  }
 }catch(error){
  console.error('Crypto payment verification',error.name)
  const note=stale?'Délai de vérification dépassé. Contacte le support pour vérifier cette transaction.':'Vérification réseau temporairement indisponible. Nouvelle tentative automatique en cours.'
  await query(db,'UPDATE crypto_orders SET status=?,verification_error=? WHERE id=? AND status=?',stale?'expired':'pending',note,id,'pending').run()
 }
 return query(db,'SELECT * FROM crypto_orders WHERE id=?',id).first()
}
async function verifyPendingPayments(env){
 const db=env.DB
 await ensureSchema(db)
 await query(db,"UPDATE crypto_orders SET status='expired',verification_error='Devis expiré avant soumission du hash.' WHERE status='awaiting_payment' AND quote_expires_at<=unixepoch()").run()
 const pending=await query(db,"SELECT id FROM crypto_orders WHERE status='pending' ORDER BY COALESCE(last_checked_at,0),created_at LIMIT 12").all()
 for(const order of pending.results)await verifyPaymentOrder(env,order.id)
}
async function memberApi(req,env,u){
 const db=env.DB,action=u.pathname.slice(8)
 if(!['me','download','orders'].includes(action)&&(req.method!=='POST'||req.headers.get('Origin')!==u.origin||req.headers.get('X-Store')!=='member'))return error('Requête refusée.',403)
 if(['register','login'].includes(action))return authenticate(req,env,action)
 const m=await member(req,db)
 if(!m)return action==='me'?json({username:'',cart:[]}):error('Connecte-toi pour continuer.',401)
 if(action==='activate'){
 if(!env.ADMIN_PASSWORD||env.ADMIN_PASSWORD.length<20)return error('Activation non configurée.',503)
 if(!await allowed(req,db))return error('Trop de tentatives. Réessaie dans dix minutes.',429)
 const {pass,username}=await req.json()
 if(username!==m.username||typeof pass!=='string'||pass.length>128||!equal(await sha(pass),await sha(env.ADMIN_PASSWORD)))return error('Activation refusée. Vérifie le compte et le code.',403)
 const token=random(),hash=await sha(token)
 const [created]=await db.batch([
 query(db,'INSERT OR IGNORE INTO store_owner(singleton,member_id) SELECT 1,member_id FROM sessions WHERE token_hash=? AND member_id=? AND expires_at>unixepoch()',m.token_hash,m.id),
 query(db,'INSERT INTO sessions SELECT ?,?,unixepoch()+604800 WHERE changes()=1',hash,m.id),
 query(db,'DELETE FROM sessions WHERE member_id=? AND token_hash<>? AND EXISTS(SELECT 1 FROM sessions WHERE token_hash=?)',m.id,hash,hash),
 query(db,"INSERT INTO activity(member_id,event) SELECT ?, 'owner_link' WHERE EXISTS(SELECT 1 FROM sessions WHERE token_hash=?)",m.id,hash)
 ])
 if(!created.meta.changes)return error('Le compte propriétaire est déjà associé ou la session a expiré.',409)
 return withCookie(sessionCookie,token,604800)
 }
 if(action==='logout'){
 await db.batch([query(db,'DELETE FROM sessions WHERE token_hash=?',m.token_hash),logEntry(db,m.id,'logout')])
 return withCookie(sessionCookie,'',0)
 }
 if(action==='orders'){
 const order=u.searchParams.get('order')
 if(order){
 let payment=await query(db,'SELECT id,total_cents,created_at,files,items,status,currency,destination,payment_amount,rate_eur,transaction_id,verified_at,quote_expires_at,confirmations,verification_error FROM crypto_orders WHERE member_id=? AND id=?',m.id,order).first()
 if(payment){
  if(payment.status==='pending')payment=await verifyPaymentOrder(env,payment.id)
  return json({...payment,confirmations_required:cryptoConfirmations[payment.currency],files:payment.status==='paid'?await orderFiles(payment,env):[]})
 }
 const legacy=await query(db,'SELECT id,total_cents,created_at,files FROM demo_orders WHERE member_id=? AND id=?',m.id,order).first()
 if(!legacy)return error('Commande introuvable.',404)
 return json({...legacy,status:'legacy',files:await orderFiles(legacy,env)})
 }
 const page=Math.max(0,Math.min(100000,parseInt(u.searchParams.get('page'),10)||0))
 const result=await query(db,`SELECT id,total_cents,created_at,status,currency,transaction_id FROM (
  SELECT id,total_cents,created_at,'legacy' status,NULL currency,NULL transaction_id FROM demo_orders WHERE member_id=?
  UNION ALL
  SELECT id,total_cents,created_at,status,currency,transaction_id FROM crypto_orders WHERE member_id=? AND transaction_id IS NOT NULL
 ) ORDER BY created_at DESC,id DESC LIMIT 21 OFFSET ?`,m.id,m.id,page*20).all()
 return json({orders:result.results.slice(0,20),more:result.results.length>20,page})
 }
 if(action==='download'){
 const path=u.searchParams.get('file'),orderId=u.searchParams.get('order')||''
 const payment=await query(db,'SELECT files,items,status FROM crypto_orders WHERE member_id=? AND id=?',m.id,orderId).first()
 let name
 if(payment){
 if(payment.status!=='paid')return error('Paiement non confirmé. Les fichiers seront accessibles après vérification.',403)
 if(!JSON.parse(payment.files).includes(path))return error('Fichier indisponible.',403)
 const orderItems=JSON.parse(payment.items)
 const item=orderItems.find(line=>line.paths?.includes(path))
 name=item?downloadName(item,path):path.split('/').pop()||'fichier'
 }else{
 const legacy=await query(db,'SELECT files FROM demo_orders WHERE member_id=? AND id=?',m.id,orderId).first()
 if(!legacy||!JSON.parse(legacy.files).includes(path))return error('Fichier indisponible.',403)
 name=path.split('/').pop()||'fichier'
 }
 await logEntry(db,m.id,'download',path).run()
 const headers={'Content-Type':'application/octet-stream','Content-Disposition':'attachment; filename="'+name.replace(/[^a-zA-Z0-9._-]/g,'_')+'"','Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}
 if(path==='/test.csv'){
 headers['Content-Type']='text/csv; charset=utf-8'
 headers['Content-Disposition']='attachment; filename="test.csv"'
 }
 if(Object.hasOwn(binary,path))return new Response(Uint8Array.from(atob(binary[path]),c=>c.charCodeAt(0)),{headers})
 if(Object.hasOwn(files,path)&&path.endsWith('.sql'))return new Response(files[path],{headers})
 if(payment&&/^\/media\/[a-f0-9-]+\.bin$/.test(path)){
 const file=await env.MEDIA.get(path.slice(1),'stream')
 return file?new Response(file,{headers}):error('Le fichier est temporairement indisponible. Contacte le support.',404)
 }
 return error('Fichier indisponible.',403)
 }
 if(action==='quote'){
  if(!await allowed(req,db))return error('Trop de tentatives. Réessaie dans dix minutes.',429)
  const body=await req.json(),currency=body.currency
  if(!Object.hasOwn(cryptoAddresses,currency))return error('Choisis BTC, ETH ou LTC.')
  const keys=(await query(db,'SELECT item FROM cart_items WHERE member_id=? ORDER BY item',m.id).all()).results.map(row=>row.item)
  if(!keys.length)return error('Ton panier est vide.')
  if(!Array.isArray(body.items)||body.items.some(key=>typeof key!=='string')||JSON.stringify(body.items)!==JSON.stringify(keys)||!Number.isSafeInteger(body.totalCents))return error('Le panier a changé. Recharge la page de paiement.',409)
  const catalog=(await readCatalog(db)).items,snapshot=cartSnapshot(catalog,keys)
  if(!snapshot)return error('Un produit du panier n’est plus disponible.',409)
  if(snapshot.totalCents!==body.totalCents)return error('Le total a changé. Recharge la page de paiement.',409)
  const itemsJson=JSON.stringify(snapshot.lines)
  const existing=await query(db,"SELECT id,total_cents,currency,destination,payment_amount,rate_eur,quote_expires_at FROM crypto_orders WHERE member_id=? AND currency=? AND status='awaiting_payment' AND quote_expires_at>unixepoch() AND items=? ORDER BY created_at DESC LIMIT 1",m.id,currency,itemsJson).first()
  if(existing)return json({...existing,confirmations_required:cryptoConfirmations[currency]})
  let quote
  try{quote=await getEurRate(env,currency)}catch(reason){
   console.error('Crypto quote',reason.name)
   return error('Le taux crypto est temporairement indisponible. Réessaie dans quelques instants.',503)
  }
  const id=crypto.randomUUID(),rate=quote.rate,rateText=rate.toFixed(8)
  const paymentAmount=quoteCryptoAmount(snapshot.totalCents,rate,currency)
  const quoteExpiresAt=Math.floor(Date.now()/1000)+cryptoQuoteTtl
  await query(db,`INSERT INTO crypto_orders(id,member_id,total_cents,currency,destination,payment_amount,rate_eur,items,files,quote_expires_at)
   VALUES(?,?,?,?,?,?,?,?,?,?)`,id,m.id,snapshot.totalCents,currency,cryptoAddresses[currency],paymentAmount,rateText,itemsJson,JSON.stringify(snapshot.paths),quoteExpiresAt).run()
  return json({id,total_cents:snapshot.totalCents,currency,destination:cryptoAddresses[currency],payment_amount:paymentAmount,rate_eur:rateText,quote_expires_at:quoteExpiresAt,confirmations_required:cryptoConfirmations[currency],stale_rate:quote.stale})
 }
 if(action==='checkout'){
  if(!await allowed(req,db))return error('Trop de tentatives. Réessaie dans dix minutes.',429)
  const body=await req.json(),quoteId=typeof body.quoteId==='string'?body.quoteId:''
  const transactionId=typeof body.transactionId==='string'?body.transactionId.trim().toLowerCase():''
  if(!/^[0-9a-f-]{36}$/i.test(quoteId))return error('Devis introuvable.')
  let order=await query(db,'SELECT * FROM crypto_orders WHERE id=? AND member_id=?',quoteId,m.id).first()
  if(!order)return error('Devis introuvable.',404)
  const validTransaction=order.currency==='ETH'?/^0x[0-9a-f]{64}$/.test(transactionId):/^[0-9a-f]{64}$/.test(transactionId)
  if(!validTransaction)return error('Indique le hash de transaction complet du réseau choisi.')
  if(order.transaction_id){
   if(order.transaction_id!==transactionId)return error('Un autre hash est déjà associé à ce devis.',409)
   return json({id:order.id,status:order.status,confirmations:order.confirmations,confirmations_required:cryptoConfirmations[order.currency]})
  }
  const reused=await query(db,'SELECT id,member_id,status FROM crypto_orders WHERE currency=? AND transaction_id=?',order.currency,transactionId).first()
  if(reused)return reused.member_id===m.id?json({id:reused.id,status:reused.status}):error('Cette transaction a déjà été soumise.',409)
  const now=Math.floor(Date.now()/1000)
  if(!['awaiting_payment','expired'].includes(order.status)||order.quote_expires_at<now-cryptoOrderTtl)return error('Ce devis a expiré. Retourne au paiement pour en créer un nouveau.',410)
  const [submitted]=await db.batch([
   query(db,`UPDATE crypto_orders SET transaction_id=?,status='pending',last_checked_at=NULL,confirmations=0,verification_error=NULL
    WHERE id=? AND member_id=? AND status IN ('awaiting_payment','expired') AND transaction_id IS NULL RETURNING id`,transactionId,order.id,m.id),
   query(db,"INSERT INTO activity(member_id,event,detail) SELECT ?,'order',? WHERE changes()=1",m.id,order.id)
  ])
  if(submitted.results.length!==1)return error('Ce devis a déjà été envoyé. Actualise Mes commandes.',409)
  order=await query(db,'SELECT * FROM crypto_orders WHERE id=?',order.id).first()
  return json({id:order.id,status:order.status,confirmations:order.confirmations,confirmations_required:cryptoConfirmations[order.currency]})
 }
 const cart=async()=>(await query(db,'SELECT item FROM cart_items WHERE member_id=? ORDER BY item',m.id).all()).results.map(r=>r.item)
 const items=(await readCatalog(env.DB)).items
 if(action==='me'){
 const keys=await cart(),invalid=keys.filter(k=>!details(items,k))
 if(invalid.length)await query(db,'DELETE FROM cart_items WHERE member_id=? AND item IN (SELECT value FROM json_each(?))',m.id,JSON.stringify(invalid)).run()
 return json({username:m.username,role:m.role,cart:keys.filter(k=>!invalid.includes(k))})
 }
 const body=await req.json()
 if(action==='add'||action==='remove'){
 if(action==='add'){
 if(!details(items,body.item))return error('Produit ou format indisponible.')
 if((await cart()).length>=50)return error('Panier limité à 50 articles.')
 await query(db,'INSERT OR IGNORE INTO cart_items VALUES(?,?)',m.id,body.item).run()
 }else await query(db,'DELETE FROM cart_items WHERE member_id=? AND item=?',m.id,String(body.item)).run()
 return json({role:m.role,cart:await cart()})
 }
 return error('Action inconnue.',404)
}
