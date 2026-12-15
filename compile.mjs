import fs from 'node:fs'
const read=p=>fs.readFileSync(p,'utf8')
const files=Object.fromEntries(fs.readdirSync('source').filter(x=>/\.(js|css|html|sql)$/.test(x)).map(x=>['/'+x,read('source/'+x)]))
fs.mkdirSync('worker',{recursive:true})
// Keep the trigger body together when preparing individual D1 statements.
const schema=(read('migrations/0001_members.sql')+'\n'+read('migrations/0002_admin.sql')+'\n'+read('migrations/0003_owner.sql')).trim().split(/;\s*(?=CREATE )/)
const binary={...JSON.parse(read('templates.json')),'/test.csv':fs.readFileSync('data/test.csv').toString('base64')}
fs.writeFileSync('worker/index.js','const schema='+JSON.stringify(schema)+',binary='+JSON.stringify(binary)+',defaults='+read('catalog.json')+',files='+JSON.stringify(files)+';\n'+read('members.mjs')+'\n'+read('admin-api.mjs')+'\n'+read('server.mjs'))
