export const label=(products,i)=>products[i][0]+' · '+products[i][1]
export function blank(){return {lots:{},qty:{},limits:{},log:[]}}
export function batches(s,i,day){
 return Object.keys(s.lots).filter(k=>!(day&&s.blocked?.[k])&&s.lots[k].sku===i&&s.qty[k]>0&&s.lots[k].expiry>=day).sort((a,b)=>s.lots[a].expiry.localeCompare(s.lots[b].expiry)||a.localeCompare(b))
}
export function details(s,i,day,soon){
 const lots=batches(s,i,'')
 const free=lots.filter(k=>!s.blocked?.[k]),held=lots.reduce((n,k)=>n+(s.blocked?.[k]?s.qty[k]:0),0)
 const units=fn=>free.reduce((n,k)=>n+(fn(s.lots[k].expiry)?s.qty[k]:0),0)
 const available=units(x=>x>=day),limit=s.limits[i]??8
 return {lots,held,available,limit,low:available<=limit,soon:units(x=>x>=day&&x<=soon),expired:units(x=>x<day)}
}
function check(n){if(!Number.isSafeInteger(n)||n<1||n>99999)throw Error('Enter a positive whole number up to 99,999.')}
export function receive(s,id,lot,n){
 check(n)
 if(s.lots[id]&&['sku','expiry','code','cost','tax','expires'].some(f=>s.lots[id][f]!==lot[f]))throw Error('Batch details differ.')
 s.lots[id]={...lot};s.qty[id]=(s.qty[id]||0)+n
}
export function deduct(s,cart,day,products){
 const cuts={},ids=[]
 for(const [i,n] of Object.entries(cart)){
  check(n)
  let left=n
  for(const k of batches(s,+i,day)){
   const used=Math.min(left,s.qty[k]);cuts[k]=used;ids.push(k);left-=used
   if(!left)break
  }
  if(left)throw Error(label(products,+i)+' · '+(n-left)+' available, '+n+' requested. Check stock before taking payment.')
 }
 if(!ids.length||ids.length>24)throw Error('Use 1–24 batches per receipt. Split large baskets before taking payment.')
 for(const k of ids)s.qty[k]-=cuts[k]
 return {ids,cuts}
}
export function transfer(from,to,k,n,day){
 check(n)
 if(from.blocked?.[k])throw Error('This batch is on recall. It cannot be moved.')
 if(from===to||!from.lots[k]||from.lots[k].expiry<day||!(from.qty[k]>=n))throw Error('Select a different branch and a valid quantity from an unexpired batch.')
 receive(to,k,from.lots[k],n);from.qty[k]-=n
}
export function seedInventory(data,products,date){
 const names=Object.keys(data),map={}
 names.forEach((b,i)=>{
  const s=map[b]=blank(),demand=products.map(()=>0)
  for(const r of data[b].sales)for(const line of r.items){
   const j=products.findIndex(([name,w])=>line.includes('× '+name+' '+w+' —'))
   if(j>=0)demand[j]+=parseInt(line)
  }
  products.forEach((_,j)=>{
   if(!products[j][2])return
   const v=(i*37+j*17+43)%113, daily=Math.max(2,Math.ceil(demand[j]/7))
   const low=s.limits[j]=Math.max(4,Math.ceil(daily*1.5))
   const total=v<3?0:v<18?Math.max(1,low-v%4):daily*(3+v%4)+v%6
   const add=(name,n,offset)=>{if(n){const code='PC'+String(i+1).padStart(2,'0')+'-'+String(j+1).padStart(2,'0')+name;receive(s,code,{sku:j,code,expiry:date(-offset)},n)}}
   const older=Math.floor(total*0.28)
   add('A',older,v%9);add('B',total-older,10+v%21)
   if(v%31===0)add('X',1+v%3,-1)
  })
 })
 for(let i=0;i<names.length;i++){
  const a=names[i],b=names[(i+1)%names.length],src=map[a],dst=map[b]
  const k=Object.keys(src.lots).find(k=>k.endsWith('B')&&src.qty[k]>12&&src.lots[k].sku>=i%6)
  const n=3+i%5
  transfer(src,dst,k,n,date(0))
  const event={type:'Transfer',from:a,to:b,code:src.lots[k].code,sku:src.lots[k].sku,n,date:date(i%3),id:'DEMO-'+(i+1)}
  src.log.push(event);dst.log.push(event)
 }
 return map
}
// The oldest finished batch that can leave the record: sold out, expired and not on recall.
export const spent=(s,day)=>Object.keys(s.lots).filter(k=>!s.qty[k]&&s.lots[k].expiry<day&&!s.blocked?.[k]).sort((a,b)=>s.lots[a].expiry.localeCompare(s.lots[b].expiry))
export function adjust(s,k,n,way){
 check(n)
 if(!s.lots[k])throw Error('Batch not found.')
 const left=(s.qty[k]||0)+(way==='in'?n:-n)
 if(left<0)throw Error('Only '+(s.qty[k]||0)+' packs are left in this batch.')
 s.qty[k]=left
}
