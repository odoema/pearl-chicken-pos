import {register,earn,skuOf,codeOf,pulse} from './register.mjs'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import vm from 'node:vm'
import {initializeApp} from 'firebase/app'
import * as sdk from 'firebase/firestore/lite'
import * as inventory from './inventory.mjs'
import * as accounts from './accounts.mjs'
import * as controls from './controls.mjs'
const projectId='demo-pearl-tests', host='127.0.0.1', port=8093
sdk.setLogLevel('silent')
const src=fs.readFileSync('cloud.js','utf8'),app=fs.readFileSync('live/app.js','utf8')
const {shops,products}=vm.runInNewContext(app.slice(app.indexOf('const shops'),app.indexOf('const estimate'))+';({shops,products})')
const names=Object.keys(shops)
assert.equal(names.length,18)
const day=(n=0)=>new Date(Date.now()+10800000+n*86400000).toISOString().slice(0,10)
const date=day(),expiry=day(2)
const {getDoc,setDoc,updateDoc,deleteDoc,serverTimestamp,runTransaction,collection,getDocs}=sdk
const {receive,transfer,details}=inventory
const {dayValue,periodChange}=controls
const chunk=(a,b)=>{const i=src.indexOf(a),j=src.indexOf(b,i);assert(i>=0&&j>i);return src.slice(i,j)}
// Execute the app transaction handlers without mounting UI or loading Hosting configuration.
function client(uid,email=uid+'@example.invalid',verified=true){
 const db=sdk.getFirestore(initializeApp({projectId},uid))
 sdk.connectFirestoreEmulator(db,host,port,uid==='guest'?{}:{mockUserToken:{sub:uid,email,email_verified:verified,firebase:{sign_in_provider:'google.com'}}})
 const ref=(...path)=>sdk.doc(db,...path),stockRef=b=>ref('inventory',b)
 const registerOps=register({ref,serverTimestamp}),sid=crypto.randomUUID()
 const env={registerOps,...sdk,...accounts,...inventory,...controls,db,ref,stockRef,auth:{currentUser:{uid}},products,window:{},sample:null,pos:true,admin:uid==='owner',kDay:i=>day(-i||0),statusOf:(s,i)=>details(s,i,date,day(3)),skuName:i=>products[i][0]}
 const body='let cart={},liveData=null;'+chunk('const lockRef=', 'const actor=')+chunk('function warn(', 'const logLine=')+';return {shift,sell:(basket,r)=>{cart=basket;return window.saveSale(r)}}'
 const {shift,sell}=new Function(...Object.keys(env),body)(...Object.values(env))
 return {db,ref,stockRef,uid,email,shift,sid,reg:registerOps,sell:(c,r)=>sell(c,{shift:sid,...(['MTN MoMo','Airtel Money'].includes(r.method)?{paymentRef:'TEST0'+uid.toUpperCase()}:{}),...r})}
}
const a=client('owner'),read=async r=>(await getDoc(r)).data()
let refused=0
async function deny(p){await assert.rejects(p,e=>e.code==='permission-denied');refused++}
const stock=b=>read(a.stockRef(b))
const receiveLot=(b,key,sku,n,tax='Standard',expires=expiry)=>a.shift(b,null,s=>{
 const lot={sku,code:key,cost:3500,tax,expiry:expires,expires:dayValue(expires)}
 receive(s,key,lot,n)
 return {...lot,type:'Received',n,lotId:key,input:0,supplier:'Test farm',bill:key,pay:2000,due:day(7)}
})
const staff=names.map((b,i)=>client('till'+i))
const opRef=c=>c.ref('retailIntelligence','operations')
const opData=(c,rev)=>({actor:c.uid,updated:serverTimestamp(),rev,payload:'[]'})
await deny(getDoc(opRef(staff[0])))
await deny(setDoc(opRef(staff[0]),opData(staff[0],1)))
await deny(setDoc(opRef(a),opData(a,2)))
await setDoc(opRef(a),opData(a,1))
await deny(setDoc(opRef(a),opData(a,1)))
await setDoc(opRef(a),opData(a,2))
assert.equal((await read(opRef(a))).rev,2)
await deny(deleteDoc(opRef(a)))
const newSite=a.ref('retailSites','New Site')
await deny(setDoc(staff[0].ref('retailSites','New Site'),{enabled:true}))
await setDoc(newSite,{enabled:true})
await setDoc(a.ref('staff','extra@example.invalid'),{branch:'New Site'})
await deny(deleteDoc(newSite))
await setDoc(newSite,{enabled:false})
assert.equal((await read(newSite)).enabled,false)
const receipt=(shop,i,id=crypto.randomUUID())=>({shop,id,date,items:[products[i][0]],total:products[i][2]*2,change:0,method:['Cash','MTN MoMo','Airtel Money','Card'][i%4]})
const expense=(b,amount=1000)=>({type:'Expense',memo:'Cleaning',amount,date,day:dayValue(date),b,id:crypto.randomUUID(),account:1000,debit:6000,vat:0,uid:a.uid,created:serverTimestamp()})
const write=e=>setDoc(a.ref('finance',e.id),e)
await deny(getDoc(client('guest').stockRef(names[0])))
await deny(getDoc(client('pending',a.email,false).stockRef(names[0])))
for(const [i,b] of names.entries()){
 const u=staff[i],next=names[(i+1)%18],key='lot'+i
 await setDoc(a.ref('staff',u.email),{branch:b})
 await runTransaction(u.db,tx=>u.reg.open(tx,b,u.uid,u.sid,10000))
 await deny(getDoc(u.stockRef(next)))
 await deny(setDoc(u.ref('staff',u.email),{branch:next}))
 await receiveLot(b,key,i,10,i%2?'Exempt':'Standard')
 await assert.rejects(receiveLot(b,key,i,10,i%2?'Exempt':'Standard'),/Duplicate supplier/)
 const r=receipt(b,i),order=u.ref('branches',b,'orders',r.id)
 await setDoc(order,{items:r.items,total:r.total,uid:u.uid,status:'Received',created:serverTimestamp()})
 for(const status of ['Preparing','Ready','Collected'])await updateDoc(order,{status})
 assert.equal((await read(order)).status,'Collected')
 if(!i){
  const site=a.ref('retailSites',b)
  await setDoc(site,{enabled:false})
  await deny(u.sell({[i]:2},r))
  await setDoc(site,{enabled:true})
 }
 await u.sell({[i]:2},r)
 const doc=u.ref('branches',b,'sales',r.id),sale=await read(doc)
 assert.equal(sale.cost,7000);assert.equal(sale.tax,i%2?0:Math.round(r.total*18/118))
 assert.equal(sale.uid,u.uid)
 await deny(updateDoc(doc,{total:1}))
 await deny(deleteDoc(doc))
 await deny(u.sell({[i]:2},receipt(b,i,r.id)))
 await deny(updateDoc(u.stockRef(b),{qty:{}}))
 const s=await stock(b)
 assert.equal(s.qty[key],8)
 assert(details(s,i,date,day(3)).low)
 assert.equal(details(s,i,date,day(3)).soon,8)
 await write(expense(b))
 await deny(write(expense(b,-1)))
 await deny(getDoc(u.ref('control','private')))
 console.log('PASS',b)
}

const b=names[0],u=staff[0]
await deny(setDoc(a.ref('staff','unknown@example.invalid'),{branch:'Typo'}))
await deny(receiveLot(b,'expired',0,1,'Exempt',day(-1)))
for(const [i,from] of names.entries()){
 const to=names[(i+1)%18],lotId='lot'+i
 await a.shift(from,to,(s,t)=>{
  transfer(s,t,lotId,1,date)
  return {...s.lots[lotId],lotId,n:1,type:'Transfer'}
 })
 assert.equal((await stock(from)).qty[lotId],7)
 assert.equal((await stock(to)).qty[lotId],1)
}
console.log('PASS 18 transfers')
async function lock(before,after){
 const id=crypto.randomUUID(),e={...periodChange(before,after,'Emulator checks',date),uid:a.uid,id,created:serverTimestamp()}
 const history=a.ref('periodHistory',id),period=a.ref('control','period')
 await deny(setDoc(period,e))
 await runTransaction(a.db,async tx=>{tx.set(period,e);tx.set(history,e)})
 assert.deepEqual(await read(period),await read(history))
 await deny(deleteDoc(history))
}
await lock('',date)
for(const [i,branch] of names.entries()){
 await deny(write(expense(branch)))
 await assert.rejects(staff[i].sell({[i]:2},receipt(branch,i)),/Period closed/)
}
await lock(date,'')
await write(expense(b))
console.log('PASS audit and periods')
const rows=async (...p)=>(await getDocs(collection(a.db,...p))).docs.map(d=>d.data())
const events=[...(await rows('inventoryEvents')).map(accounts.movement),...await rows('finance')]
for(const branch of names)events.push(...(await rows('branches',branch,'sales')).map(accounts.saleEvent))
for(const branch of names){
 const f=accounts.statements(events,[branch],date,date)
 assert.equal(f.end[1200],accounts.stockValue(await stock(branch)))
}
const f=accounts.statements(events,names,date,date)
assert.equal(f.end[1200],18*8*3500)
console.log('PASS ledger',events.length,f.end[1200])
const original=events.find(e=>e.b===b&&e.type==='Received')
const sold=events.find(e=>e.b===b&&e.type==='Sale')
async function settle(o,amount,type){
 const id=crypto.randomUUID(),guard=a.ref('financeControl','paid-'+o.id)
 const e={...expense(b,amount),id,type,link:o.id,ref:o.ref||o.id,party:o.party||'Till',vat:o.vat||0}
 await runTransaction(a.db,async tx=>{
  const prev=(await tx.get(guard)).data()||{value:0,vat:0}
  tx.set(guard,{id,value:prev.value+amount,vat:prev.vat+e.vat})
  tx.set(a.ref('finance',id),e)
 })
}
await deny(settle(original,1,'Expense'))
await settle(original,35000,'Supplier payment')
await deny(settle(original,1,'Supplier payment'))
await settle(sold,sold.amount,'Credit note')
await deny(settle(sold,1,'Credit note'))
await deny(u.sell({0:2},{...receipt(b,0),change:-1}))
assert.equal((await stock(b)).qty.lot0,7)
const clash=structuredClone(await stock(b))
assert.throws(()=>receive(clash,'lot0',{...clash.lots.lot0,cost:1},1),/differ/)
console.log('PASS payments, credits and rollback')
const basket={0:7}
const race=await Promise.allSettled([1,2].map(()=>u.sell(basket,{...receipt(b,0),total:7*14300})))
assert.equal(race.filter(x=>x.status==='fulfilled').length,1)
assert.equal((await stock(b)).qty.lot0,0)
console.log('PASS simultaneous checkout')
for(let i=0;i<24;i++)await receiveLot(b,'max'+i,18,1)
await u.sell({18:24},{...receipt(b,18),total:24*products[18][2]})
assert.equal(details(await stock(b),18,date,expiry).available,0)
assert.deepEqual([...pulse()],[27,112,0,25,250])
for(let i=0;i<19;i++)assert.equal(skuOf('PC'+String(i+1).padStart(3,'0'),{},products),i)
assert.throws(()=>skuOf('PC099',{},products))
const skuRef='990010001'
await setDoc(a.ref('barcodes',skuRef),{sku:0})
const card='PEARL-000123'
for(const [i,name] of names.entries()){
 const cashier=staff[i],reg=cashier.reg,uid=cashier.uid,session=reg.current(name,uid)
 const tx=fn=>runTransaction(cashier.db,fn)
 assert.equal((await read(cashier.ref('barcodes',skuRef))).sku,0)
 await deny(setDoc(cashier.ref('barcodes',skuRef),{sku:1}))
 await deny(updateDoc(session,{cash:0,count:99}))
 await deny(deleteDoc(session))
 await deny(setDoc(cashier.ref('branches',name,'voids','v'),{reason:'Test void',total:100,uid,items:['test'],created:serverTimestamp()}))
 await setDoc(a.ref('branches',name,'voids','v'),{reason:'Test void',total:100,uid:a.uid,items:['test'],created:serverTimestamp()})
 const pickup=cashier.ref('branches',name,'orders','cancel')
 await setDoc(pickup,{items:['test'],total:100,uid,status:'Received',created:serverTimestamp()})
 await deny(updateDoc(pickup,{status:'Cancelled'}))
 await updateDoc(a.ref('branches',name,'orders','cancel'),{status:'Cancelled',approvedBy:a.uid,reason:'Test void',cancelled:serverTimestamp()})
 await deny(updateDoc(pickup,{status:'Ready'}))
 const product=i||1
 if(!i)await receiveLot(name,'another',product,8)
 const basket={[product]:2},r={...receipt(name,product),method:i%2?'MTN MoMo':'Airtel Money',paymentRef:'PAY00'+i,member:card}
 await cashier.sell(basket,r)
 const before=(await stock(name)).qty
 await deny(cashier.sell(basket,{...r,id:crypto.randomUUID()}))
 assert.deepEqual((await stock(name)).qty,before)
 const member=cashier.ref('members',card),claim=cashier.ref('branches',name,'claims',r.id)
 const award=()=>tx(async t=>{
  const next=earn((await t.get(member)).data(),r.id)
  t.set(claim,{card,uid,created:serverTimestamp()})
  t.set(member,{...next,b:name,uid,created:serverTimestamp()})
 })
 await award();await deny(award())
 assert.equal((await read(member)).points,i+1)
 const s=await read(session)
 const end=await tx(t=>reg.close(t,name,uid,s.id,s.float+s.cash+5,s.count))
 assert.equal(end.variance,5)
 assert.equal((await read(reg.history(name,s.id))).variance,5)
 await deny(deleteDoc(reg.history(name,s.id)))
 await assert.rejects(cashier.sell(basket,{...r,id:crypto.randomUUID()}),/shift/)
}
console.log('PASS 18 closes, cancelled pickups, member stamps, duplicate network payments, void controls and scanners')
if(process.env.PEARL_UI)await (await import('./register-ui-test.mjs')).exercise({a,staff,names,stock,read,src,app,receiveLot,projectId,port})
await deleteDoc(a.ref('staff',u.email))
await deny(getDoc(u.stockRef(b)))
console.log('PASS 24 batches, revocation and',refused,'expected denials')
