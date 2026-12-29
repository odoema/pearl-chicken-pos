import {itemsOf,eat,nextDate,sum,niceDate} from './analytics.mjs'
import {previewJournals} from './preview.mjs'
import {details} from './inventory.mjs'

const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const money=n=>'UGX '+Math.round(n).toLocaleString('en-US')
const add=(a,f)=>a.reduce((x,y)=>x+f(y),0)
const group=(a,k)=>a.filter(x=>x.type===k)
const uid=()=>crypto.randomUUID().slice(0,12)
const tabs=['Overview','Targets & banking','Demand & dispatch','Cold chain','Batch trace','Rider sales','Trade accounts','Customer care','Locations','Agriculture','Data exchange']
const field=(name,label,type='text',value='',min=0,max=99999999999)=>({name,label,type,value,min,max})
const amount=(name,label,value='',min=1)=>field(name,label,'number',value,min)
const pick=(name,label,a,value)=>field(name,label,a,value)
const date=(name,label,d)=>field(name,label,'date',d)
const note=label=>field('note',label)
const numeric=v=>/^(UGX )?-?[\d,.]+%?$|^—$/.test(String(v))
const table=(heads,rows)=>'<div class="tableWrap" tabindex="0"><table><thead><tr>'+heads.map((h,i)=>'<th'+(rows.length&&numeric(rows[0][i])?' class=num':'')+'>'+esc(h)+'</th>').join('')+'</tr></thead><tbody>'+rows.map(row=>'<tr>'+row.map(v=>'<td'+(numeric(v)?' class=num':'')+'>'+esc(v)+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>'
const card=(title,value,sub)=>'<article><span>'+esc(title)+'</span><strong>'+esc(value)+'</strong><span>'+esc(sub)+'</span></article>'
export function forecast(sales,products,inventory,day,days){
 const units=products.map(()=>0)
 for(const r of sales)for(const l of itemsOf(r,products))if(l.i>=0)units[l.i]+=l.q
 return units.map((n,i)=>{
  if(!products[i][2])return {i,n,daily:0,...details(inventory,i,day,nextDate(day,3)),need:0}
  const d=details(inventory,i,day,nextDate(day,3)),daily=n/days
  return {i,n,daily,...d,need:Math.max(0,Math.ceil(daily*3)+d.limit-d.available)}
 })
}
export function seedOps(names,source,map,day){
 const out=[]
 names.forEach((b,i)=>{
  const rows=source[b].sales.filter(r=>eat(r.paidAt.toDate())===day),cash=sum(rows.filter(r=>r.method==='Cash'))
  const lot=Object.values(map[b].lots).find(l=>l.expiry>=day),route='Route '+(1+i%5)
  const put=(type,o)=>out.push({type,b,id:'D'+i+'-'+out.length,date:day,...o})
  put('location',{manager:'Supervisor '+(101+i),state:'Active',channel:'Pearl shop',hours:'08:00–20:00'})
  put('target',{value:Math.max(250000,Math.round(sum(rows)*(.88+i%5*.065)/10000)*10000)})
  if(i%5!==0)put('bank',{value:Math.max(0,cash-(i%4?0:15000)),ref:'BANK-D'+(800+i),state:i%3?'Verified':'Submitted'})
  put('load',{sku:(i+1)%8,qty:18+2*i,state:['Requested','Allocated','Dispatched'][i%3],due:day,allocated:18+2*i,lot:'KG-D'+i,ref:'DN-D'+i})
  put('temp',{point:'Freezer '+(1+i%2),lot:lot.code,reading:i%7?-19-i%3:-12,limit:-18,state:i%7?'Within configured limit':'Review'})
  put('weight',{lot:lot.code,issued:60+i*2,received:59.8+i*2-i%4*.15,note:'Receiving scale check'})
  put('ride',{rider:route,client:'Demo Bistro '+(i+1),expected:87000+i*4500,state:i%2?'Assigned':'Delivered',proof:'POD-D'+i,collected:87000+i*4500})
  put('account',{client:'Demo Bistro '+(i+1),limit:2000000,terms:14})
  put('invoice',{client:'Demo Bistro '+(i+1),value:325000+i*31000,due:nextDate(day,i%6-2),ref:'INV-D'+i})
  put('case',{ref:rows[0]?.id||'D'+i,note:['Late pickup','Damaged seal','Price enquiry'][i%3],owner:route,state:i%2?'Open':'Escalated'})
  put('farm',{client:'Demo grower '+(21+i),product:i%2?'Broiler chicks':'Starter feed (50 kg bags)',qty:i%2?400+i*10:10+i,due:nextDate(day,3),state:'Booked'})
 })
 return out
}

export function operations(c){
 const {root,names,products,source,map,from,to,today,demo,save,valid,back,books}=c
 const sales=Object.values(source).flatMap(x=>x.sales).filter(r=>{const d=eat(r.paidAt.toDate());return d>=from&&d<=to})
 const period=1+Math.round((Date.parse(to)-Date.parse(from))/86400000)
 const previews=new Map()
 let data=c.records,b=c.branch||'Mukono',tab=0,busy=false,trace=''
 const $=id=>document.getElementById(id)
 const labels=products.map(([n,w])=>n+' · '+w)
 const btn=(id,title,style='')=>'<button type=button class="'+style+'" data-op="'+id+'">'+esc(title)+'</button>'
 const metric=(a)=>'<div class="metrics">'+a.join('')+'</div>'
 const locs=()=>group(data,'location')
 const shopList=()=>[...new Set([...names,...locs().map(x=>x.b)])]
 const at=(k,name=b)=>group(data,k).filter(x=>x.b===name)
 const summary=name=>{
  const r=sales.filter(x=>x.shop===name),todayRows=r.filter(x=>eat(x.paidAt.toDate())===today)
  const target=at('target',name).find(x=>x.date===today)?.value||0
  const bank=at('bank',name).filter(x=>x.date===today&&x.state==='Verified')
  const cash=sum(todayRows.filter(x=>x.method==='Cash'))
  return {name,amount:sum(r),count:r.length,margin:r.some(x=>x.cost==null)?null:add(r,x=>x.total-(x.tax||0)-x.cost),actual:sum(todayRows),target,cash,verified:add(bank,x=>x.value)}
 }
 const commit=async (next,site)=>{
  if(!valid()||busy)return
  busy=true;root.inert=true
  try{
   await save(next,site)
   if(site&&valid()){back();return}
   if(valid()){data=next;render()}
  }catch(e){if(valid())alert(e.message)}
  finally{busy=false;root.inert=false}
 }
 const update=(type,values,prior)=>{
  const rec={id:uid(),b,date:today,type,...prior,...values,updated:new Date().toISOString()}
  if(prior)rec.history=[...(prior.history||[]),{at:rec.updated,previous:prior.state||prior.value||'Edited'}]
  return commit(prior?data.map(x=>x===prior?rec:x):[rec,...data])
 }
 // Deposits save one at a time, outside the shared register.
 const bank=async(work,prior)=>{
  if(!valid()||busy)return
  busy=true;root.inert=true
  try{
   const rec=await work(),next=prior?data.map(x=>x===prior?rec:x):[rec,...data]
   if(demo)await save(next)
   if(valid()){data=next;render()}
  }catch(e){if(valid())alert(e.message)}
  finally{busy=false;root.inert=false}
 }
 let acts={}
 function action(title,fn){const id='a'+Object.keys(acts).length;acts[id]=fn;return btn(id,title)}
 function form(title,fields,submit){
  const dialog=$('modal')
  c.show(esc(title),'<form id="opsForm">'+fields.map(({name,label,type,value,min,max})=>'<label>'+esc(label)+(Array.isArray(type)?'<select name="'+name+'" required>'+type.map(t=>'<option '+(value===t?'selected':'')+'>'+esc(t)+'</option>').join('')+'</select>':'<input name="'+name+'" required maxlength="100" type="'+type+'" value="'+esc(value)+'" '+(['number','decimal'].includes(type)?'min="'+min+'" max="'+max+'" step="'+(type==='decimal'?'0.01':'1')+'"':'')+'>')+'</label>').join('')+'<p id="opsError" role="alert"></p><button class="full dark">Save '+(demo?'simulation':'record')+'</button></form>')
  const f=$('opsForm')
  for(const el of f.querySelectorAll('[type=decimal]'))el.type='number'
  f.onsubmit=e=>{
   e.preventDefault()
   if(!valid()||busy)return
   const o=Object.fromEntries(new FormData(f))
   try{
    for(const k in o){
     o[k]=o[k].trim()
     if(!o[k])throw Error('Complete all fields.')
     if(f.elements.namedItem(k).type==='number')o[k]=Number(o[k])
    }
    const result=submit(o)
    if(result!==false)dialog.close()
   }catch(err){$('opsError').textContent=err.message}
  }
 }
 // Run a stock change first; the record is only saved if it worked.
 const after=(first,o,done)=>first?first(o).then(done).catch(e=>alert(e.message)):done()
 function create(title,type,fields,extra={},check=()=>{},first){
  return action(title,()=>form(title,fields,o=>{
   if(o.ref&&group(data,type).some(x=>x.ref?.toLowerCase()===o.ref.toLowerCase()))throw Error('Reference already recorded.')
   check(o);after(first,o,()=>update(type,{...extra,...o}))
  }))
 }
 function step(r,title,state,fields,check=()=>{},first){
  return action(title,()=>form(title,fields,o=>{check(o);after(first,o,()=>update(r.type,{...o,state},r))}))
 }
 function list(type,draw,all=false){
  const rows=all?group(data,type):at(type)
  return rows.map(r=>'<div class="opLine"><div><small>'+esc(r.b+' · '+r.date+' · '+r.id)+'</small>'+draw(r)+'</div></div>').join('')||'<p>No records in this view.</p>'
 }
 const val=(...items)=>'<p>'+items.filter(x=>x!=='').map(esc).join(' · ')+'</p>'
 const csv=(title,rows)=>action(title,()=>c.exportFile(title.replaceAll(' ','-'),rows))
 function render(){
  if(!valid())return
  acts={}
  const rows=names.map(summary),s=summary(b),focus=sales.filter(r=>r.shop===b),inRange=from<=today&&to>=today
  const todayView=inRange?'Today · EAT':'Select a sales range including today to reconcile.'
  const allLocs=shopList()
  const plan=map[b]?forecast(focus,products,map[b],today,period):[]
  const work=at('load'),price=i=>labels[i]
  let html=''
  if(tab===0){
   const salesTotal=add(rows,x=>x.amount),open=group(data,'case').filter(x=>x.state!=='Resolved')
   html=metric([card('Network sales',money(salesTotal),period+' days · '+names.length+' tills'),card('Receipts',sales.length.toLocaleString('en-US'),'Selected sales period'),card('Quality reviews',group(data,'temp').filter(x=>x.state==='Review').length,'Network · open'),card('Customer cases',open.length,'Network · unresolved')])
   const stockRows=names.flatMap(n=>products.map((_,i)=>details(map[n],i,today,nextDate(today,3))))
   html+='<h2>Today’s exceptions · EAT</h2>'+metric([
    card('Cash less verified',inRange?money(add(rows,x=>x.cash-x.verified)):'Outside range','Gross receipts · review timing'),
    card('Low stock',stockRows.filter(x=>x.low).length,'Product and location pairs'),
    card('Due within 3 days',add(stockRows,x=>x.soon),'Available packs'),
    card('On hold',add(stockRows,x=>x.held),'Packs in quarantine')])
   html+=btn('t4','Inspect batch holds')+btn('t2','Plan replenishment')
   if(inRange)html+=rows.filter(x=>x.cash!==x.verified).sort((a,b)=>Math.abs(b.cash-b.verified)-Math.abs(a.cash-a.verified)).slice(0,5).map(x=>'<button data-shop="'+esc(x.name)+'">'+esc(x.name)+' · '+money(x.cash-x.verified)+'</button>').join('')
   html+='<h2>Branch contribution</h2><p>Gross contribution uses sales less recorded VAT and cost of sales. For net results including expenses and credits, use Accounting.</p>'+btn('books','Branch profit & loss','dark')
   html+='<div class="opRanks">'+rows.sort((a,b)=>b.amount-a.amount).map(r=>'<button data-shop="'+esc(r.name)+'"><b>'+esc(r.name)+'</b><span>'+money(r.amount)+'</span><meter min="0" max="'+Math.max(1,...rows.map(x=>x.amount))+'" value="'+r.amount+'"></meter><small>Gross contribution · '+(r.margin==null?'Cost missing':money(r.margin))+'</small></button>').join('')+'</div>'
  }
  if(tab===1){
   html='<p>'+todayView+' · Gross cash receipts compared with verified deposits. Review floats, refunds, cutoffs and bank evidence separately.</p>'
   if(inRange&&names.includes(b)){
    const old=at('target').find(r=>r.date===today)
    html+=metric([card('Today',money(s.actual),b),card('Daily target',s.target?money(s.target):'Unset',s.target?Math.round(100*s.actual/s.target)+'% achieved':'Set a goal'),card('Cash sales',money(s.cash),'Today'),card('Cash less deposits',money(s.cash-s.verified),'Review difference')])
    html+=action('Set daily target',()=>form('Daily sales target',[amount('value','Target · UGX',s.target||'')],o=>update('target',o,old)))+(c.can('deposit')?action('Record deposit',()=>form('Record deposit',[field('ref','Deposit reference'),amount('value','Amount · UGX')],o=>{
     if(group(data,'bank').some(x=>x.ref?.toLowerCase()===o.ref.toLowerCase()))throw Error('Reference already recorded.')
     return bank(()=>c.deposits.submit(b,o))
    })):'')
    html+=list('bank',r=>val(r.ref,money(r.value),r.state,r.evidence||'Awaiting bank evidence')+(r.state!=='Submitted'?'':r.uid===c.me()?'<small>Recorded by you · needs a second person</small>':!c.can('approve')?'<small>Finance verifies this</small>':action('Verify against statement',()=>form('Verify against statement',[field('evidence','Bank statement line reference')],o=>bank(()=>c.deposits.verify(r,o.evidence),r)))))
    html+=table(['Shop','Sales today','Target','Attainment','Cash less verified'],rows.map(x=>[x.name,money(x.actual),money(x.target),x.target?Math.round(x.actual/x.target*100)+'%':'—',money(x.cash-x.verified)]))
   }
  }
  if(!names.includes(b)&&[1,2].includes(tab))html='<p>Activate a Pearl till in Locations before planning sales or replenishment.</p>'
  if(tab===2&&names.includes(b)){
   html='<p>Forecast uses average packs sold per calendar day. Request covers three days plus the low-stock threshold, less available and open deliveries. Confirm expiry and allocations before dispatch.</p>'
   for(const p of plan)p.suggest=Math.max(0,p.need-add(work.filter(r=>r.sku===p.i&&r.state!=='Received'),r=>r.allocated??r.qty))
   html+=action('Request replenishment',()=>form('Request from Kigunga',[pick('item','Product',labels),amount('qty','Packs'),date('due','Due',today)],o=>{
    if(o.due<today)throw Error('Choose today or later.')
    return update('load',{...o,sku:labels.indexOf(o.item),state:'Requested'})
   }))
   html+='<div class="opRanks">'+plan.sort((a,b)=>b.suggest-a.suggest).map(p=>'<div><b>'+esc(price(p.i))+'</b><small>'+p.available+' available · '+p.daily.toFixed(1)+' sold / day</small>'+(p.suggest?action('Request '+p.suggest+' packs',()=>update('load',{sku:p.i,qty:p.suggest,due:today,state:'Requested'})):'<small class="covered">Covered</small>')+'</div>').join('')+'</div><h2>Abattoir dispatch</h2>'
   html+=list('load',r=>val(price(r.sku),r.state,'Due '+r.due,r.qty+' requested',r.allocated!=null?r.allocated+' allocated':'Pending',r.lot||'',r.ref||'')+(
    r.state==='Requested'?action('Text this request',()=>{location.href='sms:?body='+encodeURIComponent('Pearl Chicken '+r.b+' request '+r.id+': '+r.qty+' x '+price(r.sku)+', due '+r.due)})+step(r,'Allocate','Allocated',[field('allocated','Packs allocated','number',r.qty,1,r.qty)]):
    r.state==='Allocated'?step(r,'Dispatch','Dispatched',[field('lot','Batch code'),field('ref','Dispatch note')]):
    r.state==='Dispatched'?step(r,'Confirm delivery','Received',[field('accepted','Packs accepted','number',r.allocated,0,r.allocated),field('proof','Delivery proof / exception reference')],o=>o.receivedDate=today):
    val(r.accepted+' accepted',r.accepted===r.qty&&r.receivedDate<=r.due?'On time and in full':'Exception',r.proof)+action('Review stock receipt',()=>c.stock(b,r))))
   html+='<p>Delivery evidence does not post a purchase. Check the receipt against inventory before recording a new batch.</p>'
  }
  if(tab===3){
   const temp=(name,label)=>field(name,label,'decimal','',-100,100)
   html='<p>Use the approved site limit for each reading. Demo thresholds are illustrative. Follow the site procedure for any excursion.</p>'
   html+=create('Log temperature','temp',[field('point','Equipment / vehicle'),field('lot','Batch'),temp('limit','Approved maximum °C'),temp('reading','Observed °C')],{},o=>o.state=o.reading>o.limit?'Review':'Within configured limit')
   html+=create('Compare weights','weight',[field('lot','Batch'),field('issued','Issued kg','decimal','',.01),field('received','Received kg','decimal','',0),note('Scale / explanation')])
   html+=list('temp',r=>val(r.point,r.lot,r.reading+' °C','Max '+r.limit+' °C',r.state,r.note||'')+(r.state==='Review'?step(r,'Document corrective action','Reviewed',[note('Corrective action and review reference')]):''))
   html+='<h2>Weight differences</h2>'+list('weight',r=>val(r.lot,r.issued+' kg issued',r.received+' kg received',(r.issued-r.received).toFixed(2)+' kg difference',((r.issued-r.received)/r.issued*100).toFixed(2)+'%',r.note))
  }
  if(tab===4){
   const lots=names.flatMap(name=>Object.entries(map[name].lots).map(([id,l])=>[l.code,name,price(l.sku),map[name].qty[id],l.expiry]))
   const matches=x=>String(x).toLowerCase().includes(trace.toLowerCase())
   const hits=lots.filter(r=>matches(r[0]))
   html='<p>Search all shops by batch. Receipt coverage depends on batch capture and the selected date range. Opening a recall blocks the batch at every till straight away. A different person must release it. Still remove the packs from the shelf.</p><form id="traceForm"><label>Batch code<input id="traceInput" maxlength="60" value="'+esc(trace)+'"></label><button>Trace network</button></form>'
   const receipts=sales.filter(r=>r.batches?.some(matches)).slice(0,100).map(r=>[r.shop,r.id,eat(r.paidAt.toDate()),r.batches.join(' / ')])
   html+=val(hits.length+' lot locations',receipts.length+' linked sales shown (first 100)',sales.filter(x=>!x.batches?.length).length+' sales without batch links')
   html+=create('Open recall','recall',[field('lot','Exact batch code','text',trace),note('Reason and owner')],{state:'Open'},o=>{if(!lots.some(l=>l[0]===o.lot))throw Error('Use an exact stock batch code.')},o=>c.hold(o.lot,true))
   html+=list('recall',r=>val(r.lot,r.note,r.state,r.proof||'')+(r.state==='Open'?step(r,'Record containment','Contained',[field('proof','Evidence for affected locations')]):r.state==='Contained'?step(r,'Release to sale','Closed',[field('decision','Release reference')],()=>{},()=>c.hold(r.lot,false))+step(r,'Dispose','Closed',[field('decision','Disposal reference')]):val(r.decision)),true)
   html+=table(['Batch','Shop','Product','Quantity','Expiry'],hits)+table(['Shop','Receipt','Date','Lots'],receipts)
  }
  if(tab===5){
   const done=at('ride').filter(x=>x.state==='Reconciled')
   html+=val('Use account codes only. Link to the originating sale or trade document. Rider collections do not create a second sale.')
   html+=create('Assign delivery','ride',[field('ref','Order or invoice ID'),field('rider','Rider / route code'),field('client','Customer code'),amount('expected','Cash due · UGX',0,0)],{state:'Assigned'})
   html+=list('ride',r=>val(r.ref||r.id,r.rider,r.client,r.state,money(r.expected)+' due',r.proof||'',r.collected!=null?money(r.collected)+' collected':'')+(
    r.state==='Assigned'?step(r,'Record proof','Delivered',[field('proof','Delivery confirmation reference'),amount('collected','Collected · UGX',r.expected,0)])+step(r,'Return','Returned',[note('Return reason')]):
    r.state==='Delivered'?step(r,'Reconcile route','Reconciled',[amount('paid','Cash handed over',r.collected,0),field('slip','Remittance reference')]):
    r.state==='Returned'?val(r.note):val(r.slip,money(r.collected-r.paid)+' handover difference',money(r.expected-r.collected)+' collection difference')))
   html+=val(done.length+' reconciled',money(add(done,r=>r.collected-r.paid))+' outstanding handover')
  }
  if(tab===6){
   const accounts=at('account'),due=r=>r.value-(r.paid||0)
   const balance=name=>add(at('invoice').filter(x=>x.client===name),due)
   html='<p>Trade subledger for monitoring exposure. Reconcile to the official ledger before posting. Use customer codes and approved terms.</p>'
   html+=create('New account','account',[field('client','Business code'),amount('limit','Credit ceiling · UGX'),field('terms','Credit days','number',14,0,365)],{},o=>{if(accounts.some(x=>x.client.toLowerCase()===o.client.toLowerCase()))throw Error('Duplicate account.')})
   html+=list('account',r=>val(r.client,r.terms+' days',money(r.limit)+' limit',money(balance(r.client))+' outstanding')+action('Record invoice',()=>form('Credit invoice',[field('ref','Invoice reference'),amount('value','Amount · UGX')],o=>{
    if(group(data,'invoice').some(x=>x.ref.toLowerCase()===o.ref.toLowerCase()))throw Error('Duplicate invoice.')
    if(balance(r.client)+o.value>r.limit)throw Error('Credit ceiling exceeded.')
    return update('invoice',{...o,client:r.client,due:nextDate(today,r.terms)})
   })))
   html+='<h2>Receivables</h2>'+list('invoice',r=>val(r.ref,r.client,money(due(r))+' open','Due '+r.due,!due(r)?'Paid':r.due<today?'Overdue':'Current')+(due(r)?action('Apply payment',()=>form('Apply trade payment',[field('amount','UGX','number',due(r),1,due(r)),field('ref','Payment reference')],o=>{
    if(group(data,'invoice').some(x=>x.payments?.some(p=>p.ref===o.ref)))throw Error('Payment already applied.')
    return update('invoice',{payments:[...(r.payments||[]),{...o,date:today}],paid:(r.paid||0)+o.amount},r)
   })):''))
  }
  if(tab===7){
   html=create('Log complaint','case',[field('ref','Ticket reference'),field('receipt','Receipt or order reference'),field('owner','Responsible team'),note('Issue without personal details')],{state:'Open'})
   html+=list('case',r=>val(r.ref,r.receipt||'',r.owner,r.state,r.note,r.reason||'',r.solution||'')+(r.state==='Open'?step(r,'Escalate','Escalated',[field('reason','Reason for escalation')]):'')+(r.state!=='Resolved'?step(r,'Resolve','Resolved',[field('solution','Action taken')]):''))
  }
  if(tab===8){
   const fields=r=>[field('manager','Supervisor code','text',r?.manager),field('hours','Hours','text',r?.hours),pick('channel','Channel',['Pearl shop','Agriculture','Trade depot'],r?.channel),pick('state','Planning status',['Planned','Active','Suspended'],r?.state)]
   html='<p>Manage the operating directory. New sites can handle planning records immediately. Activate or suspend a till separately after checking open shifts and pending receipts. Staff assignments and public pickup routing are separate.</p>'
   html+=action('Add location',()=>form('Location profile',[field('b','Location name'),...fields()],o=>{
    if(!/^[a-zA-Z0-9][a-zA-Z0-9 .-]{1,39}$/.test(o.b)||allLocs.some(x=>x.toLowerCase()===o.b.toLowerCase())||o.b in Object.prototype)throw Error('Use a unique location name, 2–40 characters.')
    return update('location',o)
   }))
   html+=allLocs.map(name=>{
    const r=at('location',name)[0]
    const live=names.includes(name)&&!c.suspended.has(name)
    const control=(!names.includes(name)&&r?.channel!=='Pearl shop')?'':action((live?'Suspend till ':'Activate till ')+name,()=>{
     if(!confirm(c.mode+' · '+(live?'Suspend':'Activate')+' POS for '+name+'? Check unsynced sales and open shifts first.'))return
     const site={name,enabled:!live}
     return commit([{type:'siteChange',id:uid(),date:today,b:name,enabled:site.enabled},...data],site)
    })
    return '<div class="opLine">'+val(name,r?.channel||'Pearl shop',r?.manager||'Unassigned',r?.hours||'',r?.state||'Unconfigured',live?'POS active':names.includes(name)?'POS suspended':'Planning only')+control+action('Edit '+name,()=>form('Edit location',fields(r),o=>update('location',{...o,b:name},r)))+'</div>'
   }).join('')
  }
  if(tab===9){
   html=val('Agricultural fulfilment planning. Bookings are separate from Pearl stock, pricing and invoicing.')
   html+=create('Book chicks or feed','farm',[field('client','Grower code'),pick('product','Product / unit',['Broiler chicks','Layer chicks','Starter feed (50 kg bags)','Finisher feed (50 kg bags)']),amount('qty','Units'),date('due','Requested date',today)],{state:'Booked'},o=>{if(o.due<today)throw Error('Select today or later.')})
   html+=list('farm',r=>val(r.client,r.product,r.qty,r.due,r.state,r.batch||'',r.proof||'')+(r.state==='Booked'?step(r,'Allocate batch','Allocated',[field('batch','Batch ID')]):r.state==='Allocated'?step(r,'Confirm collection','Collected',[field('proof','Collection reference')]):''))
  }
  if(tab===10){
   const mapRows=at('mapping')[0]
   html='<p>Download CSV files for Power BI and Business Central staging. Review dimensions, account mappings, currency, tax treatment and duplicate document IDs with Finance. No automatic posting or data transmission.</p>'
   html+=csv('Power BI sales',[['Workspace','Branch','DateEAT','Receipt','Payment','GrossUGX','VAT','COGS'],...sales.map(r=>[c.mode,r.shop,eat(r.paidAt.toDate()),r.id,r.method,r.total,r.tax??'',r.cost??''])])
   html+=csv('Power BI stock',[['Workspace','DateEAT','Branch','Item','Batch','Expiry','Packs'],...names.flatMap(n=>Object.entries(map[n].lots).map(([k,l])=>[c.mode,today,n,price(l.sku),l.code,l.expiry,map[n].qty[k]]))])
   html+=csv('Operations history',[['Workspace','Location','Date','Type','ID','Record'],...data.map(x=>[c.mode,x.b,x.date,x.type,x.id,JSON.stringify(x)])])
   html+='<p>For one daily file covering every shop, open Accounting and choose Business Central.</p><h2>Business Central · '+esc(b)+' receipt detail</h2>'
   const groups=focus.map(r=>c.journal(r)),lines=groups.flat()
   if(mapRows&&groups.length)html+=action('Run local journal check',()=>{
    if(!previews.has(b))previews.set(b,new Map())
    const r=previewJournals(groups,mapRows,previews.get(b))
    c.show('Journal rehearsal',val(b,'This session only','No posting')+val(r.ready+' ready',r.duplicate+' already checked',r.rejected+' rejected')+r.issues.map(x=>val(x)).join(''))
   })

   const codes=[...new Set(lines.map(l=>String(l.a)))]
   if(codes.length)html+=action('Map finance codes',()=>form('Stage account mappings',[field('dimension','Branch dimension','text',mapRows?.dimension||b),...codes.map(k=>field('gl'+k,k+' · '+c.coa[k],'text',mapRows?.['gl'+k]||''))],o=>update('mapping',o,mapRows)))
   if(mapRows&&codes.length&&codes.every(k=>mapRows['gl'+k]))html+=csv('BC journal staging',[['Workspace','Posting Date','Document No.','Account No.','Branch Dimension','Debit UGX','Credit UGX'],...lines.map(l=>[c.mode,l.date,l.id,mapRows['gl'+l.a],mapRows.dimension,Math.max(0,l.v),Math.max(0,-l.v)])])
   else html+=val(codes.length?'Map each account before staging.':'No sales for this branch in range.')
  }
  root.innerHTML='<section id="ops"><div class="row tools"><h1>'+tabs[tab]+'</h1>'+btn('sales','Sales dashboard')+btn('books','Accounting')+'</div><div class="row tools"><b class="label">'+c.mode+(demo?' · Simulated · resets on exit':' · Admin records')+'</b><span>Sales '+esc(niceDate(from))+' – '+esc(niceDate(to))+' · All tenders</span><label>Operating location <select id="opBranch">'+allLocs.map(n=>'<option '+(b===n?'selected':'')+'>'+esc(n)+'</option>').join('')+'</select></label></div><div class="opTabs">'+tabs.map((t,i)=>btn('t'+i,t,tab===i?'active':'')).join('')+'</div><section class="bookPaper">'+html+'</section></section>'
  const strip=root.querySelector('.opTabs'),on=strip.querySelector('.active')
  strip.scrollLeft=on.offsetLeft-strip.offsetLeft-(strip.clientWidth-on.offsetWidth)/2
  $('opBranch').onchange=e=>{b=e.target.value;render()}
  const ops=$('ops')
  ops.onclick=e=>{
   const el=e.target.closest('button')
   if(!el||busy||!valid())return
   const k=el.dataset.op
   if(el.dataset.shop){b=el.dataset.shop;tab=1;render();scrollTo(0,0)}
   else if(k==='sales')back()
   else if(k==='books')books(names.includes(b)?b:'',el.textContent.includes('profit'))
   else if(/^t\d+$/.test(k)){tab=+k.slice(1);render();if(innerWidth<650)ops.querySelector('.bookPaper')?.scrollIntoView()}
   else acts[k]?.()
  }
  if($('traceForm'))$('traceForm').onsubmit=e=>{e.preventDefault();trace=$('traceInput').value.trim();render()}
 }
 render();scrollTo(0,0)
}
