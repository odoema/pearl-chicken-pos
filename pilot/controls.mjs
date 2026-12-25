export function dayValue(day){
 const ms=Date.parse(day+'T00:00:00Z')
 if(!Number.isFinite(ms)||new Date(ms).toISOString().slice(0,10)!==day)throw Error('Invalid accounting date')
 return ms
}
export function requireOpen(day,closed,today){
 if(dayValue(day)>dayValue(today))throw Error('Future posting dates are blocked.')
 if(closed&&dayValue(day)<=dayValue(closed))throw Error('Period closed through '+closed+'. No entries can be posted for '+day+'.')
}
export function periodChange(before,after,reason,today){
 if(before===after||reason.trim().length<6||reason.length>180)throw Error('Change the cutoff and enter a reason of 6–180 characters.')
 if(after&&(dayValue(after)>dayValue(today)||after<'2000-01-01'))throw Error('Choose a valid cutoff through today.')
 return {before,after,reason:reason.trim(),date:today,type:after>before?'Close':'Reopen',until:after?dayValue(after):0}
}
export function proofParts(s,cuts,products){
 const ids=Object.keys(cuts),parts=[]
 if(!ids.length||ids.length>24)throw Error('Invalid batch count')
 for(let i=0;i<ids.length;i+=6){
  const piece={gross:0,cost:0,tax:0}
  for(const id of ids.slice(i,i+6)){
   const lot=s.lots[id],n=cuts[id],x=products[lot.sku][2]*n
   if(!Number.isSafeInteger(n)||n<=0||n>99)throw Error('Bad batch quantity')
   piece.gross+=x;piece.cost+=n*lot.cost
   if(lot.tax==='Standard')piece.tax+=Math.round(x*18/118)
  }
  parts.push(piece)
 }
 return parts
}
