const currencies={
 BTC:{name:'Bitcoin',network:'Bitcoin',precision:8,confirmations:2,explorer:'https://mempool.space/tx/'},
 ETH:{name:'Ethereum',network:'Ethereum mainnet · ETH natif',precision:18,confirmations:12,explorer:'https://etherscan.io/tx/'},
 LTC:{name:'Litecoin',network:'Litecoin',precision:8,confirmations:6,explorer:'https://litecoinspace.org/tx/'}
}
const cryptoPaymentDetails=__CRYPTO_PAYMENT_DETAILS__
const checkout=document.getElementById('checkout')
const escapeHtml=value=>String(value).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const money=value=>value.toLocaleString('fr-FR',{style:'currency',currency:'EUR'})
let cartKeys=[],totalCents=0,selected='',quote=null,quoteStale=false,quoteTimer=0,quoteRequest=0

function showError(message,login=false){
 checkout.innerHTML='<p role="alert">'+escapeHtml(message)+'</p><a class="back" href="/shop">'+(login?'Se connecter dans la boutique':'Retour à la boutique')+'</a>'
}

async function requestQuote(currency){
 selected=currency
 const request=++quoteRequest
 quote=null
 quoteStale=false
 if(quoteTimer)clearInterval(quoteTimer)
 const details=checkout.querySelector('#quoteDetails')
 const form=checkout.querySelector('#paymentForm')
 const renew=checkout.querySelector('#renewQuote')
 const status=checkout.querySelector('#quoteStatus')
 details.hidden=false
 form.hidden=true
 renew.hidden=true
 status.textContent='Calcul du montant exact…'
 checkout.querySelectorAll('[data-currency]').forEach(button=>{
  button.setAttribute('aria-pressed',String(button.dataset.currency===currency))
 })
 try{
  const response=await fetch('/member/quote',{
   method:'POST',
   headers:{'Content-Type':'application/json','X-Store':'member'},
   body:JSON.stringify({currency,items:cartKeys,totalCents})
  })
  const result=await response.json()
  if(request!==quoteRequest)return
  if(!response.ok)throw Error(result.message||'Impossible de calculer le devis.')
  if(result.destination!==cryptoPaymentDetails[currency].address)throw Error('Adresse de réception invalide. Contacte le support.')
  quote=result
  quoteStale=Boolean(result.stale_rate)
  const network=currencies[currency]
  checkout.querySelector('#network').textContent=network.network
  checkout.querySelector('#amountDue').textContent=result.payment_amount+' '+currency
  checkout.querySelector('#rate').textContent='1 '+currency+' = '+Number(result.rate_eur).toLocaleString('fr-FR',{maximumFractionDigits:8})+' €'
  checkout.querySelector('#confirmationInfo').textContent='Déblocage après '+network.confirmations+' confirmations réseau.'
  const transaction=checkout.querySelector('#transactionId')
  transaction.minLength=currency==='ETH'?66:64
  transaction.maxLength=currency==='ETH'?66:64
  transaction.placeholder=currency==='ETH'?'0x suivi de 64 caractères hexadécimaux':'64 caractères hexadécimaux'
  status.textContent=''
  form.hidden=false
  renew.hidden=false
  updateCountdown()
  quoteTimer=setInterval(updateCountdown,1000)
 }catch(error){
  if(request!==quoteRequest)return
  status.textContent=error instanceof Error?error.message:'Le devis est indisponible. Réessaie.'
  renew.hidden=false
 }
}

function updateCountdown(){
 if(!quote)return
 const seconds=quote.quote_expires_at-Math.floor(Date.now()/1000)
 const status=checkout.querySelector('#quoteStatus')
 const staleRateNotice=quoteStale?'Taux de secours récent ; vérifie le montant avant d’envoyer. ':''
 if(seconds>0){
  status.textContent=staleRateNotice+'Devis valable '+Math.floor(seconds/60)+' min '+String(seconds%60).padStart(2,'0')+' s. Envoie exactement le montant affiché.'
 }else{
  status.textContent=staleRateNotice+'Devis expiré. Si tu as déjà envoyé le montant affiché, soumets le hash ; sinon renouvelle le devis avant de payer.'
 }
}

async function submitPayment(event){
 event.preventDefault()
 const form=event.currentTarget
 const button=form.querySelector('[type=submit]')
 const error=checkout.querySelector('#paymentError')
 error.textContent=''
 if(!quote){error.textContent='Calcule d’abord un devis.';return}
 button.disabled=true
 button.textContent='Envoi de la commande…'
 try{
  const response=await fetch('/member/checkout',{
   method:'POST',
   headers:{'Content-Type':'application/json','X-Store':'member'},
   body:JSON.stringify({quoteId:quote.id,transactionId:checkout.querySelector('#transactionId').value.trim()})
  })
  const result=await response.json()
  if(!response.ok)throw Error(result.message||'La commande n’a pas pu être envoyée.')
  if(!result.id)throw Error('Réponse de commande invalide. Recharge la page avant de réessayer.')
  location.assign('/merci?order='+encodeURIComponent(result.id))
 }catch(reason){
  error.textContent=reason instanceof Error?reason.message:'Une erreur est survenue. Vérifie ta connexion et réessaie.'
  button.disabled=false
  button.textContent='Envoyer le hash et suivre le paiement'
 }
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
   showError('Connecte-toi pour accéder à ton panier.',true)
   checkout.insertAdjacentHTML('beforeend','<p><a class="back" href="/shop#connexion">Se connecter</a></p>')
   return
  }
  cartKeys=Array.isArray(member.cart)?member.cart:[]
  if(!cartKeys.length){
   showError('Ton panier est vide. Ajoute un produit avant de payer.')
   return
  }
  const products=Object.fromEntries((Array.isArray(catalog.data)?catalog.data:[]).map(item=>[String(item.id),item]))
  const lines=cartKeys.map(key=>{
   const [id,format]=key.split(':')
   const product=products[id]
   if(!product||!Object.hasOwn(product.formats,format))return null
   const cents=Math.round(product.price*100)
   return Number.isSafeInteger(cents)&&cents>=0?{name:product.name,format,cents}:null
  })
  if(lines.some(line=>!line)){
   showError('Un produit de ton panier n’est plus disponible. Retourne à la boutique pour le retirer.')
   return
  }
  totalCents=lines.reduce((sum,line)=>sum+line.cents,0)
  if(!Number.isSafeInteger(totalCents)||totalCents<1){
   showError('Le total du panier ne permet pas un paiement crypto. Contacte le support.')
   return
  }
  checkout.innerHTML=`
   <div class="order">
    <h2>Récapitulatif</h2>
    ${lines.map(line=>`<div class="line"><span>${escapeHtml(line.name)}<small>${escapeHtml(line.format)}</small></span><b>${money(line.cents/100)}</b></div>`).join('')}
    <div class="total"><span>Total à régler</span><strong>${money(totalCents/100)}</strong></div>
    <a class="back" href="/shop">Modifier mon panier</a>
   </div>
   <div class="payment">
    <h2>1. Choisis ton réseau</h2>
    <div class="choices" role="group" aria-label="Cryptomonnaie">
     ${Object.entries(currencies).map(([currency,coin])=>`<button type="button" data-currency="${currency}" aria-pressed="false">${currency}<small>${coin.name}</small></button>`).join('')}
    </div>
    <div class="currency-addresses" aria-label="Adresses et QR codes de paiement">
     ${Object.entries(currencies).map(([currency,coin])=>{
      const payment=cryptoPaymentDetails[currency]
      return `<article class="currency-card">
       <h3>${currency} · ${coin.name}</h3>
       <p>${coin.network}</p>
       <img src="${payment.qr}" alt="QR code de l'adresse ${coin.name}" width="180" height="180">
       <div class="address-row"><code>${escapeHtml(payment.address)}</code><button type="button" data-copy-currency="${currency}">Copier</button></div>
       <div class="copy-status" id="copyStatus-${currency}" role="status" aria-live="polite"></div>
      </article>`
     }).join('')}
    </div>
    <div id="quoteDetails" hidden>
     <p>Réseau exact : <strong id="network"></strong></p>
     <p class="amount-due">2. Montant exact à envoyer <strong id="amountDue"></strong></p>
     <p id="rate"></p><p id="confirmationInfo"></p>
     <p id="quoteStatus" role="status" aria-live="polite"></p>
     <button id="renewQuote" type="button" hidden>Renouveler le devis</button>
     <form id="paymentForm" hidden>
      <label for="transactionId">3. Hash de transaction</label>
      <input id="transactionId" name="transactionId" type="text" inputmode="text" autocomplete="off" autocapitalize="off" spellcheck="false" maxlength="64" required>
      <p class="notice">Après l’envoi, soumets le hash immédiatement. La vérification se fait automatiquement sur la blockchain ; aucun fichier n’est livré avant le nombre de confirmations requis.</p>
      <p id="paymentError" role="alert" aria-live="assertive"></p>
      <button class="submit" type="submit">Envoyer le hash et suivre le paiement</button>
     </form>
    </div>
   </div>`
  checkout.querySelectorAll('[data-currency]').forEach(button=>button.onclick=()=>requestQuote(button.dataset.currency))
  checkout.querySelectorAll('[data-copy-currency]').forEach(button=>button.onclick=async()=>{
   const currency=button.dataset.copyCurrency
   const status=checkout.querySelector('#copyStatus-'+currency)
   try{
    await navigator.clipboard.writeText(cryptoPaymentDetails[currency].address)
    status.textContent='Adresse copiée.'
   }catch{
    status.textContent='Copie impossible. Sélectionne et copie l’adresse affichée.'
   }
  })
  checkout.querySelector('#renewQuote').onclick=()=>requestQuote(selected)
  checkout.querySelector('#paymentForm').onsubmit=submitPayment
 }catch(error){
  showError(error instanceof Error?error.message:'Le paiement n’a pas pu être chargé.')
 }
}

loadCheckout()
