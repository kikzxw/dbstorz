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
const payment=await page('/paid')
assert.match(payment,/Paiement crypto/)
assert.doesNotMatch(payment,/simulation|Discord|aucun paiement effectué/i)
assert.match(payment,/id="checkout"/)
const notice=await worker.fetch(new Request('https://example.test/simulation.svg'),{})
assert.match(notice.headers.get('Content-Type'),/^image\/svg\+xml/)
assert.match(await notice.text(),/Merci pour le test/)
const paymentScript=await page('/achat.js')
for(const address of [
 'bc1q339hek3kwfhhhyxwv4vxsjr4wdz8evxguln8uq',
 '0xBE7cc7Fe260bb5d4bDE860ce19F6E082814ABd06',
 'ltc1quecff8jtfhllvgg495whz2wnemlyc36jjzur6p'
])assert.ok(paymentScript.includes(address))
assert.match(paymentScript,/BTC:/)
assert.match(paymentScript,/ETH:/)
assert.match(paymentScript,/LTC:/)
assert.equal(await page('/achat.html'),payment)
for(const ext of ['css','js']){
 assert.ok(payment.includes('/achat.'+ext))
 assert.ok((await page('/achat.'+ext)).length>100)
}
const oldPage=await worker.fetch(new Request('https://example.test/simulation'),{})
assert.equal(oldPage.headers.get('Location'),'https://example.test/shop')
const shopScript=await page('/shop.js')
assert.ok(shopScript.includes("location.assign('/paid')"))
assert.doesNotMatch(shopScript,/Simulation uniquement|Voir la simulation|buyTest/)
