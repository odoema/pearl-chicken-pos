import {eat,itemsOf} from './analytics.mjs'
export const coa={
 1000:'Till cash',1010:'Bank',1020:'MTN MoMo clearing',1030:'Airtel Money clearing',1040:'Card clearing',1100:'Trade receivables',1200:'Inventory',1300:'Input VAT',1400:'Prepayments',1500:'Equipment',1590:'Accumulated depreciation',2000:'Trade payables',2100:'Output VAT',2200:'Accrued expenses',2300:'Borrowings',3000:'Capital',3100:'Opening equity',3200:'Interbranch clearing',4000:'Sales',4100:'Sales returns',5000:'Cost of sales',5100:'Stock losses',6000:'Rent',6010:'Wages',6020:'Utilities',6030:'Transport',6040:'Packaging',6050:'Payment fees',6060:'Depreciation',6070:'Other expenses'
}
export const wallets={Cash:1000,Bank:1010,'MTN MoMo':1020,'Airtel Money':1030,Card:1040}
export const plus=(a,fn)=>a.reduce((n,x)=>n+fn(x),0)
export const vat=n=>Math.round(n*18/118)
export const priceCost=(p,i)=>Math.round(p[i][2]*(0.65+i%5*.023)/50)*50
export const stockValue=s=>plus(Object.keys(s.qty),k=>s.qty[k]*(s.lots[k].cost||0))
export function saleCost(s,cuts,products){
 let cost=0,tax=0,gross=0
 const codes=new Set()
 for(const [k,n] of Object.entries(cuts)){
  const l=s.lots[k],amount=products[l.sku][2]*n
  if(!Number.isSafeInteger(l.cost)||l.cost<=0||!['Standard','Exempt','Zero','Outside'].includes(l.tax))throw Error('Missing batch cost or tax classification')
  codes.add(l.tax);gross+=amount;cost+=n*l.cost
  if(l.tax==='Standard')tax+=vat(amount)
 }
 return {cost,tax,treatment:[...codes].join(' + '),gross}
}
export function saleEvent(r){
 return {id:r.id,pay:r.paymentRef||'',b:r.shop,date:eat(r.paidAt.toDate()),type:'Sale',amount:r.total,cost:r.cost,vat:r.tax||0,account:wallets[r.method],memo:r.method,items:r.items,treatment:r.treatment||'Review'}
}
export function movement(e){
 if(e.type==='Threshold')return null
 return {id:e.id,b:e.from,to:e.to,date:e.date,type:e.type,amount:e.n*e.cost,vat:e.input||0,party:e.supplier||'',memo:e.code+' × '+e.n,ref:e.bill||'',due:e.due||'',account:e.pay||2000}
}
export function post(e){
 const lines=[]
 const line=(a,v,b=e.b)=>{
  if(!coa[a]||!Number.isSafeInteger(v)||!b)throw Error('Invalid journal '+e.id)
  if(v)lines.push({a:+a,v,b,date:e.date,id:e.id,memo:e.memo||'',type:e.type,party:e.party||'',pay:e.pay||''})
 }
 if(e.type==='Sales summary'){
  for(const [a,v] of Object.entries(e.sums))line(a,v)
  if(plus(lines,l=>l.v)!==0)throw Error('Journal imbalance')
  return lines
 }
 const x=e.amount,t=e.vat||0
 if(!Number.isSafeInteger(x)||x<=0||!Number.isSafeInteger(t)||t<0||t>x)throw Error('Invalid value '+e.id)
 switch(e.type){
 case 'Sale':line(e.account,x);line(4000,t-x);line(2100,-t);line(5000,e.cost);line(1200,-e.cost);break
 case 'Credit note':line(4100,x-t);line(2100,t);line(e.account,-x);break
 case 'Received':line(1200,x);line(1300,t);line(e.account||2000,-x-t);break
 case 'Transfer':line(3200,x);line(1200,-x);line(1200,x,e.to);line(3200,-x,e.to);break
 case 'Count gain':line(1200,x);line(5100,-x);break
 case 'Write-off':line(5100,x);line(1200,-x);break
 case 'Supplier payment':line(2000,x);line(e.account,-x);break
 case 'Expense':line(e.debit,x-t);line(1300,t);line(e.account,-x);break
 case 'Settlement':line(1010,x-(e.fee||0));line(6050,e.fee||0);line(e.account,-x);break
 case 'Opening':case 'Journal':line(e.debit,x);line(e.account,-x);break
 default:throw Error('Unknown event')
 }
 if(!lines.length||plus(lines,l=>l.v)!==0)throw Error('Journal imbalance')
 return lines
}
export function statements(events,branches,from,to){
 const opening={},turn={},end={},ledger=[],docs=[]
 for(const a of Object.keys(coa)){opening[a]=0;end[a]=0;turn[a]={dr:0,cr:0}}
 for(const e of events){
  if(e.date>to||(!branches.includes(e.b)&&!branches.includes(e.to)))continue
  const entries=post(e).filter(l=>branches.includes(l.b))
  if(e.date>=from)docs.push(e)
  for(const l of entries){
   end[l.a]+=l.v
   if(l.date<from){opening[l.a]+=l.v;continue}
   ledger.push(l);turn[l.a][l.v>0?'dr':'cr']+=Math.abs(l.v)
  }
 }
 ledger.sort((a,b)=>a.date.localeCompare(b.date))
 const range=(lo,hi,bal)=>plus(Object.keys(coa).filter(a=>+a>=lo&&+a<hi),a=>bal[a])
 const net=a=>turn[a].dr-turn[a].cr
 const revenue=-net(4000)-net(4100),gross=revenue-net(5000)
 const assets=range(1000,2000,end),liabilities=-range(2000,3000,end),capital=-range(3000,4000,end)
 const retained=-range(4000,7000,opening),profit=-range(4000,7000,end)-retained
 const dr=plus(Object.values(end),x=>Math.max(0,x)),cr=plus(Object.values(end),x=>Math.max(0,-x))
 const cash=bal=>range(1000,1020,bal)
 const openingCash=cash(opening),closingCash=cash(end)
 const flows={Operations:0,Investing:0,Financing:0}
 for(const e of docs){
  const cashMove=plus(post(e).filter(l=>branches.includes(l.b)&&l.a<1020),l=>l.v)
  const ac=[e.debit,e.account]
  const category=ac.includes(1500)?'Investing':ac.some(a=>[2300,3000,3100].includes(a))?'Financing':'Operations'
  flows[category]+=cashMove
 }
 if(dr!==cr||assets!==liabilities+capital+retained+profit||openingCash+plus(Object.values(flows),x=>x)!==closingCash)throw Error('Financial control failed')
 return {opening,turn,end,ledger,docs,net,revenue,gross,assets,liabilities,capital,retained,profit,dr,cr,openingCash,closingCash,flows}
}
export function demoBooks(data,inv,products,d){
 const events=[],seen=new Set()
 for(const [b,s] of Object.entries(inv)){
  for(const lot of Object.values(s.lots)){lot.cost=priceCost(products,lot.sku);lot.tax='Exempt'}
  for(const r of data[b].sales){
   r.cost=plus(itemsOf(r,products),x=>x.q*priceCost(products,x.i))
   r.tax=0;r.treatment='Exempt'
  }
  for(const m of s.log)if(!seen.has(m.id)){seen.add(m.id);m.cost=priceCost(products,m.sku);events.push(movement(m))}
 }
 for(const [j,b] of Object.keys(data).entries()){
  const rows=data[b].sales
  const add=(type,day,amount,extra)=>events.push({id:'SIM-'+(j+1)+'-'+events.length,b,date:d(day),type,amount,...extra})
  const party=['Lakeview Poultry (demo)','Green Valley Foods (demo)','Sunrise Farms (demo)'][j%3]
  const netTransfers=plus(events.filter(e=>e.type==='Transfer'),e=>e.to===b?e.amount:e.b===b?-e.amount:0)
  const loss=priceCost(products,2)*(j%3+1)
  const purchases=Math.floor(plus(rows,r=>r.cost)*.84/1000)*1000
  const start=stockValue(inv[b])+plus(rows,r=>r.cost)-netTransfers+loss-purchases
  add('Opening',7,start,{debit:1200,account:3100,memo:'Opening stock at cost'})
  add('Opening',7,250000,{debit:1000,account:3100,memo:'Till float'})
  add('Opening',7,3500000,{debit:1010,account:3000,memo:'Bank funding'})
  add('Opening',7,5400000,{debit:1500,account:3100,memo:'Freezers and fittings'})
  const ref='GRN-'+(100+j)
  add('Received',6,purchases,{party,ref,account:2000,memo:'Poultry replenishment',due:d(-7)})
  add('Supplier payment',1,Math.floor(purchases*.58),{account:1010,party,ref,memo:'Part settlement'})
  add('Write-off',2,loss,{memo:'Damaged packs'})
  for(const [debit,x] of [[6000,240000],[6010,515000],[6020,145000],[6030,86000],[6040,49000]])add('Expense',3,x+j*1200,{debit,account:1010,memo:coa[debit]})
  add('Journal',0,25000,{debit:6060,account:1590,memo:'Weekly depreciation'})
  for(const [m,a] of Object.entries(wallets)){
   if(a===1010)continue
   const x=plus(rows.filter(r=>r.method===m&&r.day>0),r=>r.total)
   if(x)add('Settlement',1,x,{account:a,fee:a===1000?0:Math.round(x*.005),memo:m+' deposit'})
  }
  const r=rows.find(x=>x.method==='Cash'&&!x.day)
  if(r)add('Credit note',0,1000,{account:1000,memo:'Price allowance',ref:r.id,vat:0})
 }
 return events
}

// Sales balances by shop up to and including a date. Kept when a period closes.
export function salesUntil(events,until){
 const sums={}
 for(const e of events){
  if(!['Sale','Sales summary'].includes(e.type)||e.date>until)continue
  const s=sums[e.b]??={}
  for(const l of post(e))s[l.a]=(s[l.a]||0)+l.v
 }
 return sums
}
export const summaryEvents=(sums,date,id)=>Object.entries(sums).map(([b,s])=>({id:'SUM-'+id+'-'+b,b,date,type:'Sales summary',amount:0,memo:'Earlier sales',sums:s}))
// Closes that still stand after any reopening, oldest first.
export function standing(history){
 const out=[]
 for(const h of history){
  if(h.type==='Close')out.push(h)
  else for(let i=out.length-1;i>=0;i--)if(out[i].after>h.after)out.splice(i,1)
 }
 return out
}
// One balanced document per shop and day, ready for a general journal import.
// Business Central document numbers hold 20 characters, so long names get a short check code.
export function docNo(date,b){
 const n=b.replace(/[^A-Za-z0-9]/g,'').toUpperCase()
 let h=7
 for(const c of b)h=(h*31+c.charCodeAt(0))%46656
 return 'PC-'+date.replaceAll('-','')+'-'+(n.length<=8&&n.length===b.length?n:n.slice(0,5)+h.toString(36).toUpperCase().padStart(3,'0'))
}
export function dailyJournal(events,branches,from,to,map={}){
 const days={}
 for(const e of events){
  if(e.date<from||e.date>to)continue
  for(const l of post(e)){
   if(!branches.includes(l.b))continue
   const d=days[l.date+'|'+l.b]??={}
   d[l.a]=(d[l.a]||0)+l.v
  }
 }
 return Object.keys(days).sort().flatMap(k=>{
  const [date,b]=k.split('|'),no=docNo(date,b)
  return Object.entries(days[k]).filter(x=>x[1]).map(([a,v])=>[date,no,map[a]||'',a,coa[a],b,'Pearl Chicken '+b,Math.max(v,0),Math.max(-v,0)])
 })
}
