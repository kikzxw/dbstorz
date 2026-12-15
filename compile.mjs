import fs from 'node:fs'
const read=p=>fs.readFileSync(p,'utf8')
const files=Object.fromEntries(fs.readdirSync('source').filter(x=>/\.(js|css|html|sql)$/.test(x)).map(x=>['/'+x,read('source/'+x)]))
fs.mkdirSync('worker',{recursive:true})
fs.writeFileSync('worker/index.js','const binary='+read('templates.json')+',defaults='+read('catalog.json')+',files='+JSON.stringify(files)+';\n'+read('members.mjs')+'\n'+read('server.mjs'))
