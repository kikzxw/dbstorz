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
