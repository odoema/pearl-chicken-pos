import assert from 'node:assert/strict'
import {dayValue,periodChange,requireOpen,proofParts} from './controls.mjs'
import {blank,receive,transfer,deduct} from './inventory.mjs'
import {movement,post,statements,saleCost,stockValue,saleEvent} from './accounts.mjs'
import {calculate} from './analytics.mjs'
const day='2026-12-24',prior='2026-12-23',date=new Date(day+'T10:00:00Z')
const stock=blank(),dest=blank(),products=[['Griller Plate','1 kg',14300]]
const docs=[],audit=[]
let cutoff=''
function add(x){requireOpen(x.date,cutoff,day);post(x);docs.push(x)}
function lock(until){const r=periodChange(cutoff,until,'Month end review',day);cutoff=r.after;audit.push(r)}
const invoice={id:'bill',date:prior,type:'Received',n:20,cost:9000,input:0,pay:2000,from:'Mukono',supplier:'Supplier',bill:'A'}
add(movement(invoice))
receive(stock,'x',{cost:9000,code:'X',expiry:day,sku:0,tax:'Standard'},20)
transfer(stock,dest,'x',3,day)
add(movement({...invoice,type:'Transfer',date:day,id:'move',n:3,to:'Ntinda'}))
const {cuts}=deduct(stock,{0:2},day,products)
const v=saleCost(stock,cuts,products)
assert.deepEqual(proofParts(stock,cuts,products),[{cost:v.cost,gross:v.gross,tax:v.tax}])
const receipt={shop:'Mukono',id:'sale',total:v.gross,method:'Cash',...v,paidAt:{toDate:()=>date}}
add(saleEvent(receipt))
const expense={id:'expense',type:'Expense',b:'Mukono',date:day,amount:1000,account:1000,debit:6000}
lock(prior);assert.throws(()=>add({...expense,date:prior}));add(expense)
lock(day);assert.throws(()=>add(expense));assert.throws(()=>add(saleEvent(receipt)))
assert.throws(()=>requireOpen('2027-01-01','',day))
assert.throws(()=>dayValue('2026-02-30'))
assert.throws(()=>periodChange(day,'','',day))
lock('');add({...expense,id:'exp2'})
assert.deepEqual(audit.map(x=>x.type),['Close','Close','Reopen'])
const f=statements(docs,['Mukono','Ntinda'],prior,day)
assert.equal(f.end[1200],stockValue(stock)+stockValue(dest));assert.equal(f.end[3200],0)
assert.equal(f.profit,28600-v.tax-18000-2000);assert.equal(f.dr,f.cr)
assert.equal(f.closingCash,26600)
console.log('Pass: purchase → transfer → sale → VAT → period close → rejection → reopen → operating expense → consolidated ledger')
