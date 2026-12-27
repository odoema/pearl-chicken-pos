export const methods=['Cash','MTN MoMo','Airtel Money','Card']
export const sum=rows=>rows.reduce((s,r)=>s+r.total,0)
export const average=rows=>rows.length?Math.round(sum(rows)/rows.length):0
const fmt=new Intl.DateTimeFormat('sv-SE',{timeZone:'Africa/Kampala'})
export const eat=d=>fmt.format(d)
// Display only. Stored and exported dates stay ISO.
export const niceDate=(d,year=true)=>new Date(d+'T00:00:00Z').toLocaleDateString('en-GB',{day:'numeric',month:'short',timeZone:'UTC',...(year?{year:'numeric'}:{})})
export const nextDate=(date,n=1)=>new Date(Date.parse(date)+86400000*n).toISOString().slice(0,10)
export function itemsOf(r,products){
 if(r.what&&r.ids&&r.cuts){
  const n={}
  r.ids.forEach((k,j)=>{n[r.what[j]]=(n[r.what[j]]||0)+r.cuts[k]})
  return Object.entries(n).map(([i,q])=>({q,i:Number(i)}))
 }
 return r.items.map(text=>{
  const m=String(text).match(/^(\d+) × (.*?) — /)
  return {q:Number(m?.[1]||0),i:products.findIndex(([s,w])=>s+' '+w===m?.[2])}
 })
}
export function journal(rows){
 return rows.flatMap(r=>{
  const head=[eat(r.paidAt.toDate()),r.shop,r.id]
  return [[...head,r.method==='Cash'?'Till cash':r.method+' clearing',r.total,0],[...head,'Gross sales before tax split',0,r.total]]
 })
}
export function calculate(data,stock,products,f){
 const all=Object.keys(data),scope=f.branch?[f.branch,...(f.other?[f.other]:[])]:all
 const allowed=(b,i)=>i>=0&&(!f.product||String(i)===f.product)&&(!f.stock||stock[b][i][f.stock]>0)
 const open=b=>data[b].orders.filter(o=>['Received','Preparing','Ready'].includes(o.status)&&itemsOf(o,products).some(x=>allowed(b,x.i)))
 const waiting=Object.fromEntries(all.map(b=>[b,open(b)]))
 const candidates=scope.filter(b=>!f.pending||waiting[b].length)
 const rows=candidates.flatMap(b=>data[b].sales.filter(r=>{
  const day=eat(r.paidAt.toDate())
  if(day<f.from||day>f.to||(f.day&&day!==f.day)||(f.method&&r.method!==f.method)||r.total<f.minimum)return false
  const lines=itemsOf(r,products)
  return (!f.multi||lines.reduce((n,x)=>n+x.q,0)>1)&&lines.some(x=>allowed(b,x.i))
 }))
 const names=scope
 const byBranch=Object.fromEntries(names.map(b=>[b,rows.filter(r=>r.shop===b)]))
 const units=products.map(()=>0),days={}
 for(const r of rows){
  const d=eat(r.paidAt.toDate());days[d]=(days[d]||0)+r.total
  for(const {q,i} of itemsOf(r,products))if(i>=0)units[i]+=q
 }
 const related=!!(f.day||f.method||f.minimum||f.multi||f.from!==f.base||f.to!==f.today)
 const active=b=>candidates.includes(b)&&(!related||byBranch[b].length>0)
 const stocks=b=>active(b)?stock[b].filter(r=>allowed(b,r.i)):[]
 const pending=b=>active(b)?waiting[b].length:0
 return {rows,names,byBranch,units,days,stocks,pending}
}

