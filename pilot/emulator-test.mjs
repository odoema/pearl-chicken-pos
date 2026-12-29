import {register,earn,skuOf,codeOf,pulse} from './register.mjs'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import vm from 'node:vm'
import {initializeApp} from 'firebase/app'
import * as sdk from 'firebase/firestore/lite'
import * as inventory from './inventory.mjs'
import * as accounts from './accounts.mjs'
import * as controls from './controls.mjs'
import {itemsOf} from './analytics.mjs'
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
 const own=structuredClone(products)
 const env={readStock:async b=>(await getDoc(stockRef(b))).data()||inventory.blank(),run:f=>f,actor:()=>uid,keys:names,opInventory:null,confirm:()=>true,priceRev:0,menu(){},render(){},need(){},itemsOf,registerOps,...sdk,...accounts,...inventory,...controls,db,ref,stockRef,auth:{currentUser:{uid}},products:own,window:{},sample:null,pos:true,admin:['owner','mgr','fin','fin2'].includes(uid),kDay:i=>day(-i||0),statusOf:(s,i)=>details(s,i,date,day(3)),skuName:i=>products[i][0]}
 const body='let cart={},liveData=null;'+chunk('const lockRef=', 'const actor=')+chunk('function warn(', 'const logLine=')+';return {shift,holdBatch,tidyStock,loadPrices,sell:(basket,r)=>{cart=basket;return window.saveSale(r)}}'
 const {shift,sell,loadPrices,holdBatch,tidyStock}=new Function(...Object.keys(env),body)(...Object.values(env))
 return {db,ref,stockRef,uid,email,shift,holdBatch,tidyStock,sid,reg:registerOps,loadPrices,prices:own,sell:(c,r)=>sell(c,{shift:sid,...(['MTN MoMo','Airtel Money'].includes(r.method)?{paymentRef:'TEST0'+uid.toUpperCase()}:{}),...r})}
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
const mgr=client('mgr'),fin=client('fin'),fin2=client('fin2')
for(const [who,role] of [[mgr,'manager'],[fin,'finance'],[fin2,'finance']])await setDoc(a.ref('staff',who.email),{branch:names[0],role})
await deny(setDoc(a.ref('staff','odd@example.invalid'),{branch:names[0],role:'boss'}))
await deny(setDoc(mgr.ref('staff',mgr.email),{branch:names[0],role:'finance'}))
const opRef=c=>c.ref('retailIntelligence','operations')
const opData=(c,rev)=>({actor:c.uid,updated:serverTimestamp(),rev,payload:'[]'})
await deny(getDoc(opRef(staff[0])))
await deny(setDoc(opRef(staff[0]),opData(staff[0],1)))
await deny(setDoc(opRef(a),opData(a,2)))
const versioned=async(key,rev)=>{
 const batch=sdk.writeBatch(a.db),record=opData(a,rev)
 batch.set(a.ref('retailIntelligence',key),record)
 batch.set(a.ref('operationHistory',key+'_'+rev),{key,record})
 await batch.commit()
}
await deny(setDoc(opRef(a),opData(a,1)))
await versioned('operations',1)
await deny(deleteDoc(a.ref('operationHistory','operations_1')))
await deny(setDoc(opRef(a),opData(a,1)))
await versioned('operations',2)
assert.equal((await read(opRef(a))).rev,2)
{
 const director=client('director'),auditor=client('auditor'),s=client('supervisor'),d=client('dispatch')
 const grant=(u,b)=>setDoc(a.ref('staff',u.email),{branch:b,role:u.uid})
 await grant(director,names[0]);await grant(auditor,names[0])
 const brief=u=>u.ref('briefings','current')
 await setDoc(brief(a),{rows:names,updated:serverTimestamp()})
 assert.equal((await read(brief(director))).rows.length,18)
 await deny(setDoc(brief(director),{rows:[],updated:serverTimestamp()}))
 await deny(getDoc(director.stockRef(names[0])))
 await deny(getDoc(director.ref('operationHistory','operations_1')))
 assert.equal((await read(auditor.ref('operationHistory','operations_1'))).record.rev,1)
 for(const [i,b] of names.entries()){
  await grant(s,b);await grant(d,b)
  const job=u=>u.ref('shipments','test'+i)
  const action=(u,rev,state,fields)=>({actor:u.uid,updated:serverTimestamp(),rev,state,...fields})
  await setDoc(job(s),action(s,1,'Requested',{b,sku:i,requested:20}))
  await deny(updateDoc(job(s),action(s,2,'Allocated',{qty:18})))
  await deny(updateDoc(job(d),action(d,2,'Allocated',{qty:21})))
  await updateDoc(job(d),action(d,2,'Allocated',{qty:18}))
  await updateDoc(job(d),action(d,3,'Dispatched',{lot:'L'+i,note:'DN'}))
  await deny(updateDoc(job(d),action(d,4,'Received',{accepted:17,proof:'POD'})))
  await updateDoc(job(s),action(s,4,'Received',{accepted:17,proof:'POD'}))
  assert.equal((await read(job(d))).accepted,17)
  if(i)await deny(getDoc(s.ref('shipments','test0')))
 }
 console.log('PASS 18 shipment handovers, immutable operations history, director and auditor restrictions')
}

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
const visitor=client('guest')
await deny(getDoc(visitor.stockRef(names[0])))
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
 const code=crypto.randomUUID().replaceAll('-',''),track=u.ref('pickupStatus',code),batch=sdk.writeBatch(u.db)
 batch.set(u.ref('branches',b,'orders',code),{items:r.items,total:r.total,uid:u.uid,status:'Received',created:serverTimestamp()})
 batch.set(track,{b,status:'Received',updated:serverTimestamp()})
 await batch.commit()
 assert.equal((await read(track)).status,'Received')
 const publicData=await read(visitor.ref('pickupStatus',code))
 assert.deepEqual(Object.keys(publicData).sort(),['b','status','updated'])
 await deny(getDoc(visitor.ref('branches',b,'orders',code)))
 await deny(getDocs(collection(visitor.db,'pickupStatus')))
 await deny(updateDoc(visitor.ref('pickupStatus',code),{status:'Ready'}))
 const prep=sdk.writeBatch(u.db)
 prep.update(u.ref('branches',b,'orders',code),{status:'Preparing'})
 prep.update(track,{status:'Preparing',updated:serverTimestamp()})
 await prep.commit()
 assert.equal((await read(visitor.ref('pickupStatus',code))).status,'Preparing')
 await deny(updateDoc(track,{status:'Collected',updated:serverTimestamp()}))
 await deny(updateDoc(track,{customer:'x',updated:serverTimestamp()}))
 await deny(getDocs(collection(u.db,'pickupStatus')))
 await setDoc(order,{items:r.items,total:r.total,uid:u.uid,status:'Received',created:serverTimestamp()})
 for(const status of ['Preparing','Ready'])await updateDoc(order,{status})
 await deny(updateDoc(order,{status:'Collected'}))
 await deny(updateDoc(order,{status:'Collected',sale:r.id}))
 r.order=r.id
 if(!i){
  const site=a.ref('retailSites',b)
  await setDoc(site,{enabled:false})
  await deny(u.sell({[i]:2},r))
  await setDoc(site,{enabled:true})
 }
 await u.sell({[i]:2},r)
 const doc=u.ref('branches',b,'sales',r.id),sale=await read(doc)
 assert.deepEqual([(await read(order)).status,(await read(order)).sale],['Collected',r.id])
 await assert.rejects(u.sell({[i]:2},{...receipt(b,i),order:r.id}),/already closed/)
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
 if(e.type==='Reopen'){
  await deny(runTransaction(a.db,async tx=>{tx.set(period,e);tx.set(history,e)}))
  const ask={id,type:'Reopen',state:'Pending',uid:mgr.uid,created:serverTimestamp(),memo:'Emulator checks',after,before}
  await setDoc(mgr.ref('approvals',id),ask)
  await deny(updateDoc(a.ref('approvals',id),{state:'Approved',by:a.uid,at:serverTimestamp()}))
 }
 await runTransaction(a.db,async tx=>{tx.set(period,e);tx.set(history,e);if(e.type==='Reopen')tx.update(a.ref('approvals',id),{state:'Approved',by:a.uid,at:serverTimestamp()})})
 assert.deepEqual(await read(period),await read(history))
 await deny(deleteDoc(history))
}
await lock('',date)
for(const [i,branch] of names.entries()){
 await deny(write(expense(branch)))
 await assert.rejects(staff[i].sell({[i]:2},receipt(branch,i)),/Period closed/)
}
{const now=await read(a.ref('control','period')),bal=(who,x={})=>setDoc(who.ref('balances',now.id),{id:now.id,after:now.after,sums:{},uid:who.uid,created:serverTimestamp(),...x})
 await deny(bal(mgr));await deny(bal(fin,{after:day(-1)}));await bal(fin);await deny(bal(fin));await getDoc(mgr.ref('balances',now.id));await deny(getDoc(staff[0].ref('balances',now.id)))}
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
async function settle(o,amount,type,asker=mgr,judge=a){
 const id=crypto.randomUUID(),guard=judge.ref('financeControl','paid-'+o.id)
 if(type==='Credit note'&&asker)await setDoc(asker.ref('approvals',id),{id,type,state:'Pending',uid:asker.uid,created:serverTimestamp(),memo:'Test refund',b:o.b,link:o.id,amount,account:1000})
 const e={...expense(o.b,amount),uid:judge.uid,id,type,link:o.id,ref:o.ref||o.id,party:o.party||'Till',vat:o.vat||0}
 await runTransaction(judge.db,async tx=>{
  const prev=(await tx.get(guard)).data()||{value:0,vat:0}
  tx.set(guard,{id,value:prev.value+amount,vat:prev.vat+e.vat})
  tx.set(judge.ref('finance',id),e)
  if(type==='Credit note'&&asker)tx.update(judge.ref('approvals',id),{state:'Approved',by:judge.uid,at:serverTimestamp()})
 })
}
await deny(settle(original,1,'Expense'))
await settle(original,35000,'Supplier payment')
await deny(settle(original,1,'Supplier payment'))
await deny(settle(sold,sold.amount,'Credit note',null))
await deny(settle(sold,sold.amount,'Credit note',a))
await deny(settle(sold,sold.amount,'Credit note',fin,fin))
await deny(settle(sold,sold.amount,'Credit note',a,mgr))
await deny(settle(sold,sold.amount,'Credit note',u))
await settle(sold,sold.amount,'Credit note',a,fin)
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
// Roles
const lose=who=>who.shift(b,null,s=>{s.qty.lot17-=1;return {...s.lots.lot17,lotId:'lot17',n:1,type:'Write-off'}})
await deny(lose(fin));await deny(lose(mgr));await deny(lose(a))
// Stock differences: asked by one person, approved by another, applied once.
const stockAsk=async(who,x={})=>{const id=crypto.randomUUID(),q={id,type:'Stock',kind:'Count',state:'Pending',b,lotId:'lot17',code:'lot17',sku:17,n:1,way:'out',memo:'Counted 0, expected 1',uid:who.uid,name:who.uid,created:serverTimestamp(),...x};await setDoc(who.ref('approvals',id),q);return q}
const settleStock=(who,q,x={})=>who.shift(q.b,'',s=>{inventory.adjust(s,q.lotId,x.n||q.n,q.way);return {...s.lots[q.lotId],lotId:q.lotId,n:q.n,type:q.way==='in'?'Count gain':'Write-off',...x}},q)
await deny(stockAsk(staff[1]));await deny(stockAsk(u,{state:'Approved'}))
const q1=await stockAsk(u)
await deny(updateDoc(u.ref('approvals',q1.id),{state:'Approved',by:u.uid,at:serverTimestamp()}))
await deny(updateDoc(mgr.ref('approvals',q1.id),{state:'Approved',by:mgr.uid,at:serverTimestamp()}))
await deny(settleStock(mgr,q1,{type:'Count gain'}))
await settleStock(mgr,q1);assert.equal((await stock(b)).qty.lot17,0);await deny(settleStock(fin,{...q1,way:'in'}))
const q2=await stockAsk(mgr,{way:'in',n:2});await deny(settleStock(mgr,q2));await deny(settleStock(fin,q2,{n:3}));await settleStock(fin,q2);assert.equal((await stock(b)).qty.lot17,2)
const q3=await stockAsk(mgr,{n:2});await settleStock(a,q3)
const mine=(c,shop)=>getDocs(sdk.query(collection(c.db,'approvals'),sdk.where('type','==','Stock'),sdk.where('b','==',shop),sdk.where('state','==','Pending')))
await mine(u,b);await deny(mine(u,names[1]))
const tally=(who,shop,x={})=>{const id=crypto.randomUUID();return setDoc(who.ref('branches',shop,'counts',id),{id,b:shop,date,batches:1,packs:0,short:1,over:0,value:-3500,memo:'',uid:who.uid,name:'n',created:serverTimestamp(),...x})}
await tally(u,b);await deny(tally(u,names[1]));await deny(tally(fin,b));await deny(tally(u,b,{date:day(-1)}))
// Recall: held batches cannot be sold or moved, and the person who held them cannot release them.
await deny(u.holdBatch('lot2',true));await mgr.holdBatch('lot2',true)
await assert.rejects(staff[2].sell({2:1},{...receipt(names[2],2),total:products[2][2]}),/available/)
{const k='lot2',c=staff[2],r={...receipt(names[2],2),total:products[2][2],cost:3500,tax:Math.round(products[2][2]*18/118),treatment:'Standard',ids:[k],cuts:{[k]:1},what:[2],batches:['x'],shift:c.sid,method:'Cash'}
 const forced=what=>runTransaction(c.db,async tx=>{const s=(await tx.get(c.stockRef(names[2]))).data();await c.reg.writeSale(tx,names[2],c.uid,{...r,what});tx.set(c.ref('branches',names[2],'sales',r.id,'proof','0'),{gross:r.total,cost:3500,tax:r.tax,created:serverTimestamp()});tx.set(c.stockRef(names[2]),{...s,qty:{...s.qty,[k]:s.qty[k]-1},ids:[k],lastSale:r.id,updated:serverTimestamp()});tx.set(c.ref('branches',names[2],'sales',r.id),{...r,what,uid:c.uid,paidAt:serverTimestamp()})})
 await deny(forced([2]))
 await deny(mgr.shift(names[2],names[5],(x,t)=>{x.qty[k]-=1;t.qty[k]=1;t.lots[k]=x.lots[k];return {...x.lots[k],lotId:k,n:1,type:'Transfer'}}))
 await assert.rejects(mgr.holdBatch('lot2',false),/different person/)
 await deny(updateDoc(mgr.stockRef(names[2]),{blocked:{},hold:k}));await deny(updateDoc(mgr.stockRef(names[2]),{blocked:{[k]:fin.uid},hold:k}))
 await fin.holdBatch('lot2',false)
 await deny(forced([5]));await forced([2])
}
await deny(mgr.tidyStock(b).then(()=>updateDoc(mgr.stockRef(b),{'lots.lot17':sdk.deleteField(),'qty.lot17':sdk.deleteField(),tidy:'lot17'})))
// Petty cash leaves the seller's own drawer, within limits, and the close expects it.
{const drawer=async(who,amount,x={})=>runTransaction(who.db,tx=>who.reg.payout(tx,x.b||b,who.uid,{id:crypto.randomUUID(),b:x.b||b,date,shift:who.sid,amount,debit:6030,memo:'Boda delivery',...x}))
 await deny(drawer(u,50001));await deny(drawer(u,1000,{debit:1010}));await deny(drawer(u,1000,{date:day(-1)}));await drawer(u,4000)
 await deny(updateDoc(u.reg.current(b,u.uid),{paid:0,updated:serverTimestamp()}));await drawer(u,50000);await deny(drawer(u,50000))
 {const c=staff[1],shop=names[1],s=await read(c.reg.current(shop,c.uid)),id='over';assert.equal(s.cash,0);await assert.rejects(drawer(c,20000,{b:shop}),/not that much/)
  await deny(runTransaction(c.db,async tx=>{tx.set(c.ref('branches',shop,'payouts',id),{id,b:shop,date,shift:s.id,amount:20000,debit:6030,memo:'Too much',uid:c.uid,created:serverTimestamp()});tx.set(c.reg.current(shop,c.uid),{...s,paid:20000,payout:id,updated:serverTimestamp()})}))}
 const s=await read(u.reg.current(b,u.uid));assert.equal(s.paid,54000)
 await deny(getDocs(collection(u.db,'branches',names[1],'payouts')));await getDocs(collection(fin.db,'branches',b,'payouts'))}
// Money above the limit needs an approved request that matches it.
{const big=(who,q,x={})=>runTransaction(who.db,async tx=>{const id=q?.id||crypto.randomUUID();tx.set(who.ref('finance',id),{...expense(b,500001),id,uid:who.uid,...x});if(q)tx.update(who.ref('approvals',id),{state:'Approved',by:who.uid,at:serverTimestamp()})})
 const askBig=async(who,x={})=>{const id=crypto.randomUUID(),q={id,type:'Entry',kind:'Expense',state:'Pending',b,amount:500001,account:1000,debit:6000,vat:0,date,memo:'Generator',uid:who.uid,name:'n',created:serverTimestamp(),...x};await setDoc(who.ref('approvals',id),q);return q}
 await deny(big(fin));await deny(askBig(u));const q=await askBig(fin);await deny(big(fin,q));await deny(big(mgr,q));await deny(big(fin2,q,{amount:600000}));await deny(big(fin2,q,{account:1010}));await big(fin2,q)
 await setDoc(fin.ref('finance','limit'),{...expense(b,500000),id:'limit',uid:fin.uid})}
// Closed totals and the Business Central account map belong to finance.
{const now=await read(a.ref('control','period')),bal=(who,id,x={})=>setDoc(who.ref('balances',id),{id,after:now.after,sums:{},uid:who.uid,created:serverTimestamp(),...x})
 await deny(bal(fin,now.id));await deny(bal(fin,'made-up'))
 await deny(setDoc(mgr.ref('settings','businessCentral'),{map:{},updated:serverTimestamp()}));await setDoc(fin.ref('settings','businessCentral'),{map:{1000:'10100'},updated:serverTimestamp()})}
{const part=k=>[a.ref('retailIntelligence',k),opData(a,1)];await versioned('Old Kampala_2026-12',1);await deny(setDoc(...part('anything')));await getDocs(collection(mgr.db,'retailIntelligence'));await deny(getDocs(collection(u.db,'retailIntelligence')))}
console.log('PASS counts, recall, petty cash, large entries, closed totals')
await deny(getDocs(collection(u.db,'approvals')));await deny(getDocs(collection(u.db,'deposits')));await deny(getDocs(collection(u.db,'finance')))
await getDocs(collection(mgr.db,'finance'));await getDocs(collection(fin.db,'inventoryEvents'))
await deny(setDoc(mgr.ref('finance','m1'),{...expense(b),id:'m1',uid:mgr.uid}))
await setDoc(fin.ref('finance','f1'),{...expense(b),id:'f1',uid:fin.uid})
await deny(runTransaction(fin.db,tx=>fin.reg.open(tx,b,fin.uid,fin.sid,0)))
await runTransaction(mgr.db,tx=>mgr.reg.open(tx,names[3],mgr.uid,mgr.sid,0))
// Deposits
const dep=(who,id,x={})=>setDoc(who.ref('deposits',id),{id,b,date,value:5000,ref:id,state:'Submitted',uid:who.uid,created:serverTimestamp(),...x})
const check=(who,id,x={})=>updateDoc(who.ref('deposits',id),{state:'Verified',evidence:'Line 4',by:who.uid,at:serverTimestamp(),...x})
await deny(dep(u,'d0'));await deny(dep(fin,'d0'));await deny(dep(mgr,'d0',{state:'Verified'}));await deny(dep(mgr,'d0',{date:day(-1)}))
await dep(mgr,'d1');await dep(a,'d2')
await deny(check(mgr,'d1'));await deny(check(a,'d2'));await deny(check(fin,'d1',{value:1}))
await check(fin,'d1');await check(a,'d1').then(()=>assert.fail(),()=>refused++);await check(fin,'d2')
console.log('PASS roles and deposits')
// Prices
const publish=async(who,rev,p,alone)=>runTransaction(who.db,async tx=>{
 if(alone!=='pointer')tx.set(who.ref('prices',String(rev)),{rev,p,reason:'Test prices',uid:who.uid,created:serverTimestamp()})
 if(alone!=='list')tx.set(who.ref('catalogue','current'),{rev,p,updated:serverTimestamp()})
})
const list=Array.from(products,x=>x[2]),dearer=list.map(n=>n+500)
for(const who of [u,fin])await deny(publish(who,1,dearer))
await deny(publish(mgr,2,dearer));await deny(publish(mgr,1,dearer,'list'));await deny(publish(mgr,1,dearer,'pointer'));await deny(publish(mgr,1,dearer.with(3,5)));await deny(publish(mgr,1,dearer.slice(1)))
dearer[22]=0;await publish(mgr,1,dearer)
await receiveLot(b,'unpriced',22,3);
assert.equal((await getDoc(client('guest2').ref('catalogue','current'))).data().rev,1)
await deny(getDoc(client('guest3').ref('prices','1')))
for(let i=0;i<24;i++)await receiveLot(b,'max'+i,18,2)
await assert.rejects(u.sell({18:1},{...receipt(b,18),total:list[18]}),/Prices were updated/)
await u.sell({18:1},{...receipt(b,18),total:list[18],rev:0,captured:dayValue(date)})
await u.loadPrices();assert.equal(u.prices[18][2],dearer[18])
await assert.rejects(u.sell({18:1},{...receipt(b,18),total:list[18]}),/mismatch/)
await deny(u.sell({22:1},{...receipt(b,22),total:0}))
await deny(u.sell({18:1,22:1},{...receipt(b,18),total:dearer[18]}))
// Largest possible sale: 24 batches, mobile money, loyalty card, pickup and published prices together.
const big=(await stock(b)).qty,packs=Object.entries(big).filter(([k,n])=>k.startsWith('max')&&n).reduce((n,x)=>n+x[1],0)
assert.equal(packs,47)
const pick=u.ref('branches',b,'orders','big')
await setDoc(pick,{items:['x'],total:24*dearer[18],rev:1,uid:u.uid,status:'Received',created:serverTimestamp()})
await assert.rejects(u.sell({18:1},{...receipt(b,18),total:dearer[18],order:'big'}))
await u.sell({18:47},{...receipt(b,18),total:47*dearer[18],order:'big',method:'MTN MoMo',member:'PEARL-MAXIMUM'})
assert.equal((await read(pick)).status,'Collected')
await publish(mgr,2,list)
await deny((async()=>{const r={...receipt(b,18)};return runTransaction(u.db,async tx=>{tx.update(u.ref('branches',b,'orders','big'),{status:'Ready'})})})())
console.log('PASS prices and largest sale')
for(const c of [a,...staff])await c.loadPrices()
assert.equal(details(await stock(b),18,date,expiry).available,0)
assert.deepEqual([...pulse()],[27,112,0,25,250])
for(let i=0;i<23;i++)assert.equal(skuOf('PC'+String(i+1).padStart(3,'0'),{},products),i)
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
 const end=await tx(t=>reg.close(t,name,uid,s.id,s.float+s.cash+5-(s.paid||0),s.count))
 assert.equal(end.variance,5)
 assert.equal((await read(reg.history(name,s.id))).variance,5)
 await deny(deleteDoc(reg.history(name,s.id)))
 await assert.rejects(cashier.sell(basket,{...r,id:crypto.randomUUID()}),/shift/)
}
console.log('PASS 18 closes, cancelled pickups, member stamps, duplicate network payments, void controls and scanners')
if(process.env.PEARL_UI)await (await import('./register-ui-test.mjs')).exercise({a,staff,names,stock,read,src,app,receiveLot,projectId,port,approveCredit:async id=>{const s=await read(a.ref('branches',names[0],'sales',id)),ask=(await rows('approvals')).find(x=>x.link===id);await runTransaction(fin.db,async tx=>{const guard=fin.ref('financeControl','paid-'+id);tx.set(guard,{id:ask.id,value:s.total,vat:s.tax});tx.set(fin.ref('finance',ask.id),{...expense(names[0],s.total),id:ask.id,type:'Credit note',link:id,ref:id,party:'',vat:s.tax,uid:fin.uid});tx.update(fin.ref('approvals',ask.id),{state:'Approved',by:fin.uid,at:serverTimestamp()})})}})
await deleteDoc(a.ref('staff',u.email))
await deny(getDoc(u.stockRef(b)))
console.log('PASS 24 batches, revocation and',refused,'expected denials')
