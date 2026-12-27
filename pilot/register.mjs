// All register records are additive. Never mutate settled receipts.
export const networks=['MTN MoMo','Airtel Money']
export function codeOf(value){
 const code=value.trim().toUpperCase()
 if(!/^[A-Z0-9-]{5,40}$/.test(code))throw Error('Use 5–40 letters, digits or hyphens.')
 return code
}
export function skuOf(value,map,products){
 const key=codeOf(value),i=/^PC[0-9]{3}$/.test(key)?Number(key.slice(2))-1:map[key]
 if(!Number.isInteger(i)||!products[i])throw Error('Unknown barcode. Ask a manager to map it.')
 return i
}
export function shiftSale(s,r){
 if(!s||s.closed||r.shift!==s.id)throw Error('Open or resume the correct shift first.')
 return {...s,cash:s.cash+(r.method==='Cash'?r.total:0),count:s.count+1,last:r.id}
}
export function saleKey(r){return (r.method===networks[0]?'mtn-':'airtel-')+codeOf(r.paymentRef)}
export function register(store){
 const {ref,serverTimestamp:now}=store
 const current=(b,u)=>ref('branches',b,'registers',u)
 const history=(b,id)=>ref('branches',b,'shifts',id)
 async function writeSale(tx,b,u,r){
  const k=current(b,u),s=(await tx.get(k)).data()
  const next=shiftSale(s,r)
  if(networks.includes(r.method)){
   const key=ref('paymentRefs',saleKey(r))
   // create-only rules enforce uniqueness across branches without exposing references.
   tx.set(key,{b,id:r.id,uid:u,created:now()})
  }
  tx.set(k,{...next,updated:now()})
 }
 async function open(tx,b,u,id,float){
  const k=current(b,u)
  if((await tx.get(k)).exists())throw Error('This shift is already open. Resume it.')
  const s={id,uid:u,float,count:0,cash:0,last:'',opened:now()}
  tx.set(k,s)
  return s
 }
 async function close(tx,b,u,id,counted,count){
  const k=current(b,u),s=(await tx.get(k)).data()
  if(!s||s.id!==id||s.count!==count)throw Error('Shift changed. Refresh and recount.')
  const end={...s,counted,variance:counted-s.float-s.cash+(s.paid||0),closed:now()}
  tx.set(history(b,id),end);tx.delete(k)
  return end
 }
 async function payout(tx,b,u,p){
  const k=current(b,u),s=(await tx.get(k)).data()
  if(!s||s.id!==p.shift)throw Error('Shift changed. Reopen this screen.')
  const paid=(s.paid||0)+p.amount
  if(paid>s.float+s.cash)throw Error('There is not that much cash in the drawer.')
  tx.set(ref('branches',b,'payouts',p.id),{...p,uid:u,created:now()})
  tx.set(k,{...s,paid,payout:p.id,updated:now()})
  return {...s,paid}
 }
 return {current,history,open,close,writeSale,payout}
}
export function earn(previous,receipt){
 return {points:(previous?.points||0)+1,last:receipt}
}
export const pulse=()=>new Uint8Array([27,112,0,25,250])
