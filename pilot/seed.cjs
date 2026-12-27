const fs=require('fs'),vm=require('vm'),assert=require('assert')
const src=fs.readFileSync('live/app.js','utf8')
const {shops,products}=vm.runInNewContext(src.slice(src.indexOf('const shops'),src.indexOf('const estimate'))+';({shops,products})')
products.length=19 // the published demo predates the four newer packs
const data={}
let seed=7163
function rand(n){seed=seed*16807%2147483647;return Math.floor(seed*n/2147483647)}
for(const [i,branch] of Object.keys(shops).entries()){
 const sales=[],orders=[]
 function basket(){
 const items=[],seen=new Set();let total=0
 const count=1+rand(2)+(rand(6)===0?1:0)
 while(items.length<count){
 const k=rand(3)?rand(10):rand(products.length)
 if(seen.has(k))continue
 seen.add(k)
 const [name,w,p]=products[k],n=rand(4)?1:2+rand(2)
 items.push(n+' × '+name+' '+w+' — UGX '+(p*n).toLocaleString('en-US'));total+=p*n
 }
 return {items,total}
 }
 for(let day=0;day<7;day++){
 const volume=[36,31,48,22,39,34,29,44,32,24,47,30,37,51,42,43,33,28][i]+rand(9)+(day===0?8:0)
 for(let j=0;j<volume;j++){
 const sale=basket(),method=['Cash','Cash','Cash','Cash','MTN MoMo','MTN MoMo','MTN MoMo','Airtel Money','Airtel Money','Card'][rand(10)]
 sales.push({...sale,day,minute:480+Math.floor((j+0.8*rand(100)/100)*720/volume),shop:branch,id:'D'+String(i+1).padStart(2,'0')+'-'+day+'-'+(j+1),uid:'Demo till '+(1+rand(3)),method,change:method==='Cash'?Math.ceil(sale.total/5000)*5000-sale.total:0})
 }}
 for(let j=0;j<5+rand(4);j++)orders.push({...basket(),id:'P'+(i+1)+'-'+(101+j),status:['Received','Preparing','Ready','Collected','Cancelled','Ready','Preparing','Received'][j]})
 data[branch]={sales,orders}
}
const rows=Object.values(data).flatMap(x=>x.sales),today=rows.filter(x=>!x.day)
assert.equal(Object.keys(data).length,18)
for(const r of rows)assert.equal(r.items.reduce((a,v)=>a+Number(v.split('UGX ')[1].replaceAll(',','')),0),r.total)
console.log('week, final day, final UGX, pickups:',rows.length,today.length,today.reduce((a,x)=>a+x.total,0),Object.values(data).flatMap(x=>x.orders).length)
if(process.argv.includes('--publish'))require('./api.cjs')(async({client,path})=>{
 const db=client('firestore','v1'),root=path+'/databases/(default)/documents'
 const writes=Object.entries(data).map(([b,v])=>({update:{name:root.slice(1)+'/managementDemo/'+b,fields:{payload:{stringValue:JSON.stringify(v)}}},currentDocument:{exists:false}}))
 await db.post(root+':commit',{writes})
 const docs=(await db.get(root+'/managementDemo?pageSize=30')).body.documents
 assert.equal(docs.length,18)
 for(const d of docs)assert.deepStrictEqual(JSON.parse(d.fields.payload.stringValue),data[d.name.split('/').pop()])
 console.log('Verified 18 snapshots')
})
