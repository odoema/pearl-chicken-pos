const $=id=>document.getElementById(id),money=n=>'UGX '+n.toLocaleString('en-US')
const shops={'Bugolobi':788239367,Bukoto:788234896,Entebbe:770325521,Gayaza:788234913,Kabalagala:788234936,Kansanga:770321194,Kawempe:770327356,Kireka:770327665,Kisaasi:788234061,Luzira:788418504,Mukono:788234792,Nakulabye:788413457,Nansana:788234044,Ntinda:788234942,'Old Kampala':771201263,Wandegeya:771201263,Nateete:0,Kyaliwajala:0}
const products=[
['Griller Plate','0.96–1.19 kg',14300,0,1],['Drumstick Plate','500 g',11000,1,2],['Wings Plate','500 g',8100,2,2],['Breast Fillet Plate','500 g',12900,3,2],['Thighs Plate','500 g',6200,4,2],['Standard Plate','1.2–1.39 kg',16900,9,1],['Muchomo Plate','1.4–1.69 kg',20800,10,1],['Giant Plate','1.7–1.99 kg',24700,11,1],['Whole Legs Plate','1 kg',12900,5,2],['Breast Fillet Plate','1 kg',24500,3,2],['Mixed Portions Bag','1 kg',13800,6,3],['Gizzards Plate','500 g',9100,8,4],['Liver Plate','500 g',4800,7,4],['Unbranded Bags','2 kg',32500,12,3],
['Spring Bag','0.8–0.95 kg',11100,14,1],['Spring Plate','0.8–0.95 kg',11500,0,1],
['Standard Bag','1.2–1.39 kg',16500,9,1],['Muchomo Bag','1.4–1.69 kg',20400,10,1],
['Soup Pack','1 kg',7900,13,3],
// Listed by Pearl Chicken without a price. A zero price keeps a pack off sale until a manager sets one.
['Wings Plate','1 kg',0,2,2],['Thighs Plate','1 kg',0,4,2],['Mixed Portions Bag','2 kg',0,6,3],['Gizzards Plate','1 kg',0,8,4]]
let priceRev=0 // 0 is the built-in list. Published lists count up from 1.
const estimate=i=>!priceRev&&Number(i)>=14&&Number(i)<19?' · Estimated':''
// Public pickup requests by SMS, call and mobile money. Set to false to make the shop a demonstration.
const takeOrders=true
const demo=!takeOrders||location.hostname.endsWith('github.io'),branch=$('branch'),modal=$('modal')
let pos=false,filter=0,carts=[{},{}],cart=carts[0],total=0,shop=Object.hasOwn(shops,localStorage.shop)?localStorage.shop:'Mukono',promptInstall
branch.innerHTML=Object.keys(shops).map(s=>'<option>'+s+'</option>').join('')
branch.value=shop
branch.onchange=()=>{if(pos&&typeof isManager==='function'&&isManager()&&$('board')&&!$('board').hidden){const next=branch.value;branch.value=shop;openTill(next);branch.value=shop;return}if(pos&&total){if(!confirm('Clear basket and change branch?')){branch.value=shop;return}cart=carts[1]={}}shop=localStorage.shop=branch.value;render();if(pos)window.reloadTill()}
$('mode').disabled=true
function menu(){
$('filters').innerHTML=['All items','Whole chicken','Chicken cuts','Packs','Offal'].map((s,i)=>'<button class="'+(filter===i?'active':'')+'" onclick="filter='+i+';menu()">'+s+'</button>').join('')
$('grid').innerHTML=products.map(([s,w,p,k,c],i)=>!p||(filter&&filter!==c)||!(s+' '+w).toLowerCase().replaceAll(' ','').includes($('search').value.toLowerCase().replaceAll(' ',''))?'':`<article onclick="change(${i},1)"><figure style="--x:${[1.3,33.4,65.7,97.9][k%4]}%;--y:${[2.6,34.6,66.6,98.3][Math.floor(k/4)]}%"></figure><h3>${s}</h3><small>${w}${estimate(i)}</small><div class=row>${money(p)}<button class=push aria-label="Add ${s} ${w}">+</button></div></article>`).join('')||'No matches. Try another cut or weight.'
}
$('search').oninput=menu
function change(i,n){if(!products[i][2])return alert('This pack has no price yet. A manager sets it in Prices.');cart[i]=Math.min(99,(cart[i]||0)+n);if(!cart[i])delete cart[i];render()}
function lines(c){return Object.entries(c).map(([i,n])=>n+' × '+products[i][0]+' '+products[i][1]+' — '+money(products[i][2]*n)+estimate(i))}
function render(){
document.body.classList.toggle('till',pos)
$('scanForm').hidden=!pos
$('heading').textContent=pos?(inDemo()?'DEMO · Point of sale':'Point of sale'):'Shop chicken'
$('mode').textContent=pos?'Sign out':'Staff · Google'
$('titleCart').textContent=pos?'Current sale':'Your basket'
$('locationText').textContent=(pos?'Till · ':'Pickup · ')+shop
let count=0;total=0
$('items').innerHTML=Object.entries(cart).map(([i,n])=>{
let [s,w,p]=products[i];count+=n;total+=p*n
return `<b>${s} · ${w}${estimate(i)}</b><div class="row qty"><button onclick="change(${i},-1)">−</button>${n}<button onclick="change(${i},1)">+</button><b class=push>${money(p*n)}</b></div>`}).join('')||`<div class=empty><svg viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M6 25H58L52 53H12Z M17 25L27 10M47 25L37 10M24 34V44M32 34V44M40 34V44"/></svg><h3>No items yet</h3><p>Tap a product to add it here.</p></div>`
$('badge').textContent=count
$('sum').textContent=money(total)
$('mobile').textContent=(pos?'Review sale':'View basket')+' ('+count+') · '+money(total)
$('mobile').hidden=!pos&&!count
$('checkout').disabled=!count
$('checkout').textContent=pos?(inDemo()?'Simulate payment':'Take payment'):'Review order →'
$('extra').innerHTML=(pos&&may('sell')?'<button class=full onclick="stockCount()">Stock count</button>':'')+(count?'<button class=full onclick="cart=carts[+pos]={};render()">Clear basket</button>':'')+(pos?'<button class=full onclick="inventory()">Inventory & alerts</button><button class=full onclick="queueView()">Pickup queue</button><button class=full onclick="report()">Daily close & receipts</button>'+(isManager()?'<button class="full dark" onclick="dashboard(true)">Sales dashboard</button>'+(may('prices')?'<button class=full onclick="priceDesk()">Prices</button>':'')+(inDemo()||!may('staff')?'':'<button class="full dark" onclick="manage()">Staff & merchant codes</button>'):'')+' <small>'+(inDemo()?'DEMO · Changes reset on exit':'Shared branch records')+'</small>':'')
if(pos)window.tillPanel()
}
function show(title,body){modal.innerHTML='<div class=row><h2 tabindex=-1 autofocus>'+title+'</h2><button class=push aria-label="Close" onclick="modal.close()">×</button></div><hr>'+body;modal.showModal()}
function summary(){return '<p>'+lines(cart).join('<br>')+'</p><h3>'+shop+' · '+money(total)+'</h3>'}
$('checkout').onclick=async()=>{
if(pos){if($('checkout').textContent==='Open or resume shift')return registerView();$('checkout').disabled=true;const ok=await checkTill();render();if(!ok||!total)return}
if(pos&&Object.keys(cart).some(estimate)&&!confirm('This basket includes estimated prices. Has the branch confirmed these amounts?'))return;if(!pos){
const phone='+256'+(shops[shop]||713243632),body=['Pickup request · '+shop,...lines(cart),money(total),'Please confirm availability, price and pickup time.'].join('\n')
show('Review pickup',summary()+(demo?'<p><b>Demonstration only.</b> Nothing is sent to the branch and no payment is taken.</p><button class="full dark" onclick="modal.close()">Back to shop</button>':'<p>Send the prepared SMS to '+(shops[shop]?shop:'the central office')+' and wait for confirmation. Pay at pickup. SMS charges may apply.</p><a class="red full" href="sms:'+phone+(/iPhone|iPad/.test(navigator.userAgent)?'&':'?')+'body='+encodeURIComponent(body)+'">Open SMS</a><a class=full href="tel:'+phone+'">Call '+phone+'</a><button class="full dark" onclick="wallet()">MTN MoMo / Airtel Money</button><button class=full id=copy>Copy request</button>'))
if(!demo)$('copy').onclick=async()=>{await navigator.clipboard.writeText(body);$('copy').textContent='Copied'}
return}
show(inDemo()?'DEMO · Payment':'Payment',summary()+'<p>For mobile money, verify the amount and recipient in the merchant account before confirming. Pilot records only.</p><select id=method><option>Cash</option><option>MTN MoMo</option><option>Airtel Money</option><option>Card</option></select><div id=cash><label>Cash received · UGX<input type=number inputmode=numeric id=received></label><b id=change></b></div><button class="full red" id=finish>'+(inDemo()?'Simulate payment':'Confirm paid')+'</button>')
function check(){let cash=$('method').value==='Cash',diff=Number($('received').value)-total;$('cash').hidden=!cash;$('change').textContent=diff<0?'Due '+money(-diff):'Change '+money(diff);$('finish').disabled=cash&&(diff<0||!Number.isSafeInteger(diff))}
$('method').onchange=$('received').oninput=check;check();paymentFields()
$('finish').onclick=async()=>{
let id=crypto.randomUUID().slice(0,13),r={id,shop,date:new Date().toLocaleString('en-GB',{timeZone:'Africa/Kampala'}),items:lines(cart),total,method:$('method').value,change:$('cash').hidden?0:Number($('received').value)-total}

modal.querySelectorAll('button,input,select').forEach(e=>e.disabled=true)
modal.oncancel=e=>e.preventDefault()
try{await finishTill(r)}catch(e){modal.oncancel=null;modal.close();return alert(e.inventory?e.message:'Save not confirmed. Check daily close before retrying.')}
modal.oncancel=null
cart=carts[1]={};render();receipt(r)}
}
function escapeText(s){let d=document.createElement('div');d.textContent=s;return d.innerHTML}
function receipt(r){show((inDemo()?'Demo · ':'')+'Pearl Chicken',(r.provisional?'<h3>OFFLINE · PROVISIONAL · Sync required</h3>':'')+(r.paymentRef?'<p>Payment ref '+escapeText(r.paymentRef)+'</p>':'')+(r.member?'<p>Card '+escapeText(r.member)+' · '+escapeText(String(r.points??'Check balance'))+' stamps</p>':'')+'<p>'+escapeText(r.shop+' · '+r.date+' · '+r.id)+'</p>'+(window.trueItems?.(r)||r.items).map(escapeText).join('<br>')+(r.alerts?.length?'<p class=danger>Low stock<br>'+r.alerts.map(escapeText).join('<br>')+'</p>':'')+(r.batches?'<p>Batches · '+r.batches.map(escapeText).join(', ')+'</p>':'')+'<p>VAT included · '+money(r.tax||0)+' · '+escapeText(r.treatment||'Review')+'</p><hr><b>'+escapeText(r.method)+' · '+money(r.total)+'</b><p>Change '+money(r.change)+'</p><button class="dark full" onclick="printSlip()">Print receipt</button><a class=full id=mail>Prepare receipt email</a>');$('mail').hidden=!!r.provisional;$('mail').href='mailto:?subject='+encodeURIComponent((inDemo()?'DEMO · ':'')+'Pearl Chicken receipt '+r.id)+'&body='+encodeURIComponent([r.shop,r.date,...r.items,r.method+' · '+money(r.total),'VAT '+money(r.tax||0),'Internal receipt · No URA submission'].join('\n'))}
window.onbeforeinstallprompt=e=>{e.preventDefault();promptInstall=e}
$('install').onclick=async()=>{if(promptInstall){await promptInstall.prompt();promptInstall=null}else show('Install Pearl Chicken','<p>On iPhone, open Safari and tap Share → Add to Home Screen. On Android or desktop, open the browser menu and select Install app or Add to Home screen if available.</p>')}
document.querySelector('header').insertAdjacentHTML('afterend','<div class=pilotBar>Management pilot · Confirm prices and availability before paying</div>')
menu();render()
if('serviceWorker'in navigator)navigator.serviceWorker.register('sw.js')
