import { Miniflare,convertV4MiniflareOptions } from 'miniflare'
import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
const admin=crypto.randomUUID()
const mf=new Miniflare(convertV4MiniflareOptions({workers:[{name:'dbstorz',modules:true,scriptPath:'worker/index.js',compatibilityDate:'2026-04-01',d1Databases:['DB'],kvNamespaces:['MEDIA'],bindings:{MEMBER_PEPPER:crypto.randomUUID(),ADMIN_PASSWORD:admin}}]}))
const origin='https://store.example'
const call=(path,cookie='',body,role='member')=>mf.dispatchFetch(origin+path,{method:body?'POST':'GET',headers:{cookie,origin,'X-Store':role},body:body?JSON.stringify(body):undefined})
const post=(action,cookie,body={})=>call('/member/'+action,cookie,body)
const cookie=async response=>{assert.equal(response.status,200);const value=response.headers.get('set-cookie');assert.match(value,/HttpOnly/);assert.match(value,/Secure/);return value.split(';')[0]}
try{
 const db=await mf.getD1Database('DB')
 assert.equal((await db.prepare("SELECT COUNT(*) AS n FROM sqlite_master WHERE name='members'").first()).n,0)
 const initial=await (await call('/api')).json()
 assert.equal(initial.data.length,6)
 for(let action of ['add','remove','checkout'])assert.equal((await post(action,'')).status,401)
 assert.equal((await call('/base-0.json')).status,403)
 assert.equal((await call('/modele-0-MySQL.sql')).status,403)
 assert.equal((await call('/member/download')).status,401)
 const credentials={username:'testA',password:crypto.randomUUID()}
 let a=await cookie(await post('register','',credentials))
 // A subsequent explicit migration must preserve accounts and active sessions.
 for(const stmt of readFileSync('migrations/0001_members.sql','utf8').trim().split(/;\n(?=CREATE )/))await db.prepare(stmt).run()
 assert.equal((await post('register','',credentials)).status,409)
 const b=await cookie(await post('register','',{username:'testB',password:crypto.randomUUID()}))
 assert.equal((await post('add',a,{item:'999:CSV'})).status,400)
 const item='0:CSV'
 assert.deepEqual((await (await post('add',a,{item})).json()).cart,[item])
 assert.deepEqual((await (await call('/member/me',b)).json()).cart,[])
 assert.equal((await post('logout',a)).status,200)
 assert.equal((await post('checkout',a)).status,401)
 a=await cookie(await post('login','',credentials))
 assert.deepEqual((await (await call('/member/me',a)).json()).cart,[item])
 assert.equal((await post('checkout',a,{items:[item],cents:0})).status,409)
 const order=await (await post('checkout',a,{items:[item],cents:900})).json()
 assert.ok(order.order)
 const link='/member/download?order='+order.order+'&file=/base-0.produits.csv'
 assert.equal((await call(link,b)).status,403)
 assert.match(await (await call(link,a)).text(),/reference/)
 assert.deepEqual((await (await call('/member/me',a)).json()).cart,[])
 assert.equal((await call('/api?action=save',a,{},'admin')).status,403)
 const adm=await cookie(await call('/api?action=login','',{pass:admin},'admin'))
 const image=await mf.dispatchFetch(origin+'/api?action=jpg',{method:'POST',headers:{cookie:adm,origin,'X-Store':'admin'},body:new Uint8Array([255,216,255,217])})
 assert.equal(image.status,200)
 assert.equal((await call((await image.json()).url)).status,200)
 const items=initial.data;items[0].live=false
 assert.equal((await call('/api?action=save',adm,{items,version:''},'admin')).status,200)
 assert.equal((await (await call('/api')).json()).data.length,5)
 assert.equal((await post('add',a,{item})).status,400)
 const current=await (await call('/api',adm)).json()
 assert.ok(current.admin)
 assert.equal((await call('/api?action=save',adm,{items,version:current.version},'admin')).status,200)
 assert.equal((await call('/api?action=save',adm,{items,version:current.version},'admin')).status,409)
 await call('/api?action=logout',adm,{},'admin')
 assert.equal((await (await call('/api',adm)).json()).admin,false)
 console.log('OK · D1, KV, sessions, panier, commande simulée, téléchargements et admin')
}finally{await mf.dispose()}
