require('./api.cjs')(async({client,path,project})=>{
const source={files:[{name:'firestore.rules',content:require('fs').readFileSync('firestore.rules','utf8')}]}
const testCases=[]
function test(email,doc,allow,verified=true,method='get'){
let auth=email?{uid:'u',token:{email,email_verified:verified,firebase:{sign_in_provider:'google.com'}}}:null
testCases.push({expectation:allow?'ALLOW':'DENY',request:{auth,path: '/databases/(default)/documents/'+doc,method},functionMocks:[{function:'get',args:[{anyValue:{}}],result:{value:{data:{branch:'Mukono'}}}}]})}
for(let email of [null,'owner@example.invalid','staff@example.org']){
for(let b of ['Mukono','Bukoto'])test(email,'branches/'+b+'/sales/1',!!email&&(email==='owner@example.invalid'||b==='Mukono'))
test(email,'staff/test@example.org',email==='owner@example.invalid')
test(email,'branches/Mukono/sales/1',false,true,'delete')
}
test('owner@example.invalid','branches/Bukoto/sales/1',false,false)
for(const b of ['Mukono','Bukoto']){
 test('staff@example.org','branches/'+b+'/orders/1',b==='Mukono')
 test('staff@example.org','branches/'+b+'/sales/1',false,true,'create')
 testCases.at(-1).request.time='2026-12-24T00:00:00Z'
 testCases.at(-1).request.resource={data:{uid:'u',shop:b,id:'1',total:100,items:['x'],cost:70,tax:0,treatment:'Exempt',ids:['a'],change:0,method:'Cash',paidAt:'2026-12-24T00:00:00Z'}}
 testCases.at(-1).functionMocks.push({function:'getAfter',args:[{anyValue:{}}],result:{value:{data:{lastSale:'1',updated:'2026-12-24T00:00:00Z',ids:['a']}}}})
}
test('staff@example.org','staff/staff@example.org',false,true,'update')
test('staff@example.org','merchants/Mukono',false,true,'update')
test('owner@example.invalid','control/access',true)
test('staff@example.org','control/access',false)
test('owner@example.invalid','staff/staff@example.org',true,true,'create')
testCases.at(-1).request.resource={data:{branch:'Mukono'}}
test(null,'managementDemo/Mukono',false)
test('staff@example.org','managementDemo/Mukono',false)
test('owner@example.invalid','managementDemo/Mukono',true)
test('owner@example.invalid','managementDemo/Mukono',false,true,'update')
for(const email of [null,'staff@example.org','owner@example.invalid']){
 test(email,'inventory/Mukono',!!email)
 test(email,'inventory/Bukoto',email==='owner@example.invalid')
 test(email,'inventory/Mukono',false,true,'create')
 test(email,'inventoryEvents/1',email==='owner@example.invalid')
}
for(const n of [3,7,-1]){
 test('staff@example.org','inventory/Mukono',n===3,true,'update')
 const c=testCases.at(-1),time='2026-12-24T00:00:00Z'
 c.resource={data:{qty:{a:5}}}
 c.request.time=time
 c.request.resource={data:{qty:{a:n},ids:['a'],lastSale:'1',updated:time}}
 c.functionMocks.push({function:'getAfter',args:[{anyValue:{}}],result:{value:{data:{paidAt:time,uid:'u',ids:['a'],cuts:{a:2}}}}})
}
for(const email of [null,'staff@example.org','owner@example.invalid']){
 test(email,'finance/expense',email==='owner@example.invalid')
 test(email,'finance/expense',false,true,'update')
 test(email,'finance/expense',false,true,'delete')
 test(email,'financeControl/receipt',email==='owner@example.invalid')
 test(email,'finance/sim',false,true,'create')
 testCases.at(-1).request.time='2026-12-24T00:00:00Z'
 testCases.at(-1).request.resource={data:{uid:'u',created:'2026-12-24T00:00:00Z'}}
}
test(null,'control/period',false)
test('staff@example.org','periodHistory/a',false)
test('owner@example.invalid','periodHistory/a',false,true,'delete')
test('owner@example.invalid','periodHistory/a',false,true,'update')
test('staff@example.org','control/period',false,true,'update')
test('staff@example.org','inventory/Mukono',false,true,'delete')
test('owner@example.invalid','finance/bad',false,true,'create')
const today='2026-12-24',ms=Date.parse(today),time=today+'T12:00:00Z',who='owner@example.invalid'
const mock=(fn,data)=>({function:fn,args:[{anyValue:{}}],result:{value:data}})
function create(path,data,allow,extra=[]){
 test(who,path,allow,true,'create')
 const t=testCases.at(-1)
 t.request.time=time;t.request.resource={data}
 t.functionMocks=extra
}
const e={type:'Expense',id:'exp',uid:'u',created:time,date:today,day:ms,b:'Mukono',debit:6000,account:1000,vat:0,amount:10000,memo:'Rent'}
const open=[mock('exists',false)],locked=[mock('exists',true),mock('get',{data:{until:ms}})]
create('finance/exp',e,true,open)
create('finance/exp',e,false,locked)
create('finance/exp',{...e,amount:-1},false,open)
create('finance/exp',{...e,date:'2026-12-22'},false,open)
create('finance/exp',{...e,debit:1200},false,open)
create('finance/exp',{...e,vat:11000},false,open)
const lock={before:'',after:today,until:ms,created:time,uid:'u',date:today,type:'Close',reason:'Closing books',id:'x'}
create('control/period',lock,true,[mock('getAfter',{data:lock})])
create('periodHistory/x',lock,true,[mock('getAfter',{data:lock})])
const proof={created:time,gross:14300,cost:9000,tax:0}
const sale={paidAt:time,uid:'u',ids:['a'],cuts:{a:1}}
const lot={sku:0,cost:9000,tax:'Exempt',expires:ms}
const parts=[mock('getAfter',{data:sale}),mock('get',{data:{lots:{a:lot}}})]
create('branches/Mukono/sales/1/proof/0',proof,true,parts)
create('branches/Mukono/sales/1/proof/0',{...proof,cost:1},false,parts)
create('branches/Mukono/sales/1/proof/0',{...proof,gross:1},false,parts)
const six=['a','b','c','d','e','f']
create('branches/Mukono/sales/1/proof/0',{...proof,gross:85800,cost:54000},true,[mock('getAfter',{data:{...sale,ids:six,cuts:Object.fromEntries(six.map(k=>[k,1]))}}),mock('get',{data:{lots:Object.fromEntries(six.map(k=>[k,lot]))}})])
const movement={type:'Received',id:'m',created:time,uid:'u',from:'Mukono',to:'',sku:0,code:'A',lotId:'a',cost:9000,n:1,tax:'Exempt',expiry:today}
create('inventory/Mukono',{qty:{a:1},lots:{a:{...lot,code:'A',expiry:today}},limits:{},lastEvent:'m',log:[movement]},true,[mock('getAfter',{data:movement})])
const full={...sale,shop:'Mukono',id:'1',total:14300,cost:9000,tax:0,method:'Cash',change:0,treatment:'Exempt',items:['x']}
const links=mock('getAfter',{data:{...proof,lastSale:'1',updated:time,ids:['a']}})
create('branches/Mukono/sales/1',full,true,[...open,links])
create('branches/Mukono/sales/1',full,false,[...locked,links])
for(const key of ['cost','tax','total'])create('branches/Mukono/sales/1',{...full,[key]:50},false,[...open,links])
create('inventoryEvents/m',{...movement,date:today,pay:2000,supplier:'Supplier',bill:'A',guard:'bill-a',input:0},true,[...open,mock('getAfter',{data:{lastEvent:'m',id:'m'}})])
create('finance/exp',{...e,type:'Settlement',fee:100},true,open)
create('finance/exp',{...e,type:'Journal',account:6000},false,open)
create('branches/Mukono/sales/1/proof/0',{...proof,tax:2181},true,[parts[0],mock('get',{data:{lots:{a:{...lot,tax:'Standard'}}}})])
const r=(await client('firebaserules','v1').post(path+':test',{source,testSuite:{testCases}})).body
console.log(r.issues,r.testResults?.length,r.testResults?.map((x,i)=>x.state==='SUCCESS'?null:[i,x.debugMessages]).filter(Boolean))
if(!r.testResults?.every(x=>x.state==='SUCCESS'))process.exitCode=1
})

