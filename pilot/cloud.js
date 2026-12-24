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
 modal.querySelectorAll('.status').forEach((el,i)=>{
 const a=document.createElement('button');a.textContent='Print pickup ticket';a.className='full';el.after(a)
 a.onclick=()=>{const r=docs[i].data();show(workspace()+' · Pickup ticket','<h3>'+safe(shop)+'</h3><p>'+safe(docs[i].id)+' · '+safe(r.status)+'</p>'+r.items.map(safe).join('<br>')+'<h3>'+money(r.total)+'</h3><p>Pickup request only · Payment unverified</p><button class=full onclick="print()">Print / Save PDF</button>')}
 })
 modal.querySelectorAll('.status').forEach((el,i)=>el.onchange=run(async()=>{if(sample)docs[i].ref.status=el.value;else await updateDoc(docs[i].ref,{status:el.value});queueView()}))
})
$('mode').disabled=false

let sample=null,liveData=null
const board=document.createElement('div')
board.id='board'
document.body.append(board)
const sumRows=rows=>rows.reduce((a,x)=>a+x.total,0)
const kDay=(i=0)=>new Date(Date.now()-86400000*i).toLocaleDateString('sv-SE',{timeZone:'Africa/Kampala'})
const emptyBoard=()=>{board.replaceChildren();board.hidden=true;document.querySelector('main').hidden=false;branch.disabled=pos&&!admin}
window.inDemo=()=>!!sample
window.clearBoard=()=>{disposeAnalytics();sample=null;stockDemo=null;liveData=null;emptyBoard()}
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
 disposeAnalytics();cart=carts[1]={};render();await dashboard();scrollTo(0,0)
})
window.openTill=b=>{
 if(b&&b!==shop&&total&&!confirm('Clear basket and switch branch?'))return
 if(b&&b!==shop){shop=branch.value=b;cart=carts[1]={}}
 requestId++;emptyBoard();render();scrollTo(0,0)
}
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
const logLine=(e,i)=>'<p class=movement><b>'+safe(e.type)+' · '+e.n+' · '+safe(skuName(e.sku))+'</b><br>'+safe(e.date+' · '+e.from+(e.to?' → '+e.to:'')+' · '+e.code)+'</p><button class=note data-note="'+i+'">Print document</button>'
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
  const notes=events.filter(e=>[e.type,e.code,e.from,e.to,skuName(e.sku)].join(' ').toLowerCase().includes(q))
  $('invRows').innerHTML=(f==='moves'?notes.map(logLine).join(''):matches.map(r=>{
   const s=map[r.b]
   return '<div class=stockLine><div class=row><div><b>'+safe(skuName(r.i))+'</b><br>'+r.b+' · <b class="'+(r.low?'danger':'')+'">'+r.available+' available'+(r.low?' · LOW':'')+'</b> · threshold '+r.limit+'</div><div class=push>'+inventoryButtons(r.b,r.i)+'</div></div>'+r.lots.map(k=>{const l=s.lots[k];return '<div class="'+(l.expiry<kDay()?'danger':l.expiry<=kDay(-3)?'amber':'')+'">'+safe(l.code)+' · '+s.qty[k]+' packs · '+(l.expiry<kDay()?'Expired ':l.expiry<=kDay(-3)?'Due soon ':'Expires ')+l.expiry+'</div>'}).join('')+'</div>'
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
import {methods,sum,average,eat,nextDate,calculate,journal} from './analytics.mjs'
let state,source,stocks,requestId=0
const keys=Object.keys(shops)
const resetFilters=()=>({from:kDay(6),to:kDay(),base:kDay(6),today:kDay(),branch:'',other:'',method:'',product:'',stock:'',day:'',minimum:0,multi:false,pending:false})
function disposeAnalytics(){requestId++;source=null;stocks=null;state=null}
const area=(title,sub,body)=>'<article><h2>'+title+'</h2><small>'+sub+'</small>'+body+'</article>'
const workspace=()=>sample?'DEMO':'LIVE'
function csvFile(name,rows){
 const csv=rows.map(row=>row.map(v=>'"'+String(v).replace(/^[\s=+@-]/,"'$&").replaceAll('"','""')+'"').join(',')).join('\r\n')
 const a=document.createElement('a')
 a.href=URL.createObjectURL(new Blob(['\uFEFF'+csv],{type:'text/csv;charset=utf-8'}))
 a.download=workspace()+'-'+name+'-'+(state.day||state.from)+'-'+(state.day||state.to)+'.csv'
 a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)
}
window.dashboard=run(async(refresh=false)=>{
 if(!admin||!pos)return
 const token=++requestId
 if(!state)state=resetFilters()
 modal.close();$('basket').classList.remove('open');branch.disabled=true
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
 const map=await stockMap(keys)
 if(token!==requestId||!pos||!admin||board.hidden)return
 source=sample||liveData.data
 stocks=Object.fromEntries(keys.map(b=>[b,rowsOf(map,[b])]))
 paint()
})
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
 const pairs=[['branch',f.branch],['other',f.other],['method',f.method],['day',f.day],['stock',stockNames[f.stock]],['product',f.product&&skuName(+f.product)],['multi',f.multi&&'Multiple units'],['pending',f.pending&&'Open pickup branches'],['minimum',f.minimum&&'At least '+money(f.minimum)]]
 const chips=pairs.filter(x=>x[1]).map(([k,v])=>'<button class=chip data-clear="'+k+'">'+safe(v)+' ×</button>').join('')
 const dates=Object.keys(days).sort()
 const span=Math.round((Date.parse(f.to)-Date.parse(f.from))/86400000)+1
 const timeline=span<=31?Array.from({length:span},(_,i)=>nextDate(f.from,i)):dates
 const peak=Math.max(1,...Object.values(days))
 const trend=timeline.map(d=>{
 const n=days[d]||0
 return '<button class="'+(f.day===d?'picked':'')+'" title="'+d+' · '+money(n)+'" data-day="'+d+'"><b>'+(n>=1000000?(n/1000000).toFixed(1)+'m':n>=1000?Math.round(n/1000)+'k':n)+'</b><i style="height:'+Math.max(2,128*n/peak)+'px"></i><span>'+d.slice(5)+'</span></button>'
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
 board.innerHTML=`<div class="row tools"><h1>Sales overview</h1><button class=push id=toggleSpace>${sample?'Switch to live':'Open demo'}</button><button class=dark id=toTill>Open ${f.branch||shop} till →</button></div>
 <div class="row tools"><b class=label>${workspace()} · ${sample?'Simulated figures':'Recorded sales'}</b><button id=reset>Reset filters</button><button id=refresh>Refresh</button><button id=export>Export CSV</button><button id=docs>Receipts & journal</button></div>
 <div class=filters>${select('scope','Branch',[['','All 18 branches'],...keys.map(b=>[b,b])])}${select('compare','Compare with',[['','Select second branch'],...keys.filter(b=>b!==f.branch).map(b=>[b,b])])}<label>From · EAT<input id=from type=date value="${f.from}" max="${kDay()}"></label><label>Through · EAT<input id=to type=date value="${f.to}" max="${kDay()}"></label><button id=apply class=dark>Apply dates</button><button id=today>Today</button><button id=week>Last 7 days</button></div>
 <div class=chips>${chips||'<small>Select a chart, card or branch to filter. Select again to clear.</small>'}</div>
 ${sample?'<small>Sample dates · '+kDay(6)+' to '+kDay()+'</small>':''}
 <div class=metrics>${metric('top','Sales · UGX',amount.toLocaleString('en-US'),'Focus leading branch',!!f.branch&&!f.other)}${metric('multi','Receipts',rows.length.toLocaleString('en-US'),'Multi-unit baskets',f.multi)}${metric('minimum','Average basket',money(avg),'At or above average',!!f.minimum)}${metric('pending','Open pickups',names.reduce((n,b)=>n+pending(b),0),'Branches with pickups',f.pending)}</div>
 ${compare}
 <div class=chartPair>${area('Sales by day','UGX · Select a date · '+(f.day||f.from+' to '+f.to),'<div class=timeline><div class=columns style="grid-template-columns:repeat('+Math.max(1,timeline.length)+',minmax(42px,1fr))">'+(trend||'No sales')+'</div></div><div class=readout>'+money(amount)+'</div>')}${area('Payment mix','Select a segment or payment method',donut(rows,amount))}</div>
 <section class=stockPanel><div class="row tools"><h2>Inventory</h2><button class=push id=moves>Movements</button><button id=manageStock class=dark>Manage stock</button></div><div class=metrics>${Object.entries(stockNames).map(([k,label])=>'<button data-stock="'+k+'" class="stockCard '+k+(k===f.stock?' picked':'')+'">'+label+'<strong>'+roll(stockRows,k).toLocaleString('en-US')+'</strong></button>').join('')}</div><small>Current batches and open pickups at matching branches. Product and stock filters select whole receipts containing matching items.</small></section>
 <div class=panels><div>${area('Products in matching baskets','Units sold · Select a product','<div class=productList>'+ (productBars||'No matching sales')+'</div>')}${area('Stock by branch','Current packs · Select a row','<div class=heatLine><b>Branch</b><b>Available</b><b>Due soon</b><b>Expired</b></div>'+stockHeat)}</div>
 ${area('Branch ranking','All branches · Other filters applied',rank.map(([b,n],i)=>'<button data-branch="'+b+'" class="ranking '+([f.branch,f.other].includes(b)?'chosen':'')+'"><div class=row>'+(i+1)+'. '+b+'<b class=push>'+money(n)+'</b></div><div class=meter><i style="width:'+100*n/Math.max(1,rank[0][1])+'%"></i></div></button>').join(''))}</div>`
 const choose=b=>{f.branch=f.branch===b&&!f.other?'':b;f.other='';paint()}
 $('scope').value=f.branch;$('compare').value=f.other
 $('scope').onchange=e=>{f.other='';set('branch',e.target.value)}
 $('compare').onchange=e=>{const b=e.target.value;if(!f.branch&&b)f.branch=shop!==b?shop:keys.find(x=>x!==b);set('other',b)}
 const range=(a,b)=>{if(!a||!b||a>b||b>kDay())return alert('Choose a valid start and end date through today.');Object.assign(f,{from:a,to:b,day:''});dashboard()}
 $('apply').onclick=()=>range($('from').value,$('to').value)
 $('today').onclick=()=>range(kDay(),kDay());$('week').onclick=()=>range(kDay(6),kDay())
 $('reset').onclick=()=>{state=resetFilters();dashboard()}
 $('refresh').onclick=()=>dashboard(true)
 $('toggleSpace').onclick=()=>flipDemo()
 $('toTill').onclick=()=>openTill(f.branch||shop)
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
 $('docs').onclick=()=>documents(rows)
}
function documents(rows){
 const entries=journal(rows),dr=entries.reduce((a,x)=>a+x[4],0),cr=entries.reduce((a,x)=>a+x[5],0)
 show(workspace()+' · Sales journal','<p>'+rows.length+' filtered receipts · Gross sales</p><b>Dr '+money(dr)+' · Cr '+money(cr)+'</b>'+methods.map(m=>'<p>'+m+' · '+money(sum(rows.filter(r=>r.method===m)))+'</p>').join('')+'<small>Sales only. No tax split, costs or settlement postings.</small><button class="full dark" id=journal>Export journal CSV</button><button class=full onclick="print()">Print summary</button><input id=lookup placeholder="Receipt ID or branch" type=search><div id=results></div>')
 $('journal').onclick=()=>csvFile('journal',[['Date EAT','Branch','Receipt','Account','Debit UGX','Credit UGX'],...entries])
 const sorted=rows.slice().sort((a,b)=>b.paidAt.toDate()-a.paidAt.toDate())
 function find(){
 const list=sorted.filter(r=>(r.shop+' '+r.id).toLowerCase().includes($('lookup').value.toLowerCase()))
 $('results').innerHTML='<small>Showing '+Math.min(50,list.length)+' of '+list.length+'</small>'+list.slice(0,50).map(r=>'<button class=full>'+safe(r.shop+' · '+r.id)+' · '+money(r.total)+'</button>').join('')
 $('results').querySelectorAll('button').forEach((el,i)=>el.onclick=()=>receipt(list[i]))
 }
 $('lookup').oninput=find;find()
}

