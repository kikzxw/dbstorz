const root=document.getElementById('receipt')
const text=v=>String(v).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const amount=cents=>(cents/100).toLocaleString('fr-FR',{style:'currency',currency:'EUR'})
const date=v=>new Date(v.replace(' ','T')+'Z').toLocaleString('fr-FR',{dateStyle:'medium',timeStyle:'short'})
const ref=id=>'#'+text(id.slice(0,8).toUpperCase())
const back='<a class="back" href="/shop">← Retour à la boutique</a>'
function fileRow(file,id){
 const name=file.name||file.path.split('/').pop(),type=name.split('.').pop().toUpperCase()
 const info=file.path==='/test.csv'?'100 articles · 7 colonnes · UTF-8 · '+(file.size/1024).toLocaleString('fr-FR',{maximumFractionDigits:1})+' Ko':file.size===null||file.size===undefined?'Fichier prêt au téléchargement':(file.size/1024).toLocaleString('fr-FR',{maximumFractionDigits:1})+' Ko'
 if(file.available===false)return `<div class="line"><span class="file">${text(type)}</span><div><strong>${text(name)}</strong><small>Fichier momentanément indisponible · Contactez le support.</small></div></div>`
 return `<div class="line"><span class="file">${text(type)}</span><div><strong>${text(name)}</strong><small>${info}</small></div><a class="download" href="/member/download?order=${encodeURIComponent(id)}&amp;file=${encodeURIComponent(file.path)}" download="${text(name)}"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M12 2V16M5 9L12 16L19 9M3 16V21H21V16"/></svg>Télécharger${type==='CSV'?' le CSV':''}</a></div>`
}
const orderStatus=status=>({legacy:'Archive historique',awaiting_payment:'Devis · paiement non soumis',pending:'Paiement vérifié automatiquement',paid:'Paiement confirmé · fichiers prêts',rejected:'Paiement refusé',expired:'Délai dépassé · contacter le support'})[status]||'Statut inconnu'
function scheduleReceiptPoll(){
 setTimeout(()=>receipt().catch(error=>{
  console.error('Receipt refresh',error)
  const status=document.createElement('p')
  status.setAttribute('role','status')
  status.textContent='Actualisation temporairement indisponible. Nouvelle tentative dans 30 secondes.'
  root.append(status)
  scheduleReceiptPoll()
 }),30000)
}
async function receipt(){
 const params=new URLSearchParams(location.search)
 const id=params.get('order')
 const page=Math.max(0,parseInt(params.get('page'),10)||0)
 const r=await fetch('/member/orders?'+(id?'order='+encodeURIComponent(id):'page='+page),{cache:'no-store'})
 if(!r.ok){root.innerHTML='<h1>Commande indisponible</h1><p>Connectez-vous avec le compte utilisé pour cette commande.</p><a class="back" href="/#connexion">Mon compte →</a>';return}
 const d=await r.json()
 if(!id){
 root.innerHTML='<span class="badge">DB STORZ</span><h1>Mes commandes</h1><p>Consulte le statut de tes paiements et télécharge les fichiers après confirmation.</p>'+(d.orders.length?'<div class="sheet">'+d.orders.map(x=>`<a class="line" href="/merci?order=${encodeURIComponent(x.id)}"><div><strong>${ref(x.id)}</strong><small>${date(x.created_at)} · ${text(orderStatus(x.status))}</small></div><b>${amount(x.total_cents)} →</b></a>`).join('')+'</div>':'<p>Aucune commande pour le moment.</p>')+(page?'<a class="back" href="?page='+(page-1)+'">Précédent</a>':'')+(d.more?'<a class="back" href="?page='+(page+1)+'">Suivant →</a>':'')+back
 return
 }
 document.title='Archives · DB STORZ'
 if(d.status==='awaiting_payment'){
  const expiry=new Date(d.quote_expires_at*1000).toLocaleString('fr-FR',{dateStyle:'medium',timeStyle:'short'})
  root.innerHTML=`<span class="badge pending">DEVIS NON SOUMIS</span><h1>En attente du paiement</h1>
   <p>Aucun hash n’a encore été soumis. Ne paie pas un devis expiré ; retourne au paiement pour en créer un nouveau.</p>
   <div class="sheet"><div class="row"><b>Commande ${ref(d.id)}</b><time>${date(d.created_at)}</time><b>${amount(d.total_cents)}</b></div>
   <div class="line"><div><strong>${text(d.currency)} · ${text(d.payment_amount)}</strong><small>Réseau : ${text(d.currency==='ETH'?'Ethereum':d.currency==='BTC'?'Bitcoin':'Litecoin')}</small><small>Destination : ${text(d.destination)}</small><small>Expiration du devis : ${text(expiry)}</small></div></div></div>
   <a class="back" href="/paid">Retourner au paiement →</a>${back}`
  return
 }
 if(d.status==='pending'){
  const required=Number(d.confirmations_required)||0,confirmations=Number(d.confirmations)||0
  root.innerHTML=`<span class="badge pending">PAIEMENT À VÉRIFIER</span><h1>Commande reçue</h1>
   <p>Ton hash a été enregistré. Le Worker vérifie automatiquement la transaction sur la blockchain toutes les deux minutes. Cette page se met à jour automatiquement ; les fichiers seront débloqués après confirmation.</p>
   <div class="sheet"><div class="row"><b>Commande ${ref(d.id)}</b><time>${date(d.created_at)}</time><b>${amount(d.total_cents)}</b></div>
   <div class="line"><div><strong>${text(d.currency)} · ${text(d.payment_amount)}</strong><small>Confirmations : ${confirmations} / ${required}</small><small>Hash : ${text(d.transaction_id)}</small><small>${text(d.verification_error||'En attente des confirmations requises sur le réseau.')}</small></div></div></div>
   <p>Ne renvoie pas le paiement. Une transaction non confirmée expire après 24 heures ; si le délai est dépassé, contacte le support avec le hash.</p><a class="back" href="/commandes">Mes commandes →</a>${back}`
  scheduleReceiptPoll()
  return
 }
 if(d.status==='rejected'){
  root.innerHTML=`<span class="badge rejected">PAIEMENT NON CONFIRMÉ</span><h1>Vérification terminée</h1>
   <p>Le paiement n’a pas pu être confirmé. Ne renvoie pas d’argent avant d’avoir contacté le support.</p>
   <div class="sheet"><div class="row"><b>Commande ${ref(d.id)}</b><time>${date(d.created_at)}</time><b>${amount(d.total_cents)}</b></div><div class="line"><small>${text(d.verification_error||'Transaction rejetée par la vérification blockchain.')}</small></div></div>
   <a class="back" href="/commandes">Mes commandes →</a>${back}`
  return
 }
 if(d.status==='expired'){
  root.innerHTML=`<span class="badge rejected">VÉRIFICATION EXPIRÉE</span><h1>Contacte le support</h1>
   <p>Le paiement n’a pas pu être confirmé automatiquement dans le délai de 24 heures. Ne renvoie pas d’argent ; communique le hash de transaction au support pour une vérification.</p>
   <div class="sheet"><div class="row"><b>Commande ${ref(d.id)}</b><time>${date(d.created_at)}</time><b>${amount(d.total_cents)}</b></div><div class="line"><div><strong>${text(d.currency)} · ${text(d.payment_amount)}</strong><small>Hash : ${text(d.transaction_id||'Non soumis')}</small><small>${text(d.verification_error||'Vérification expirée.')}</small></div></div></div>
   <a class="back" href="/commandes">Mes commandes →</a>${back}`
  return
 }
 if(d.status==='paid'&&!d.files.length){
  root.innerHTML='<span class="badge">PAIEMENT CONFIRMÉ</span><h1>Fichiers indisponibles</h1><p>Le paiement est confirmé, mais aucun fichier n’est accessible pour cette commande. Contacte le support pour obtenir de l’aide.</p>'+back
  return
 }
 root.innerHTML=`<div class="seal"><svg viewBox="0 0 60 60" fill="none" stroke="white" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"><path d="M9 31L23 45L51 15"/></svg></div>
 <span class="badge">${d.status==='legacy'?'ARCHIVE · AUCUN DÉBIT':'PAIEMENT CONFIRMÉ'}</span>
 <h1>Mes fichiers</h1>
 <p>${d.files.length===1?'Ton fichier est prêt. Retrouve-le':'Tes fichiers sont prêts. Retrouve-les'} à tout moment dans <a href="/commandes">Mes commandes</a>.</p>
 <div class="sheet"><div class="row"><b>Commande ${ref(d.id)}</b><time>${date(d.created_at)}</time><b>${amount(d.total_cents)}</b></div>${d.files.map(f=>fileRow(f,d.id)).join('')}</div>${back}`

}
receipt().catch(()=>{root.innerHTML='<p>Chargement impossible. Réessayez depuis Mes commandes.</p>'+back})
window.addEventListener('pageshow',e=>{if(e.persisted)location.reload()})
