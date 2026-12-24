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
const run=fn=>async()=>{try{await fn()}catch(e){alert('Action failed. Check your connection and access. '+(e.code||''))}}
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
window.saveSale=async r=>{if(sample){sample[shop].sales.push({...r,day:0,uid:"Demo till",paidAt:{toDate:()=>new Date()}});return}liveData=null;if(!navigator.onLine)throw Error();await setDoc(doc(coll('sales'),r.id),{...r,uid:auth.currentUser.uid,paidAt:serverTimestamp()})}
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
window.clearBoard=()=>{sample=null;liveData=null;focusShop='';emptyBoard()}
window.flipDemo=run(async()=>{
 if(!admin||!pos)return
 if(total&&!confirm('Clear the current basket and change workspaces?'))return
 if(sample){sample=null;liveData=null}
 else{
 const snapshots=await getDocs(collection(db,'managementDemo'))
 if(!admin||!pos)return
 if(snapshots.size!==18)return alert('Demo snapshots incomplete.')
 sample=Object.fromEntries(snapshots.docs.map(d=>[d.id,JSON.parse(d.data().payload)]))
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
 <div class=panels><div><article><h2>Sales over seven days</h2><small>UGX · Tap a day for its total</small><div class=bars>${trend.map((n,i)=>'<button title="'+money(n)+'" onclick="this.parentNode.nextElementSibling.textContent=this.title"><b>'+(n>=1000000?(n/1000000).toFixed(1)+'m':Math.round(n/1000)+'k')+'</b><i style="height:'+Math.max(2,115*n/Math.max(1,...trend))+'px"></i>'+kDay(6-i).slice(5)+'</button>').join('')}</div><b></b></article>
 <article><h2>Payment mix</h2>${['Cash','MTN MoMo','Airtel Money','Card'].map(m=>{const n=sumRows(rows.filter(x=>x.method===m));return '<p class=row>'+m+'<b class=push>'+money(n)+' · '+Math.round(n*100/Math.max(1,gross))+'%</b></p>'+meter(n,gross)}).join('')}</article>
 <article><h2>Top products</h2><small>Units sold</small>${products.map(([s,n])=>'<div class="row sku">'+safe(s)+'<b class=push>'+n+'</b></div>').join('')||'No sales in this period.'}</article></div>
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
