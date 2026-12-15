const wallets={
 BTC:{name:'Bitcoin',network:'Bitcoin',address:'bc1q339hek3kwfhhhyxwv4vxsjr4wdz8evxguln8uq'},
 ETH:{name:'Ethereum',network:'Ethereum (mainnet)',address:'0xBE7cc7Fe260bb5d4bDE860ce19F6E082814ABd06'},
 LTC:{name:'Litecoin',network:'Litecoin',address:'ltc1quecff8jtfhllvgg495whz2wnemlyc36jjzur6p'}
}
const checkout=document.getElementById('checkout')
const escapeHtml=value=>String(value).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const money=value=>value.toLocaleString('fr-FR',{style:'currency',currency:'EUR'})
let selected='BTC'

function showError(message){
 checkout.innerHTML='<p role="alert">'+escapeHtml(message)+'</p><a class="back" href="/shop">Retour à la boutique</a>'
}

function showWallet(){
 const wallet=wallets[selected]
 checkout.querySelectorAll('[data-currency]').forEach(button=>{
  button.setAttribute('aria-pressed',String(button.dataset.currency===selected))
 })
 checkout.querySelector('#network').textContent=wallet.network
 checkout.querySelector('#address').textContent=wallet.address
 checkout.querySelector('#copyStatus').textContent=''
}

async function loadCheckout(){
 try{
  const [catalogResponse,memberResponse]=await Promise.all([
   fetch('/api',{cache:'no-store'}),
   fetch('/member/me',{cache:'no-store'})
  ])
  if(!catalogResponse.ok)throw Error('Impossible de charger le catalogue.')
  if(!memberResponse.ok)throw Error('Impossible de vérifier la session.')
  const catalog=await catalogResponse.json()
  const member=await memberResponse.json()
  if(!member.username){
   showError('Connecte-toi pour accéder à ton panier.')
   checkout.insertAdjacentHTML('beforeend','<p><a class="back" href="/shop#connexion">Se connecter</a></p>')
   return
  }
  const items=Array.isArray(catalog.data)?catalog.data:[]
  const products=Object.fromEntries(items.map(item=>[String(item.id),item]))
  const lines=(member.cart||[]).map(key=>{
   const [id,format]=key.split(':')
   const product=products[id]
   if(!product||!Object.hasOwn(product.formats,format))return null
   return {name:product.name,format,price:product.price}
  }).filter(Boolean)
  if(!lines.length){
   showError('Ton panier est vide. Ajoute un produit avant de payer.')
   return
  }
  const total=lines.reduce((sum,line)=>sum+Math.round(line.price*100),0)/100
  checkout.innerHTML=`
   <div class="order">
    <h2>Récapitulatif</h2>
    ${lines.map(line=>`<div class="line"><span>${escapeHtml(line.name)}<small>${escapeHtml(line.format)}</small></span><b>${money(line.price)}</b></div>`).join('')}
    <div class="total"><span>Total à régler</span><strong>${money(total)}</strong></div>
    <a class="back" href="/shop">Modifier mon panier</a>
   </div>
   <div class="payment">
    <h2>Choisir une cryptomonnaie</h2>
    <div class="choices" role="group" aria-label="Cryptomonnaie">
     ${Object.entries(wallets).map(([currency,wallet])=>`<button type="button" data-currency="${currency}" aria-pressed="false">${currency}<small>${wallet.name}</small></button>`).join('')}
    </div>
    <p>Réseau de transfert : <strong id="network"></strong></p>
    <label for="address">Adresse de réception</label>
    <div class="address-row"><code id="address"></code><button type="button" id="copy">Copier</button></div>
    <p class="notice">Le total est indiqué en euros. Calcule son équivalent en cryptomonnaie dans ton portefeuille avant le transfert et vérifie le réseau ainsi que les frais. Le transfert et la livraison doivent être vérifiés manuellement ; cette page ne confirme pas automatiquement un paiement.</p>
    <div id="copyStatus" role="status" aria-live="polite"></div>
   </div>`
  checkout.querySelectorAll('[data-currency]').forEach(button=>button.onclick=()=>{
   selected=button.dataset.currency
   showWallet()
  })
  checkout.querySelector('#copy').onclick=async()=>{
   try{
    await navigator.clipboard.writeText(wallets[selected].address)
    checkout.querySelector('#copyStatus').textContent='Adresse copiée.'
   }catch{
    checkout.querySelector('#copyStatus').textContent='Copie impossible. Sélectionne et copie l’adresse affichée.'
   }
  }
  showWallet()
 }catch(error){
  showError(error instanceof Error?error.message:'Le paiement n’a pas pu être chargé.')
 }
}

loadCheckout()
