const json=(o,status=200)=>Response.json(o,{status,headers:{'Cache-Control':'no-store'}})
const enc=new TextEncoder()
async function derive(s,p){
 const key=await crypto.subtle.importKey('raw',enc.encode(p),'PBKDF2',false,['deriveBits'])
 return Array.from(new Uint8Array(await crypto.subtle.deriveBits({name:'PBKDF2',salt:enc.encode(s),iterations:100000,hash:'SHA-256'},key,256))).join('-')
}
export default {async fetch(req,env){
 const u=new URL(req.url),path=u.pathname==='/'?'/index.html':u.pathname,b=env.BUCKET
 if(path.startsWith('/member/')){
 try{return await memberApi(req,env,u)}catch(e){if(e instanceof SyntaxError)return error('Requête invalide.');console.error('Member API',e.name);return error('Service membres indisponible. Vérifie D1.',503)}
 }
 if(path.endsWith('.sql')||Object.hasOwn(binary,path))return error('Téléchargement via la commande uniquement.',403)
 if(Object.hasOwn(files,path))return new Response(files[path],{headers:{'Content-Type':(path.endsWith('.css')?'text/css':path.endsWith('.js')?'text/javascript':path.endsWith('.html')?'text/html':'text/plain')+';charset=utf-8','Cache-Control':'no-store'}})
 if(/^\/media\/[a-f0-9-]+\.jpg$/.test(path)){
 const f=await b.get(path.slice(1));return f?new Response(f.body,{headers:{'Content-Type':path.endsWith('jpg')?'image/jpeg':'application/octet-stream','X-Content-Type-Options':'nosniff',...(path.endsWith('jpg')?{}:{'Content-Disposition':'attachment'})}}):new Response(null,{status:404})}
 if(path!='/api')return new Response(null,{status:404})
 const read=async k=>await (await b.get(k))?.json()
 const auth=env.ADMIN_PASSWORD
 const catalog=await b.get('catalog')
 const data=catalog?await catalog.json():defaults
 const cookie=req.headers.get('Cookie')?.match(/(?:^|; *)__Host-dbadmin=([a-f0-9-]+)/)?.[1]
 const session=cookie&&await read('session/'+cookie),admin=!!session&&session.until>Date.now()&&!!auth&&session.version===await sha(auth)
 if(req.method==='GET')return json({admin,setup:false,data:admin?data:data?.filter(x=>x.live),version:catalog?.etag||''})
 if(req.headers.get('X-Store')!=='admin'||req.headers.get('Origin')!==u.origin)return json({},403)
 const action=u.searchParams.get('action')
 if(action==='login'){
 if(!auth||auth.length<20)return json({},503)
 if(!await allowed(req,env.DB))return json({},429)
 const {pass}=await req.json()
 if(typeof pass!=='string'||!equal(await sha(pass),await sha(auth)))return json({},403)
 const token=crypto.randomUUID()
 await b.put('session/'+token,JSON.stringify({until:Date.now()+3600000,version:await sha(auth)}))
 return withCookie('__Host-dbadmin',token,3600)
 }
 if(!admin)return json({},403)
 if(action==='logout'){await b.delete('session/'+cookie);return withCookie('__Host-dbadmin','',0)}
 if(action==='jpg'||action==='bin'){
 const limit=action==='jpg'?3000000:25000000
 if(Number(req.headers.get('Content-Length'))>limit)return json({},400)
 const buf=await req.arrayBuffer(),bytes=new Uint8Array(buf)
 if(!bytes.length||bytes.length>limit||(action==='jpg'&&(bytes[0]!==255||bytes[1]!==216)))return json({},400)
 const k='media/'+crypto.randomUUID()+'.'+action;await b.put(k,buf);return json({url:'/'+k})
 }
 if(action==='save'){
 const {items,version}=await req.json()
 if(version!==(catalog?.etag||''))return json({},409)
 if(!Array.isArray(items)||items.length>500||items.some(x=>!Number.isSafeInteger(x.id)||!x.name?.trim()||!Number.isFinite(x.price)||x.price<0||!Array.isArray(x.tables)||x.image&&!/^\/media\/[a-f0-9-]+\.jpg$/.test(x.image)||!Object.keys(x.formats).length||Object.entries(x.formats).some(([k,v])=>!/^[A-Za-z0-9][A-Za-z0-9_-]{0,23}$/.test(k)||typeof v!=='string'||(!Object.hasOwn(binary,v)&&!/^\/(media\/[a-f0-9-]+\.(sql|bin)|modele-[0-5]-(SQLite|MySQL|PostgreSQL)\.sql)$/.test(v)))))return json({},400)
 const result=await b.put('catalog',JSON.stringify(items),{onlyIf:catalog?{etagMatches:version}:{etagDoesNotMatch:'*'}})
 return result?json({version:result.etag}):json({},409)
 }
 return json({},400)
}}
