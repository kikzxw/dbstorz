const root=document.getElementById('receipt')
const text=v=>String(v).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const amount=cents=>(cents/100).toLocaleString('fr-FR',{style:'currency',currency:'EUR'})
const date=v=>new Date(v.replace(' ','T')+'Z').toLocaleString('fr-FR',{dateStyle:'medium',timeStyle:'short'})
const ref=id=>'#'+text(id.slice(0,8).toUpperCase())
const back='<a class="back" href="/#shop">← Retour à la boutique</a>'
function celebrate(){
 if(matchMedia('(prefers-reduced-motion: reduce)').matches)return
 const seal=document.querySelector('.seal')
 for(let i=0;i<42;i++){
 const node=document.createElement('span')
 node.className='spark'
 node.style.setProperty('--x',((i%2?1:-1)*(.18+Math.random()*.25)*Math.min(innerWidth,790))+'px')
 node.style.setProperty('--y',Math.round(Math.random()*170-98)+'px')
 node.style.background=['#ff2b46','#fff','#ff8797','#ffbb77'][i%4]
 node.style.animationDelay=(Math.random()*.4+.24)+'s'
 node.onanimationend=()=>node.remove()
 seal.append(node)
 }
}
function fileRow(file,id){
 const name=file.path.split('/').pop(),type=name.split('.').pop().toUpperCase()
 const info=(file.path==='/test.csv'?'100 articles · 7 colonnes · UTF-8 · ':'')+(file.size/1024).toLocaleString('fr-FR',{maximumFractionDigits:1})+' Ko'
 return `<div class="line"><span class="file">${text(type)}</span><div><strong>${text(name)}</strong><small>${info}</small></div><a class="download" href="/member/download?order=${encodeURIComponent(id)}&amp;file=${encodeURIComponent(file.path)}" download="${text(name)}"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M12 2V16M5 9L12 16L19 9M3 16V21H21V16"/></svg>Télécharger${type==='CSV'?' le CSV':''}</a></div>`
}
async function receipt(){
 const params=new URLSearchParams(location.search)
 const id=params.get('order')
 const page=Math.max(0,parseInt(params.get('page'),10)||0)
 const r=await fetch('/member/orders?'+(id?'order='+encodeURIComponent(id):'page='+page),{cache:'no-store'})
 if(!r.ok){root.innerHTML='<h1>Commande indisponible</h1><p>Connectez-vous avec le compte utilisé lors de la simulation.</p><a class="back" href="/#connexion">Mon compte →</a>';return}
 const d=await r.json()
 if(!id){
 root.innerHTML='<span class="badge">DB STORZ</span><h1>Mes commandes</h1><p>Retrouvez les fichiers de vos achats simulés.</p>'+(d.orders.length?'<div class="sheet">'+d.orders.map(x=>`<a class="line" href="/merci?order=${encodeURIComponent(x.id)}"><div><strong>${ref(x.id)}</strong><small>${date(x.created_at)}</small></div><b>${amount(x.total_cents)} →</b></a>`).join('')+'</div>':'<p>Aucune commande pour le moment.</p>')+(page?'<a class="back" href="?page='+(page-1)+'">Précédent</a>':'')+(d.more?'<a class="back" href="?page='+(page+1)+'">Suivant</a>':'')+back
 return
 }
 document.title='Félicitations · DB STORZ'
 root.innerHTML=`<div class="seal"><svg viewBox="0 0 60 60" fill="none" stroke="white" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"><path d="M9 31L23 45L51 15"/></svg></div>
 <span class="badge">ACHAT SIMULÉ · AUCUN DÉBIT</span>
 <h1>Félicitations<br><em>pour votre achat !</em></h1>
 <p>${d.files.length===1?'Votre fichier est prêt. Retrouvez-le':'Vos fichiers sont prêts. Retrouvez-les'} à tout moment dans <a href="/commandes">Mes commandes</a>.</p>
 <div class="sheet"><div class="row"><b>Commande ${ref(d.id)}</b><time>${date(d.created_at)}</time><b>${amount(d.total_cents)}</b></div>${d.files.map(f=>fileRow(f,d.id)).join('')}</div>${back}`
 celebrate()
}
receipt().catch(()=>{root.innerHTML='<p>Chargement impossible. Réessayez depuis Mes commandes.</p>'+back})
window.addEventListener('pageshow',e=>{if(e.persisted)location.reload()})
