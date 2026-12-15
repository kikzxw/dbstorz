// After editing discord.json, run node discord-qr.mjs with qrencode installed.
import {execFileSync} from 'node:child_process'
import {readFileSync,writeFileSync} from 'node:fs'
const urls=JSON.parse(readFileSync('discord.json','utf8'))
if(urls.length!==3)throw Error('Trois emplacements requis')
const data=urls.map(url=>{
 if(!url)return null
 if(!/^https:\/\/(discord\.gg\/|discord\.com\/invite\/)[a-zA-Z0-9_-]+$/.test(url))throw Error('Invitation Discord invalide')
 const qr=execFileSync('qrencode',['-s','12','-m','4','-l','Q','-o','-',url])
 return {url,image:'data:image/png;base64,'+qr.toString('base64')}
})
writeFileSync('source/invitations.js','const invitations='+JSON.stringify(data)+'\n')
