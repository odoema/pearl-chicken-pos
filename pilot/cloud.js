import {initializeApp} from 'firebase/app'
import {initializeAuth,GoogleAuthProvider,signInWithPopup,signOut,browserPopupRedirectResolver,inMemoryPersistence} from 'firebase/auth'
import {getFirestore,doc,collection,getDoc,getDocs,query,where,orderBy,limit,serverTimestamp,setDoc,deleteDoc,updateDoc} from 'firebase/firestore/lite'
let auth,db,admin=false
const ready=fetch('/__/firebase/init.json').then(r=>r.json()).then(config=>{
 const app=initializeApp(config)
 auth=initializeAuth(app,{persistence:inMemoryPersistence,popupRedirectResolver:browserPopupRedirectResolver})
 db=getFirestore(app)
}).catch(()=>{})
const ref=(...path)=>doc(db,...path)
const coll=type=>collection(db,'branches',shop,type)
const run=fn=>async(...args)=>{try{await fn(...args)}catch(e){alert('Action failed. Check your connection and access. '+(e.code||''))}}
const safe=escapeText
function leave(){
 if(auth)signOut(auth)
 clearBoard();branch.disabled=false;admin=false;pos=false;cart=carts[0];carts[1]={};branch.disabled=false;modal.close();modal.replaceChildren();render()
}
window.logout=leave
$('mode').onclick=run(async()=>{
 if(pos)return leave()
 await ready
 if(!auth||!navigator.onLine)return alert('Connect to the internet and reload for staff access.')
 const provider=new GoogleAuthProvider()
 provider.setCustomParameters({prompt:'select_account'})
 const {user}=await signInWithPopup(auth,provider)
 try{
  try{await getDoc(ref('control','access'));admin=true}
  catch(e){if(e.code!=='permission-denied')throw e;admin=false}
  if(!admin){
   const b=(await getDoc(ref('staff',user.email))).data()?.branch
   if(!Object.hasOwn(shops,b)){leave();return alert('No branch assigned. Ask the administrator to add your Google email.')}
   shop=branch.value=b;branch.disabled=true
  }
  pos=true;cart=carts[1];render();if(admin)await flipDemo()
 }catch(e){leave();throw e}
})
window.isManager=()=>admin
window.manage=run(async()=>{
 if(!admin||sample)return;const staff=await getDocs(collection(db,'staff'))
 const codes=(await getDoc(ref('merchants',shop))).data()||{}
 show('Manage '+shop,'<p>All-branch administrator · '+safe(auth.currentUser.email)+'</p><label>Staff Google email<input id=email type=email placeholder="staff@example.com"></label><button class="full dark" id=add>Assign to '+shop+'</button><small>This replaces any previous branch assignment.</small>'+staff.docs.map(d=>'<p>'+safe(d.id)+' · '+safe(d.data().branch)+' <button class=revoke>Revoke</button></p>').join('')+'<hr><h3>Merchant codes</h3><small>Only enter codes verified by management. Blank disables payment.</small>MTN MoMo<input id=mtn inputmode=numeric>Airtel Money<input id=airtel inputmode=numeric><button class="full dark" id=codes>Save codes for '+shop+'</button>')
 $('add').onclick=run(async()=>{
 const email=$('email').value.trim().toLowerCase()
 if(!email||!$('email').checkValidity()||email.includes('/')||email===auth.currentUser.email)return alert('Enter a valid staff Google email.')
 if(confirm('Grant '+email+' access to '+shop+'?')){await setDoc(ref('staff',email),{branch:shop});manage()}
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
 show(sample?'DEMO · Daily close':'Daily close','<p>'+day+' · '+(all?'All shops':shop)+' · '+sales.length+' sales</p><h2>'+money(sum(sales))+'</h2><hr>'+['Cash','MTN MoMo','Airtel Money','Card'].map(m=>'<p class=row>'+m+'<b class=push>'+money(sum(sales.filter(r=>r.method===m)))+'</b></p>').join('')+'<input type=number id=counted placeholder="Cash counted excluding float"><b id=variance></b><button class="dark full" id=download>Export CSV</button>'+(admin&&!all?'<button class=full onclick="report(true)">Compare 18 branches</button>':'')+(all?list.map((s,i)=>'<p class=row>'+s+'<b class=push>'+money(sum(groups[i]))+'</b></p>').join(''):'')+sales.map(r=>'<button class="full ticket">'+safe(r.shop)+' · '+safe(r.id)+' · '+money(r.total)+'</button>').join(''))
 $('counted').oninput=()=>{$('variance').textContent='Difference '+money(Number($('counted').value)-sum(sales.filter(r=>r.method==='Cash')))}
 modal.querySelectorAll('.ticket').forEach((b,i)=>b.onclick=()=>receipt(sales[i]))
 $('download').onclick=()=>{
 const rows=[['Branch','Receipt','UTC','Payment','UGX','Items','Staff UID'],...sales.map(r=>[r.shop,r.id,r.paidAt.toDate().toISOString(),r.method,r.total,r.items.join(' | '),r.uid])]
 const csv=rows.map(row=>row.map(v=>'"'+String(v).replace(/^[\s=+@-]/,"'$&").replaceAll('"','""')+'"').join(',')).join('\r\n')
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([csv],{type:'text/csv'}));a.download=(sample?'DEMO-':'Pearl-')+day+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)
 }
})
window.queueView=run(async()=>{
 const docs=sample?sample[shop].orders.map(r=>({data:()=>r,id:r.id,ref:r})):(await getDocs(query(coll('orders'),orderBy('created','desc'),limit(50)))).docs
 if(!pos)return
 show((sample?'DEMO · ':'')+shop+' pickups','<small>Latest 50 staff-entered pickups · Refresh to sync</small><button class=full onclick="queueView()">Refresh</button>'+(cart&&total?'<button class="full dark" id=hold>Save basket as pickup · '+money(total)+'</button>':'')+docs.map(d=>{let r=d.data();return '<hr><b>'+safe(d.id.slice(0,6))+' · '+money(r.total)+'</b><p>'+r.items.map(safe).join('<br>')+'</p><select class=status>'+['Received','Preparing','Ready','Collected','Cancelled'].map(s=>'<option '+(r.status===s?'selected':'')+' '+(s==='Received'?'disabled':'')+'>'+s+'</option>').join('')+'</select>'}).join(''))
 if($('hold'))$('hold').onclick=run(async()=>{const d=doc(coll('orders'));$('hold').disabled=true;if(sample)sample[shop].orders.unshift({id:d.id.slice(0,6),items:lines(cart),total,status:"Received"});else await setDoc(d,{uid:auth.currentUser.uid,items:lines(cart),total,status:'Received',created:serverTimestamp()});cart=carts[1]={};render();queueView()})
 modal.querySelectorAll('.status').forEach((el,i)=>el.onchange=run(async()=>{if(sample)docs[i].ref.status=el.value;else await updateDoc(docs[i].ref,{status:el.value});queueView()}))
})
$('mode').disabled=false

let sample=null,liveData=null,focusShop='',period=1
const board=document.createElement('div')
board.id='board'
document.body.append(board)
const sumRows=rows=>rows.reduce((a,x)=>a+x.total,0)
const kDay=(i=0)=>new Date(Date.now()-86400000*i).toLocaleDateString('sv-SE',{timeZone:'Africa/Kampala'})
const emptyBoard=()=>{board.replaceChildren();board.hidden=true;document.querySelector('main').hidden=false;branch.disabled=pos&&!admin}
window.inDemo=()=>!!sample
window.clearBoard=()=>{sample=null;stockDemo=null;liveData=null;focusShop='';emptyBoard()}
window.flipDemo=run(async()=>{
 if(!admin||!pos)return
 if(total&&!confirm('Clear the current basket and change workspaces?'))return
 if(sample){sample=null;stockDemo=null;liveData=null}
 else{
 board.inert=true
 let snapshots
 try{snapshots=await getDocs(collection(db,'managementDemo'))}finally{board.inert=false}
 if(!admin||!pos)return
 if(snapshots.size!==18)return alert('Demo snapshots incomplete.')
 sample=Object.fromEntries(snapshots.docs.map(d=>[d.id,JSON.parse(d.data().payload)]))
 stockDemo=seedInventory(Object.fromEntries(Object.keys(shops).map(b=>[b,sample[b]])),products,kDay)
 for(const v of Object.values(sample))for(const r of v.sales){
 const t=new Date(Date.parse(kDay(r.day)+'T00:00:00+03:00')+r.minute*60000)
 r.date='DEMO · '+t.toLocaleString('en-GB',{timeZone:'Africa/Kampala'});r.paidAt={toDate:()=>t}
 }}
 cart=carts[1]={};focusShop='';period=1;render();await dashboard()
})
window.openTill=b=>{
 if(b&&b!==shop&&total&&!confirm('Clear basket and switch branch?'))return
 if(b&&b!==shop){shop=branch.value=b;cart=carts[1]={}}
 emptyBoard();render();scrollTo(0,0)
}
window.pickBranch=b=>{focusShop=b;dashboard()}
window.dashboard=run(async(refresh=false)=>{
 if(!admin||!pos)return
 modal.close();$('basket').classList.remove('open');branch.disabled=true
 document.querySelector('main').hidden=true;board.hidden=false
 if(!sample&&(!liveData||refresh||liveData.day!==kDay())){
 board.innerHTML='<p>Loading live branch totals…</p><button onclick="openTill()">Return to till</button>'
 const start=new Date(kDay(6)+'T00:00:00+03:00')
 const pairs=await Promise.all(Object.keys(shops).map(async b=>{
 const base=type=>collection(db,'branches',b,type)
 const [sales,orders]=await Promise.all([getDocs(query(base('sales'),where('paidAt','>=',start))),getDocs(query(base('orders'),where('status','in',['Ready','Received','Preparing'])))])
 return [b,{sales:sales.docs.map(d=>{const r=d.data();return {...r,day:Math.round((Date.parse(kDay())-Date.parse(r.paidAt.toDate().toLocaleDateString('sv-SE',{timeZone:'Africa/Kampala'})))/86400000)}}),orders:orders.docs.map(d=>d.data())}]
 }))
 if(!pos||!admin||sample)return
 liveData={day:kDay(),data:Object.fromEntries(pairs)}
 }
 const data=sample||liveData.data
 const names=focusShop?[focusShop]:Object.keys(shops)
 const inventoryData=await stockMap(names)
 if(!pos||!admin||board.hidden)return
 const week=names.flatMap(b=>data[b].sales),rows=week.filter(x=>x.day<period),gross=sumRows(rows)
 const pending=b=>data[b].orders.filter(x=>['Ready','Received','Preparing'].includes(x.status)).length
 const trend=Array.from({length:7},(_,i)=>sumRows(week.filter(x=>x.day===6-i)))
 const counts={}
 for(const r of rows)for(const s of r.items){
 const match=String(s).match(/^(\d+) × (.*?) — /)
 if(match)counts[match[2]]=(counts[match[2]]||0)+Number(match[1])
 }
 const rank=Object.keys(shops).map(b=>[b,sumRows(data[b].sales.filter(x=>x.day<period))]).sort((a,b)=>b[1]-a[1])
 const meter=(v,max)=>'<div class=meter><i style="width:'+100*v/Math.max(max,1)+'%"></i></div>'
 const products=Object.entries(counts).sort((a,b)=>b[1]-a[1]).slice(0,6)
 const delta=trend[5]?((trend[6]/trend[5]-1)*100).toFixed(1)+'% vs yesterday':'No previous sales'
 board.innerHTML=`<div class="row tools"><h1>Sales overview</h1><button class=push onclick="flipDemo()">${sample?'Switch to live':'Open demo'}</button><button class=dark onclick="openTill('${focusShop||shop}')">Open ${focusShop||shop} till →</button></div>
 <div class="row tools"><b class=label>${sample?'DEMO · Simulated figures':'LIVE · Recorded sales'}</b><select id=scope aria-label="Dashboard branch"><option value="">All 18 branches</option>${Object.keys(shops).map(b=>'<option>'+b+'</option>').join('')}</select><select id=days aria-label="Report period"><option value=1>Today</option><option value=7>Last 7 days</option></select><span>${kDay()} · EAT</span>${sample?'':'<button onclick="dashboard(true)">Refresh</button>'}<button onclick="overviewCsv()">Export CSV</button></div>
 <div class=metrics>${[['Sales · UGX',gross.toLocaleString('en-US'),period===1?delta:'Seven days including today'],['Receipts',rows.length.toLocaleString('en-US'),'Paid sales'],['Average basket',money(rows.length?Math.round(gross/rows.length):0),'Per receipt'],['Open pickups',names.reduce((n,b)=>n+pending(b),0),'Current queue · all dates']].map(([k,v,n])=>'<article>'+k+'<strong>'+v+'</strong><span>'+n+'</span></article>').join('')}</div>
 <div class=chartPair><article><h2>Sales over seven days</h2><small>UGX · Select a day to see the total</small>${columns(trend)}</article>
 <article><h2>Payment mix</h2><small>Share of sales value · Select a method for receipt count</small>${donut(rows,gross)}</article></div>
 ${stockPanel(inventoryData,names)}
 <div class=panels><div><article><h2>Top products</h2><small>Units sold · Selected period</small>${products.map(([s,n])=>'<div class=sku><div class=row>'+safe(s)+'<b class=push>'+n+'</b></div>'+meter(n,products[0][1])+'</div>').join('')||'No sales in this period.'}</article>${heatmap(inventoryData,names)}</div>
 <article><h2>Branch ranking</h2><small>All branches · Select one to explore its sales</small>${rank.map(([b,n],i)=>'<button class="ranking '+(b===focusShop?'chosen':'')+'" onclick="pickBranch(\''+b+'\')"><div class=row>'+(i+1)+'. '+b+'<b class=push>'+money(n)+'</b></div>'+meter(n,rank[0][1])+'</button>').join('')}</article></div>`
 $('scope').value=focusShop;$('scope').onchange=e=>pickBranch(e.target.value)
 $('days').value=period;$('days').onchange=e=>{period=Number(e.target.value);dashboard()}
 window.overviewCsv=()=>{
 const a=document.createElement('a')
 a.href=URL.createObjectURL(new Blob([['Workspace,Branch,Days,Receipts,UGX,Open pickups',...names.map(b=>{let sales=data[b].sales.filter(x=>x.day<period);return [sample?'DEMO':'LIVE',b,period,sales.length,sumRows(sales),pending(b)].join(',')})].join('\r\n')],{type:'text/csv'}))
 a.download=(sample?'DEMO-':'Live-')+kDay()+'-branches.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)
 }
 scrollTo(0,0)
})

import {runTransaction} from 'firebase/firestore/lite'
import {blank,receive,deduct,transfer,details,seedInventory,label} from './inventory.mjs'
let stockDemo=null
const stockRef=b=>ref('inventory',b)
const skuName=i=>label(products,i)
const statusOf=(s,i)=>details(s,i,kDay(),kDay(-3))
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
window.stockCheck=async()=>{
 const b=shop,basket=JSON.stringify(cart)
 try{
  const s=await readStock(b)
  if(!pos||shop!==b||basket!==JSON.stringify(cart))return false
  take(structuredClone(s),cart);return true
 }catch(e){alert(e.inventory?e.message:'Cannot verify stock. Reconnect before taking payment.');return false}
}
window.saveSale=async r=>{
 const b=r.shop,basket={...cart}
 let notices=[]
 const apply=s=>{
  const {ids,cuts}=take(s,basket)
  notices=Object.keys(basket).filter(i=>statusOf(s,+i).low).map(i=>skuName(+i)+' · '+statusOf(s,+i).available+' left')
  Object.assign(r,{ids,cuts,batches:ids.map(k=>s.lots[k].code+' × '+cuts[k])})
  return {...s,ids,lastSale:r.id}
 }
 if(sample){
  stockDemo[b]=apply(structuredClone(stockDemo[b]))
  r.alerts=notices;sample[b].sales.push({...r,day:0,uid:'Demo till',paidAt:{toDate:()=>new Date()}})
  return
 }
 liveData=null
 await runTransaction(db,async tx=>{
  const stock=stockRef(b),s=(await tx.get(stock)).data()||blank()
  const next=apply(s)
  tx.set(stock,{...next,updated:serverTimestamp()})
  tx.set(ref('branches',b,'sales',r.id),{...r,uid:auth.currentUser.uid,paidAt:serverTimestamp()})
 })
 r.alerts=notices
}
const shift=async(b,other,action)=>{
 if(!admin||!pos)return
 const id=crypto.randomUUID()
 function apply(s,t){
  const event={...action(s,t),id,date:kDay(),recorded:Date.now(),from:b,to:other||''}
  for(const inv of [s,t].filter(Boolean)){
   inv.log=[event,...inv.log].slice(0,60)
   for(const k of Object.keys(inv.qty))if(!inv.qty[k]){delete inv.qty[k];delete inv.lots[k]}
  }
  return event
 }
 if(sample){
  const s=structuredClone(stockDemo[b]),t=other?structuredClone(stockDemo[other]):null
  apply(s,t);stockDemo[b]=s;if(other)stockDemo[other]=t
 }else{
  await runTransaction(db,async tx=>{
   const s=(await tx.get(stockRef(b))).data()||blank()
   const t=other?(await tx.get(stockRef(other))).data()||blank():null
   const event=apply(s,t)
   tx.set(stockRef(b),s)
   if(other)tx.set(stockRef(other),t)
   tx.set(ref('inventoryEvents',id),{...event,uid:auth.currentUser.uid,created:serverTimestamp()})
  })
 }
}
const logLine=e=>'<p class=movement><b>'+safe(e.type)+' · '+e.n+' · '+safe(skuName(e.sku))+'</b><br>'+safe(e.date+' · '+e.from+(e.to?' → '+e.to:'')+' · '+e.code)+'</p>'
const inventoryButtons=(b,i)=>admin?'<button onclick="stockEdit(\''+b+'\','+i+')">Manage</button>':''
const options=(arr)=>arr.map(([id,text])=>'<option value="'+safe(id)+'">'+safe(text)+'</option>').join('')
window.stockEdit=run(async(b,i)=>{
 if(!pos||!admin)return
 const s=await readStock(b),d=statusOf(s,i)
 const choices=d.lots.map(k=>[k,s.lots[k].code+' · '+s.qty[k]+' packs · '+s.lots[k].expiry])
 const valid=choices.filter(([k])=>s.lots[k].expiry>=kDay())
 show((sample?'DEMO · ':'')+b,'<h3>'+safe(skuName(i))+'</h3><p>'+d.available+' available · '+d.expired+' expired</p><label>Action<select id=action>'+options([['receive','Receive new batch'],['limit','Change low-stock threshold'],...(valid.length?[['transfer','Confirm completed transfer']]:[]),...(choices.length?[['remove','Write off damaged / expired stock']]:[])])+'</select></label><div id=fields></div><button class="full dark" id=applyStock>Review changes</button><button class=full id=backStock>Back to inventory</button>')
 $('backStock').onclick=()=>inventory(b)
 const draw=()=>{
  const a=$('action').value
  $('fields').innerHTML=(a==='receive'?'<label>Batch code<input id=batchCode maxlength=40 placeholder="Supplier lot number"></label><label>Expiry date<input id=expires type=date min="'+kDay()+'"></label>':a==='limit'?'':'<label>Batch<select id=batchKey>'+options(a==='transfer'?valid:choices)+'</select></label>')+(a==='transfer'?'<label>Receiving branch<select id=dest><option value="">Choose branch</option>'+options(Object.keys(shops).filter(x=>x!==b).map(x=>[x,x]))+'</select></label><small>Confirm after physical receipt. Both balances update together.</small>':'')+'<label>'+(a==='limit'?'Alert at or below (packs)':'Quantity in packs')+'<input id=units type=number min=1 max=99999 value="'+(a==='limit'?d.limit:'')+'"></label>'
 }
 $('action').onchange=draw;draw()
 $('applyStock').onclick=async()=>{
  const type=$('action').value,n=Number($('units').value),k=$('batchKey')?.value,to=$('dest')?.value||'',code=$('batchCode')?.value.trim()||s.lots[k]?.code||'',expiry=$('expires')?.value,key=crypto.randomUUID()
  if(!Number.isInteger(n)||n<1||n>99999)return alert('Enter 1–99,999 whole packs.')
  if(type==='receive'&&(!/^[A-Za-z0-9._/-]{1,40}$/.test(code)||!expiry||expiry<kDay()))return alert('Enter a valid batch code and a non-expired date.')
  if(type==='transfer'&&(!to||to===b||!Object.hasOwn(shops,to)))return alert('Select a different receiving branch.')
  if(!confirm((sample?'DEMO · ':'LIVE · ')+$('action').selectedOptions[0].text+' · '+skuName(i)+' · '+n+' packs · '+b+(to?' → '+to:'')+' '+code+' '+(expiry||'')))return
  const button=$('applyStock');button.disabled=true;modal.oncancel=e=>e.preventDefault()
  try{
   await shift(b,to,(src,dst)=>{
    if(type==='receive')receive(src,key,{code,sku:i,expiry},n)
    if(type==='limit')src.limits[i]=n
    if(type==='transfer')transfer(src,dst,k,n,kDay())
    if(type==='remove'){if(!(src.qty[k]>=n))throw Error('Insufficient packs.');src.qty[k]-=n}
    return {type:{receive:'Received',limit:'Threshold',transfer:'Transfer',remove:'Write-off'}[type],n,code,sku:i,expiry:expiry||src.lots[k]?.expiry||''}
   })
  }catch(e){return alert('Change not confirmed. Check inventory before retrying. '+e.message)}
  finally{button.disabled=false;modal.oncancel=null}
  if(!board.hidden)await dashboard()
  await inventory(b)
 }
})
window.inventory=run(async(b=shop,filter='all')=>{
 if(!pos||(!admin&&b!==shop))return
 const names=b?[b]:Object.keys(shops),map=await stockMap(names)
 if(!pos)return
 const rows=rowsOf(map,names)
 show((sample?'DEMO · ':'')+'Inventory','<div id=inventoryPanel><div class="row tools"><select aria-label="Inventory branch" id=invBranch>'+options(admin?[['','All branches'],...Object.keys(shops).map(x=>[x,x])]:[[shop,shop]])+'</select><select aria-label="Stock filter" id=invFilter>'+options([['all','All products'],['low','Low stock'],['soon','Expires within 3 days'],['expired','Expired'],['moves','Recent movements']])+'</select><input type=search id=invFind placeholder="Product or batch"></div><small>Current packs · Low at or below threshold · Expired stock excluded from available</small><div id=invRows></div></div>')
 $('invBranch').value=b;$('invFilter').value=filter
 $('invBranch').onchange=e=>inventory(e.target.value,$('invFilter').value)
 const draw=()=>{
  const f=$('invFilter').value,q=$('invFind').value.toLowerCase()
  const events=Array.from(new Map(names.flatMap(x=>map[x].log).map(e=>[e.id,e])).values()).sort((a,b)=>b.date.localeCompare(a.date)||(b.recorded||0)-(a.recorded||0))
  const matches=rows.filter(r=>(f==='all'||r[f])&&[r.b,skuName(r.i),...r.lots.map(k=>map[r.b].lots[k].code)].join(' ').toLowerCase().includes(q))
  $('invRows').innerHTML=(f==='moves'?events.filter(e=>[e.type,e.code,e.from,e.to,skuName(e.sku)].join(' ').toLowerCase().includes(q)).map(logLine).join(''):matches.map(r=>{
   const s=map[r.b]
   return '<div class=stockLine><div class=row><div><b>'+safe(skuName(r.i))+'</b><br>'+r.b+' · <b class="'+(r.low?'danger':'')+'">'+r.available+' available'+(r.low?' · LOW':'')+'</b> · threshold '+r.limit+'</div><div class=push>'+inventoryButtons(r.b,r.i)+'</div></div>'+r.lots.map(k=>{const l=s.lots[k];return '<div class="'+(l.expiry<kDay()?'danger':l.expiry<=kDay(-3)?'amber':'')+'">'+safe(l.code)+' · '+s.qty[k]+' packs · '+(l.expiry<kDay()?'Expired ':l.expiry<=kDay(-3)?'Due soon ':'Expires ')+l.expiry+'</div>'}).join('')+'</div>'
  }).join(''))||'<p>No matching records.</p>'
 }
 $('invFilter').onchange=draw;$('invFind').oninput=draw;draw()
})
function stockPanel(map,names){
 const rows=rowsOf(map,names)
 const actions=[['Available packs',roll(rows,'available'),'all'],['Low stock · product / branch',roll(rows,'low'),'low'],['Expiring in 0–3 days',roll(rows,'soon'),'soon'],['Expired · blocked',roll(rows,'expired'),'expired']]
 const transfers=Array.from(new Map(names.flatMap(b=>map[b].log).filter(e=>e.type==='Transfer').map(e=>[e.id,e])).values()).sort((a,b)=>b.date.localeCompare(a.date)||(b.recorded||0)-(a.recorded||0))
 return '<section class=stockPanel><div class="row tools"><h2>Inventory</h2><span>Current · '+(focusShop||'All branches')+'</span><button class=push onclick="inventory(focusForStock(),\'moves\')">Movements</button><button class=dark onclick="inventory(focusForStock())">Manage stock</button></div><div class=metrics>'+actions.map(([name,n,f])=>'<button class="stockCard '+f+'" onclick="inventory(focusForStock(),\''+f+'\')">'+name+'<strong>'+n.toLocaleString('en-US')+'</strong></button>').join('')+'</div><p>Latest transfer · '+(transfers.length?safe(transfers[0].from+' → '+transfers[0].to+' · '+transfers[0].n+' × '+skuName(transfers[0].sku)+' · '+transfers[0].date):'None recorded')+'</p></section>'
}
window.focusForStock=()=>focusShop

function donut(rows,total){
 let angle=0
 const segments=[],legend=['Cash','MTN MoMo','Airtel Money','Card'].map((method,i)=>{
  const color=['#243779','#f6bb22','#d61d42','#008778'][i],set=rows.filter(r=>r.method===method),amount=sumRows(set),share=total?amount/total*100:0
  segments.push(color+' '+angle+'% '+(angle+share)+'%');angle+=share
  return '<button style="--ink:'+color+'" data-count="'+set.length+'" data-share="'+share.toFixed(1)+'%" data-method="'+method+'" onclick="this.closest(\'.split\').querySelector(\'.ringText\').textContent=this.dataset.method+\' · \'+this.dataset.count+\' sales\'"><span><i></i>'+method+'<b>'+share.toFixed(1)+'%</b></span><strong>'+money(amount)+'</strong></button>'
 })
 return '<div class=split><div class=ring style="background:'+(total?'conic-gradient('+segments.join(',')+')':'#e6eaf4')+'"><div class=ringText>'+rows.length.toLocaleString('en-US')+' sales</div></div><div class=legend>'+legend.join('')+'</div></div>'
}
function columns(trend){
 const peak=Math.max(...trend,1)
 return '<div class=columns>'+trend.map((n,i)=>{
 const day=kDay(6-i),utc=new Date(day+'T12:00:00Z')
 return '<button title="'+day+' · '+money(n)+'" aria-label="'+day+' · '+money(n)+'" onclick="this.parentNode.nextElementSibling.textContent=this.title"><b>'+(n>=1000000?(n/1000000).toFixed(1)+'m':n>=1000?Math.round(n/1000)+'k':n)+'</b><i style="height:'+Math.max(2,128*n/peak)+'px"></i><span>'+utc.toLocaleDateString('en-GB',{weekday:'short'})+'</span></button>'
 }).join('')+'</div><div class=readout aria-live=polite>'+kDay()+' · '+money(trend[6])+'</div>'
}
function heatmap(map,names){
 const data=rowsOf(map,names)
 return '<article class=heat><h2>Stock by branch</h2><small>Tap a row to see batches · Current packs</small><div class=heatLine><b>Branch</b><b>Available</b><b>Due soon</b><b>Expired</b></div>'+names.map(b=>{
 const r=data.filter(x=>x.b===b)
 return '<button class=heatLine onclick="inventory(\''+b+'\')"><b>'+b+'</b>'+['available','soon','expired'].map((key,i)=>{
 const n=roll(r,key)
 return '<span style="background:rgba('+['42,103,205','255,186,38','222,25,63'][i]+','+(n?0.09+0.36*Math.min(1,n/[650,100,5][i]):0.03)+')">'+n+'</span>'
 }).join('')+'</button>'
 }).join('')+'</article>'
}

