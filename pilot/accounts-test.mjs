import {statements,demoBooks,post,saleEvent,saleCost,stockValue,plus,vat} from './accounts.mjs'
import {seedInventory} from './inventory.mjs'
import fs from 'node:fs'
import vm from 'node:vm'
import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
const {data,products}=vm.runInNewContext(fs.readFileSync('seed.cjs','utf8').split('if(process.argv')[0]+';({data,products})',{require:createRequire(import.meta.url),console})
const date=i=>new Date(Date.UTC(2026,11,24-i)).toISOString().slice(0,10)
const names=Object.keys(data),stock=seedInventory(data,products,date)
const events=demoBooks(data,stock,products,date)
for(const b of names)for(const r of data[b].sales){r.paidAt={toDate:()=>new Date(date(r.day)+'T10:00:00Z')};events.push(saleEvent(r))}
for(const b of names){
 const f=statements(events,[b],date(6),date(0))
 assert.equal(f.end[1200],stockValue(stock[b]))
 assert.equal(f.profit,f.gross-f.net(5100)-plus([6000,6010,6020,6030,6040,6050,6060,6070],f.net))
 for(let i=0;i<7;i++)statements(events,[b],date(6),date(i))
}
const f=statements(events,names,date(6),date(0))
assert.equal(f.end[3200],0)
assert.equal(f.end[1200],plus(names,b=>stockValue(stock[b])))
assert.equal(f.net(4000),-183626800)
assert.equal(f.end[2000],-plus(events.filter(x=>x.type==='Received'),e=>e.amount-Math.floor(e.amount*.58)))
assert.equal(vat(118000),18000)
const demo=saleCost({lots:{a:{sku:0,cost:8000,tax:'Standard'}}},{a:2},products)
assert.equal(demo.tax,vat(28600))
assert.equal(demo.cost,16000)
assert.equal(plus(post({id:'t',type:'Sale',b:'Mukono',account:1000,amount:28600,vat:demo.tax,cost:16000}),l=>l.v),0)
console.log({events:events.length,profit:f.profit,net:f.revenue,inventory:f.end[1200],dr:f.dr,cr:f.cr,assets:f.assets,liabilities:f.liabilities,equity:f.capital+f.retained+f.profit,cash:f.closingCash,ap:-f.end[2000]})
const fixtures=[
 {type:'Received',amount:100000,vat:18000,account:2000},
 {type:'Supplier payment',amount:41000,account:1010},
 {type:'Transfer',amount:30000,to:'Ntinda'},
 {type:'Sale',amount:59000,cost:20000,vat:9000,account:1020},
 {type:'Settlement',amount:59000,fee:1000,account:1020},
 {type:'Credit note',amount:11800,vat:1800,account:1010},
 {type:'Expense',amount:11800,vat:1800,account:1010,debit:6020},
 {type:'Write-off',amount:5000}
].map((x,i)=>({...x,b:'Mukono',date:date(0),id:'EV'+i}))
const g=statements(fixtures,['Mukono','Ntinda'],date(0),date(0))
assert.equal(g.end[2000],-77000)
assert.equal(g.end[2100],-7200)
assert.equal(g.end[1300],19800)
assert.equal(g.end[1200],75000)
assert.equal(g.end[1020],0)
assert.equal(g.end[3200],0)
assert.equal(g.profit,4000)
assert.equal(g.closingCash,-6600)
assert.equal(statements(fixtures,['Ntinda'],date(0),date(0)).end[1200],30000)
assert.throws(()=>post({type:'Sale',amount:5000,account:1000,b:'Mukono'}))
console.log('Passed purchase, settlement, credit, input and output VAT, transfer, write-off and missing-cost checks')

// Closed totals replace old receipts without changing any figure.
import {salesUntil,summaryEvents,standing,dailyJournal,docNo} from './accounts.mjs'
{
 const day=n=>'2026-11-'+String(n).padStart(2,'0'),events=[]
 for(let i=1;i<=20;i++)for(const b of ['Mukono','Old Kampala'])events.push({id:b+i,b,date:day(i),type:'Sale',amount:11800*i,cost:5000*i,vat:1800*i,account:i%2?1000:1020,memo:'x'})
 events.push({id:'c',b:'Mukono',date:day(12),type:'Credit note',amount:1180,vat:180,account:1000},{id:'g',b:'Mukono',date:day(13),type:'Count gain',amount:700,account:2000},{id:'o',b:'Mukono',date:day(1),type:'Opening',amount:9e6,debit:1200,account:3100})
 const short=[...events.filter(e=>e.type!=='Sale'||e.date>day(10)),...summaryEvents(salesUntil(events,day(10)),day(10),'k')]
 for(const scope of [['Mukono'],['Mukono','Old Kampala']]){
  const x=statements(events,scope,day(11),day(20)),y=statements(short,scope,day(11),day(20))
  for(const k of ['opening','turn','end','revenue','gross','profit','retained','assets','closingCash','flows'])assert.deepEqual(y[k],x[k],k)
 }
 // A second close can start from the first summary.
 assert.deepEqual(salesUntil(short,day(15)),salesUntil(events,day(15)))
 const h=[{type:'Close',after:'2026-01-31'},{type:'Close',after:'2026-02-28'},{type:'Reopen',after:'2026-01-31'},{type:'Close',after:'2026-03-31'}]
 assert.deepEqual(standing(h).map(x=>x.after),['2026-01-31','2026-03-31'])
 const rows=dailyJournal(events,['Mukono','Old Kampala'],day(11),day(20),{1000:'10100'})
 const docs=Map.groupBy(rows,r=>r[1]);assert.equal(docs.size,20)
 for(const [no,r] of docs){assert.ok(no.length<=20);assert.equal(r.reduce((n,x)=>n+x[7]-x[8],0),0);assert.equal(new Set(r.map(x=>x[5])).size,1)}
 assert.equal(rows.find(r=>r[3]==='1000'||r[3]===1000)[2],'10100')
 assert.notEqual(docNo(day(1),'New Site 1'),docNo(day(1),'New Site 12'));assert.equal(docNo(day(1),'Mukono'),'PC-20261101-MUKONO')
 console.log('Closed totals, count gains and Business Central documents passed')
}
