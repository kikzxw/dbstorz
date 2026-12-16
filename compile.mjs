import fs from 'node:fs'
import {cryptoAddresses} from './payments.mjs'
const read=p=>fs.readFileSync(p,'utf8')
const files=Object.fromEntries(fs.readdirSync('source').filter(x=>/\.(js|css|html|sql|svg)$/.test(x)).map(x=>['/'+x,read('source/'+x)]))
const paymentDetails=JSON.parse(read('crypto-qr.json'))
for(const [currency,address] of Object.entries(cryptoAddresses)){
 if(paymentDetails[currency]?.address!==address)throw Error('Les QR crypto ne correspondent plus aux adresses de paiement. Regénère crypto-qr.json.')
}
if(Object.keys(paymentDetails).length!==Object.keys(cryptoAddresses).length)throw Error('Configuration des QR crypto incomplète.')
if(!files['/achat.js'].includes('__CRYPTO_PAYMENT_DETAILS__'))throw Error('Configuration des QR crypto absente de la page de paiement.')
files['/achat.js']=files['/achat.js'].replace('__CRYPTO_PAYMENT_DETAILS__',JSON.stringify(paymentDetails))
fs.mkdirSync('worker',{recursive:true})
// Keep the trigger body together when preparing individual D1 statements.
const schema=['0001_members.sql','0002_admin.sql','0003_owner.sql','0004_crypto_orders.sql'].map(file=>read('migrations/'+file)).join('\n').trim().split(/;\s*(?=CREATE )/)
const binary={...JSON.parse(read('templates.json')),'/test.csv':fs.readFileSync('data/test.csv').toString('base64')}
// Generate the two pages with shared navigation, account and cart.
const home=files['/index.html']
files['/shop.html']=home.replace(/<section id=hero>[\s\S]*?<\/main>/,read('source/boutique.inc'))
 .replace('<title>','<title>Boutique · ').replace('href="/shop"','href="/shop" aria-current="page"')
files['/index.html']=home.replace('href="/" class="home"','href="/" class="home" aria-current="page"')
// Derive each blank schema from the same column definitions.
for(let id=0;id<6;id++){
 const base='/base-'+id
 const tables=Object.entries(JSON.parse(Buffer.from(binary[base+'.json'],'base64')))
 const save=(ext,line)=>binary[base+'.'+ext]=Buffer.from(tables.map(([name,{columns}])=>line(name,columns)).join('\n')+'\n').toString('base64')
 save('jsonl',(table,columns)=>JSON.stringify({table,columns,rows:[]}))
 save('toml',(t,c)=>`[${t}]\ncolumns = ${JSON.stringify(c)}\nrows = []\n`)
 save('ini',(t,c)=>`[${t}]\ncolumns=${c.join(',')}\n`)
 save('md',(t,c)=>`## ${t}\n\n| ${c.join(' | ')} |\n| ${c.map(()=> '---').join(' | ')} |\n`)
 save('txt',(t,c)=>t+'\n'+c.join(' | ')+'\n')
}
fs.writeFileSync('worker/index.js','const schema='+JSON.stringify(schema)+',binary='+JSON.stringify(binary)+',defaults='+read('catalog.json')+',files='+JSON.stringify(files)+';\n'+read('payments.mjs').replace(/^export /gm,'')+'\n'+read('members.mjs')+'\n'+read('admin-api.mjs')+'\n'+read('server.mjs'))
