import {initializeApp} from 'firebase/app'
import {initializeAuth,GoogleAuthProvider,signInWithPopup,signOut,browserPopupRedirectResolver,browserLocalPersistence} from 'firebase/auth'
import {getFirestore,doc,collection,getDoc,getDocs,query,where,orderBy,limit,startAfter,writeBatch,serverTimestamp,setDoc,deleteDoc,updateDoc} from 'firebase/firestore/lite'
let auth,db,admin=false,role='',ownRole=''
const ready=fetch('/__/firebase/init.json').then(r=>r.json()).then(config=>{
 try{localStorage.pearlConfig=JSON.stringify(config)}catch{}
 return config
}).catch(()=>JSON.parse(localStorage.pearlConfig)).then(config=>{
 const app=initializeApp(config)
 auth=initializeAuth(app,{persistence:browserLocalPersistence,popupRedirectResolver:browserPopupRedirectResolver})
 db=getFirestore(app)
}).catch(()=>{})
const ref=(...path)=>doc(db,...path)
// Who may do what. Security rules enforce the same split on the server.
const duties={sell:['owner','manager','cashier'],stock:['owner','manager'],prices:['owner','manager'],deposit:['owner','manager'],void:['owner','manager'],books:['owner','finance'],approve:['owner','finance'],staff:['owner']}
const can=job=>duties[job].includes(role)
const need=(job,who)=>{if(!can(job)){const e=Error(who+' only.');e.inventory=true;throw e}}
window.may=can
const coll=type=>collection(db,'branches',shop,type)
const run=fn=>async(...args)=>{try{await fn(...args)}catch(e){alert(e.inventory?e.message:'Action failed. Check your connection and access. '+(e.code||''))}}
const safe=escapeText
function leave(){
 localStorage.removeItem('pearl:till');restored=false
 active.clear();codesMap={};forgetRegisters();if(auth)signOut(auth)
 clearBoard();branch.disabled=false;admin=false;role=ownRole='';pos=false;lastSale=null;pickup=null;$('view').hidden=true;usePrices(basePrices,0);cart=carts[0];carts[1]={};branch.disabled=false;modal.close();modal.replaceChildren();render();menu()
 if(db)loadPrices().catch(()=>{})
}
window.logout=leave
$('mode').onclick=run(async()=>{
 if(pos)return leave()
 await ready
 if(!auth||!navigator.onLine)return alert('Connect to the internet to sign in. A till that was already open comes back by itself.')
 const provider=new GoogleAuthProvider()
 provider.setCustomParameters({prompt:'select_account'})
 const {user}=await signInWithPopup(auth,provider)
 try{await enter(user)}catch(e){leave();throw e}
})
const extraRoles=['director','auditor','supervisor','dispatch','quality','rider']
async function taskBoard(b=shop){
 const user=auth.currentUser,acting=role,office=admin&&can('stock')
 const valid=()=>pos&&!sample&&user===auth.currentUser&&role===acting
 if(!valid()||(!office&&!extraRoles.includes(acting)))return
 const audit=acting==='auditor',brief=acting==='director'
 const results=brief?await getDoc(ref('briefings','current')):await getDocs(audit?query(collection(db,'operationHistory'),orderBy('record.updated','desc'),limit(100)):query(collection(db,'shipments'),where('b','==',b)))
 if(!valid())return
 modal.close();branch.disabled=true;document.querySelector('main').hidden=true;board.hidden=false
 board.innerHTML='<section id=ops><h1>'+safe(brief?'Network overview':audit?'Operations history':'Shipments · '+b)+'</h1><div class="row tools" id=tools></div><div class=bookPaper id=jobs style="overflow-wrap:anywhere"></div></section>'
 const add=(el,label,fn)=>{const x=document.createElement('button');x.textContent=label;x.onclick=run(async()=>{if(!valid())return;x.disabled=true;try{await fn()}finally{x.disabled=false}});el.append(x)}
 const line=text=>{const r=document.createElement('article');r.textContent=text;$('jobs').append(r);return r}
 add($('tools'),'Refresh',()=>taskBoard(b))
 if(office){
  add($('tools'),'Sales dashboard',()=>dashboard(true))
  const select=document.createElement('select')
  for(const name of keys)select.add(new Option(name,name,false,name===b))
  select.onchange=run(()=>taskBoard(select.value));$('tools').append(select)
 }
 if(brief){
  const summary=results.data()
  if(!summary)return line('No overview published yet.')
  line(summary.from+' – '+summary.to+' · Published '+summary.updated.toDate().toLocaleString('en-GB',{timeZone:'Africa/Kampala'})+' EAT · Read only')
  const max=Math.max(1,...summary.rows.map(x=>x.sales))
  line('Total sales · '+money(summary.rows.reduce((n,x)=>n+x.sales,0)))
  for(const x of summary.rows){
   const row=line(x.b+' · '+money(x.sales)+' · '+x.count+' receipts · '+x.low+' low stock lines · '+x.soon+' packs due soon')
   const bar=document.createElement('meter');bar.max=max;bar.value=x.sales;bar.style.cssText='display:block;width:100%;height:24px';row.append(bar)
  }
  return
 }
 if(audit){
  line('Latest 100 saved revisions · Read only')
  for(const d of results.docs){const {key,record:r}=d.data();const row=line(key+' · revision '+r.rev+' · '+r.updated.toDate().toISOString()+' · '+r.actor)
   add(row,'Inspect snapshot',()=>show('Saved revision','<pre style="white-space:pre-wrap;overflow-wrap:anywhere">'+safe(JSON.stringify(JSON.parse(r.payload),null,2))+'</pre>'))}
  return
 }
 const change=async(d,state,patch)=>{
  if(!valid())return
  const fields={...patch,state,updated:serverTimestamp(),actor:user.uid,rev:(d?.data().rev||0)+1}
  if(d)await updateDoc(d.ref,fields)
  else await setDoc(doc(collection(db,'shipments')),{...fields,b})
  if(valid())await taskBoard(b)
 }
 const ask=(label,max,min=1)=>{const v=prompt(label);if(!v?.trim())return null;const n=Number(v);if(!Number.isSafeInteger(n)||n<min||n>max)warn('Enter '+min+' to '+max);return n}
 if(office||acting==='supervisor')add($('tools'),'Request stock',()=>{
  const sku=ask(products.map((_,i)=>(i+1)+' '+skuName(i)).join('\n'),products.length)
  if(sku){const requested=ask('Packs requested',99999);if(requested)return change(null,'Requested',{sku:sku-1,requested})}
 })
 line('Shipment confirmations record delivery evidence. Post stock separately after checking the delivery.')
 for(const d of results.docs.sort((a,b)=>b.data().updated.toMillis()-a.data().updated.toMillis())){
  const r=d.data(),row=line([skuName(r.sku),r.state,r.requested+' requested',r.qty&&r.qty+' allocated',r.lot,r.note,r.accepted!=null?r.accepted+' accepted':'',r.proof,r.updated.toDate().toISOString()].filter(Boolean).join(' · '))
  if(office||acting==='dispatch'){
   if(r.state==='Requested')add(row,'Allocate',()=>{const qty=ask('Packs allocated',r.requested);if(qty)return change(d,'Allocated',{qty})})
   if(r.state==='Allocated')add(row,'Dispatch',()=>{const lot=prompt('Batch code')?.trim(),note=prompt('Dispatch note')?.trim();if(lot&&note)return change(d,'Dispatched',{lot,note})})
  }
  if((office||acting==='supervisor')&&r.state==='Dispatched')add(row,'Receive',()=>{const accepted=ask('Packs accepted',r.qty,0),proof=prompt('Delivery evidence')?.trim();if(proof&&accepted!==null)return change(d,'Received',{accepted,proof})})
 }
}
async function shareBrief(){
 if(!pos||!admin||sample||!source||!stocks)return
 const {from,to}=state
 const rows=keys.map(b=>({b,sales:sumRows(source[b].sales),count:source[b].sales.length,low:stocks[b].filter(x=>x.low).length,soon:roll(stocks[b],'soon')})).sort((a,b)=>b.sales-a.sales)
 if(confirm('Publish all branches for '+from+' to '+to+' to read-only directors? Includes every tender and product.')){await setDoc(ref('briefings','current'),{from,to,rows,updated:serverTimestamp()});alert('Overview published.')}
}
async function enter(user,back){
  try{await getDoc(ref('control','access'));admin=true;role='owner'}
  catch(e){if(e.code!=='permission-denied')throw e;admin=false}
  const staff=admin?null:(await getDoc(ref('staff',user.email))).data()
  if(staff){role=staff.role||'cashier';admin=['manager','finance'].includes(role)}
  ownRole=role
  if(extraRoles.includes(role)){pos=true;shop=staff.branch;branch.value=shop;branch.disabled=true;$('mode').textContent='Sign out';return taskBoard(shop)}
  if(!admin){
   const b=staff?.branch
   if(b&&!Object.hasOwn(shops,b)){
    const site=await getDoc(ref('retailSites',b))
    if(site.exists()){enableSite(b,site.data().enabled);restoreBranch()}
   }
   if(!Object.hasOwn(shops,b)){leave();return alert('No branch assigned. Ask the administrator to add your Google email.')}
   shop=branch.value=b;branch.disabled=true
  }
  pos=true;cart=carts[1];render();if(admin&&back?.state&&can('sell')){
   const sites=await getDocs(collection(db,'retailSites'))
   sites.docs.forEach(x=>enableSite(x.id,x.data().enabled));openTill(back.b)
  }else if(admin){await flipDemo();if(can('sell'))openTill()}else await reconnect()
  keepTill()
}
// A till that loses power or reloads comes back, even with no internet. A sign-in lasts one 16-hour working day.
let restored=false
const savedTill=()=>{try{const t=JSON.parse(localStorage['pearl:till']);return t.until>Date.now()?t:null}catch{return null}}
function keepTill(){
 const uid=auth?.currentUser?.uid
 if(!pos||sample||!uid||!db)return
 const old=savedTill(),b=shop,state=active.get('LIVE|'+uid+'|'+b)
 try{localStorage['pearl:till']=JSON.stringify({uid,role:ownRole,b,until:old?.uid===uid?old.until:Date.now()+16*3600000,prices:products.map(x=>x[2]),rev:priceRev,codes:codesMap,state:state||null})}catch{}
}
function restoreTill(t){
 if(t.uid!==auth.currentUser.uid||!t.state||!Object.hasOwn(shops,t.b)){alert('No internet, and no open shift is saved on this device. Reconnect to sign in.');return}
 role=ownRole=t.role;admin=false;restored=true;shop=branch.value=t.b;branch.disabled=true
 usePrices(t.prices,t.rev);codesMap=t.codes||{};active.set('LIVE|'+t.uid+'|'+t.b,t.state)
 pos=true;cart=carts[1];menu();render()
}
// Once the internet returns, check the person still has access before anything syncs.
async function verifyRestored(){
 const basket=carts[1]
 const t=savedTill()
 restored=false
 try{await enter(auth.currentUser,t)}catch(e){if(e.code==='permission-denied')leave();else restored=true;throw e}
 if(Object.keys(basket).length&&pos&&board.hidden){cart=carts[1]=basket;render()}
}
async function comeBack(){
 await auth.authStateReady()
 if(!auth.currentUser||pos)return
 const t=savedTill()
 if(!t||t.uid!==auth.currentUser.uid)return leave()
 if(!navigator.onLine)return restoreTill(t)
 try{await enter(auth.currentUser,t)}catch(e){if(e.code==='permission-denied')leave();else{pos=false;restoreTill(t)}}
}
window.isManager=()=>admin
window.manage=run(async()=>{
 if(!can('staff')||sample)return;const staff=await getDocs(collection(db,'staff'))
 const codes=(await getDoc(ref('merchants',shop))).data()||{}
 show('Staff · '+shop,'<p>Owner · '+safe(auth.currentUser.email)+'</p><label>Staff Google email<input id=email type=email placeholder="staff@example.com"></label><label>Role<select id=staffRole><option value=cashier>Cashier · sells at '+shop+' only</option><option value=manager>Manager · stock, prices, deposits, refund requests</option><option value=finance>Finance · books, approvals, no selling</option>'+extraRoles.map(r=>'<option value="'+r+'">'+r+' · '+(['director','auditor'].includes(r)?'network read only':shop+' shipments'+(['quality','rider'].includes(r)?' read only':''))+'</option>').join('')+'</select></label><button class="full dark" id=add>Save staff member</button><small>This replaces any previous role and branch. Refunds, deposits and reopening a period always need two different people.</small>'+staff.docs.map(d=>'<p>'+safe(d.id)+' · '+safe(d.data().role||'cashier')+' · '+safe(['manager','finance'].includes(d.data().role)?'all branches':d.data().branch)+' <button class=revoke>Revoke</button></p>').join('')+'<hr><h3>Merchant codes</h3><small>Only enter codes verified by management. Blank disables payment.</small><label>MTN MoMo<input id=mtn inputmode=numeric></label><label>Airtel Money<input id=airtel inputmode=numeric></label><button class="full dark" id=codes>Save codes for '+shop+'</button>')
 $('add').onclick=run(async()=>{
 const email=$('email').value.trim().toLowerCase()
 if(!email||!$('email').checkValidity()||email.includes('/')||email===auth.currentUser.email)return alert('Enter a valid staff Google email.')
 const duty=$('staffRole').value
 if(confirm('Give '+email+' the '+duty+' role'+(!['owner','manager','finance','director','auditor'].includes(duty)?' at '+shop:' for all branches')+'?')){await setDoc(ref('staff',email),{branch:shop,role:duty});manage()}
 })
 modal.querySelectorAll('.revoke').forEach((el,i)=>el.onclick=run(async()=>{if(confirm('Revoke '+staff.docs[i].id+'?')){await deleteDoc(staff.docs[i].ref);manage()}}))
 $('mtn').value=codes.mtn||'';$('airtel').value=codes.airtel||''
 $('codes').onclick=run(async()=>{
 const mtn=$('mtn').value.trim(),airtel=$('airtel').value.trim()
 if((mtn&&!/^\d{6}$/.test(mtn))||(airtel&&!/^\d{4,12}$/.test(airtel)))return alert('Check the numeric merchant codes.')
 if(confirm('Publish these verified codes for '+shop+'?')){await setDoc(ref('merchants',shop),{mtn,airtel});modal.close()}
 })
})
window.wallet=run(async()=>{
 const b=shop,amount=total
 show('Mobile money','<p>Checking '+b+' merchant codes…</p>')
 await ready
 let codes={}
 try{codes=(await getDoc(ref('merchants',b))).data()||{}}catch{}
 if(!modal.open||b!==shop||!modal.textContent.includes('Checking'))return
 show('Pay at pickup','<h3>'+b+' · '+money(amount)+'</h3><p>Confirm the final price and merchant name at the counter. Use your registered SIM. Enter your PIN only in the network prompt.</p>'+[['MTN MoMo','*165*3#',codes.mtn],['Airtel Money','*185#',codes.airtel]].map(([name,dial,code])=>'<hr><b>'+name+' · '+dial+'</b>'+(code?'<p>Choose merchant payment. Enter code <b>'+safe(code)+'</b> and the confirmed amount.</p><a class="full dark" href="tel:'+dial.replace('#','%23')+'">Dial '+dial+'</a>':'<small>Awaiting verified merchant code. Pay at the counter.</small>')).join('')+'<button class=full onclick="document.getElementById(\'checkout\').click()">Back to pickup</button>')
})
window.report=run(async(all=false)=>{
 const day=new Date().toLocaleDateString('sv-SE',{timeZone:'Africa/Kampala'})
 const start=new Date(day+'T00:00:00+03:00')
 const list=all&&admin?Object.keys(shops):[shop]
 const groups=sample?list.map(b=>sample[b].sales.filter(r=>!r.day).slice().reverse()):await Promise.all(list.map(async b=>(await getDocs(query(collection(db,'branches',b,'sales'),where('paidAt','>=',start),orderBy('paidAt','desc')))).docs.map(d=>d.data())))
 if(!pos)return
 const sales=groups.flat(),sum=rows=>rows.reduce((n,r)=>n+r.total,0)
 show(sample?'DEMO · Daily close':'Daily close','<p>'+day+' · '+(all?'All shops':shop)+' · '+sales.length+' sales</p><h2>'+money(sum(sales))+'</h2><hr>'+['Cash','MTN MoMo','Airtel Money','Card'].map(m=>'<p class=row>'+m+'<b class=push>'+money(sum(sales.filter(r=>r.method===m)))+'</b></p>').join('')+'<input type=number id=counted placeholder="Cash counted excluding float"><b id=variance></b><button class="dark full" id=download>Export CSV</button>'+(admin&&!all?'<button class=full onclick="report(true)">Compare 18 branches</button>':'')+(all?list.map((s,i)=>'<p class=row>'+s+'<b class=push>'+money(sum(groups[i]))+'</b></p>').join(''):'')+sales.map(r=>'<button class="full ticket"><span>'+safe(r.shop)+' · '+safe(r.id)+'</span><b>'+money(r.total)+'</b></button>').join(''))
 $('counted').oninput=()=>{$('variance').textContent='Difference '+money(Number($('counted').value)-sum(sales.filter(r=>r.method==='Cash')))}
 modal.querySelectorAll('.ticket').forEach((b,i)=>b.onclick=()=>receipt(sales[i]))
 $('download').onclick=()=>{
 const rows=[['Branch','Receipt','UTC','Payment','UGX','Items','Staff UID'],...sales.map(r=>[r.shop,r.id,r.paidAt.toDate().toISOString(),r.method,r.total,r.items.join(' | '),r.uid])]
 const csv=rows.map(row=>row.map(v=>'"'+String(v).replace(/^[\s=+@-]/,"'$&").replaceAll('"','""')+'"').join(',')).join('\r\n')
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([csv],{type:'text/csv'}));a.download=(sample?'DEMO-':'Pearl-')+day+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)
 }
})
window.trackPickup=run(async()=>{
 const code=prompt('Private pickup code from your message')?.trim().toLowerCase()
 if(!code)return
 if(!/^[a-f0-9]{32}$/.test(code))return alert('Check the 32-character code.')
 await ready
 const r=(await getDoc(ref('pickupStatus',code))).data()
 alert(r?r.b+' · '+r.status+' · '+r.updated.toDate().toLocaleString('en-GB',{timeZone:'Africa/Kampala'})+' EAT':'No acknowledgement yet. Confirm with the branch.')
})
async function savePickup(d,data,create=false){
 if(!/^[a-f0-9]{32}$/.test(d.id))return create?setDoc(d,data):updateDoc(d,data)
 const batch=writeBatch(db)
 if(create)batch.set(d,data);else batch.update(d,data)
 batch.set(ref('pickupStatus',d.id),{b:d.parent.parent.id,status:data.status,updated:serverTimestamp()})
 await batch.commit()
}
window.queueView=run(async()=>{
 const docs=sample?sample[shop].orders.map(r=>({data:()=>r,id:r.id,ref:r})):(await getDocs(query(coll('orders'),orderBy('created','desc'),limit(50)))).docs
 if(!pos)return
 show((sample?'DEMO · ':'')+shop+' pickups','<small>Latest 50 staff-entered pickups · Refresh to sync</small><button class=full onclick="queueView()">Refresh</button>'+(cart&&total?'<button class="full dark" id=hold>Save basket as pickup · '+money(total)+'</button>':'')+docs.map((d,n)=>{let r=d.data();return '<hr><b>'+safe(d.id.slice(0,8))+' · '+money(r.total)+'</b><p>'+r.items.map(safe).join('<br>')+'</p><select class=status>'+['Received','Preparing','Ready',...(r.status==='Collected'?['Collected']:[]),'Cancelled'].map(s=>'<option '+(r.status===s?'selected':'')+' '+(s==='Received'?'disabled':'')+'>'+s+'</option>').join('')+'</select>'+(['Collected','Cancelled'].includes(r.status)?(r.sale?'<small>Paid · receipt '+safe(r.sale)+'</small>':''):can('sell')?'<button class="full dark handover" data-n="'+n+'">Take payment & hand over</button>':'')}).join(''))
 modal.querySelectorAll('.handover').forEach(b=>b.onclick=run(async()=>startHandover(docs[+b.dataset.n])))
 if($('hold'))$('hold').onclick=run(async()=>{const token=sample?'':prompt('Customer pickup code, or leave blank for a counter pickup','')?.trim().toLowerCase()
 if(token==null)return
 if(token&&!/^[a-f0-9]{32}$/.test(token))return alert('Check the pickup code.')
 const d=token?doc(coll('orders'),token):doc(coll('orders'));$('hold').disabled=true;if(sample)sample[shop].orders.unshift({id:d.id.slice(0,6),items:lines(cart),total,rev:priceRev,status:"Received"});else await savePickup(d,{uid:auth.currentUser.uid,items:lines(cart),total,rev:priceRev,status:'Received',created:serverTimestamp()},true);cart=carts[1]={};render();queueView()})
 modal.querySelectorAll('.status').forEach((el,i)=>{
 el.disabled=['Collected','Cancelled'].includes(docs[i].data().status);const a=document.createElement('button');a.textContent='Print pickup ticket';a.className='full';el.after(a)
 a.onclick=()=>{const r=docs[i].data();show(workspace()+' · Pickup ticket','<h3>'+safe(shop)+'</h3><p>'+safe(docs[i].id)+' · '+safe(r.status)+'</p>'+r.items.map(safe).join('<br>')+'<h3>'+money(r.total)+'</h3><p>Pickup request only · Payment unverified</p><button class=full onclick="print()">Print / Save PDF</button>')}
 })
 modal.querySelectorAll('.status').forEach((el,i)=>el.onchange=run(async()=>{if(el.value==='Cancelled'){if(!can('void')){alert('Manager approval required.');return queueView()}const reason=prompt('Manager cancellation reason');if(!reason||reason.trim().length<5)return queueView();const update={status:el.value,reason:reason.trim(),approvedBy:actor(),cancelled:serverTimestamp()};if(sample)Object.assign(docs[i].ref,update);else await savePickup(docs[i].ref,update)}else if(sample)docs[i].ref.status=el.value;else await savePickup(docs[i].ref,{status:el.value});queueView()}))
})
$('mode').disabled=false

let sample=null,liveData=null
const board=document.createElement('div')
board.id='board'
const titleShop=document.title
const brand=document.querySelector('nav strong')
// Always one tap between the till and the dashboard.
function viewSwitch(){
 const v=$('view'),toTill=!board.hidden
 v.hidden=!pos||!admin||(toTill&&!can('sell'))
 v.textContent=toTill?'Point of sale':'Dashboard'
}
$('view').onclick=()=>board.hidden?dashboard():openTill()
const syncBrand=()=>{
 const mgmt=!board.hidden
 brand.textContent=mgmt?'Retail Intelligence':'Pearl Chicken'
 document.title=mgmt?'Biyinzika Retail Intelligence':titleShop
 viewSwitch()
}
new MutationObserver(syncBrand).observe(board,{attributes:true,attributeFilter:['hidden']})
board.hidden=true
 document.body.append(board)
const sumRows=rows=>rows.reduce((a,x)=>a+x.total,0)
const kDay=(i=0)=>new Date(Date.now()-86400000*i).toLocaleDateString('sv-SE',{timeZone:'Africa/Kampala'})
const emptyBoard=()=>{board.replaceChildren();board.hidden=true;restoreBranch();document.querySelector('main').hidden=false;branch.disabled=pos&&!admin}
window.inDemo=()=>!!sample
window.clearBoard=()=>{resetSites();forgetBooks();disposeAnalytics();sample=null;stockDemo=null;liveData=null;emptyBoard()}
window.flipDemo=run(async()=>{
 if(!admin||!pos)return
 if(total&&!confirm('Clear the current basket and change workspaces?'))return
 forgetRegisters();if(sample){
 const old=sample
 const sites=await getDocs(collection(db,'retailSites'))
 if(!admin||!pos||sample!==old)return
 forgetBooks();sample=null;stockDemo=null;liveData=null;resetSites();role=ownRole;await loadPrices()
 sites.docs.forEach(x=>enableSite(x.id,x.data().enabled));restoreBranch()
 }
 else{
 board.inert=true
 let snapshots
 try{snapshots=await getDocs(collection(db,'managementDemo'))}finally{board.inert=false}
 if(!admin||!pos)return
 if(snapshots.size!==18)return alert('Demo snapshots incomplete.')
 resetSites();usePrices(basePrices,0)
 sample=Object.fromEntries(snapshots.docs.map(d=>[d.id,JSON.parse(d.data().payload)]))
 stockDemo=seedInventory(Object.fromEntries(Object.keys(shops).map(b=>[b,sample[b]])),products,kDay)
 for(const v of Object.values(sample))for(const r of v.sales){
 const t=new Date(Date.parse(kDay(r.day)+'T00:00:00+03:00')+r.minute*60000)
 r.date='DEMO · '+t.toLocaleString('en-GB',{timeZone:'Africa/Kampala'});r.paidAt={toDate:()=>t}
 }
 forgetBooks();simEvents=demoBooks(sample,stockDemo,products,kDay)
 // Give historical simulation receipts illustrative lot links without changing stock.
 for(const b of keys){
  const lots=Object.values(stockDemo[b].lots)
  for(const r of sample[b].sales)if(!r.batches?.length){
   r.batches=itemsOf(r,products).flatMap(({i,q})=>{
    const lot=lots.find(x=>x.sku===i&&x.expiry>=kDay(r.day))
    return lot?[lot.code+' × '+q]:[]
   })
  }
 }
 }
 disposeAnalytics();cart=carts[1]={};render();await dashboard();scrollTo(0,0)
})
window.openTill=b=>{
 if(b&&b!==shop&&total&&!confirm('Clear basket and switch branch?'))return
 if(b&&b!==shop){shop=branch.value=b;cart=carts[1]={}}
 requestId++;lastSale=null;emptyBoard();render();scrollTo(0,0);reconnect()
}
import {runTransaction} from 'firebase/firestore/lite'
import {blank,receive,deduct,transfer,details,seedInventory,label,adjust,spent} from './inventory.mjs'
let stockDemo=null
const stockRef=b=>ref('inventory',b)
const skuName=i=>label(products,i)
const statusOf=(s,i)=>{const d=details(s,i,kDay(),kDay(-3));return products[i][2]?d:{...d,low:false}}
const readStock=async b=>stockDemo?stockDemo[b]:(await getDoc(stockRef(b))).data()||blank()
const stockMap=async names=>stockDemo||Object.fromEntries(await Promise.all(names.map(async b=>[b,await readStock(b)])))
function rowsOf(map,names){
 return names.flatMap(b=>products.map((_,i)=>({b,i,...statusOf(map[b],i)})))
}
const roll=(rows,key)=>rows.reduce((a,r)=>a+Number(r[key]),0)
function warn(msg){const e=Error(msg);e.inventory=true;throw e}
function take(s,basket){
 try{return deduct(s,basket,kDay(),products)}catch(e){warn(e.message)}
}
// Prices. Version 0 is the list built into the app. Later versions live in Firestore.
const basePrices=products.map(x=>x[2])
let demoPriceLog=[]
function usePrices(list,rev){products.forEach((x,i)=>x[2]=list[i]);priceRev=rev}
async function productsAt(rev){
 if(rev===priceRev)return products
 const list=rev?(await getDoc(ref('prices',String(rev)))).data()?.p:basePrices
 if(!list)warn('Price list '+rev+' is unavailable.')
 return products.map((x,i)=>[x[0],x[1],list[i],...x.slice(3)])
}
async function loadPrices(){
 if(sample)return
 const now=(await getDoc(ref('catalogue','current'))).data()
 if(sample||(now?.rev||0)===priceRev)return
 usePrices(now?.p||basePrices,now?.rev||0);menu();render()
}
const openPickup=o=>['Received','Preparing','Ready'].includes(o?.status)
window.stockCheck=async()=>{
 const b=shop,basket=JSON.stringify(cart)
 try{
  await periodCheck(kDay());const s=await readStock(b)
  if(!pos||shop!==b||basket!==JSON.stringify(cart))return false
  const planned=take(structuredClone(s),cart);saleCost(s,planned.cuts,products);return true
 }catch(e){alert(e.inventory?e.message:'Cannot verify stock. Reconnect before taking payment.');return false}
}
window.saveSale=async (r,selected=cart)=>{
 await periodCheck(kDay());const b=r.shop,basket={...selected}
 r.rev??=priceRev
 const priced=await productsAt(r.rev)
 let notices=[]
 const apply=s=>{
  const {ids,cuts}=take(s,basket)
  const value=saleCost(s,cuts,priced)
  if(value.gross!==r.total)warn('Price or product mismatch.')
  Object.assign(r,{tax:value.tax,cost:value.cost,treatment:value.treatment})
  notices=Object.keys(basket).filter(i=>statusOf(s,+i).low).map(i=>skuName(+i)+' · '+statusOf(s,+i).available+' left')
  Object.assign(r,{ids,cuts,what:ids.map(k=>s.lots[k].sku),batches:ids.map(k=>s.lots[k].code+' × '+cuts[k])})
  return {...s,ids,lastSale:r.id}
 }
 if(sample){
  const planned=apply(structuredClone(stockDemo[b]))
  const order=r.order&&sample[b].orders.find(o=>o.id===r.order)
  if(r.order&&!openPickup(order))warn('This pickup is already closed.')
  demoShiftSale(r);stockDemo[b]=planned
  if(order)Object.assign(order,{status:'Collected',sale:r.id})
  r.alerts=notices;sample[b].sales.push({...r,day:0,uid:'Demo till',paidAt:{toDate:()=>new Date()}})
  return
 }
 liveData=null
 await runTransaction(db,async tx=>{
  await periodCheck(kDay(),tx);const stock=stockRef(b),s=(await tx.get(stock)).data()||blank()
  const latest=(await tx.get(ref('catalogue','current'))).data()?.rev||0
  if(latest!==r.rev&&!(r.captured&&r.rev===latest-1)){const e=Error('Prices were updated. Check the new total and try again.');e.inventory=e.prices=true;throw e}
  const order=r.order?ref('branches',b,'orders',r.order):null
  if(order&&!openPickup((await tx.get(order)).data()))warn('This pickup is already closed.')
  const next=apply(s)
  const parts=proofParts(s,r.cuts,priced)
  await registerOps.writeSale(tx,b,auth.currentUser.uid,r)
  parts.forEach((part,i)=>tx.set(ref('branches',b,'sales',r.id,'proof',String(i)),{...part,created:serverTimestamp()}))
  tx.set(stock,{...next,updated:serverTimestamp()})
  tx.set(ref('branches',b,'sales',r.id),{...r,uid:auth.currentUser.uid,paidAt:serverTimestamp()})
  if(order)tx.update(order,{status:'Collected',sale:r.id})
  if(order&&/^[a-f0-9]{32}$/.test(r.order))tx.set(ref('pickupStatus',r.order),{b,status:'Collected',updated:serverTimestamp()})
 }).catch(async e=>{if(e.prices)await loadPrices();throw e})
 r.alerts=notices
}
// ask: an approved request. Its event shares the request's ID and commit.
const shift=async(b,other,action,ask)=>{
 if(!admin||!pos)return
 if(!ask)need('stock','Managers')
 await periodCheck(kDay());const id=ask?.id||crypto.randomUUID()
 function apply(s,t){
  const event={...action(s,t),id,date:kDay(),recorded:Date.now(),from:b,to:other||''}
  for(const inv of [s,t].filter(Boolean)){
   inv.log=[event,...inv.log].slice(0,60)
   inv.lastEvent=id
  }
  return event
 }
 if(sample){
  const s=structuredClone(stockDemo[b]),t=other?structuredClone(stockDemo[other]):null
  const m=apply(s,t),entry=movement(m);if(!entry)otherLog.push(stamp(m))
  if(entry){
   if(entry.ref&&simEvents.some(x=>x.type==='Received'&&x.b===b&&x.ref===entry.ref&&x.party===entry.party))throw Error('Duplicate supplier bill for this branch.')
   post(entry);simEvents.push(stamp(entry))
  }
  stockDemo[b]=s;if(other)stockDemo[other]=t
 }else{
  await runTransaction(db,async tx=>{
   await periodCheck(kDay(),tx);const s=(await tx.get(stockRef(b))).data()||blank()
   const t=other?(await tx.get(stockRef(other))).data()||blank():null
   const event=apply(s,t)
   if(event.type==='Received'){
    const guard=ref('financeControl','bill-'+encodeURIComponent([b,event.supplier,event.bill].join('|').toLowerCase()))
    if((await tx.get(guard)).exists())throw Error('Duplicate supplier bill for this branch.')
    event.guard=guard.id;tx.set(guard,{id})
   }
   if(movement(event))post(movement(event))
   tx.set(stockRef(b),s)
   if(other)tx.set(stockRef(other),t)
   tx.set(ref('inventoryEvents',id),{...event,uid:auth.currentUser.uid,created:serverTimestamp()})
   if(ask)tx.update(ref('approvals',id),{state:'Approved',by:auth.currentUser.uid,at:serverTimestamp()})
  })
  if(!ask)tidyStock(b).catch(()=>{})
 }
}
// Sold-out batches leave the shop's stock record 60 days after expiry. Receipts and stock history keep them.
async function tidyStock(b){
 for(let i=0;i<10&&pos&&!sample;i++){
  const more=await runTransaction(db,async tx=>{
   const s=(await tx.get(stockRef(b))).data(),k=s&&spent(s,kDay(60))[0]
   if(!k)return false
   const lots={...s.lots},qty={...s.qty};delete lots[k];delete qty[k]
   tx.set(stockRef(b),{...s,lots,qty,tidy:k});return true
  })
  if(!more)return
 }
}
// Recall: hold or release a batch code at every shop.
async function holdBatch(code,on){
 const todo=[]
 for(const b of keys){
  const s=await readStock(b)
  for(const k of Object.keys(s.lots))if(s.lots[k].code===code&&!!s.blocked?.[k]!==on){
   if(!on&&s.blocked[k]===actor())throw Error('You placed this hold. A different person must release it.')
   todo.push([b,k])
  }
 }
 const change=(s,k)=>{const blocked={...s.blocked};if(on)blocked[k]=actor();else delete blocked[k];return {...s,blocked,hold:k}}
 for(const [b,k] of todo){
  if(sample)Object.assign(stockDemo[b],change(stockDemo[b],k))
  else await runTransaction(db,async tx=>{
   const s=(await tx.get(stockRef(b))).data()
   if(s.lots[k]&&!!s.blocked?.[k]!==on)tx.set(stockRef(b),change(s,k))
  }).catch(()=>{throw Error('Could not '+(on?'block':'release')+' '+code+' at '+b+'. Reconnect and do this again; shops already done are skipped.')})
  if(opInventory?.[b])Object.assign(opInventory[b],change(opInventory[b],k))
 }
}
const pendingStock=async b=>sample?demoApprovals.filter(a=>a.type==='Stock'&&a.b===b&&a.state==='Pending'):(await getDocs(query(collection(db,'approvals'),where('type','==','Stock'),where('b','==',b),where('state','==','Pending')))).docs.map(d=>d.data())
const demoCounts=[]
const nameOf=()=>sample?role:auth.currentUser.email||role
// Blind stock count: the expected figure stays hidden until the count is sent.
window.stockCount=run(async()=>{
 if(!pos)return
 need('sell','Selling staff')
 const b=shop
 if((await pendingStock(b)).length)warn('Earlier stock differences at '+b+' are still waiting for a decision. Ask a manager to open Approvals first.')
 let s=await readStock(b)
 const last=(sample?demoCounts.filter(c=>c.b===b).slice(0,5):(await getDocs(query(coll('counts'),orderBy('created','desc'),limit(5)))).docs.map(d=>d.data()))
 if(!pos||shop!==b)return
 const lots=Object.keys(s.lots).filter(k=>s.qty[k]>0||s.lots[k].expiry>=kDay()).sort((x,y)=>s.lots[x].sku-s.lots[y].sku||s.lots[x].expiry.localeCompare(s.lots[y].expiry))
 if(!lots.length)warn('No batches are recorded at '+b+' yet.')
 show(workspace()+' · Stock count','<p>'+safe(b)+' · Count the packs on the shelf for each batch. Do it when no one is selling. Enter 0 if there are none.</p><form id=countForm><div class=priceRows>'+lots.map(k=>'<label><span>'+safe(skuName(s.lots[k].sku))+'<br><small>'+safe(s.lots[k].code)+' · expires '+safe(niceDate(s.lots[k].expiry))+(s.blocked?.[k]?' · on recall':'')+'</small></span><input type=number inputmode=numeric min=0 max=99999 step=1 required></label>').join('')+'</div><label>Note · optional<input id=countNote maxlength=60></label><button class="full dark">Compare with records</button></form><h3>Recent counts</h3>'+(last.map(c=>'<p class=movement><b>'+safe(niceDate(c.date))+' · '+safe(c.name||c.uid)+'</b><br>'+c.batches+' batches · '+c.short+' packs short · '+c.over+' over</p>').join('')||'<small>None yet.</small>'))
 $('countForm').onsubmit=run(async e=>{
  e.preventDefault()
  const counted=[...$('countForm').querySelectorAll('.priceRows input')].map(x=>Number(x.value)),note=$('countNote').value.trim()
  if(counted.some(n=>!Number.isSafeInteger(n)||n<0||n>99999))warn('Enter whole packs.')
  const now=await readStock(b),moved=lots.filter(k=>(now.qty[k]||0)!==(s.qty[k]||0))
  if(moved.length){s=now;warn('Stock moved while you were counting: '+moved.map(k=>now.lots[k]?now.lots[k].code:k).join(', ')+'. Count these again, then compare.')}
  const diffs=lots.map((k,i)=>({k,had:s.qty[k]||0,got:counted[i]})).filter(d=>d.had!==d.got)
  const short=plus(diffs,d=>Math.max(0,d.had-d.got)),over=plus(diffs,d=>Math.max(0,d.got-d.had)),value=plus(diffs,d=>(d.got-d.had)*s.lots[d.k].cost)
  if(!confirm(workspace()+' · Count at '+b+'\n'+(diffs.map(d=>skuName(s.lots[d.k].sku)+' · '+s.lots[d.k].code+': records '+d.had+', counted '+d.got).join('\n')||'Everything matches.')+'\n\n'+(diffs.length?'Send '+diffs.length+' difference'+(diffs.length>1?'s':'')+' for approval?':'Save this count?')))return
  const id=uuid(),count={id,b,date:kDay(),batches:lots.length,packs:plus(counted,n=>n),short,over,value,memo:note,uid:actor(),name:nameOf()}
  const asks=diffs.map(d=>({id:uuid(),type:'Stock',kind:'Count',state:'Pending',b,lotId:d.k,code:s.lots[d.k].code,sku:s.lots[d.k].sku,n:Math.abs(d.got-d.had),way:d.got>d.had?'in':'out',memo:'Stock count: records '+d.had+', counted '+d.got+(note?' · '+note:''),uid:actor(),name:nameOf()}))
  if(sample){demoCounts.unshift(count);demoApprovals.unshift(...asks.map(a=>({...a,created:new Date().toISOString()})))}
  else await runTransaction(db,async tx=>{
   tx.set(ref('branches',b,'counts',id),{...count,created:serverTimestamp()})
   for(const a of asks)tx.set(ref('approvals',a.id),{...a,created:serverTimestamp()})
  })
  show('Count saved','<p>'+lots.length+' batches counted at '+safe(b)+'.</p>'+(diffs.length?'<h3>'+short+' packs short · '+over+' over</h3><p>Net value at cost '+money(value)+'</p><p>Stock changes only when a different person approves each difference.</p>':'<h3>No difference</h3>'))
 })
})
// Descriptions come from the stock the server checked, not from typed text.
window.trueItems=r=>{
 if(!r.what||!r.ids)return r.items
 const typed={},real={}
 r.items.forEach(t=>{const m=String(t).match(/^(\d+) × (.*?) — /),i=products.findIndex(([n,w])=>n+' '+w===m?.[2]);typed[i]=(typed[i]||0)+Number(m?.[1]||0)})
 for(const {i,q} of itemsOf(r,products))real[i]=(real[i]||0)+q
 const same=Object.keys(real).length===Object.keys(typed).length&&Object.keys(real).every(i=>real[i]===typed[i])
 return same?r.items:[...Object.entries(real).map(([i,q])=>q+' × '+skuName(+i)),'Item names corrected from the stock record']
}
const logLine=(e,i)=>'<p class=movement><b>'+safe(e.type)+' · '+e.n+' · '+safe(skuName(e.sku))+'</b><br>'+safe(e.date+' · '+e.from+(e.to?' → '+e.to:'')+' · '+e.code)+'</p><button class=note data-note="'+i+'">Print document</button>'
const inventoryButtons=(b,i)=>can('stock')?'<button onclick="stockEdit(\''+b+'\','+i+')">Manage</button>':''
const options=(arr)=>arr.map(([id,text])=>'<option value="'+safe(id)+'">'+safe(text)+'</option>').join('')
window.stockEdit=run(async(b,i)=>{
 if(!pos||!admin)return
 need('stock','Managers')
 const s=await readStock(b),d=statusOf(s,i)
 const choices=d.lots.map(k=>[k,s.lots[k].code+' · '+s.qty[k]+' packs · '+s.lots[k].expiry])
 const valid=choices.filter(([k])=>s.lots[k].expiry>=kDay())
 show((sample?'DEMO · ':'')+b,'<h3>'+safe(skuName(i))+'</h3><p>'+d.available+' available · '+d.expired+' expired</p><label>Action<select id=action>'+options([['receive','Receive new batch'],['limit','Change low-stock threshold'],...(valid.length?[['transfer','Confirm completed transfer']]:[]),...(choices.length?[['remove','Request write-off · damaged or expired']]:[])])+'</select></label><div id=fields></div><button class="full dark" id=applyStock>Review changes</button><button class=full id=backStock>Back to inventory</button>')
 $('backStock').onclick=()=>inventory(b)
 const draw=()=>{
  const a=$('action').value
  $('fields').innerHTML=(a==='receive'?'<label>Batch code<input id=batchCode maxlength=40 placeholder="Supplier lot number"></label><label>Unit stock cost per pack · UGX, excluding recoverable tax<input id=costBook type=number min=1></label><label>Supplier<input id=supplier maxlength=65></label><label>Bill / line reference<input id=bill maxlength=60></label><label>Purchase settlement<select id=payBook><option value=2000>On credit</option><option value=1010>Bank</option><option value=1000>Cash</option></select></label><label>Bill due date<input id=dueBook type=date></label><label>Recoverable input VAT · whole batch UGX<input id=inputBook type=number value=0 min=0></label><label>Confirmed sales VAT treatment<select id=taxClass><option value="">Choose classification</option><option value=Exempt>Exempt</option><option value=Zero>Zero rated</option><option value=Standard>Standard · 18% inclusive</option><option value=Outside>Outside VAT</option></select></label><label>Expiry date<input id=expires type=date min="'+kDay()+'"></label>':a==='limit'?'':'<label>Batch<select id=batchKey>'+options(a==='transfer'?valid:choices)+'</select></label>')+(a==='transfer'?'<label>Receiving branch<select id=dest><option value="">Choose branch</option>'+options(Object.keys(shops).filter(x=>x!==b).map(x=>[x,x]))+'</select></label><small>Confirm after physical receipt. Both balances update together.</small>':'')+(a==='remove'?'<label>Reason<input id=lossWhy maxlength=100 placeholder="For example: damaged seal"></label><small>A different person must approve before stock changes.</small>':'')+'<label>'+(a==='limit'?'Alert at or below (packs)':'Quantity in packs')+'<input id=units type=number min=1 max=99999 value="'+(a==='limit'?d.limit:'')+'"></label>'
 }
 $('action').onchange=draw;draw()
 $('applyStock').onclick=async()=>{
  const type=$('action').value,n=Number($('units').value),k=$('batchKey')?.value,to=$('dest')?.value||'',code=$('batchCode')?.value.trim()||s.lots[k]?.code||'',expiry=$('expires')?.value,key=crypto.randomUUID()
  if(!Number.isInteger(n)||n<1||n>99999)return alert('Enter 1–99,999 whole packs.')
  if(type==='receive'&&(!/^[A-Za-z0-9._/-]{1,40}$/.test(code)||!expiry||expiry<kDay()))return alert('Enter a valid batch code and a non-expired date.')
  const buy=type==='receive'?{cost:Number($('costBook').value),input:Number($('inputBook').value),supplier:$('supplier').value.trim(),bill:$('bill').value.trim(),pay:Number($('payBook').value),due:$('dueBook').value,tax:$('taxClass').value}:null
  if(buy&&(!Number.isSafeInteger(buy.cost)||buy.cost<1||!Number.isSafeInteger(buy.input)||buy.input<0||!buy.supplier||!buy.bill||!buy.tax||(buy.pay===2000&&!buy.due)))return alert('Supply cost, supplier, bill reference, VAT classification and credit due date.')
  if(type==='transfer'&&(!to||to===b||!Object.hasOwn(shops,to)))return alert('Select a different receiving branch.')
  if(type==='remove'){
   if(!(s.qty[k]>=n))return alert('Only '+(s.qty[k]||0)+' packs are left in this batch.')
   return run(()=>requestApproval({type:'Stock',kind:'Write-off',b,lotId:k,code,sku:i,n,way:'out',memo:$('lossWhy').value.trim()}))()
  }
  if(!confirm((sample?'DEMO · ':'LIVE · ')+$('action').selectedOptions[0].text+' · '+skuName(i)+' · '+n+' packs · '+b+(to?' → '+to:'')+' '+code+' '+(expiry||'')+(buy?' · '+buy.supplier+' · '+buy.bill+' · '+money(buy.cost*n+buy.input):'')))return
  const button=$('applyStock');button.disabled=true;modal.oncancel=e=>e.preventDefault()
  try{
   await shift(b,to,(src,dst)=>{
    if(type==='receive')receive(src,key,{code,sku:i,expiry,expires:dayValue(expiry),cost:buy.cost,tax:buy.tax},n)
    if(type==='limit')src.limits[i]=n
    if(type==='transfer')transfer(src,dst,k,n,kDay())
    return {lotId:buy?key:(k||''),...(buy||{}),cost:buy?.cost??src.lots[k]?.cost??0,type:{receive:'Received',limit:'Threshold',transfer:'Transfer'}[type],n,code,sku:i,expiry:expiry||src.lots[k]?.expiry||''}
   })
  }catch(e){return alert('Change not confirmed. Check inventory before retrying. '+e.message)}
  finally{button.disabled=false;modal.oncancel=null}
  if(!board.hidden){if($('bookTable'))await loadBooks();else await dashboard()}
  await inventory(b)
 }
})
window.inventory=run(async(b=shop,filter='all')=>{
 if(!pos||(!admin&&b!==shop))return
 const names=b?[b]:Object.keys(shops),map=await stockMap(names)
 if(!pos)return
 const rows=rowsOf(map,names)
 show((sample?'DEMO · ':'')+'Inventory','<div id=inventoryPanel><div class="row tools"><select aria-label="Inventory branch" id=invBranch>'+options(admin?[['','All branches'],...Object.keys(shops).map(x=>[x,x])]:[[shop,shop]])+'</select><select aria-label="Stock filter" id=invFilter>'+options([['all','All products'],['low','Low stock'],['soon','Expires within 3 days'],['expired','Expired'],['held','On recall'],['moves','Recent movements']])+'</select><input type=search id=invFind placeholder="Product or batch"></div><small>Current packs · Low at or below threshold · Expired stock excluded from available</small><div id=invRows></div></div>')
 $('invBranch').value=b;$('invFilter').value=filter
 $('invBranch').onchange=e=>inventory(e.target.value,$('invFilter').value)
 const draw=()=>{
  const f=$('invFilter').value,q=$('invFind').value.toLowerCase()
  const events=Array.from(new Map(names.flatMap(x=>map[x].log).map(e=>[e.id,e])).values()).sort((a,b)=>b.date.localeCompare(a.date)||(b.recorded||0)-(a.recorded||0))
  const matches=rows.filter(r=>(f==='all'||r[f])&&[r.b,skuName(r.i),...r.lots.map(k=>map[r.b].lots[k].code)].join(' ').toLowerCase().includes(q))
  const notes=events.filter(e=>[e.type,e.code,e.from,e.to,skuName(e.sku)].join(' ').toLowerCase().includes(q))
  $('invRows').innerHTML=(f==='moves'?notes.map(logLine).join(''):matches.map(r=>{
   const s=map[r.b]
   return '<div class=stockLine><div class=row><div><b>'+safe(skuName(r.i))+'</b><br>'+r.b+' · <b class="'+(r.low?'danger':'')+'">'+r.available+' available'+(r.low?' · LOW':'')+(products[r.i][2]?'':' · Not on sale')+'</b> · threshold '+r.limit+'</div><div class=push>'+inventoryButtons(r.b,r.i)+'</div></div>'+r.lots.map(k=>{const l=s.lots[k];return '<div class="'+(s.blocked?.[k]?'danger':l.expiry<kDay()?'danger':l.expiry<=kDay(-3)?'amber':'')+'">'+safe(l.code)+' · '+s.qty[k]+' packs · '+(l.expiry<kDay()?'Expired ':l.expiry<=kDay(-3)?'Due soon ':'Expires ')+l.expiry+(s.blocked?.[k]?' · ON RECALL, do not sell':'')+'</div>'}).join('')+'</div>'
  }).join(''))||'<p>No matching records.</p>'
  $('invRows').querySelectorAll('.note').forEach(button=>button.onclick=()=>{
   const e=notes[Number(button.dataset.note)]
   show(workspace()+' · '+safe(e.type)+' note','<h3>Pearl Chicken</h3><p>'+safe(e.id)+' · '+safe(e.date)+'</p><b>'+safe(e.from+(e.to?' → '+e.to:''))+'</b><p>'+safe(skuName(e.sku))+' · '+e.n+' packs</p><p>Batch '+safe(e.code||'—')+' · Expiry '+safe(e.expiry||'—')+'</p><button class="full dark" onclick="print()">Print / Save PDF</button>')
  })
 }
 $('invFilter').onchange=draw;$('invFind').oninput=draw;draw()
})
function donut(rows,total){
 let angle=0
 const segments=[],legend=['Cash','MTN MoMo','Airtel Money','Card'].map((method,i)=>{
  const color=['#243779','#f6bb22','#d61d42','#008778'][i],set=rows.filter(r=>r.method===method),amount=sumRows(set),share=total?amount/total*100:0
  segments.push(color+' '+angle+'% '+(angle+share)+'%');angle+=share
  return '<button style="--ink:'+color+'" data-count="'+set.length+'" data-share="'+share.toFixed(1)+'%" data-method="'+method+'" onclick="this.closest(\'.split\').querySelector(\'.ringText\').textContent=this.dataset.method+\' · \'+this.dataset.count+\' sales\'"><span><i></i>'+method+'<b>'+share.toFixed(1)+'%</b></span><strong>'+money(amount)+'</strong></button>'
 })
 return '<div class=split><div class=ring style="background:'+(total?'conic-gradient('+segments.join(',')+')':'#e6eaf4')+'"><div class=ringText>'+rows.length.toLocaleString('en-US')+' sales</div></div><div class=legend>'+legend.join('')+'</div></div>'
}
import {methods,sum,average,eat,nextDate,niceDate,calculate,journal,itemsOf} from './analytics.mjs'
let state,source,stocks,requestId=0,waiting=0
const baseSites=Object.keys(shops),keys=baseSites.slice(),suspended=new Set()
function resetSites(){
 for(const name of keys)if(!baseSites.includes(name))delete shops[name]
 keys.splice(0,keys.length,...baseSites);suspended.clear()
 if(!Object.hasOwn(shops,shop))shop='Mukono'
 restoreBranch()
}
function enableSite(name,enabled){
 if(!/^[A-Za-z0-9][A-Za-z0-9 .-]{1,39}$/.test(name)||name in Object.prototype)throw Error('Invalid site name.')
 if(!keys.includes(name)){
  keys.push(name);shops[name]=0
  if(sample){sample[name]={sales:[],orders:[]};stockDemo[name]=blank()}
  liveData=null
 }
 if(enabled)suspended.delete(name);else suspended.add(name)
}
const resetFilters=()=>({from:kDay(6),to:kDay(),base:kDay(6),today:kDay(),branch:'',other:'',method:'',product:'',stock:'',day:'',minimum:0,multi:false,pending:false})
function disposeAnalytics(){requestId++;opInventory=null;source=null;stocks=null;state=null}
const area=(title,sub,body)=>'<article><h2>'+title+'</h2><small>'+sub+'</small>'+body+'</article>'
const workspace=()=>sample?'DEMO':'LIVE'
function csvFile(name,rows,range=state){
 const csv=rows.map(row=>row.map(v=>'"'+String(v).replace(/^[\s=+@-]/,"'$&").replaceAll('"','""')+'"').join(',')).join('\r\n')
 const a=document.createElement('a')
 a.href=URL.createObjectURL(new Blob(['\uFEFF'+csv],{type:'text/csv;charset=utf-8'}))
 a.download=workspace()+'-'+name+'-'+(range.day||range.from)+'-'+(range.day||range.to)+'.csv'
 a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)
}
window.dashboard=run(async(refresh=false)=>{
 if(!admin||!pos)return
 const token=++requestId
 if(!state)state=resetFilters()
 modal.close();$('basket').classList.remove('open');branch.disabled=false
 document.querySelector('main').hidden=true;board.hidden=false
 const {from,to}=state,key=from+'/'+to
 if(!sample&&(!liveData||refresh||liveData.key!==key)){
 board.innerHTML='<p>Loading sales for '+from+' through '+to+'…</p><button onclick="openTill()">Return to till</button>'
 const start=new Date(from+'T00:00:00+03:00'),end=new Date(nextDate(to)+'T00:00:00+03:00')
 const pairs=await Promise.all(keys.map(async b=>{
 const base=type=>collection(db,'branches',b,type)
 const [sales,orders]=await Promise.all([getDocs(query(base('sales'),where('paidAt','>=',start),where('paidAt','<',end))),getDocs(query(base('orders'),where('status','in',['Ready','Received','Preparing'])))])
 return [b,{sales:sales.docs.map(d=>d.data()),orders:orders.docs.map(d=>d.data())}]
 }))
 if(token!==requestId||!pos||!admin||sample)return
 liveData={key,data:Object.fromEntries(pairs)}
 }
 const map=await stockMap(keys),queue=(await approvalList()).filter(a=>a.state==='Pending').length
 if(token!==requestId||!pos||!admin||board.hidden)return
 waiting=queue
 source=sample||liveData.data
 opInventory=map
 stocks=Object.fromEntries(keys.map(b=>[b,rowsOf(map,[b])]))
 paint()
})
import {operations,seedOps} from './operations.mjs'
const simulations=new WeakMap()
let opInventory=null
async function openOperations(){
 if(!admin||!pos||!source||!opInventory||board.hidden)return
 const snapshot=sample,session=auth.currentUser,version=++requestId
 const valid=()=>admin&&pos&&!board.hidden&&auth.currentUser===session&&sample===snapshot&&version===requestId
 const opened=kDay()
 const target=k=>ref('retailIntelligence',k),home=new Map(),revs={},saved={}
 const place=r=>home.get(r.id)||String(r.b).replaceAll('/','-')+'_'+r.date.slice(0,7)
 const split=list=>{const g={};for(const r of list)if(!r.banked)(g[place(r)]??=[]).push(r);for(const k in g)g[k]=JSON.stringify(g[k]);return g}
 let records
 if(snapshot){
  if(!simulations.has(snapshot))simulations.set(snapshot,seedOps(keys,source,opInventory,kDay()))
  records=simulations.get(snapshot)
 }else{
  const parts=await getDocs(collection(db,'retailIntelligence'))
  if(!valid())return
  records=[]
  for(const d of parts.docs){const list=JSON.parse(d.data().payload);revs[d.id]=d.data().rev;list.forEach(r=>home.set(r.id,d.id));records.push(...list)}
  records.sort((a,b)=>b.date.localeCompare(a.date))
  Object.assign(saved,split(records))
  records=[...(await getDocs(collection(db,'deposits'))).docs.map(d=>asDeposit(d.data())),...records]
 }
 if(!valid())return
 const save=async (next,site)=>{
  if(!valid()||!board.querySelector('#ops'))throw Error('Reopen Operations.')
  if(opened!==kDay())throw Error('The business date changed. Refresh the dashboard.')
  if(snapshot){simulations.set(snapshot,next);if(site)enableSite(site.name,site.enabled);return}
  const parts=split(next),dirty=Object.keys(parts).filter(k=>parts[k]!==saved[k])
  if(dirty.some(k=>new TextEncoder().encode(parts[k]).length>480000))throw Error('This shop has reached its limit for the month. Export operations before adding more records.')
  await runTransaction(db,async tx=>{
   for(const k of dirty)if(((await tx.get(target(k))).data()?.rev||0)!==(revs[k]||0))throw Error('Someone else changed this shop’s records. Return to Sales and reopen Operations before retrying.')
   if(!valid())throw Error('Reopen Operations.')
   if(site)tx.set(ref('retailSites',site.name),{enabled:site.enabled})
   for(const k of dirty){
    const record={rev:(revs[k]||0)+1,payload:parts[k],actor:session.uid,updated:serverTimestamp()}
    tx.set(target(k),record)
    tx.set(ref('operationHistory',k+'_'+record.rev),{key:k,record})
   }
  })
  for(const k of dirty){revs[k]=(revs[k]||0)+1;saved[k]=parts[k]}
  if(site)enableSite(site.name,site.enabled)
 }
 branch.disabled=true
 operations({root:board,names:keys.slice(),suspended,products,source,map:opInventory,from:state.from,to:state.to,today:kDay(),demo:!!snapshot,mode:workspace(),branch:state.branch,records,valid,save,show,coa,can,me:actor,deposits:depositDesk,hold:holdBatch,
  exportFile:(name,rows)=>csvFile(name,rows,{from:state.from,to:state.to}),
  journal:r=>post(saleEvent(r)),stock:async (name,r)=>{
   await stockEdit(name,r.sku)
   if(valid()&&$('batchCode')){$('batchCode').value=r.lot;$('units').value=r.accepted;$('bill').value=r.ref}
  },
  back:()=>{branch.disabled=false;dashboard()},
  books:(name,pnl)=>{requestId++;branch.disabled=false;state.branch=name;state.other='';bookUI={branch:name,from:state.from,to:state.to,tab:pnl?'Income statement':'Overview',a:1000,q:'',page:0};run(loadBooks)()}
 })
}
function paint(){
 if(!admin||!pos||!source)return
 const f=state,model=calculate(source,stocks,products,f)
 const {rows,names,byBranch,units,days,pending}=model
 const amount=sum(rows),avg=average(rows),stockRows=names.flatMap(model.stocks)
 const national=calculate(source,stocks,products,{...f,branch:'',other:''})
 const rank=keys.map(b=>[b,sum(national.byBranch[b])]).sort((a,b)=>b[1]-a[1])
 const set=(k,v)=>{f[k]=v;paint()}
 const bind=(sel,fn)=>board.querySelectorAll(sel).forEach(el=>el.onclick=()=>fn(el))
 const metric=(key,name,value,desc,active)=>'<button class="kpi '+(active?'picked':'')+'" data-k="'+key+'" aria-pressed="'+!!active+'">'+name+'<strong>'+value+'</strong><span>'+desc+'</span></button>'
 const stockNames={available:'Available packs',low:'Low stock · SKU / branch',soon:'Expires within 3 days',expired:'Expired packs'}
 const pairs=[['branch',f.branch],['other',f.other],['method',f.method],['day',f.day&&niceDate(f.day)],['stock',stockNames[f.stock]],['product',f.product&&skuName(+f.product)],['multi',f.multi&&'Multiple units'],['pending',f.pending&&'Open pickup branches'],['minimum',f.minimum&&'At least '+money(f.minimum)]]
 const chips=pairs.filter(x=>x[1]).map(([k,v])=>'<button class=chip data-clear="'+k+'">'+safe(v)+' ×</button>').join('')
 const dates=Object.keys(days).sort()
 const span=Math.round((Date.parse(f.to)-Date.parse(f.from))/86400000)+1
 const timeline=span<=31?Array.from({length:span},(_,i)=>nextDate(f.from,i)):dates
 const peak=Math.max(1,...Object.values(days))
 const trend=timeline.map(d=>{
 const n=days[d]||0
 return '<button class="'+(f.day===d?'picked':'')+'" title="'+d+' · '+money(n)+'" data-day="'+d+'"><b>'+(n>=1000000?(n/1000000).toFixed(1)+'m':n>=1000?Math.round(n/1000)+'k':n)+'</b><i style="height:'+Math.max(2,128*n/peak)+'px"></i><span>'+niceDate(d,false)+'</span></button>'
 }).join('')
 const compare=f.other?'<section class=compare><h2>Branch comparison</h2><small>Same filters · Select a branch to focus</small><div class=versus>'+names.map(b=>{
 const r=byBranch[b],s=model.stocks(b)
 return '<button data-branch="'+b+'"><h2>'+b+'</h2>'+[['Sales',money(sum(r))],['Receipts',r.length],['Average',money(average(r))],['Open pickups',pending(b)],['Packs available',roll(s,'available')],['Low stock',roll(s,'low')],['Due soon',roll(s,'soon')],['Expired',roll(s,'expired')],...methods.map(m=>[m,money(sum(r.filter(x=>x.method===m)))])].map(([key,val])=>'<div><span>'+key+'</span><b>'+val+'</b></div>').join('')+'</button>'
 }).join('')+'</div><p>'+f.branch+' minus '+f.other+' · '+money(sum(byBranch[f.branch])-sum(byBranch[f.other]))+'</p></section>':''
 const select=(id,name,opts)=>'<label>'+name+'<select id="'+id+'">'+options(opts)+'</select></label>'
 const stockHeat=names.map(b=>'<button class=heatLine data-branch="'+b+'"><b>'+b+'</b>'+['available','soon','expired'].map((key,i)=>{
 const n=roll(model.stocks(b),key)
 return '<span style="background:rgba('+['42,103,205','255,186,38','222,25,63'][i]+','+(n?0.09+0.36*Math.min(1,n/[650,100,5][i]):0.03)+')">'+n+'</span>'
 }).join('')+'</button>').join('')
 const productBars=units.map((n,i)=>[i,n]).filter(x=>x[1]).sort((a,b)=>b[1]-a[1]).map(([i,n])=>'<button class="sku '+(f.product===String(i)?'picked':'')+'" data-product="'+i+'"><div class=row>'+safe(skuName(i))+'<b class=push>'+n+'</b></div><div class=meter><i style="width:'+100*n/Math.max(...units,1)+'%"></i></div></button>').join('')
 board.innerHTML=`<div class="row tools"><h1>Sales overview</h1><button class=dark id=opsLaunch>Retail operations</button><button class=push id=toggleSpace>${sample?'Switch to live':'Open demo'}</button>${can('sell')?'<button class=dark id=toTill>Open '+(f.branch||shop)+' till →</button>':''}</div>
 <div class="row tools"><b class=label>${workspace()} · ${sample?'Simulated figures':'Recorded sales'}</b>${sample?'<label class=persona>View as <select id=persona>'+options([['owner','Owner'],['manager','Manager'],['finance','Finance']])+'</select></label>':''}<button id=reset>Reset filters</button><button id=refresh>Refresh</button><button id=export>Export CSV</button><button id=docs>Receipts & journal</button>${can('prices')?'<button id=priceList>Prices</button>':''}<button id=approvals>Approvals${waiting?' · '+waiting:''}</button><button class=dark id=books>Accounting</button></div>
 <div class=filters>${select('scope','Branch',[['','All '+keys.length+' branches'],...keys.map(b=>[b,b])])}${select('compare','Compare with',[['','Select second branch'],...keys.filter(b=>b!==f.branch).map(b=>[b,b])])}<label>From · EAT<input id=from type=date value="${f.from}" max="${kDay()}"></label><label>Through · EAT<input id=to type=date value="${f.to}" max="${kDay()}"></label><button id=apply class=dark>Apply dates</button><button id=today>Today</button><button id=week>Last 7 days</button></div>
 <div class=chips>${chips||'<small>Select a chart, card or branch to filter. Select again to clear.</small>'}</div>
 ${sample?'<small>Sample dates · '+niceDate(kDay(6))+' to '+niceDate(kDay())+'</small>':''}
 <div class=metrics>${metric('top','Sales · UGX',amount.toLocaleString('en-US'),'Focus leading branch',!!f.branch&&!f.other)}${metric('multi','Receipts',rows.length.toLocaleString('en-US'),'Multi-unit baskets',f.multi)}${metric('minimum','Average basket',money(avg),'At or above average',!!f.minimum)}${metric('pending','Open pickups',names.reduce((n,b)=>n+pending(b),0),'Branches with pickups',f.pending)}</div>
 ${compare}
 <div class=chartPair>${area('Sales by day','UGX · Select a date · '+(f.day?niceDate(f.day):niceDate(f.from)+' to '+niceDate(f.to)),'<div class=timeline><div class=columns style="grid-template-columns:repeat('+Math.max(1,timeline.length)+',minmax(42px,1fr))">'+(trend||'No sales')+'</div></div><div class=readout>'+money(amount)+'</div>')}${area('Payment mix','Select a segment or payment method',donut(rows,amount))}</div>
 <section class=stockPanel><div class="row tools"><h2>Inventory</h2><button class=push id=moves>Movements</button><button id=manageStock class=dark>Manage stock</button></div><div class=metrics>${Object.entries(stockNames).map(([k,label])=>'<button data-stock="'+k+'" class="stockCard '+k+(k===f.stock?' picked':'')+'">'+label+'<strong>'+roll(stockRows,k).toLocaleString('en-US')+'</strong></button>').join('')}</div><small>Current batches and open pickups at matching branches. Product and stock filters select whole receipts containing matching items.</small></section>
 <div class=panels><div>${area('Products in matching baskets','Units sold · Select a product','<div class=productList>'+ (productBars||'No matching sales')+'</div>')}${area('Stock by branch','Current packs · Select a row','<div class=heatLine><b>Branch</b><b>Available</b><b>Due soon</b><b>Expired</b></div>'+stockHeat)}</div>
 ${area('Branch ranking','All branches · Other filters applied',rank.map(([b,n],i)=>'<button data-branch="'+b+'" class="ranking '+([f.branch,f.other].includes(b)?'chosen':'')+'"><div class=row>'+(i+1)+'. '+b+'<b class=push>'+money(n)+'</b></div><div class=meter><i style="width:'+100*n/Math.max(1,rank[0][1])+'%"></i></div></button>').join(''))}</div>`
 const choose=b=>{f.branch=f.branch===b&&!f.other?'':b;f.other='';paint()}
 $('opsLaunch').onclick=run(openOperations)
 if(!sample){
  $('opsLaunch').insertAdjacentHTML('afterend','<button id=brief>Publish director overview</button>'+(can('stock')?'<button id=shipment>Shipment desk</button>':''))
  $('brief').onclick=run(shareBrief)
  if($('shipment'))$('shipment').onclick=run(()=>taskBoard(f.branch||shop))
 }
 if($('persona')){$('persona').value=role;$('persona').onchange=e=>{role=e.target.value;paint()}}
 if($('priceList'))$('priceList').onclick=()=>priceDesk()
 $('approvals').onclick=()=>approvalDesk()
 branchHeader(f.branch);$('scope').value=f.branch;$('compare').value=f.other
 $('scope').onchange=e=>{f.other='';set('branch',e.target.value)}
 $('compare').onchange=e=>{const b=e.target.value;if(!f.branch&&b)f.branch=shop!==b?shop:keys.find(x=>x!==b);set('other',b)}
 const range=(a,b)=>{if(!a||!b||a>b||b>kDay())return alert('Choose a valid start and end date through today.');Object.assign(f,{from:a,to:b,day:''});dashboard()}
 $('apply').onclick=()=>range($('from').value,$('to').value)
 $('today').onclick=()=>range(kDay(),kDay());$('week').onclick=()=>range(kDay(6),kDay())
 $('reset').onclick=()=>{state=resetFilters();dashboard()}
 $('refresh').onclick=()=>dashboard(true)
 $('toggleSpace').onclick=()=>flipDemo()
 if($('toTill'))$('toTill').onclick=()=>openTill(f.branch||shop)
 $('manageStock').onclick=()=>inventory(f.branch,f.stock&&f.stock!=='available'?f.stock:'all')
 $('moves').onclick=()=>inventory(f.branch,'moves')
 bind('[data-clear]',e=>{const k=e.dataset.clear;if(k==='branch')f.other='';set(k,resetFilters()[k])})
 bind('[data-branch]',e=>choose(e.dataset.branch))
 for(const k of ['method','day','stock','product'])bind('[data-'+k+']',e=>set(k,f[k]===e.dataset[k]?'':e.dataset[k]))
 bind('[data-k]',e=>{const k=e.dataset.k;if(k==='top')return choose(f.branch&&!f.other?f.branch:rank.find(([b])=>names.includes(b))[0]);if(k==='minimum')return set(k,f.minimum?0:avg||1);set(k,!f[k])})
 const ring=board.querySelector('.ring')
 ring.onclick=e=>{
 if(!amount)return
 const box=ring.getBoundingClientRect(),x=e.clientX-box.left-box.width/2,y=e.clientY-box.top-box.height/2
 let v=((Math.atan2(x,-y)+Math.PI*2)%(Math.PI*2))/(Math.PI*2)*amount
 for(const m of methods){v-=sum(rows.filter(r=>r.method===m));if(v<0){set('method',f.method===m?'':m);break}}
 }
 $('export').onclick=()=>csvFile('branches',[['Branch','From','Through','Receipts','UGX','Open pickups','Current packs'],...names.map(b=>[b,f.day||f.from,f.day||f.to,byBranch[b].length,sum(byBranch[b]),pending(b),roll(model.stocks(b),'available')])])
 $('docs').onclick=()=>documents(rows);$('books').onclick=run(openBooks)
}
function documents(rows){
 const entries=rows.flatMap(r=>post(saleEvent(r)).map(l=>[l.date,l.b,l.id,coa[l.a],Math.max(l.v,0),Math.max(-l.v,0)])),dr=entries.reduce((a,x)=>a+x[4],0),cr=entries.reduce((a,x)=>a+x[5],0)
 show(workspace()+' · Sales journal','<p>'+rows.length+' filtered receipts · Gross sales</p><b>Dr '+money(dr)+' · Cr '+money(cr)+'</b>'+methods.map(m=>'<p>'+m+' · '+money(sum(rows.filter(r=>r.method===m)))+'</p>').join('')+'<small>Sales, output VAT and cost of sales. Open Accounting for the complete ledger.</small><button class="full dark" id=journal>Export journal CSV</button><button class=full onclick="print()">Print summary</button><input id=lookup placeholder="Receipt ID or branch" type=search><div id=results></div>')
 $('journal').onclick=()=>csvFile('journal',[['Date EAT','Branch','Receipt','Account','Debit UGX','Credit UGX'],...entries])
 const sorted=rows.slice().sort((a,b)=>b.paidAt.toDate()-a.paidAt.toDate())
 function find(){
 const list=sorted.filter(r=>(r.shop+' '+r.id).toLowerCase().includes($('lookup').value.toLowerCase()))
 $('results').innerHTML='<small>Showing '+Math.min(50,list.length)+' of '+list.length+'</small>'+list.slice(0,50).map(r=>'<button class="full ticket"><span>'+safe(r.shop+' · '+r.id)+'</span><b>'+money(r.total)+'</b></button>').join('')
 $('results').querySelectorAll('button').forEach((el,i)=>el.onclick=()=>receipt(list[i]))
 }
 $('lookup').oninput=find;find()
}

import {coa,plus,vat,wallets,saleCost,post,statements,demoBooks,movement,saleEvent,stockValue,salesUntil,summaryEvents,standing,dailyJournal} from './accounts.mjs'
// Receipts are immutable. Re-read the timestamp boundary for simultaneous commits.
const receiptPages=new WeakMap()
async function fetchReceipts(b,base){
 const user=auth.currentUser
 if(!receiptPages.has(user))receiptPages.set(user,new Map())
 const byBranch=receiptPages.get(user),cacheKey=b+"|"+(base?.after||""),previous=byBranch.get(cacheKey)
 const rows=new Map(previous?.rows),sales=collection(db,'branches',b,'sales')
 let last=previous?.last||(base?new Date(nextDate(base.after)+'T00:00:00+03:00'):null),cursor=null
 do{
  const bound=cursor?[startAfter(cursor)]:last?[where('paidAt','>=',last)]:[]
  const page=await getDocs(query(sales,...bound,orderBy('paidAt'),limit(400)))
  for(const d of page.docs){rows.set(d.id,d);last=d.data().paidAt}
  cursor=page.size===400?page.docs.at(-1):null
 }while(cursor)
 if(auth.currentUser===user&&byBranch.get(cacheKey)===previous)byBranch.set(cacheKey,{rows,last})
 return {docs:[...rows.values()]}
}
let simEvents=[],books=[],bookInv={},bookUI={},bookChecks=[],bookVersion=0
const fmt=n=>n<0?'('+(-n).toLocaleString('en-US')+')':(n||0).toLocaleString('en-US')
const accounts=Object.keys(coa).map(Number)
const currencyCodes=[1000,1010,1020,1030,1040]
const expenses=accounts.filter(n=>n>=6000&&n!==6060)
const bookTabs=['Overview','Period locks','Audit trail','Income statement','Balance sheet','Changes in equity','Cash flow','Trial balance','General ledger','Chart of accounts','Inventory value','Suppliers','Expenses','Reconciliation','VAT & EFRIS','Business Central','Documents']
let bcMap={},booksFrom=''
const bigEntry=500000 // Above this, a second person approves. The server rules hold the same figure.
function forgetBooks(){demoCounts.length=0;bcMap={};booksFrom='';demoApprovals=[];demoPriceLog=[];closed="";periodLog=[];otherLog=[];auditRows=[];demoRecs=[];bookVersion++;books=[];bookInv={};bookChecks=[];simEvents=[];bookUI={}}
function getBooksSelection(){return bookUI.branch?[bookUI.branch]:keys}
function table(headers,rows){
 const first=rows[rows.length-1]||[],total=/^(Total|Net revenue|Gross profit|Operating result|Closing|Liabilities and equity|Net cash)/
 return '<div class="tableWrap'+(headers.length===2?' two':'')+'"><table><thead><tr>'+headers.map((x,i)=>'<th'+(typeof first[i]==='number'?' class=num':'')+'>'+safe(x)+'</th>').join('')+'</tr></thead><tbody>'+rows.map(r=>'<tr'+(total.test(r[0])?' class=total':'')+'>'+r.map(x=>'<td'+(typeof x==='number'?' class=num':'')+'>'+safe(typeof x==='number'?fmt(x):String(x??''))+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>'
}
function tabs(){
 return bookTabs.map(t=>'<button class="'+(bookUI.tab===t?'active':'')+'" data-report="'+t+'">'+t+'</button>').join('')
}
const isFiscal=e=>['Sale','Credit note'].includes(e.type)
const limitsOf=e=>e.type==='Sale'?e.amount:e.amount+(e.vat||0)
const linked=e=>books.filter(x=>x.link===e.id||(!x.link&&x.b===e.b&&x.ref&&(e.type==='Sale'?x.ref===e.id&&x.type==='Credit note':e.type==='Received'&&x.ref===e.ref&&x.type==='Supplier payment')))
const outstanding=e=>limitsOf(e)-plus(linked(e),x=>x.amount)
async function loadBooks(){
 if(!admin||!pos)return
 const token=++bookVersion,wasDemo=sample
 modal.close();board.innerHTML='<p>Reconciling ledgers…</p><button onclick="dashboard()">Sales dashboard</button>'
 let events=[],checks=[],history=periodLog,cutoff=closed,extra=otherLog.slice()
 if(sample){
  events=simEvents.slice()
  for(const b of keys)for(const r of sample[b].sales)events.push({...saleEvent(r),uid:r.uid,created:r.paidAt})
  checks=simChecks()
 }else{
  const [lock,changes]=await Promise.all([getDoc(lockRef()),getDocs(collection(db,'periodHistory'))]);cutoff=lock.data()?.after||'';history=changes.docs.map(d=>d.data()).sort((a,b)=>(a.created?.toMillis()||0)-(b.created?.toMillis()||0))
  // Start from the latest closed total before the chosen dates, then read only newer receipts.
  let base=null
  for(const h of standing(history).reverse())if(h.after<bookUI.from){const t=(await getDoc(ref('balances',h.id))).data();if(t){base=t;break}}

  const [entries,moves,codes,...receipts]=await Promise.all([getDocs(collection(db,'finance')),getDocs(collection(db,'inventoryEvents')),getDoc(ref('settings','businessCentral')),...keys.map(b=>fetchReceipts(b,base))])
  const paid=await Promise.all(keys.map(b=>getDocs(collection(db,'branches',b,'payouts'))))
  if(token!==bookVersion)return
  bcMap=codes.data()?.map||{};booksFrom=base?.after||''
  if(base)events.push(...summaryEvents(base.sums,base.after,base.id))
  for(const g of paid)for(const d of g.docs)events.push(payoutEvent(d.data()))
  for(const d of entries.docs){const x=d.data();(x.type==='Reconcile'?checks:events).push(x)}
  for(const d of moves.docs){const m=d.data(),x=movement(m);if(x)events.push({...x,uid:m.uid,created:m.created});else extra.push(m)}
  for(const group of receipts)for(const d of group.docs)events.push({...saleEvent(d.data()),uid:d.data().uid,created:d.data().paidAt})
 }
 if(!sample&&can('books'))await keepBalance(history,cutoff,events).catch(()=>{})
 const inv=await stockMap(keys)
 if(token!==bookVersion||!admin||!pos||sample!==wasDemo||board.hidden)return
 closed=cutoff;periodLog=history
 auditRows=[...events.filter(e=>e.type!=='Sales summary'),...checks,...extra].map(e=>trace(e,e.b||e.from,e.type,e.created||e.at,e.uid,[e.memo||e.code,e.to,e.amount??e.n].filter(Boolean).join(' · ')))
 for(const h of history)auditRows.push(trace(h,'All',h.type,h.created||h.at,h.uid,(h.before||'Open')+' → '+(h.after||'Open')+' · '+h.reason))
 auditRows.sort((a,b)=>(b.at||b.date).localeCompare(a.at||a.date))
 bookInv=inv;books=events;bookChecks=checks
 renderBooks()
}
const payoutEvent=p=>({id:p.id,b:p.b,date:p.date,type:'Expense',amount:p.amount,vat:0,account:1000,debit:p.debit,memo:'Petty cash · '+p.memo,uid:p.uid,created:p.created})
// After a close, sales up to that date cannot change, so their totals are saved once.
async function keepBalance(history,cutoff,events){
 const h=standing(history).at(-1)
 if(!h||h.after!==cutoff||history.at(-1)!==h)return
 const k=ref('balances',h.id)
 if((await getDoc(k)).exists())return
 await setDoc(k,{id:h.id,after:h.after,sums:salesUntil(events,h.after),uid:actor(),created:serverTimestamp()})
}
function mapAccounts(codes){
 if(!can('books'))return
 show(workspace()+' · Business Central accounts','<p>Enter the Business Central account number for each account. Ask Biyinzika finance for these.</p><form id=bcForm><div class=priceRows>'+codes.map(a=>'<label><span>'+a+' · '+coa[a]+'</span><input data-code="'+a+'" maxlength=20 value="'+safe(bcMap[a]||'').replaceAll('"','&quot;')+'"></label>').join('')+'</div><button class="full dark">Save account numbers</button></form>')
 $('bcForm').onsubmit=run(async e=>{
  e.preventDefault()
  const next={...bcMap}
  for(const x of $('bcForm').querySelectorAll('[data-code]')){const v=x.value.trim();if(v&&!/^[A-Za-z0-9._-]{1,20}$/.test(v))warn('Account numbers use letters, digits, dots and hyphens.');if(v)next[x.dataset.code]=v;else delete next[x.dataset.code]}
  if(!sample)await setDoc(ref('settings','businessCentral'),{map:next,updated:serverTimestamp()})
  bcMap=next;modal.close();renderBooks()
 })
}
function simChecks(){
 if(!demoRecs.length){
  const all=[...simEvents,...keys.flatMap(b=>sample[b].sales.map(saleEvent))]
  for(const [i,b] of keys.entries()){
   const close=statements(all,[b],kDay(6),kDay(1)).end
   for(const a of currencyCodes)demoRecs.push({id:'R-'+b+a,b,date:kDay(1),account:a,ref:'DEMO-STMT-'+(101+i)+'-'+a,amount:close[a]+(a===1010&&i%6===0?-3500:a===1020&&i%7===1?12500:0)})
  }
 }
 return demoRecs.slice()
}
function openBooks(){
 bookUI={branch:state.branch,from:state.from,to:state.to,tab:'Overview',a:1000,q:'',page:0}
 return loadBooks()
}
function renderBooks(){
 if(!admin||!pos)return
 const u=bookUI,scope=getBooksSelection(),f=statements(books,scope,u.from,u.to)
 const {end,turn,net,docs,ledger,opening}=f
 const cashBalance=a=>end[a]
 const sums=arr=>plus(arr,net)
 const costs=accounts.filter(a=>a>=6000)
 const allRows=[],footer=[]
 const heading=u.tab
 let headers=['Account','UGX'],extra='',actions='',note='',top='',paginate=false
 const add=(...r)=>allRows.push(r)
 const pnl=()=>{add('Gross sales',-net(4000));add('Less credit notes',-net(4100));add('Net revenue',f.revenue);add('Cost of sales',-net(5000));add('Gross profit',f.gross);add('Inventory losses less count gains',-net(5100));for(const a of costs)add(coa[a],-net(a));add('Operating result before tax',f.profit)}
 const selectedEvents=books.filter(e=>e.date<=u.to&&scope.includes(e.b))
 const fDoc=docs.slice().sort((a,b)=>b.date.localeCompare(a.date))
 let docRows=[]
 const panels=[['Net revenue',f.revenue,'Income statement'],['Pre-tax result',f.profit,'Income statement'],['Inventory',end[1200],'Inventory value'],['Trade payables',-end[2000],'Suppliers']]
 if(heading==='Audit trail'||heading==='Period locks'){
  const lock=heading==='Period locks'
  headers=['Posting date','Recorded UTC','Branch','Action','Reference','User ID','Details']
  if(lock)actions=periodView()
  for(const a of auditRows)if(lock? a.b==='All':(a.date>=u.from&&a.date<=u.to&&(scope.includes(a.b)||a.b==='All'||a.detail.includes(u.branch||'!!!'))))add(a.date,a.at||'Seed',a.b,a.kind,a.id,a.uid,a.detail)
  note=lock?'Company-wide cutoff · All changes':'Accounting events and lock history · Dates in EAT. Seeded items may have no timestamp.'
  paginate=true
 }else if(heading==='Overview'){
  top='<div class=metrics>'+panels.map(([label,n,tab])=>'<button class=kpi data-report="'+tab+'">'+label+'<strong>'+fmt(n)+'</strong><span>UGX</span></button>').join('')+'</div>'
  headers=['Branch','Revenue','Gross profit','Pre-tax result','Stock','Payables']
  for(const b of scope){const x=statements(books,[b],u.from,u.to);add(b,x.revenue,x.gross,x.profit,x.end[1200],-x.end[2000])}
  note='Closing trial balance · Dr '+money(f.dr)+' = Cr '+money(f.cr)+' · Balance sheet difference '+money(f.assets-f.capital-f.retained-f.profit-f.liabilities)
 }else if(heading==='Income statement')pnl()
 else if(heading==='Balance sheet'){
  for(const a of accounts.filter(a=>a<2000))add(coa[a],end[a])
  add('Total assets',f.assets)
  for(const a of accounts.filter(a=>a>=2000&&a<4000))add(coa[a],-end[a])
  add('Total liabilities',f.liabilities);add('Prior earnings',f.retained);add('Period result',f.profit);add('Equity incl. branch clearing',f.capital+f.retained+f.profit);add('Liabilities and equity',f.liabilities+f.capital+f.retained+f.profit)
  note='As of '+u.to+' · Interbranch balances eliminate across all shops.'
 }else if(heading==='Changes in equity'){
  const openingEquity=-opening[3000]-opening[3100]-opening[3200]+f.retained
  add('Opening equity including prior earnings',openingEquity)
  add('Net capital movement',-net(3000))
  add('Opening balance adjustments',-net(3100))
  add('Internal branch movement',-net(3200))
  add('Pre-tax result',f.profit)
  add('Closing equity',f.capital+f.retained+f.profit)
  note='Internal branch movements cancel on consolidation.'
 }else if(heading==='Cash flow'){
  add('Opening till and bank',f.openingCash);for(const [k,v] of Object.entries(f.flows))add(k,v)
  add('Net cash change',f.closingCash-f.openingCash);add('Closing till and bank',f.closingCash)
  note='Till cash and bank only. Mobile and card clearing balances enter cash on settlement.'
 }else if(heading==='Trial balance'){
  headers=['Account','Opening Dr less Cr','Period Dr','Period Cr','Closing Dr','Closing Cr']
  for(const a of accounts)add(a+' · '+coa[a],opening[a],turn[a].dr,turn[a].cr,Math.max(end[a],0),Math.max(-end[a],0))
  add('Totals',0,plus(accounts,a=>turn[a].dr),plus(accounts,a=>turn[a].cr),f.dr,f.cr)
 }else if(heading==='Chart of accounts'){
  headers=['Code','Account','Class','Dr less Cr']
  for(const a of accounts)add(String(a),coa[a],a<2000?'Asset':a<3000?'Liability':a<4000?'Equity / internal':a<5000?'Income':'Cost / expense',end[a])
 }else if(heading==='General ledger'){
  actions=accountSelect(accounts,u.a)
  headers=['Date','Branch','Reference','Narration','Dr','Cr','Balance Dr less Cr']
  let bal=opening[u.a]
  add(u.from,'','Opening',coa[u.a],0,0,bal)
  for(const l of ledger.filter(l=>l.a===u.a)){bal+=l.v;add(l.date,l.b,l.id,l.type+' · '+l.memo,Math.max(l.v,0),Math.max(-l.v,0),bal)}
  paginate=true;note=coa[u.a]+' · Closing Dr less Cr '+money(bal)
 }else if(heading==='Inventory value'){
  headers=['Branch','Batch','Product','Expiry','Packs','Unit cost','Value']
  if(u.to===kDay()){
   for(const b of scope)for(const [k,l] of Object.entries(bookInv[b].lots)){const n=bookInv[b].qty[k];if(n)add(b,l.code,skuName(l.sku),l.expiry,n,l.cost,n*l.cost)}
   note='At batch cost · stock ledger difference '+money(end[1200]-plus(scope,b=>stockValue(bookInv[b])))+'. Includes blocked stock until written off.'
  }else{headers=['Branch','Inventory at cost'];for(const b of scope)add(b,statements(books,[b],u.from,u.to).end[1200]);note='Historical ledger balances. Batch detail is available for today only.'}
  paginate=true
 }else if(heading==='Suppliers'){
  headers=['Supplier','Branch','Bill','Due','Billed','Paid','Outstanding','Status']
  for(const e of selectedEvents.filter(e=>e.type==='Received'&&e.account===2000)){
   const paid=plus(linked(e).filter(x=>x.date<=u.to),x=>x.amount),left=limitsOf(e)-paid
   add(e.party,e.b,e.ref,e.due,limitsOf(e),paid,left,left===0?'Paid':e.due<u.to?'Overdue':'Open')
  }
  note='Payables as of '+u.to+' · '+money(-end[2000])+' · Record purchases through Receive stock.'
 }else if(heading==='Expenses'){
  headers=['Date','Branch','Type','Account','Description','UGX']
  for(const l of ledger.filter(l=>l.a>=5100))add(l.date,l.b,l.type,coa[l.a],l.memo,l.v)
  note='Expenses including losses · '+money(sums(costs)+net(5100));paginate=true
 }else if(heading==='Reconciliation'){
  if(!currencyCodes.includes(u.a))u.a=1010
  actions=accountSelect(currencyCodes,u.a)+'<button id=reconcile>Check statement</button><button id=matchLines>Match statement rows</button>'
  headers=['Date','Branch','Reference','Statement','Books','Difference']
  for(const e of bookChecks.filter(e=>scope.includes(e.b)&&e.account===u.a&&e.date<=u.to)){
   const book=statements(books,[e.b],e.date,e.date).end[e.account],value=e.example?book:e.amount
   add(e.date,e.b,e.ref,value,book,value-book)
  }
  note=coa[u.a]+' · Closing '+money(cashBalance(u.a))+' · Balance checks only. Review individual entries in General ledger.'
 }else if(heading==='VAT & EFRIS'){
  headers=['Date','Branch','Source ID','Document','Reference','Treatment','Gross','VAT','Net','State']
  for(const e of fDoc.filter(isFiscal)){
   const m=e.type==='Sale'?1:-1
   add(e.date,e.b,e.id,e.type,e.ref||'',e.treatment||'Review',m*e.amount,m*e.vat,m*(e.amount-e.vat),'Unsubmitted')
  }
  note='Output VAT '+money(-net(2100)||0)+' · Input VAT '+money(net(1300))+' · Net '+money(-net(2100)-net(1300)||0)+'. Internal review export only. No URA transmission, fiscal number or tax invoice.'
  paginate=true
 }else if(heading==='Business Central'){
  headers=['Posting Date','Document No.','Account No.','App account','Account name','Branch','Description','Debit UGX','Credit UGX']
  for(const r of dailyJournal(books,scope,u.from,u.to,bcMap))add(...r.slice(0,3),String(r[3]),...r.slice(4))
  const codes=[...new Set(allRows.map(r=>r[3]))],missing=codes.filter(a=>!bcMap[a])
  actions=can('books')?'<button class=dark id=mapBook>Account numbers'+(missing.length?' · '+missing.length+' missing':'')+'</button>':''
  note='One balanced document per shop per day · Debit '+money(plus(allRows,r=>r[7]))+' = Credit '+money(plus(allRows,r=>r[8]))+'. '+(missing.length?missing.length+' accounts still need a Business Central number.':'Export the CSV and import it as a general journal.')+' Export each day once, after closing it.'
  paginate=true
 }else{
  actions='<input id=docSearch type=search placeholder="Reference, branch or supplier"><button id=findDoc>Search</button>'
  headers=['Date','Branch','Document','ID','Memo','UGX']
  docRows=fDoc.filter(e=>[e.id,e.b,e.ref,e.party,e.memo,e.type].join(' ').toLowerCase().includes(u.q.toLowerCase()))
  for(const e of docRows)add(e.date,e.b,e.type,e.id,[e.party,e.ref,e.memo].filter(Boolean).join(' · '),limitsOf(e))
  note='Select a row to open the supporting document.';paginate=true
 }
 const start=paginate?u.page*40:0,visible=paginate?allRows.slice(start,start+40):allRows
 board.innerHTML=`<div class="row tools"><h1>Accounting</h1><b class=label>${workspace()} · UGX</b><button class=push id=backSales>Sales dashboard</button><button id=refreshBooks>Refresh</button>${can('books')?'<button class=dark id=postBook>New entry</button>':''}</div>
 <div class=filters><label>Branch<select id=bookBranch>${options([['','All '+keys.length+' branches'],...keys.map(b=>[b,b])])}</select></label><label>From<input type=date id=startBooks value="${u.from}"></label><label>Through<input type=date id=endBooks value="${u.to}" max="${kDay()}"></label><button id=datesBook>Apply dates</button>${can('stock')?'<button id=buy>Receive stock</button>':''}</div>
 <p id=lockState>All branches · ${closed?'Locked through '+safe(closed)+' inclusive':'No closed period'}</p><div class=bookTabs>${tabs()}</div>
 <section class=bookPaper><div class="row tools"><h2>${heading}</h2><button class=push id=csvBook>Export CSV</button><button id=printBook>Print / PDF</button></div>
 <small>Biyinzika Retail Intelligence · ${workspace()} · ${u.branch||'All branches'} · ${u.from} to ${u.to} · UGX</small>${top}<p>${safe(note)}</p>
 <div class="row tools">${actions}</div><div id=bookTable>${table(headers,visible)}</div>
 ${paginate?'<div class="row tools"><button id=prev>Previous</button><span>'+Math.min(start+1,allRows.length)+'–'+Math.min(start+40,allRows.length)+' of '+allRows.length+'</span><button id=next>Next</button></div>':''}
 <small>${sample?'Illustrative costs and exempt sales assumed for this demo. ':''}Management records · No fiscal submission · Use the full branch ledger for reporting, independent of sales chart filters.</small></section>`
 const strip=board.querySelector('.bookTabs'),on=strip.querySelector('.active')
 strip.scrollLeft=on.offsetLeft-strip.offsetLeft-(strip.clientWidth-on.offsetWidth)/2
 const rerender=()=>{u.page=0;renderBooks()}
 if($('changePeriod'))$('changePeriod').onclick=run(adjustPeriod)
 $('backSales').onclick=()=>dashboard(true)
 branchHeader(u.branch);$('bookBranch').value=u.branch;$('bookBranch').onchange=e=>{u.branch=e.target.value;rerender()}
 $('datesBook').onclick=()=>{const a=$('startBooks').value,b=$('endBooks').value;if(!a||!b||a>b||b>kDay())return alert('Check the date range.');u.from=a;u.to=b;if(!sample&&a<=booksFrom){u.page=0;return run(loadBooks)()}rerender()}
 board.querySelectorAll('[data-report]').forEach(el=>el.onclick=()=>{u.tab=el.dataset.report;rerender()})
 if($('mapBook'))$('mapBook').onclick=()=>mapAccounts([...new Set(allRows.map(r=>r[3]))].sort())
 if($('postBook'))$('postBook').onclick=()=>newEntry('Expense')
 if($('buy'))$('buy').onclick=()=>inventory(u.branch||shop)
 $('refreshBooks').onclick=run(loadBooks)
 $('csvBook').onclick=()=>csvFile(heading,[headers,...allRows],u)
 $('printBook').onclick=()=>{const target=$('bookTable');target.innerHTML=table(headers,allRows);document.body.classList.add('printing');try{print()}finally{document.body.classList.remove('printing');renderBooks()}}
 if($('glCode'))$('glCode').onchange=e=>{u.a=+e.target.value;rerender()}
 if($('reconcile')){
 $('reconcile').hidden=!can('books')
 $('reconcile').onclick=()=>newEntry('Reconcile')
 $('matchLines').onclick=()=>matchStatement(f.ledger.filter(l=>l.a===u.a),u)
 }
 if($('docSearch')){
  $('docSearch').value=u.q;$('findDoc').onclick=()=>{u.q=$('docSearch').value;rerender()}
  $('bookTable').querySelectorAll('tbody tr').forEach((tr,i)=>{tr.classList.add('docRow');tr.tabIndex=0;tr.onclick=()=>support(docRows[start+i]);tr.onkeydown=e=>{if(e.key==='Enter')tr.click()}})
 }
 if(paginate){$('prev').disabled=!start;$('next').disabled=start+40>=allRows.length;$('prev').onclick=()=>{u.page--;renderBooks()};$('next').onclick=()=>{u.page++;renderBooks()}}
}
const accountSelect=(list,a)=>'<select aria-label="Account" id=glCode>'+options(list.map(c=>[c,coa[c]])).replace('value="'+a+'"','selected value="'+a+'"')+'</select>'
function support(e){
 const entry=post(e)
 show(workspace()+' · '+(e.type==='Sale'?'Sales invoice':safe(e.type)),'<h3>Pearl Chicken · '+safe(e.b)+'</h3><p>'+safe([e.date,e.id,e.party,e.ref,e.memo,e.to].filter(Boolean).join(' · '))+'</p>'+(e.items||[]).map(safe).join('<br>')+'<p>VAT '+money(e.vat||0)+' · Total '+money(limitsOf(e))+'</p>'+table(['Branch','Account','Dr','Cr'],entry.map(l=>[l.b,coa[l.a],Math.max(0,l.v),Math.max(0,-l.v)]))+'<small>Internal record only · Not a URA fiscal document</small><button class="full dark" onclick="print()">Print / PDF</button>')
}
function newEntry(initial){
 if(!pos||!can('books'))return
 const input=(id,title,type='text',val='')=>'<label>'+title+'<input id="'+id+'" type="'+type+'" maxlength=100 value="'+val+'"></label>'
 const select=(id,title,values)=>'<label>'+title+'<select id="'+id+'">'+options(values)+'</select></label>'
 const account=(id,title,codes)=>select(id,title,codes.map(c=>[c,coa[c]]))
 const kinds=['Expense','Supplier payment','Settlement','Credit note','Reconcile','Journal','Opening']
 show(workspace()+' · New entry',select('kind','Transaction',kinds.map(k=>[k,k]))+select('entryBranch','Branch',keys.map(b=>[b,b]))+'<div id=entryFields></div>'+input('bookDate','Posting date','date',kDay())+input('amountBook','Amount · UGX','number')+input('memoBook','Description / external reference')+'<button class="full dark" id=saveBook>Review & post</button>')
 $('kind').value=initial;$('entryBranch').value=bookUI.branch||shop
 let refs=[]
 function fields(){
 const b=$('entryBranch').value,t=$('kind').value
 const debitCodes=accounts.filter(a=>![1200,2000,3200,4000,4100,5000,5100].includes(a))
 let html=''
 if(t==='Expense')html=account('deb','Expense category',expenses)+account('paid','Paid from',currencyCodes)+input('taxBook','Recoverable input VAT included · UGX','number','0')
 if(t==='Settlement')html=account('paid','Deposit to bank from',[1000,1020,1030,1040])+input('feeBook','Fee deducted from gross · UGX','number','0')
 if(t==='Reconcile')html=account('paid','Statement account',currencyCodes)+'<small>Enter the statement closing balance. This check does not change the books.</small>'
 if(t==='Journal'||t==='Opening')html=account('deb','Debit',debitCodes)+account('paid','Credit',t==='Opening'?[3100,3000]:debitCodes)+'<small>Inventory and supplier balances must go through the stock and purchase workflows.</small>'
 if(t==='Credit note'||t==='Supplier payment'){
 const credit=t==='Credit note'
 refs=books.filter(e=>e.b===b&&(credit?e.type==='Sale':e.type==='Received'&&e.account===2000)&&outstanding(e)>0).sort((a,b)=>b.date.localeCompare(a.date))
 html=select('origin',credit?'Original receipt':'Supplier bill',refs.map((e,i)=>[i,[e.party,e.ref||e.id,e.date,money(outstanding(e))].filter(Boolean).join(' · ')]))+account('paid',credit?'Refund from':'Pay from',currencyCodes)+'<small>'+(refs.length?(credit?'Price allowance only. No stock is returned. VAT reverses proportionally.':'Choose an unpaid bill.'):'No eligible documents at this branch.')+'</small>'
 }
 $('entryFields').innerHTML=html
 if(t==='Reconcile')$('paid').value=currencyCodes.includes(bookUI.a)?bookUI.a:1010
 if(t==='Supplier payment')$('paid').value=1010
 }
 $('entryBranch').onchange=$('kind').onchange=fields;fields()
 $('saveBook').onclick=async()=>{
 const t=$('kind').value,b=$('entryBranch').value,date=$('bookDate').value,amount=Number($('amountBook').value),memo=$('memoBook').value.trim(),account=Number($('paid').value)
 if(!date||date>kDay()||!memo||!$('amountBook').value||!Number.isSafeInteger(amount)||(t!=='Reconcile'&&amount<=0))return alert('Check date, whole UGX and reference.')
 const e={id:crypto.randomUUID(),type:t,b,date,account,amount,memo}
 if($('deb'))e.debit=Number($('deb').value)
 if(e.debit===account)return alert('Debit and credit accounts must differ.')
 if($('taxBook'))e.vat=Number($('taxBook').value)
 if($('feeBook'))e.fee=Number($('feeBook').value)
 if(!Number.isSafeInteger(e.fee??0)||(e.fee??0)<0||(e.fee??0)>=amount&&t!=='Reconcile'||!Number.isSafeInteger(e.vat??0)||(e.vat??0)<0||(e.vat??0)>amount&&t!=='Reconcile')return alert('Check VAT or fee.')
 let original
 if($('origin')){
  original=refs[+$('origin').value]
  if(!original||date<original.date||amount>outstanding(original))return alert('Check the linked document, date and remaining balance.')
  e.link=original.id;e.ref=original.ref||original.id;e.party=original.party||''
  if(t==='Credit note'){
   const remaining=original.vat-plus(linked(original),x=>x.vat||0)
   e.vat=Math.round(remaining*amount/outstanding(original));e.treatment=original.treatment
  }
 }
 try{await periodCheck(date)}catch(err){return alert(err.message)}
 if(t==='Credit note'){
  if(date!==kDay())return alert('Refund requests are dated today.')
  return run(()=>requestApproval({type:'Credit note',b,link:original.id,amount,account,memo}))()
 }
 if(amount>bigEntry&&['Expense','Supplier payment','Journal','Opening'].includes(t)){
  const {id,type,...rest}=e
  delete rest.ref;delete rest.party
  post(e)
  return run(()=>requestApproval({...rest,type:'Entry',kind:t}))()
 }
 const lines=t==='Reconcile'?[]:post(e)
 if(t==='Reconcile'){e.ref=memo;e.balance=statements(books,[b],date,date).end[account]}
 if(!confirm(workspace()+' · '+t+' · '+b+' · '+date+'\n'+memo+'\n'+(lines.length?lines.map(l=>(l.v>0?'Dr ':'Cr ')+coa[l.a]+' '+money(Math.abs(l.v))).join('\n'):'Statement less books '+money(amount-e.balance))))return
 const btn=$('saveBook');btn.disabled=true
 try{
  if(sample){
   if(t==='Reconcile')bookChecks.push(e)
   else simEvents.push(stamp(e))
  }else{
   await runTransaction(db,async tx=>{
    await periodCheck(e.date,tx);e.day=dayValue(e.date)
    if(original){
     const guard=ref('financeControl','paid-'+original.id),paid=(await tx.get(guard)).data()?.value||0
     if(paid!==limitsOf(original)-outstanding(original)||paid+amount>limitsOf(original))throw Error('Balance changed. Refresh first.')
     tx.set(guard,{value:paid+amount,id:e.id,vat:plus(linked(original),x=>x.vat||0)+(e.vat||0)})
    }
    tx.set(ref('finance',e.id),{...e,uid:auth.currentUser.uid,created:serverTimestamp()})
   })
  }
 }catch(err){btn.disabled=false;return alert('Posting not confirmed. Refresh before retrying. '+err.message)}
 bookUI.branch=b;bookUI.page=0;bookUI.q=''
 if(date<bookUI.from)bookUI.from=date
 if(date>bookUI.to)bookUI.to=date
 bookUI.tab=t==='Reconcile'?'Reconciliation':'Documents'
 if(t==='Reconcile'){bookUI.a=account;if(sample)demoRecs.push(e)}
 await loadBooks()
 }
}
let demoRecs=[]

function matchStatement(ledger,u){
 if(!u.branch)return alert('Choose one branch before matching external records.')
 show('Match '+coa[u.a],'<p>'+u.branch+' · '+u.from+' to '+u.to+'</p><small>Paste one row per line with the MTN or Airtel reference, receipt ID or exact memo, then a comma and the signed amount in whole UGX. Use positive for money in, negative for money out. Omit headers and thousands separators. Matching runs locally.</small><textarea id=statementRows rows=7 style="width:100%" placeholder="D01-0-1,14300"></textarea><button id=matchNow class="full dark">Compare with ledger</button><div id=matchSummary></div>')
 $('matchNow').onclick=()=>{
  const parsed=$('statementRows').value.trim().split(/\r?\n/).map(line=>line.match(/^(.+)[,\t]\s*([+-]?\d+)\s*$/))
  if(parsed.some(m=>!m||!Number.isSafeInteger(Number(m[2]))))return alert('Check references and signed whole amounts.')
  const pool=ledger.slice(),matched=[]
  for(const [,reference,amount] of parsed){
   const key=reference.trim().toLowerCase()
   const known=l=>[l.id,l.memo,l.pay].some(x=>x&&String(x).trim().toLowerCase()===key)
   let idx=pool.findIndex(l=>known(l)&&l.v===Number(amount)),state='Matched'
   if(idx<0){idx=pool.findIndex(known);state='Amount differs'}
   const item=idx<0?null:pool.splice(idx,1)[0]
   matched.push([item?state:'Statement only',reference,Number(amount),item?.id||''])
  }
  const n=matched.filter(r=>r[0]==='Matched').length
  const rows=matched.concat(pool.map(l=>['Books only',l.pay||l.memo,l.v,l.id]))
  const heads=['Status','Reference','UGX','Ledger ID']
  $('matchSummary').innerHTML='<p>'+n+' matched · '+matched.filter(r=>r[0]==='Amount differs').length+' with a different amount · '+matched.filter(r=>r[0]==='Statement only').length+' statement only · '+pool.length+' books only</p><p>A mobile money sale marked “Books only” was recorded at the till but is not on the statement. Ask the cashier for proof.</p><button class=full id=matchedCsv>Export full comparison</button>'+table(heads,rows.slice(0,20))+'<small>First 20 rows. Matching does not change account balances.</small>'
  $('matchedCsv').onclick=()=>csvFile('matches', [heads,...rows],u)
 }
}

import {requireOpen,periodChange,dayValue,proofParts} from './controls.mjs'
let closed='',periodLog=[],auditRows=[],otherLog=[]
const lockRef=()=>ref('control','period')
async function periodCheck(date,tx){
 const cutoff=sample?closed:((await (tx?tx.get(lockRef()):getDoc(lockRef()))).data()?.after||'')
 try{requireOpen(date,cutoff,kDay())}catch(e){warn(e.message)}
}
const actor=()=>sample?'demo-'+role:auth.currentUser?.uid||'demo'
function branchHeader(value){
 branch.innerHTML=options([['','All '+keys.length+' branches'],...keys.map(x=>[x,x])])
 branch.disabled=false;branch.value=value;branch.title='Select branch'
}
const normalChange=branch.onchange
branch.onchange=e=>{
 if(!board.hidden&&admin){
  const sel=$('bookBranch')||$('scope')
  if(sel){sel.value=branch.value;sel.dispatchEvent(new Event('change'))}
 }else normalChange(e)
}
function restoreBranch(){
 branch.innerHTML=options(keys.map(x=>[x,x]));branch.value=shop
}
async function adjustPeriod(){
 const next=$('closeDate').value,why=$('reason').value,old=closed
 let change
 try{change=periodChange(old,next,why,kDay())}catch(e){return alert(e.message)}
 if(change.type==='Reopen')return requestApproval({type:'Reopen',before:change.before,after:change.after,memo:change.reason})
 need('books','Finance')
 if(!confirm(workspace()+' · '+change.type+' across all '+keys.length+' branches. New locked-through date: '+(next||'none')+'. '+why))return
 const id=crypto.randomUUID()
 const record={...change,id,uid:actor()}
 if(sample){periodLog.unshift({...record,at:new Date().toISOString()});closed=next}
 else await runTransaction(db,async tx=>{
  const last=(await tx.get(lockRef())).data()?.after||''
  if(last!==old)throw Error('Cutoff changed. Refresh before retrying.')
  const entry={...record,created:serverTimestamp()}
  tx.set(lockRef(),entry);tx.set(ref('periodHistory',id),entry)
 })
 await loadBooks()
}
function periodView(){
 return '<div class=filters><label>Lock through · all branches<input type=date id=closeDate max="'+kDay()+'" value="'+(closed||bookUI.to)+'"></label><label>Reason<input id=reason maxlength=180 placeholder="Required for close or reopen"></label><button class=dark id=changePeriod>Review cutoff</button></div><p>Earlier dates reopen later periods. Clear the date to reopen all. Every change is recorded. This does not reset earnings.</p>'
}
function trace(e,b,kind,when,uid,detail){
 const at=when?.toDate?.().toISOString()||when||''
 return {b,date:e.date||String(at).slice(0,10),at,kind,id:e.id,uid:uid||'Demo system',detail}
}
function stamp(x){return {...x,uid:actor(),at:new Date().toISOString()}}
import {register,skuOf,codeOf,pulse,earn,networks,shiftSale,saleKey} from './register.mjs'
const registerOps=register({ref,serverTimestamp})
const onTill=()=>pos&&auth?.currentUser&&board.hidden
const regKey=(b=shop)=>actor()+'|'+b
const sessionKey=()=>workspace()+'|'+regKey()
const active=new Map(),demoPays=new Set(),demoClaims=new Set(),cards=new Map()
let codesMap={},syncing=false
const uuid=()=>crypto.randomUUID()
const here=()=>active.get(sessionKey())
const queuePrefix=()=> 'pearl:cash:'+regKey()+':'
const jobs=()=>sample?[]:Object.keys(localStorage).filter(x=>x.startsWith(queuePrefix())).map(k=>JSON.parse(localStorage[k])).sort((a,b)=>a.time-b.time)
const localError=fn=>async(...args)=>{try{return await fn(...args)}catch(e){alert(e.code?'Unable to confirm. Check the shift and network. '+e.code:e.message)}}
function demoShiftSale(r){
 const state=here(),next=shiftSale(state.s,r)
 if(networks.includes(r.method)){
  const k=saleKey(r)
  if(demoPays.has(k))warn('Payment reference already used.')
  demoPays.add(k)
 }
 state.s=next
}
function forgetRegisters(){
 for(const key of active.keys())if(key.startsWith('DEMO|'))active.delete(key)
 practiceMap={};demoPays.clear();cards.clear();demoClaims.clear()
}
const refreshTill=()=>{if(onTill())render()}
async function resumeTill(){
 if(!onTill()||sample||!navigator.onLine)return
 const key=sessionKey(),b=shop,u=actor()
 const [,doc,s,codes]=await Promise.all([loadPrices(),getDoc(registerOps.current(b,u)),readStock(b),getDocs(collection(db,'barcodes'))])
 if(!onTill()||key!==sessionKey())return
 codesMap=Object.fromEntries(codes.docs.map(x=>[x.id,x.data().sku]))
 if(doc.exists())active.set(key,{s:doc.data(),snapshot:s})
 else active.delete(key)
 keepTill();refreshTill()
}
function fieldMoney(id){
 const el=$(id),n=Number(el.value)
 if(!el.value.trim()||!Number.isSafeInteger(n)||n<0||n>1e9)throw Error('Enter whole UGX from 0 to 1 billion.')
 return n
}
const tool=(id,title)=>'<button class="full" id="'+id+'">'+title+'</button>'
function bind(id,fn){$(id).onclick=localError(fn)}
window.registerView=localError(async()=>{
 const key=sessionKey(),b=shop,u=actor()
 if(!sample&&navigator.onLine)await resumeTill()
 if(!onTill()||sessionKey()!==key)return
 const s=here()?.s,q=jobs()
 show(workspace()+' · '+b+' register',(s?'<p>Shift '+safe(s.id.slice(0,8))+' · '+s.count+' receipts</p><p>Float '+money(s.float)+' · Cash sales '+money(s.cash)+(s.paid?' · Petty cash '+money(s.paid):'')+'</p><b>Expected in drawer '+money(s.cash+s.float-(s.paid||0))+'</b><p>Pay refunds from separate money, not this drawer.</p>'+tool('pettyCash','Pay petty cash'):'<p>Open a shift online to cache current stock for this session.</p>')+
 (q.length?'<h3>'+q.length+' pending cash sales</h3>'+q.map(j=>'<p>'+safe(j.r.id)+' · '+money(j.r.total)+' · '+safe(j.error||'Waiting for sync')+'</p>').join('')+tool('retrySync','Retry sync')+tool('exportQueue','Download pending records'):'')+
 '<label>'+(s?'Cash counted including float':'Opening float')+' · UGX<input id=drawerCash type=number min=0></label>'+tool('toggleTill',s?'Review & close shift':'Open shift')+tool('shiftHistory','Previous closes')+tool('scanSetup','Barcode directory')+tool('perks','Loyalty balance')+tool('hardware','Printer & cash drawer')+(admin?tool('refundDesk','Refund requests & voids'):''))
 if(q.length){
  bind('retrySync',async()=>{await syncSales();await registerView()})
  bind('exportQueue',()=>{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(q)],{type:'application/json'}));a.download='pending-'+b+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000)})
 }
 if(s)bind('pettyCash',()=>pettyCash(key,b,u))
 bind('toggleTill',async()=>{
  if(key!==sessionKey()||!onTill())return
  need('sell','Selling staff')
  const amount=fieldMoney('drawerCash')
  if(!sample&&!navigator.onLine)throw Error('Reconnect to open or close.')
  if(s&&(total||jobs().length||syncing))throw Error('Complete the basket and sync pending receipts before closing.')
  if(s&&!confirm('Close '+b+' shift? Variance '+money(amount-s.float-s.cash+(s.paid||0))))return
  $('toggleTill').disabled=true
  if(s){
   if(sample)(sample[b].closes??=[]).unshift({...s,counted:amount,variance:amount-s.cash-s.float+(s.paid||0)})
   else await runTransaction(db,tx=>registerOps.close(tx,b,u,s.id,amount,s.count))
   active.delete(key)
  }else{
   const id=uuid()
   if(sample)active.set(key,{s:{id,float:amount,cash:0,count:0}})
   else {await runTransaction(db,tx=>registerOps.open(tx,b,u,id,amount));await resumeTill()}
  }
  modal.close();refreshTill()
 })
 bind('shiftHistory',async()=>{
  const data=sample?sample[b].closes||[]:(await getDocs(query(collection(db,'branches',b,'shifts'),orderBy('closed','desc'),limit(25)))).docs.map(x=>x.data())
  show(b+' · Recent closes',data.map(x=>'<p>'+safe(x.closed?.toDate().toLocaleString()||'Demo')+' · '+safe(x.id.slice(0,8))+' · '+safe(x.uid||'Demo')+'<br>'+x.count+' receipts · Counted '+money(x.counted)+' · Difference '+money(x.variance)+'</p>').join('')||'No closed shifts.')
 })
 bind('hardware',devices);bind('scanSetup',barcodeDesk);bind('perks',loyalty);if(admin)bind('refundDesk',corrections)
})

function pettyCash(key,b,u){
 show(workspace()+' · Petty cash','<p>'+safe(b)+' · Money leaves this drawer now and is posted as an expense. Up to '+money(50000)+' each time and '+money(100000)+' a shift. Larger costs go to finance.</p><label>Amount · UGX<input id=pettyAmount type=number inputmode=numeric min=1 max=50000></label><label>What for<select id=pettyKind>'+options([6030,6040,6020,6070].map(a=>[a,coa[a]]))+'</select></label><label>Details and receipt number<input id=pettyMemo maxlength=80></label>'+tool('payPetty','Record payout'))
 bind('payPetty',async()=>{
  const amount=fieldMoney('pettyAmount'),memo=$('pettyMemo').value.trim(),debit=Number($('pettyKind').value),state=here()
  if(!state||key!==sessionKey())throw Error('Open the shift first.')
  if(!sample&&!navigator.onLine)throw Error('Reconnect to record petty cash.')
  if(!amount||amount>50000||(state.s.paid||0)+amount>100000)throw Error('The limit is 50,000 each time and 100,000 a shift.')
  if(amount>state.s.float+state.s.cash-(state.s.paid||0))throw Error('There is not that much cash in the drawer.')
  if(memo.length<5)throw Error('Say what it was for, in five or more characters.')
  await periodCheck(kDay())
  if(!confirm(workspace()+' · Pay '+money(amount)+' from this drawer? '+memo))return
  $('payPetty').disabled=true
  const p={id:uuid(),b,date:kDay(),shift:state.s.id,amount,debit,memo}
  if(sample){state.s={...state.s,paid:(state.s.paid||0)+amount};simEvents.push(stamp(payoutEvent(p)))}
  else{await runTransaction(db,tx=>registerOps.payout(tx,b,u,p));await resumeTill()}
  await window.registerView()
 })
}
function offlinePlan(c){
 const state=here()
 if(!state?.snapshot)throw Error('Open your shift online before trading offline.')
 const stock=structuredClone(state.snapshot)
 for(const job of jobs())take(stock,job.basket)
 const {cuts}=take(stock,c)
 return saleCost(stock,cuts,products)
}
async function syncSales(){
 if(!onTill()||sample||syncing||!navigator.onLine)return
 const scope=sessionKey(),pending=jobs()
 if(!pending.length)return
 syncing=true
 try{
  for(const j of pending){
   if(!onTill()||sample||scope!==sessionKey())break
   const key=queuePrefix()+j.r.id
   try{
    const existing=(await getDoc(ref('branches',j.r.shop,'sales',j.r.id))).data()
    if(!onTill()||sample||scope!==sessionKey())break
    if(existing){
     if(existing.uid!==actor()||existing.total!==j.r.total||existing.shift!==j.r.shift)throw Error('Receipt conflict')
    }else{
     if(j.r.shift!==here()?.s.id)throw Error('Different shift')
     await window.saveSale({...j.r},j.basket)
    }
    localStorage.removeItem(key);await resumeTill()
   }catch(e){
    if(localStorage.getItem(key))localStorage.setItem(key,JSON.stringify({...j,error:e.inventory?e.message:'Review stock, period and shift before retrying'}))
    break
   }
  }
 }finally{syncing=false;refreshTill()}
}
async function reconnect(){
 if(onTill()&&!sample&&navigator.onLine)try{if(restored)return await verifyRestored();await resumeTill();await syncSales()}catch{refreshTill()}
}
window.addEventListener('online',reconnect)
window.addEventListener('offline',refreshTill)
setInterval(()=>{if(onTill()&&jobs().length&&!document.hidden)syncSales().catch(()=>{})},60000)
window.checkTill=localError(async()=>{
 need('sell','Selling staff')
 if(suspended.has(shop))throw Error('Sales suspended at this location.')
 if(!sample&&!here()&&navigator.onLine)await resumeTill()
 if(!here()){await window.registerView();return false}
 if(syncing||(!sample&&navigator.onLine&&jobs().length))throw Error('Sync the pending sales in Register first.')
 if(!sample&&!navigator.onLine){offlinePlan(cart);return true}
 return stockCheck()
})
let pickup=null
function startHandover(d){
 need('sell','Selling staff')
 const r=d.data(),basket={}
 for(const {q,i} of itemsOf(r,products)){if(i<0||!q)warn('This pickup has an item that is no longer in the catalogue. Cancel it and sell the packs directly.');basket[i]=(basket[i]||0)+q}
 if(total&&!confirm('Replace the current basket with this pickup?'))return
 cart=carts[1]=basket;pickup={id:d.id,b:shop,total:r.total,rev:r.rev||0}
 modal.close();render()
 if(total!==r.total)alert('Prices changed since this pickup was taken. It was '+money(r.total)+' and is now '+money(total)+'.')
 if(innerWidth<=830)$('basket').classList.add('open')
}
window.paymentFields=()=>{
 const offline=!navigator.onLine&&!sample
 $('method').insertAdjacentHTML('afterend','<div id=verifyPay></div>')
 $('cash').insertAdjacentHTML('afterend','<div class=loyaltyRow><label>Loyalty card · optional<input id=member maxlength=40 placeholder="Anonymous card ID"></label>'+tool('newCard','Issue new card')+'</div>')
 $('newCard').onclick=()=>{$('member').value=uuid().slice(0,18).toUpperCase()}
 if(offline){
  $('member').dataset.offline='yes';$('method').disabled=true;$('member').disabled=true;$('newCard').disabled=true
  $('finish').textContent='Queue provisional cash sale'
  $('verifyPay').textContent='Offline · Pending stock and period checks on sync. Keep this device and session available.'
 }
 const changeMethod=$('method').onchange
 $('method').onchange=async()=>{
  changeMethod()
  const method=$('method').value,box=$('verifyPay')
  box.innerHTML=''
  if(!networks.includes(method))return
  const mtn=method===networks[0],dial=mtn?'*165*3#':'*185#'
  box.innerHTML='<p id=merchant>Checking merchant…</p><label>Verified network transaction reference<input id=payRef maxlength=40></label><label class=check><input id=checkedPay type=checkbox><span>I checked the recipient, amount and reference in the merchant account</span></label>'
  const el=$('merchant')
  let code
  if(!sample)try{code=(await getDoc(ref('merchants',shop))).data()?.[mtn?'mtn':'airtel']}catch{}
  el.innerHTML=sample?'Simulation only · Enter a fictional reference.':code?method+' · '+dial+' · Merchant '+safe(code)+' · '+money(total)+'<br>Customer pays on their own phone. Never enter a PIN here.':'Merchant code unavailable. No automatic charge. Only record a payment already verified externally.'
 }
}
window.finishTill=async (r,counter=false)=>{
 const state=here(),scope=sessionKey(),basket={...cart}
 if(!state)warn('Open the shift before checkout.')
 r.shift=state.s.id
 if(pickup){
  if(!sample&&!navigator.onLine)warn('Reconnect to hand over a pickup.')
  if(pickup.rev===priceRev&&r.total<pickup.total)warn('The basket is worth less than pickup '+pickup.id.slice(0,8)+'. Restore it, or have a manager cancel the pickup.')
  r.order=pickup.id
 }
 if(networks.includes(r.method)){
  if(!$('checkedPay')?.checked)warn('Verify the network payment first.')
  try{r.paymentRef=codeOf($('payRef').value)}catch(e){warn(e.message)}

 }
 if($('member')?.value.trim()&&!counter){
  try{r.member=codeOf($('member').value)}catch(e){warn(e.message)}
  if(r.member.length<8)warn('Card IDs need at least eight characters.')
 }
 if(!sample&&!navigator.onLine){
  if(r.method!=='Cash'||r.member||(!counter&&!$('member').dataset.offline))warn('Reopen checkout offline for a cash sale without loyalty.')
  const value=offlinePlan(basket)
  r.captured=dayValue(kDay());r.rev=priceRev
  try{localStorage.setItem(queuePrefix()+r.id,JSON.stringify({time:Date.now(),r,basket}))}catch{warn('Local storage unavailable. Do not accept this payment.')}
  Object.assign(r,{provisional:true,tax:value.tax,treatment:value.treatment})
  return
 }
 if((!counter&&$('member').dataset.offline)||scope!==sessionKey())warn('Connection changed. Reopen checkout.')
 await window.saveSale(r,basket)
 if(!sample){
  state.s=shiftSale(state.s,r)
  if(state.snapshot)try{take(state.snapshot,basket)}catch{state.snapshot=null}
  keepTill()
 }
 if(r.member)try{r.points=await claim(r)}catch{r.points='Pending · retry from Loyalty balance'}
}
async function claim(r){
 const card=r.member
 if(sample){
  if(!demoClaims.has(r.id)){demoClaims.add(r.id);cards.set(card,(cards.get(card)||0)+1)}
  return cards.get(card)
 }
 const member=ref('members',card),mark=ref('branches',r.shop,'claims',r.id),uid=actor()
 return runTransaction(db,async tx=>{
  const prev=(await tx.get(member)).data()
  if((await tx.get(mark)).exists())return prev.points
  const next=earn(prev,r.id)
  tx.set(mark,{card,uid,created:serverTimestamp()})
  tx.set(member,{...next,b:r.shop,uid,created:serverTimestamp()})
  return next.points
 })
}
function loyalty(){
 show(workspace()+' · Loyalty','<p>One stamp per paid receipt across all branches. Ten stamps unlock Gold status. No monetary value. Keep the anonymous card ID private.</p><label>Card ID<input id=cardLookup></label>'+tool('balance','Check stamps')+'<p id=score></p><label>Retry missing stamp · receipt ID<input id=retryId></label>'+tool('claim','Retry stamp at this branch'))
 bind('balance',async()=>{
  const card=codeOf($('cardLookup').value)
  const n=sample?cards.get(card)||0:(await getDoc(ref('members',card))).data()?.points||0
  $('score').textContent=n+' stamps · '+(n>=10?'Gold':(10-n)+' to Gold')
 })
 bind('claim',async()=>{
  const id=$('retryId').value.trim(),r=sample?sample[shop].sales.find(x=>x.id===id):(await getDoc(ref('branches',shop,'sales',id))).data()
  if(!r?.member||r.member!==codeOf($('cardLookup').value))throw Error('Card and receipt must match.')
  $('score').textContent=(await claim(r))+' stamps'
 })
}

let practiceMap={}
function barcodeDesk(){
 const map=sample?practiceMap:codesMap
 show('Barcode directory','<p>Keyboard scanner · Scan a code followed by Enter in the till scan box. Internal codes PC001–PC023 always work. Use printed pack codes after manager mapping.</p>'+
 (can('stock')?'<label>Pack barcode<input id=ean></label><label>Product<select id=bindSku>'+options(products.map((_,i)=>[i,skuName(i)]))+'</select></label>'+tool('mapSku',sample?'Map for demo':'Map across 18 branches'):'')+
 products.map((_,i)=>'<p><b>PC'+String(i+1).padStart(3,'0')+'</b> · '+safe(skuName(i))+'<br>'+Object.keys(map).filter(k=>map[k]===i).map(safe).join(', ')+'</p>').join(''))
 if(can('stock'))bind('mapSku',async()=>{
  const k=codeOf($('ean').value),sku=Number($('bindSku').value)
  if(/^PC[0-9]{3}$/.test(k))throw Error('Reserved internal code.')
  if(!confirm(workspace()+' · Link '+k+' to '+skuName(sku)+' for all branches?'))return
  if(!sample)await setDoc(ref('barcodes',k),{sku})
  map[k]=sku;barcodeDesk()
 })
}
window.scanProduct=localError(()=>{
 const input=$('scanBox'),i=skuOf(input.value,sample?practiceMap:codesMap,products)
 if(cart[i]===99)throw Error('Maximum 99 per product.')
 input.value='';change(i,1);input.focus()
})
function devices(){
 const size=localStorage.pearlPaper||'80'
 show('Receipt devices','<label>Receipt paper<select id=paper>'+options([['80','80 mm'],['58','58 mm'],['A4','Standard page']])+'</select></label><p>Choose matching paper in the system print dialog. Enable the printer driver’s drawer kick on print only for attended tills.</p>'+tool('testSlip','Print test slip')+
 '<hr><b>ESC/POS serial drawer</b><p>Only connect a compatible receipt printer with a drawer on pin 2, serial 9600 baud. A manager must confirm each pulse. Demo never opens hardware.</p>'+tool('pulseDrawer',sample?'Simulate drawer pulse':'Connect printer & open drawer'))
 $('paper').value=size
 $('paper').onchange=()=>localStorage.pearlPaper=$('paper').value
 bind('testSlip',()=>{show('Pearl Chicken','<h3>TEST · '+safe(shop)+'</h3><p>0123456789 · UGX 28,600</p><p>End of test</p>');printSlip()})
 $('pulseDrawer').disabled=!admin||!here()
 bind('pulseDrawer',async()=>{
  if(sample)return alert('Demo · Drawer pulse simulated.')
  if(!navigator.serial)throw Error('This browser has no Web Serial. Use a compatible printer driver.')
  if(!confirm('Send one drawer pulse to a compatible ESC/POS printer?'))return
  const port=await navigator.serial.requestPort()
  await port.open({baudRate:9600})
  try{const writer=port.writable.getWriter();try{await writer.write(pulse())}finally{writer.releaseLock()}}finally{await port.close()}
 })
}
window.printSlip=()=>{
 const width=localStorage.pearlPaper
 if(width==='A4')return print()
 const css=document.createElement('style')
 css.textContent='@media print{@page{margin:0}html,body{margin:0!important;padding:0!important}body>*:not(dialog),dialog button,dialog a,dialog::backdrop{display:none!important}dialog[open]{display:block!important;position:static!important;inset:auto!important;margin:0!important;padding:2mm!important;width:'+(width==='58'?52:74)+'mm!important;max-width:none!important;max-height:none!important;overflow:visible!important;font:11px monospace!important;overflow-wrap:anywhere;color:black!important}dialog h2{font-size:14px!important}}'
 document.head.append(css);window.addEventListener('afterprint',()=>css.remove(),{once:true});print()
}
function corrections(){
 if(!admin)return
 show(workspace()+' · Manager approval','<p>A refund needs two people: one asks here, and finance or the owner approves it. Pay it from a separate payout fund. No stock is returned automatically. Cancel unpaid pickups in the Pickup queue.</p><label>Reason<input maxlength=70 id=why></label>'+
 (total&&can('void')?tool('voidSale','Void unpaid basket · '+money(total)):'')+'<hr><label>Paid receipt ID<input id=refundId></label>'+tool('refundSale','Request full refund')+tool('voidHistory','Void history'))
 if(total&&can('void'))bind('voidSale',async()=>{
  const reason=$('why').value.trim()
  if(reason.length<5)throw Error('Give a reason of five or more characters.')
  if(!confirm(workspace()+' · Void unpaid '+money(total)+'?'))return
  const e={reason,items:lines(cart),total,uid:actor(),created:serverTimestamp()}
  if(sample)(sample[shop].voids??=[]).push(e)
  else await setDoc(ref('branches',shop,'voids',uuid()),e)
  cart=carts[1]={};modal.close();render()
 })
 bind('voidHistory',async()=>{
  const rows=sample?sample[shop].voids||[]:(await getDocs(query(coll('voids'),orderBy('created','desc'),limit(30)))).docs.map(x=>x.data())
  show('Manager voids',rows.map(x=>'<p>'+safe(x.reason)+' · '+money(x.total)+' · '+safe(x.uid)+'</p>').join('')||'No voids.')
 })
 bind('refundSale',async()=>{
  const b=shop,id=$('refundId').value.trim(),memo=$('why').value.trim(),key=sessionKey()
  if(!id||memo.length<5)throw Error('Enter receipt ID and reason (at least five characters).')
  const sale=sample?sample[b].sales.find(r=>r.id===id):(await getDoc(ref('branches',b,'sales',id))).data()
  if(!sale||key!==sessionKey())throw Error('Receipt not found at this branch.')
  await requestApproval({type:'Credit note',b,link:id,amount:sale.total,account:wallets[sale.method],memo})
 })
}
window.tillPanel=()=>{
 viewSwitch()
 if(!total||pickup?.b!==shop)pickup=null
 $('locationText').innerHTML=safe('Till · '+shop)+(pickup?'<br><b class=pickupTag>Pickup '+safe(pickup.id.slice(0,8))+' · hands over when paid</b>':'')
 const s=here()?.s,n=jobs().length
 $('checkout').textContent=!s?'Open or resume shift':sample?'Simulate payment':navigator.onLine?'Take payment':'Queue cash sale'
 $('checkout').disabled=s?!total:false
 if(!s)$('mobile').textContent='Open a shift to start selling'
 $('extra').insertAdjacentHTML('afterbegin',tool('desk',(s?'Shift · '+s.count+(s.count===1?' sale':' sales'):'Register & devices')+(n?' · '+n+' pending':'')))
 bind('desk',window.registerView)
 cashDesk(s)
}


// Cash counter: the whole sale happens in the side panel, with no dialogs.
let tender='',tenderFor=-1,selling=false,lastSale=null
const notes=n=>[...new Set([n,...[1000,5000,10000,20000,50000,100000].map(x=>Math.ceil(n/x)*x)])].slice(0,6)
function cashDesk(shift){
 $('cashDesk')?.remove();$('checkout').hidden=false
 if(!can('sell')){$('checkout').disabled=true;$('checkout').textContent='Finance does not sell';return}
 if(!shift)return
 if(total!==tenderFor){tender='';tenderFor=total}
 if(!total){
  $('checkout').hidden=true
  $('items').classList.toggle('sold',!!lastSale)
  if(lastSale)$('extra').insertAdjacentHTML('beforebegin','<div id=cashDesk><div class=changeDue><span>Change to give</span><strong>'+money(lastSale.change)+'</strong><small>'+(lastSale.provisional?'Offline · waiting to sync · ':'')+'Sold '+money(lastSale.total)+' · '+safe(lastSale.id)+'</small></div><button class=full id=lastSlip>Print or view receipt</button></div>')
  if($('lastSlip'))$('lastSlip').onclick=()=>receipt(lastSale)
  return
 }
 lastSale=null;$('items').classList.remove('sold')
 $('checkout').insertAdjacentHTML('beforebegin','<form id=cashDesk><label>Cash received · UGX<input id=cashIn type=number inputmode=numeric min=0 step=1 autocomplete=off></label><div class=noteKeys>'+notes(total).map((n,i)=>'<button type=button data-cash="'+n+'">'+(i?n.toLocaleString('en-US'):'Exact')+'</button>').join('')+'</div><div class=changeDue aria-live=polite><span id=cashNote></span><strong id=cashChange></strong></div><button class="red full" id=sellCash>'+(sample?'Complete demo sale':navigator.onLine?'Complete cash sale':'Queue offline cash sale')+'</button></form>')
 $('checkout').hidden=true
 if(sample||navigator.onLine){
  $('cashDesk').insertAdjacentHTML('beforeend','<div class=payKeys><small>Or pay with</small>'+[...networks,'Card'].map(m=>'<button type=button data-pay="'+m+'">'+m+'</button>').join('')+'</div>')
  $('cashDesk').querySelectorAll('[data-pay]').forEach(b=>b.onclick=async()=>{
   await $('checkout').onclick()
   if(modal.open&&$('method')){$('method').value=b.dataset.pay;await $('method').onchange()}
  })
 }
 const input=$('cashIn');input.value=tender
 const check=()=>{
  tender=input.value
  const paid=Number(tender),ok=tender.trim()!==''&&Number.isSafeInteger(paid)&&paid>=total&&paid<=1e9
  $('cashNote').textContent=ok?'Change to give':tender===''?'Enter the cash handed over':'Still to pay'
  $('cashChange').textContent=ok?money(paid-total):tender===''?'':money(Math.max(0,total-paid))
  $('sellCash').disabled=!ok||selling
  return ok
 }
 input.oninput=check;check()
 $('cashDesk').querySelectorAll('[data-cash]').forEach(b=>b.onclick=()=>{input.value=b.dataset.cash;check()})
 $('cashDesk').onsubmit=e=>{e.preventDefault();if(check())sellForCash(Number(input.value))}
}
const sellForCash=localError(async paid=>{
 if(selling||!onTill()||!total||paid<total)return
 selling=true;$('basket').inert=true;document.querySelector('main>section').inert=true
 let sold=null
 try{
  if(!await checkTill())return
  if(Object.keys(cart).some(estimate)&&!confirm('This basket includes estimated prices. Has the branch confirmed these amounts?'))return
  const r={id:uuid().slice(0,13),shop,date:new Date().toLocaleString('en-GB',{timeZone:'Africa/Kampala'}),items:lines(cart),total,method:'Cash',change:paid-total}
  try{await finishTill(r,true)}catch(e){throw Error(e.inventory?e.message:'Save not confirmed. Check Daily close before you retry or give change.')}
  sold=r;cart=carts[1]={};tender=''
 }finally{
  selling=false;$('basket').inert=false;document.querySelector('main>section').inert=false
  lastSale=sold;render()
  if(sold&&matchMedia('(min-width:831px)').matches)$('scanBox').focus()
 }
})

// Two-person approvals: refunds and reopening a closed period.
let demoApprovals=[]
const approvalList=async()=>sample?demoApprovals.slice():(await getDocs(query(collection(db,'approvals'),orderBy('created','desc'),limit(60)))).docs.map(d=>d.data())
const whenOf=x=>x?(x.toDate?.()||new Date(x)).toLocaleString('en-GB',{timeZone:'Africa/Kampala',dateStyle:'medium',timeStyle:'short'}):''
const askWords=a=>a.type==='Reopen'?'Reopen the books'+(a.after?' after '+a.after:' completely'):
 a.type==='Stock'?a.b+' · '+(a.kind==='Write-off'?'Write off ':a.way==='in'?'Add ':'Remove ')+a.n+' × '+skuName(a.sku)+' · batch '+a.code:
 a.type==='Entry'?a.b+' · '+a.kind+' '+money(a.amount)+' · '+(a.debit?coa[a.debit]+' from ':'from ')+coa[a.account]+' · '+a.date:
 a.b+' · Refund '+money(a.amount)+' · receipt '+a.link
// Managers hold stock, so they can also check each other's stock requests.
const mayApprove=a=>can('approve')||(a.type==='Stock'&&can('stock'))
async function postEntry(a,stampOf){
 const e={id:a.id,type:a.kind,b:a.b,date:a.date,account:a.account,amount:a.amount,memo:a.memo.slice(0,100),requestedBy:a.uid}
 for(const k of ['debit','vat','link'])if(a[k]!==undefined)e[k]=a[k]
 let max=0
 if(a.kind==='Supplier payment'){
  const bill=sample?simEvents.find(x=>x.id===a.link):movement((await getDoc(ref('inventoryEvents',a.link))).data())
  e.ref=bill.ref||bill.id;e.party=bill.party||'';max=limitsOf(bill)
 }
 post(e);await periodCheck(e.date)
 if(!confirm(workspace()+' · Approve and post? '+askWords(a)))return false
 if(sample){
  if(max&&plus(simEvents.filter(x=>x.type==='Supplier payment'&&x.b===a.b&&(x.link===a.link||x.ref===e.ref)),x=>x.amount)+a.amount>max)throw Error('This bill has already been paid.')
  simEvents.push(stamp(e));return true
 }
 await runTransaction(db,async tx=>{
  await periodCheck(e.date,tx)
  if(max){
   const guard=ref('financeControl','paid-'+a.link),old=(await tx.get(guard)).data()
   if((old?.value||0)+a.amount>max)throw Error('This bill has already been paid.')
   tx.set(guard,{id:e.id,value:(old?.value||0)+a.amount,vat:(old?.vat||0)+(e.vat||0)})
  }
  tx.set(ref('finance',e.id),{...e,day:dayValue(e.date),uid:actor(),created:serverTimestamp()})
  tx.update(ref('approvals',a.id),{...stampOf,at:serverTimestamp()})
 })
 return true
}
async function requestApproval(o){
 if(o.memo.trim().length<5)warn('Give a reason of five or more characters.')
 if((await approvalList()).some(a=>a.state==='Pending'&&a.type===o.type&&(o.type==='Reopen'||(o.link&&a.link===o.link)||(o.lotId&&a.lotId===o.lotId&&a.b===o.b))))warn('A request for this is already waiting for approval.')
 if(o.type==='Credit note'){
  const {left}=await creditLeft(o)
  if(o.amount>left)warn(left?'Only '+money(left)+' of this receipt can still be refunded.':'Already credited. Check Documents.')
 }
 const text=askWords(o)
 if(!confirm(workspace()+' · Ask for approval: '+text+'?'))return
 const a={...o,memo:o.memo.trim(),id:uuid(),state:'Pending',uid:actor(),name:nameOf()}
 if(sample)demoApprovals.unshift({...a,created:new Date().toISOString()})
 else await setDoc(ref('approvals',a.id),{...a,created:serverTimestamp()})
 show('Request sent','<p>'+safe(text)+'</p><p>'+(sample?'Switch “View as” on the dashboard to '+(o.type==='Stock'?'another role':'Finance')+', then open Approvals.':o.type==='Stock'?'Another manager, finance or the owner must approve it. Stock stays the same until then.':'Another person with the finance or owner role must approve it. Do not pay anything out before then.')+'</p>')
}
async function creditLeft(o){
 if(sample){
  const sale=sample[o.b].sales.find(x=>x.id===o.link)
  if(!sale)warn('Receipt not found.')
  const past=simEvents.filter(x=>x.type==='Credit note'&&x.b===o.b&&(x.link===o.link||x.ref===o.link)),paid=plus(past,x=>x.amount),vatPaid=plus(past,x=>x.vat||0)
  return {sale,paid,vatPaid,left:sale.total-paid}
 }
 const [sale,guard]=await Promise.all([getDoc(ref('branches',o.b,'sales',o.link)),getDoc(ref('financeControl','paid-'+o.link))])
 if(!sale.exists())warn('Receipt not found.')
 const paid=guard.data()?.value||0
 return {sale:sale.data(),paid,vatPaid:guard.data()?.vat||0,left:sale.data().total-paid}
}
async function decide(a,ok){
 if(ok){
  if(!mayApprove(a))need('approve','Finance or the owner')
  if(a.uid===actor())warn('You asked for this. A different person must approve it.')
 }
 const stampOf={state:ok?'Approved':'Rejected',by:actor()}
 if(!ok){
  if(!confirm(workspace()+' · Reject this request?'))return
  if(sample)Object.assign(demoApprovals.find(x=>x.id===a.id),stampOf,{at:new Date().toISOString()})
  else await updateDoc(ref('approvals',a.id),{...stampOf,at:serverTimestamp()})
  return approvalDesk()
 }
 if(a.type==='Stock'){
  if(!confirm(workspace()+' · Approve? '+askWords(a)))return
  await shift(a.b,'',s=>{adjust(s,a.lotId,a.n,a.way);const l=s.lots[a.lotId];return {type:a.way==='in'?'Count gain':'Write-off',lotId:a.lotId,code:l.code,sku:l.sku,cost:l.cost,expiry:l.expiry,n:a.n}},a)
 }else if(a.type==='Entry'){
  if(!await postEntry(a,stampOf))return
 }else if(a.type==='Reopen'){
  const change=periodChange(sample?closed:(await getDoc(lockRef())).data()?.after||'',a.after,a.memo,kDay())
  if(change.type!=='Reopen')throw Error('The lock date changed. Reject this and ask again.')
  if(!confirm(workspace()+' · Approve reopening for all branches?'))return
  const record={...change,id:a.id,uid:actor()}
  if(sample){periodLog.unshift({...record,at:new Date().toISOString()});closed=a.after}
  else await runTransaction(db,async tx=>{
   if(((await tx.get(lockRef())).data()?.after||'')!==change.before)throw Error('Cutoff changed. Refresh first.')
   const entry={...record,created:serverTimestamp()}
   tx.set(lockRef(),entry);tx.set(ref('periodHistory',a.id),entry)
   tx.update(ref('approvals',a.id),{...stampOf,at:serverTimestamp()})
  })
 }else{
  const {sale,paid,vatPaid,left}=await creditLeft(a)
  if(a.amount>left)throw Error('This receipt has already been credited.')
  const e={type:'Credit note',id:a.id,b:a.b,date:kDay(),day:dayValue(kDay()),amount:a.amount,account:a.account,memo:a.memo.slice(0,100),link:a.link,ref:a.link,party:'',vat:Math.round(((sale.tax||0)-vatPaid)*a.amount/left),treatment:sale.treatment||'Review',requestedBy:a.uid}
  post(e);await periodCheck(e.date)
  if(!confirm(workspace()+' · Approve refund of '+money(a.amount)+' for '+a.link+'? No money moves automatically.'))return
  if(sample)simEvents.push(stamp(e))
  else await runTransaction(db,async tx=>{
   await periodCheck(e.date,tx)
   const guard=ref('financeControl','paid-'+a.link)
   if(((await tx.get(guard)).data()?.value||0)!==paid)throw Error('Balance changed. Refresh first.')
   tx.set(guard,{value:paid+a.amount,vat:vatPaid+e.vat,id:e.id})
   tx.set(ref('finance',e.id),{...e,uid:actor(),created:serverTimestamp()})
   tx.update(ref('approvals',a.id),{...stampOf,at:serverTimestamp()})
  })
 }
 if(sample)Object.assign(demoApprovals.find(x=>x.id===a.id),stampOf,{at:new Date().toISOString()})
 await approvalDesk()
}
const approvalDesk=localError(async()=>{
 if(!admin||!pos)return
 const list=await approvalList(),open=list.filter(a=>a.state==='Pending')
 waiting=open.length
 if($('approvals'))$('approvals').textContent='Approvals'+(waiting?' · '+waiting:'')
 const words=askWords
 show(workspace()+' · Approvals','<p>Whoever asks cannot approve. You are signed in as <b>'+safe(role)+'</b>.</p>'+
 (open.map((a,i)=>{const mine=a.uid===actor(),blocked=mine||!mayApprove(a);return '<div class=approval><b>'+safe(words(a))+'</b><p>'+safe(a.memo)+'<br>Asked by '+safe(a.name||a.uid)+' · '+safe(whenOf(a.created))+'</p><div class=row><button class=dark data-yes="'+i+'" '+(blocked?'disabled':'')+'>Approve</button><button data-no="'+i+'">Reject</button>'+(blocked?'<small>'+(mine?'Needs a second person':'Finance or owner approves')+'</small>':'')+'</div></div>'}).join('')||'<p>Nothing is waiting.</p>')+
 '<h3>Decided</h3>'+(list.filter(a=>a.state!=='Pending').slice(0,20).map(a=>'<p class=movement><b>'+safe(a.state)+' · '+safe(words(a))+'</b><br>'+safe(whenOf(a.at))+'</p>').join('')||'<small>No decisions yet.</small>'))
 modal.querySelectorAll('[data-yes]').forEach(b=>b.onclick=localError(()=>decide(open[+b.dataset.yes],true)))
 modal.querySelectorAll('[data-no]').forEach(b=>b.onclick=localError(()=>decide(open[+b.dataset.no],false)))
})
window.approvalDesk=approvalDesk

// Bank deposits: a manager records one, a different finance person checks it.
const asDeposit=d=>({...d,type:'bank',banked:true})
const depositDesk={
 async submit(b,o){
  need('deposit','Managers')
  const d={id:encodeURIComponent(o.ref.toLowerCase()),b,date:kDay(),value:o.value,ref:o.ref,state:'Submitted',uid:actor()}
  if(!sample)await runTransaction(db,async tx=>{
   const k=ref('deposits',d.id)
   if((await tx.get(k)).exists())throw Error('Deposit reference already recorded.')
   tx.set(k,{...d,created:serverTimestamp()})
  })
  return {...asDeposit(d),id:sample?uuid().slice(0,12):d.id}
 },
 async verify(d,evidence){
  need('approve','Finance or the owner')
  if(d.uid===actor())throw Error('You recorded this deposit. A different person must verify it.')
  const change={state:'Verified',evidence,by:actor()}
  if(!sample&&d.banked)await updateDoc(ref('deposits',d.id),{...change,at:serverTimestamp()})
  return {...d,...change}
 }
}

const priceDesk=localError(async()=>{
 if(!pos)return
 need('prices','Managers')
 if(!sample)await loadPrices()
 const from=priceRev,log=sample?demoPriceLog.slice():(await getDocs(query(collection(db,'prices'),orderBy('created','desc'),limit(10)))).docs.map(d=>d.data())
 show(workspace()+' · Prices','<p>One list for every branch and the public shop. Tills use it from their next sale.'+(from?' Now on list '+from+'.':' Now on the built-in list; five prices are still estimates.')+'</p><form id=priceForm><div class=priceRows>'+products.map((x,i)=>'<label><span>'+safe(skuName(i))+(estimate(i)?' <small>Estimated</small>':x[2]?'':' <small>Not on sale</small>')+'</span><input type=number inputmode=numeric min=0 max=10000000 step=1 required value="'+x[2]+'"></label>').join('')+'</div><label>Reason<input id=priceWhy maxlength=180 required placeholder="For example: January price review"></label><button class="full dark">Review changes</button></form><small>Tills that are offline should reconnect and sync before you change prices twice.</small><h3>History</h3>'+(log.map(l=>'<p class=movement><b>List '+l.rev+' · '+safe(l.reason)+'</b><br>'+safe(whenOf(l.created))+'</p>').join('')||'<small>No changes yet.</small>'))
 $('priceForm').onsubmit=localError(async e=>{
  e.preventDefault()
  const list=[...$('priceForm').querySelectorAll('.priceRows input')].map(x=>Number(x.value)),reason=$('priceWhy').value.trim()
  if(list.some(n=>!Number.isSafeInteger(n)||(n&&n<100)||n>1e7))throw Error('Use whole UGX from 100 to 10 million, or 0 to keep a pack off sale.')
  if(reason.length<5)throw Error('Give a reason of five or more characters.')
  const diff=products.map((x,i)=>x[2]===list[i]?'':skuName(i)+': '+money(x[2])+' → '+money(list[i])).filter(Boolean)
  if(!diff.length&&from)throw Error('No price has changed.')
  if(!confirm(workspace()+' · Publish to all branches?\n'+(diff.join('\n')||'Confirms the current list, including estimates.')))return
  const rev=from+1
  if(sample)demoPriceLog.unshift({rev,reason,created:new Date().toISOString()})
  else await runTransaction(db,async tx=>{
   const now=ref('catalogue','current')
   if(((await tx.get(now)).data()?.rev||0)!==from)throw Error('Someone else changed prices. Reopen this screen.')
   tx.set(ref('prices',String(rev)),{rev,p:list,reason,uid:actor(),created:serverTimestamp()})
   tx.set(now,{rev,p:list,updated:serverTimestamp()})
  })
  usePrices(list,rev);menu();render();await priceDesk()
 })
})
window.priceDesk=priceDesk
ready.then(()=>{if(db)return Promise.all([loadPrices().catch(()=>{}),comeBack()])}).catch(()=>{})

window.reloadTill=reconnect
