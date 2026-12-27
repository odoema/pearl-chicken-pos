// Audit: what can a dishonest cashier, manager or outsider get past the server rules? Emulator only.
import fs from 'node:fs'
const src=fs.readFileSync('emulator-test.mjs','utf8'),cut=src.slice(0,src.indexOf('const opRef=c=>'))
fs.writeFileSync('.probe.tmp.mjs',cut+`
const b='Mukono',i=names.indexOf(b),c=staff[i]
await setDoc(a.ref('staff',c.email),{branch:b})
await receiveLot(b,'A1',0,500);await receiveLot(b,'A2',3,500)
await runTransaction(c.db,tx=>c.reg.open(tx,b,c.uid,c.sid,0))
const out=[],attempt=async(name,fn)=>{let r='ALLOWED';try{await fn()}catch(e){r='blocked '+(e.code||e.message).slice(0,60)}out.push([r,name])}
const R=(x={})=>({...receipt(b,0),method:'Cash',...x})
await attempt('cashier records a sale below list price',()=>c.sell({0:2},R({total:1000})))
await attempt('cashier writes false item names on a correct-value receipt',()=>c.sell({0:2},R({items:['2 × Gizzards Plate 500 g — UGX 28,600']})))
await attempt('cashier books cash as MoMo with an invented reference',()=>c.sell({0:2},R({method:'MTN MoMo',paymentRef:'INVENTED-1'})))
await attempt('cashier records absurd change',()=>c.sell({0:2},R({change:900000000})))
await attempt('cashier sells more than stock',()=>c.sell({0:2000},R({total:2000*products[0][2]})))
await attempt('cashier edits a past sale',async()=>{const id=(await rows0('branches',b,'sales'))[0].id;await updateDoc(c.ref('branches',b,'sales',id),{total:1})})
await attempt('cashier deletes own shift to hide cash',()=>deleteDoc(c.reg.current(b,c.uid)))
await attempt('cashier reads another branch',()=>getDocs(collection(c.db,'branches','Bukoto','sales')))
await attempt('cashier makes self manager',()=>setDoc(c.ref('staff',c.email),{branch:b,role:'manager'}))
await attempt('cashier increases stock',()=>updateDoc(c.stockRef(b),{'qty.A1':9999}))
await attempt('cashier marks pickup collected without a sale',async()=>{const o=c.ref('branches',b,'orders','p1');await setDoc(o,{items:['x'],total:14300,uid:c.uid,status:'Received',created:serverTimestamp()});await updateDoc(o,{status:'Collected'})})
await attempt('manager writes off stock alone, no second person',()=>mgr.shift(b,null,s=>{s.qty.A2-=100;return {...s.lots.A2,lotId:'A2',n:100,type:'Write-off'}}))
await attempt('manager receives stock without an approver',()=>mgr.shift(b,null,s=>{const lot={sku:1,code:'M1',cost:1,tax:'Exempt',expiry,expires:dayValue(expiry)};receive(s,'M1',lot,50);return {...lot,type:'Received',n:50,lotId:'M1',input:0,supplier:'X',bill:'M1',pay:2000,due:day(7)}}))
await attempt('finance posts a large expense alone',()=>setDoc(fin.ref('finance','big'),{...expense0(b,50000000),id:'big',uid:fin.uid}))
await attempt('finance approves own refund request',async()=>{const id='self';await setDoc(fin.ref('approvals',id),{id,type:'Credit note',state:'Pending',uid:fin.uid,created:serverTimestamp(),memo:'Self refund',b,link:'x',amount:100,account:1000});await updateDoc(fin.ref('approvals',id),{state:'Approved',by:fin.uid,at:serverTimestamp()})})
await attempt('outsider reads staff list',()=>getDocs(collection(client('guest').db,'staff')))
await attempt('outsider with a Google login reads sales',()=>getDocs(collection(client('stranger').db,'branches',b,'sales')))
for(const o of out)console.log('PROBE '+o[0].padEnd(28)+' | '+o[1])
`.replace("await attempt('cashier records",`const rows0=async (...p)=>(await getDocs(collection(a.db,...p))).docs.map(d=>d.data())
const expense0=(b,amount)=>({type:'Expense',memo:'Test',amount,date,day:dayValue(date),b,account:1010,debit:6070,vat:0,created:serverTimestamp()})
const receipt=(shop,i,id=crypto.randomUUID())=>({shop,id,date,items:[products[i][0]],total:products[i][2]*2,change:0})
await attempt('cashier records`))
try{await import('./.probe.tmp.mjs')}finally{fs.unlinkSync('.probe.tmp.mjs')}
