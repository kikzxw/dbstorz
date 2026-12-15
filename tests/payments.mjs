import assert from 'node:assert/strict'
import {cryptoAmountUnits,inspectCryptoTransaction,quoteCryptoAmount} from '../payments.mjs'

assert.equal(quoteCryptoAmount(900,100000,'BTC'),'0.00009')
assert.equal(quoteCryptoAmount(900,2500,'ETH'),'0.0036')
assert.equal(quoteCryptoAmount(900,100,'LTC'),'0.09')
assert.equal(cryptoAmountUnits('0.00009','BTC'),9000n)
assert.throws(()=>cryptoAmountUnits('0.000000001','BTC'),/Montant crypto invalide/)

const hash='ab'.repeat(32)
const btcOrder={currency:'BTC',transaction_id:hash,destination:'btc-destination',payment_amount:'0.001'}
const btcResponse=async url=>{
 if(url.endsWith('/tx/'+hash))return Response.json({vout:[{scriptpubkey_address:'btc-destination',value:100000}],status:{confirmed:true,block_height:100}})
 if(url.endsWith('/blocks/tip/height'))return new Response('101')
 throw Error('Unexpected BTC request')
}
assert.deepEqual(await inspectCryptoTransaction(btcOrder,btcResponse),{found:true,valid:true,confirmations:2,required:2})

const underpaid=async url=>url.endsWith('/tx/'+hash)
 ?Response.json({vout:[{scriptpubkey_address:'btc-destination',value:99999}],status:{confirmed:true,block_height:100}})
 :new Response('101')
const invalid=await inspectCryptoTransaction(btcOrder,underpaid)
assert.equal(invalid.valid,false)
assert.equal(invalid.confirmations,0)

const pending=await inspectCryptoTransaction(btcOrder,async url=>url.endsWith('/tx/'+hash)
 ?Response.json({vout:[{scriptpubkey_address:'btc-destination',value:100000}],status:{confirmed:false}})
 :new Response('Unexpected request',{status:500}))
assert.deepEqual(pending,{found:true,valid:true,confirmations:0,required:2})

const ethHash='0x'+'cd'.repeat(32)
const ethOrder={currency:'ETH',transaction_id:ethHash,destination:'0x1234567890abcdef1234567890abcdef12345678',payment_amount:'0.0036'}
const ethResponse=async(_url,options)=>{
 const {method}=JSON.parse(options.body)
 const results={
  eth_getTransactionByHash:{to:ethOrder.destination,value:'0x'+(3600000000000000n).toString(16)},
  eth_getTransactionReceipt:{status:'0x1',blockNumber:'0x64'},
  eth_blockNumber:'0x6f'
 }
 return Response.json({jsonrpc:'2.0',id:1,result:results[method]})
}
assert.deepEqual(await inspectCryptoTransaction(ethOrder,ethResponse),{found:true,valid:true,confirmations:12,required:12})
console.log('OK · devis crypto, montants exacts et confirmations blockchain')
