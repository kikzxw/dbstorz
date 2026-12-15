import fs from 'node:fs'
import assert from 'node:assert/strict'
import worker from '../worker/index.js'
const binary=JSON.parse(fs.readFileSync('templates.json'))
const paths=["/test.csv",...Object.keys(binary),...fs.readdirSync('source').filter(n=>n.endsWith('.sql')).map(n=>'/'+n)]
assert.equal(paths.length,103)
for(const path of paths){
 assert.equal((await worker.fetch(new Request('https://example.test'+path),{})).status,403)
}
console.log('103 fichiers protégés contre le téléchargement direct')
