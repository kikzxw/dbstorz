const json=(o,status=200)=>Response.json(o,{status,headers:{'Cache-Control':'no-store'}})
const enc=new TextEncoder()
async function derive(s,p){
 const key=await crypto.subtle.importKey('raw',enc.encode(p),'PBKDF2',false,['deriveBits'])
 return Array.from(new Uint8Array(await crypto.subtle.deriveBits({name:'PBKDF2',salt:enc.encode(s),iterations:100000,hash:'SHA-256'},key,256))).join('-')
}
async function readCatalog(db){
 const exists=await db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name='store_state'").first()
 if(!exists)await db.prepare('CREATE TABLE IF NOT EXISTS store_state (key TEXT PRIMARY KEY, value TEXT NOT NULL, version TEXT NOT NULL, expires INTEGER)').run()
 const row=await db.prepare("SELECT value,version FROM store_state WHERE key='catalog'").first()
 return row?{items:JSON.parse(row.value),version:row.version}:{items:defaults,version:''}
}

export default {async fetch(req,env){
 const u=new URL(req.url),path=u.pathname==='/'?'/index.html':(/^\/admin\/?$/.test(u.pathname)?'/console.html':u.pathname)
 if(path.startsWith('/member/')){
 try{return await memberApi(req,env,u)}catch(e){if(e instanceof SyntaxError)return error('Requête invalide.');console.error('Member API',e.name);return error('Service membres indisponible. Vérifie D1.',503)}
 }
 if(path.endsWith('.sql')||Object.hasOwn(binary,path))return error('Téléchargement via la commande uniquement.',403)
 if(Object.hasOwn(files,path))return new Response(files[path],{headers:{'Content-Type':(path.endsWith('.css')?'text/css':path.endsWith('.js')?'text/javascript':path.endsWith('.html')?'text/html':'text/plain')+';charset=utf-8','Cache-Control':'no-store'}})
 if(/^\/media\/[a-f0-9-]+\.jpg$/.test(path)){
 const f=await env.MEDIA.get(path.slice(1),'stream');return f?new Response(f,{headers:{'Content-Type':'image/jpeg','X-Content-Type-Options':'nosniff'}}):new Response(null,{status:404})}
 if(path!='/api')return new Response(null,{status:404})

 const auth=env.ADMIN_PASSWORD
 const {items:data,version:currentVersion}=await readCatalog(env.DB)

 const cookie=req.headers.get('Cookie')?.match(/(?:^|; *)__Host-dbadmin=([a-f0-9-]+)/)?.[1]
 const session=cookie&&await query(env.DB,'SELECT version FROM store_state WHERE key=? AND expires>unixepoch()',await sha(cookie)).first(),admin=!!session&&!!auth&&session.version===await sha(auth)
 const delegated=admin?null:await member(req,env.DB)
 const actor=admin?{role:'owner',username:'Propriétaire',id:null}:delegated&&['manager','support'].includes(delegated.role)?{role:delegated.role,username:delegated.username,id:delegated.id}:null
 const canEdit=admin||actor?.role==='manager'
 if(req.method==='GET')return json({admin,setup:false,data:canEdit?data:data.filter(x=>x.live),version:currentVersion})
 if(req.method!=='POST')return error('Méthode refusée.',405)
 if(req.headers.get('X-Store')!=='admin'||req.headers.get('Origin')!==u.origin)return json({},403)
 const action=u.searchParams.get('action')
 if(action==='login'){
 if(!auth||auth.length<20)return json({},503)
 if(!await allowed(req,env.DB))return json({},429)
 const {pass}=await req.json()
 if(typeof pass!=='string'||!equal(await sha(pass),await sha(auth)))return json({},403)
 const token=crypto.randomUUID()
 await env.DB.batch([env.DB.prepare('DELETE FROM store_state WHERE expires<=unixepoch()'),query(env.DB,"INSERT INTO store_state VALUES(?,'',?,unixepoch()+3600)",await sha(token),await sha(auth)),logEntry(env.DB,null,'admin_login')])
 return withCookie('__Host-dbadmin',token,3600)
 }
 if(action==='console'){
 if(!actor)return error('Connexion requise.',403)
 await ensureSchema(env.DB)
 return consoleApi(req,env.DB,actor,data)
 }
 if(!canEdit)return json({},403)
 if(action==='logout'&&admin){await ensureSchema(env.DB);await env.DB.batch([query(env.DB,'DELETE FROM store_state WHERE key=?',await sha(cookie)),logEntry(env.DB,null,'admin_logout')]);return withCookie('__Host-dbadmin','',0)}
 if(action==='jpg'||action==='bin'){
 const limit=action==='jpg'?3000000:25000000
 if(Number(req.headers.get('Content-Length'))>limit)return json({},400)
 const buf=await req.arrayBuffer(),bytes=new Uint8Array(buf)
 if(!bytes.length||bytes.length>limit||(action==='jpg'&&(bytes[0]!==255||bytes[1]!==216)))return json({},400)
 const k='media/'+crypto.randomUUID()+'.'+action;await env.MEDIA.put(k,buf);return json({url:'/'+k})
 }
 if(action==='save'){
 const {items,version}=await req.json()
 if(version!==(currentVersion))return json({},409)
 if(!Array.isArray(items)||items.length>500||items.some(x=>!Number.isSafeInteger(x.id)||!x.name?.trim()||!Number.isFinite(x.price)||x.price<0||!Array.isArray(x.tables)||x.image&&!/^\/media\/[a-f0-9-]+\.jpg$/.test(x.image)||!Object.keys(x.formats).length||Object.entries(x.formats).some(([k,v])=>!/^[A-Za-z0-9][A-Za-z0-9_-]{0,23}$/.test(k)||typeof v!=='string'||(!Object.hasOwn(binary,v)&&!/^\/(media\/[a-f0-9-]+\.(sql|bin)|modele-[0-5]-(SQLite|MySQL|PostgreSQL)\.sql)$/.test(v)))))return json({},400)
 const next=crypto.randomUUID(),value=JSON.stringify(items)
 if(enc.encode(value).length>1800000)return json({},400)
 const result=version?
 await query(env.DB,"UPDATE store_state SET value=?,version=? WHERE key='catalog' AND version=?",value,next,version).run():
 await query(env.DB,"INSERT OR IGNORE INTO store_state(key,value,version) VALUES('catalog',?,?)",value,next).run()
 if(result.meta.changes===1){
 await ensureSchema(env.DB)
 await logEntry(env.DB,actor.id,'catalog',items.length+' produits').run()
 }
 return result.meta.changes===1?json({version:next}):json({},409)
 }
 return json({},400)
}}
