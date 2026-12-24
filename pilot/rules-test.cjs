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
 test('staff@example.org','branches/'+b+'/sales/1',b==='Mukono',true,'create')
 testCases.at(-1).request.time='2026-12-24T00:00:00Z'
 testCases.at(-1).request.resource={data:{uid:'u',shop:b,id:'1',total:100,items:['x'],change:0,method:'Cash',paidAt:'2026-12-24T00:00:00Z'}}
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
const r=(await client('firebaserules','v1').post(path+':test',{source,testSuite:{testCases}})).body
console.log(r.issues,r.testResults?.map(x=>x.state),JSON.stringify(r.testResults?.find(x=>x.state!=='SUCCESS'))?.slice(0,450))
if(!r.testResults?.every(x=>x.state==='SUCCESS'))process.exitCode=1
})


