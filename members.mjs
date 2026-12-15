const sessionCookie='__Host-dbmember'
const hex=bytes=>Array.from(new Uint8Array(bytes),v=>v.toString(16).padStart(2,'0')).join('')
const sha=async value=>hex(await crypto.subtle.digest('SHA-256',enc.encode(value)))
const equal=(a,b)=>{if(a.length!==b.length)return false;let d=0;for(let i=0;i<a.length;i++)d|=a.charCodeAt(i)^b.charCodeAt(i);return d===0}
const random=()=>hex(crypto.getRandomValues(new Uint8Array(32)))
const error=(message,status=400)=>json({message},status)
const query=(db,sql,...args)=>db.prepare(sql).bind(...args)
const withCookie=(name,token,seconds)=>new Response('{}',{headers:{'Cache-Control':'no-store','Set-Cookie':name+'='+token+'; Path=/; Max-Age='+seconds+'; HttpOnly; Secure; SameSite=Lax'}})
async function ensureSchema(db){
 const row=await db.prepare("SELECT COUNT(*) AS n FROM sqlite_master WHERE (type='table' AND name IN ('members','sessions','cart_items','demo_orders','attempts','member_access','activity','order_lines','store_owner')) OR (type='trigger' AND name IN ('checkout_clear','cart_insert','cart_delete','order_snapshot'))").first()
 if(row.n!==13)await db.batch(schema.map(sql=>db.prepare(sql)))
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
 const row=await query(db,'SELECT id,total_cents,created_at,files FROM demo_orders WHERE member_id=? AND id=?',m.id,order).first()
 if(!row)return error('Commande introuvable.',404)
 return json({...row,files:JSON.parse(row.files).map(path=>({path,size:binary[path]?Math.floor(binary[path].replace(/=+$/,'').length*3/4):enc.encode(files[path]||'').length}))})
 }
 const page=Math.max(0,Math.min(100000,parseInt(u.searchParams.get('page'),10)||0))
 const result=await query(db,'SELECT id,total_cents,created_at FROM demo_orders WHERE member_id=? ORDER BY rowid DESC LIMIT 21 OFFSET ?',m.id,page*20).all()
 return json({orders:result.results.slice(0,20),more:result.results.length>20,page})
 }
 if(action==='download'){
 const path=u.searchParams.get('file'),order=await query(db,'SELECT files FROM demo_orders WHERE member_id=? AND id=?',m.id,u.searchParams.get('order')||'').first()
 if(!order||!JSON.parse(order.files).includes(path))return error('Fichier indisponible.',403)
 await logEntry(db,m.id,'download',path).run()
 const headers={'Content-Type':'application/octet-stream','Content-Disposition':'attachment','Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}
 if(path==='/test.csv'){
 headers['Content-Type']='text/csv; charset=utf-8'
 headers['Content-Disposition']='attachment; filename="test.csv"'
 }
 if(Object.hasOwn(binary,path))return new Response(Uint8Array.from(atob(binary[path]),c=>c.charCodeAt(0)),{headers})
 if(Object.hasOwn(files,path)&&path.endsWith('.sql'))return new Response(files[path],{headers})
 return error('Les fichiers importés sont exclus de la simulation.',403)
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
 if(action==='checkout'){
 const keys=await cart(),lines=keys.map(k=>details(items,k))
 if(!keys.length||keys.length>50||lines.some(x=>!x)||JSON.stringify(keys)!==JSON.stringify(body.items)||lines.reduce((s,x)=>s+x.price,0)!==body.cents)return error('Panier modifié. Actualise la page.',409)
 const paths=lines.flatMap(x=>x.paths)
 if(paths.some(p=>p.startsWith('/media/')))return error('Les fichiers importés ne sont pas distribués en mode démo.',403)
 const id=crypto.randomUUID()
 const snapshot=keys.map((key,i)=>({key,name:items.find(x=>x.id===Number(key.split(':')[0])).name,cents:lines[i].price}))
 const [inserted]=await db.batch([query(db,'INSERT INTO demo_orders(id,member_id,total_cents,files) SELECT ?,?,?,? WHERE (SELECT COUNT(*) FROM cart_items WHERE member_id=?)=? AND (SELECT COUNT(*) FROM cart_items WHERE member_id=? AND item IN (SELECT value FROM json_each(?)))=? RETURNING id',id,m.id,body.cents,JSON.stringify(paths),m.id,keys.length,m.id,JSON.stringify(keys),keys.length),query(db,'INSERT INTO order_lines SELECT id,? FROM demo_orders WHERE id=?',JSON.stringify(snapshot),id)])
 if(!inserted.results.length)return error('Panier modifié.',409)
 return json({order:id})
 }
 return error('Action inconnue.',404)
}
