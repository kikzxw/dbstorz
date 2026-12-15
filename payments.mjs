export const cryptoAddresses={
 BTC:'bc1q339hek3kwfhhhyxwv4vxsjr4wdz8evxguln8uq',
 ETH:'0xBE7cc7Fe260bb5d4bDE860ce19F6E082814ABd06',
 LTC:'ltc1quecff8jtfhllvgg495whz2wnemlyc36jjzur6p'
}

export const cryptoPrecision={BTC:8,ETH:18,LTC:8}
export const cryptoConfirmations={BTC:2,ETH:12,LTC:6}
export const cryptoQuoteTtl=30*60
export const cryptoOrderTtl=24*60*60
const coinIds={BTC:'bitcoin',ETH:'ethereum',LTC:'litecoin'}
const rateUrl='https://api.coingecko.com/api/v3/simple/price?ids=bitcoin%2Cethereum%2Clitecoin&vs_currencies=eur'
const rateCacheKey='rates/eur'
const freshRateMs=60_000
const staleRateMs=5*60_000

function formatUnits(units,precision){
 const raw=units.toString().padStart(precision+1,'0')
 const whole=raw.slice(0,-precision)
 const fraction=raw.slice(-precision).replace(/0+$/,'')
 return fraction?whole+'.'+fraction:whole
}

export function quoteCryptoAmount(totalCents,rate,currency){
 const precision=cryptoPrecision[currency],rateUnits=BigInt(Math.round(rate*1e8))
 if(!precision||!Number.isFinite(rate)||rate<=0||rateUnits<=0n)throw Error('Taux crypto invalide.')
 const numerator=BigInt(totalCents)*10n**BigInt(precision)*100_000_000n
 const denominator=rateUnits*100n
 return formatUnits((numerator+denominator-1n)/denominator,precision)
}

export function cryptoAmountUnits(amount,currency){
 const precision=cryptoPrecision[currency]
 if(!precision||typeof amount!=='string')throw Error('Montant crypto invalide.')
 const match=amount.match(/^(\d+)(?:\.(\d+))?$/)
 if(!match||(match[2]?.length||0)>precision)throw Error('Montant crypto invalide.')
 return BigInt(match[1])*10n**BigInt(precision)+BigInt((match[2]||'').padEnd(precision,'0')||'0')
}

export async function getEurRate(env,currency,fetcher=fetch){
 const cached=await env.MEDIA.get(rateCacheKey,'json')
 const now=Date.now()
 const cachedRate=Number(cached?.prices?.[coinIds[currency]]?.eur)
 if(Number.isFinite(cachedRate)&&cachedRate>0&&now-cached.fetchedAt<=freshRateMs)return {rate:cachedRate,stale:false}
 try{
  const response=await fetcher(rateUrl,{headers:{Accept:'application/json'},signal:AbortSignal.timeout(8000)})
  if(!response.ok)throw Error('Taux crypto indisponible.')
  const prices=await response.json()
  for(const id of Object.values(coinIds))if(!Number.isFinite(Number(prices?.[id]?.eur))||Number(prices[id].eur)<=0)throw Error('Taux crypto incomplet.')
  await env.MEDIA.put(rateCacheKey,JSON.stringify({fetchedAt:now,prices}),{expirationTtl:staleRateMs/1000})
  return {rate:Number(prices[coinIds[currency]].eur),stale:false}
 }catch(error){
  if(Number.isFinite(cachedRate)&&cachedRate>0&&now-cached.fetchedAt<=staleRateMs)return {rate:cachedRate,stale:true}
  throw error
 }
}

async function responseJson(response){
 if(response.status===404)return null
 if(!response.ok)throw Error('Explorateur blockchain indisponible.')
 return response.json()
}

export async function inspectCryptoTransaction(order,fetcher=fetch){
 const {currency,transaction_id:transactionId,destination,payment_amount:paymentAmount}=order
 const required=cryptoConfirmations[currency]
 const due=cryptoAmountUnits(paymentAmount,currency)
 if(currency==='ETH'){
  const rpc=async(method,params)=>{
   const response=await fetcher('https://ethereum-rpc.publicnode.com',{
    method:'POST',
    headers:{'Content-Type':'application/json'},
    body:JSON.stringify({jsonrpc:'2.0',id:1,method,params}),
    signal:AbortSignal.timeout(8000)
   })
   if(!response.ok)throw Error('Explorateur Ethereum indisponible.')
   const result=await response.json()
   if(result.error)throw Error('Explorateur Ethereum indisponible.')
   return result.result
  }
  const transaction=await rpc('eth_getTransactionByHash',[transactionId])
  if(!transaction)return {found:false,confirmations:0,required}
  if(!transaction.to||transaction.to.toLowerCase()!==destination.toLowerCase())return {found:true,valid:false,confirmations:0,required,reason:'La transaction ne cible pas l’adresse de réception.'}
  if(BigInt(transaction.value||'0x0')<due)return {found:true,valid:false,confirmations:0,required,reason:'Le montant reçu est inférieur au montant demandé.'}
  const receipt=await rpc('eth_getTransactionReceipt',[transactionId])
  if(!receipt)return {found:true,valid:true,confirmations:0,required}
  if(receipt.status==='0x0')return {found:true,valid:false,confirmations:0,required,reason:'La transaction Ethereum a échoué.'}
  const latest=await rpc('eth_blockNumber',[])
  const confirmations=Number(BigInt(latest)-BigInt(receipt.blockNumber)+1n)
  return {found:true,valid:true,confirmations:Math.max(0,confirmations),required}
 }
 const base=currency==='BTC'?'https://mempool.space/api':'https://litecoinspace.org/api'
 const txResponse=await fetcher(base+'/tx/'+encodeURIComponent(transactionId),{signal:AbortSignal.timeout(8000)})
 const transaction=await responseJson(txResponse)
 if(!transaction)return {found:false,confirmations:0,required}
 if(!Array.isArray(transaction.vout))throw Error('Réponse blockchain invalide.')
 const received=transaction.vout.reduce((sum,output)=>output.scriptpubkey_address===destination?sum+BigInt(output.value):sum,0n)
 if(received<due)return {found:true,valid:false,confirmations:0,required,reason:'Le montant reçu est inférieur au montant demandé.'}
 let confirmations=0
 if(transaction.status?.confirmed){
  const tipResponse=await fetcher(base+'/blocks/tip/height',{signal:AbortSignal.timeout(8000)})
  if(!tipResponse.ok)throw Error('Explorateur blockchain indisponible.')
  const tipText=await tipResponse.text()
  const tip=Number(tipText),height=Number(transaction.status.block_height)
  if(!Number.isSafeInteger(tip)||!Number.isSafeInteger(height)||height<0)throw Error('Réponse blockchain invalide.')
  confirmations=Math.max(0,tip-height+1)
 }
 return {found:true,valid:true,confirmations,required}
}
