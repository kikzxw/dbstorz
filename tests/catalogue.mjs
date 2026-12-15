import fs from 'node:fs'
import assert from 'node:assert/strict'
import worker from '../worker/index.js'
const binary=JSON.parse(fs.readFileSync('templates.json'))
const paths=["/test.csv",...Object.keys(binary),...fs.readdirSync('source').filter(n=>n.endsWith('.sql')).map(n=>'/'+n)]
for(let i=0;i<6;i++)for(const ext of ['toml','jsonl','md','ini','txt'])paths.push(`/base-${i}.${ext}`)
assert.equal(paths.length,133)
for(const path of paths){
 assert.equal((await worker.fetch(new Request('https://example.test'+path),{})).status,403)
}
console.log('133 fichiers protégés contre le téléchargement direct')
const page=async path=>(await worker.fetch(new Request('https://example.test'+path),{})).text()
assert.match(await page('/'),/id=hero/)
assert.doesNotMatch(await page('/'),/id=grid|excel/i)
assert.match(await page('/shop'),/id=grid/)
assert.doesNotMatch(await page('/shop/'),/id=hero|excel/i)
assert.match(await page('/paid'),/Ceci est une/)
const notice=await worker.fetch(new Request('https://example.test/simulation.svg'),{})
assert.match(notice.headers.get('Content-Type'),/^image\/svg\+xml/)
assert.match(await notice.text(),/Merci pour le test/)
const servers=await page('/paid')
assert.equal(servers.match(/role="tab"/g).length,3)
const invitations=JSON.parse((await page('/invitations.js')).split('const invitations=')[1])
assert.deepEqual(invitations.map(i=>i?.url??null),JSON.parse(fs.readFileSync('adresse.json','utf8')))
assert.equal(await page('/achat.html'),servers)
for(const ext of ['css','js']){
 assert.ok(servers.includes('/achat.'+ext))
 assert.ok((await page('/achat.'+ext)).length>100)
}
const oldPage=await worker.fetch(new Request('https://example.test/simulation'),{})
assert.equal(oldPage.headers.get('Location'),'https://example.test/paid')
assert.ok((await page('/shop.js')).includes('/paid'))
const serverNames=[...servers.matchAll(/<span class="serverName">([^<]+)<\/span>/g)].map(match=>match[1])
assert.deepEqual(serverNames,['Bitcoin','Ethereum','Litecoin'])
assert.match(servers,/<h2>Bitcoin<\/h2>/)
