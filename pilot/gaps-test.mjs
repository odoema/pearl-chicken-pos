// Demo: counts, write-offs, recall, petty cash, large entries, Business Central. Live paths: a fake Firebase, reloads and lost internet.
import fs from 'node:fs'
import vm from 'node:vm'
import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
import {buildSync} from 'esbuild'
import {chromium} from 'playwright-core'
const read=f=>fs.readFileSync(f,'utf8'),src=read('cloud.js').replaceAll('\r','')
const data=vm.runInNewContext(read('seed.cjs').split('if(process.argv')[0]+';data',{require:createRequire(import.meta.url),console:{log(){}}})
let js=src.replace(/const ready=fetch[\s\S]*?const ref=/,"const ready=Promise.resolve();auth={currentUser:{uid:'local'}};admin=true;role=ownRole='owner';const ref=")
js+='\npos=true;cart=carts[1];shop=branch.value="Mukono";sample='+JSON.stringify(data)+';\n'+js.slice(js.indexOf(' stockDemo=seedInventory'),js.indexOf(' }\n disposeAnalytics();cart=carts[1]'))+'\nrender();window.T={stock:()=>stockDemo.Mukono,events:()=>simEvents,asks:()=>demoApprovals,shift:()=>here()?.s,hold:(c,on)=>holdBatch(c,on),role:r=>{role=r},avail:i=>statusOf(stockDemo.Mukono,i).available,names:r=>trueItems(r)}'
const demoBody=buildSync({stdin:{contents:js,resolveDir:process.cwd()},bundle:true,write:false}).outputFiles[0].text
const liveBody=buildSync({stdin:{contents:src+'\nwindow.T={active:()=>here(),jobs:()=>jobs(),close:()=>{bookUI={branch:"",from:kDay(3),to:kDay(),tab:"Period locks",a:1000,q:"",page:0};return loadBooks()},books:()=>books,from:()=>booksFrom,day:n=>kDay(n),st:()=>statements(books,keys,bookUI.from,bookUI.to),restored:()=>restored,ops:()=>openOperations(),tidy:()=>tidyStock("Mukono")}',resolveDir:process.cwd()},bundle:true,write:false,plugins:[],alias:Object.fromEntries(['firebase/app','firebase/auth','firebase/firestore/lite'].map(x=>[x,'./fake-firebase.mjs']))}).outputFiles[0].text
const browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL||'chrome'})
const open=async body=>{
 const context=await browser.newContext({serviceWorkers:'block'}),p=await context.newPage(),says=[]
 p.setDefaultTimeout(6000)
 p.on('dialog',d=>{says.push(d.message());d.accept()});p.on('pageerror',e=>says.push('ERROR '+e.message))
 await p.route('**/*',r=>{const f=new URL(r.request().url()).pathname.slice(1)||'index.html'
  return f==='cloud.js'?r.fulfill({body,contentType:'text/javascript'}):f==='__/firebase/init.json'?(p.down?r.abort():r.fulfill({json:{projectId:'x'}})):fs.existsSync('live/'+f)?r.fulfill({path:'live/'+f}):r.abort()})
 return {context,p,says,text:s=>p.locator(s).innerText(),last:()=>says.at(-1)||''}
}
try{
 {
  const {p,says,text,last}=await open(demoBody);await p.goto('https://shop.test/')
  // Unpriced packs stay off sale.
  assert.equal(await p.locator('#grid article').count(),19);await p.evaluate(()=>change(19,1));assert.match(last(),/no price yet/);assert.equal(await text('#badge'),'0')
  // Count: short on one batch, over on another. Nothing moves until someone else approves.
  const before=await p.evaluate(()=>structuredClone(T.stock()))
  await p.evaluate(()=>stockCount());const labels=await p.locator('#countForm .priceRows label').allInnerTexts()
  assert.ok(labels.every(x=>!/packs/.test(x)),'expected figures stay hidden')
  const lots=await p.evaluate(()=>{const s=T.stock();return [...document.querySelectorAll('#countForm .priceRows small')].map(e=>e.textContent.split(' · ')[0]).map(c=>Object.keys(s.lots).find(k=>s.lots[k].code===c))})
  const at=lots.findIndex(k=>before.qty[k]>4),over=lots.findLastIndex(k=>before.qty[k]>0),inputs=p.locator('#countForm .priceRows input')
  for(const [i,k] of lots.entries())await inputs.nth(i).fill(String((before.qty[k]||0)+(i===at?-3:i===over?2:0)))
  await p.getByRole('button',{name:'Compare with records'}).click();assert.match(await text('#modal'),/3 packs short · 2 over/)
  assert.deepEqual(await p.evaluate(()=>T.stock().qty),before.qty)
  await p.evaluate(()=>modal.close());await p.evaluate(()=>stockCount());assert.match(last(),/still waiting for a decision/)
  await p.evaluate(()=>approvalDesk());assert.equal(await p.locator('[data-yes]:disabled').count(),2,'the counter cannot approve')
  await p.evaluate(()=>{modal.close();T.role('manager');return approvalDesk()});await p.locator('[data-yes]').first().click();await p.waitForTimeout(100);await p.locator('[data-yes]').first().click();await p.waitForTimeout(100)
  let now=await p.evaluate(()=>T.stock().qty)
  assert.deepEqual([now[lots[at]],now[lots[over]]],[before.qty[lots[at]]-3,before.qty[lots[over]]+2])
  assert.deepEqual((await p.evaluate(()=>T.events().slice(-2).map(e=>e.type))).sort(),['Count gain','Write-off'])
  // Write-off by one manager only asks.
  await p.evaluate(()=>{modal.close();return stockEdit('Mukono',0)});await p.selectOption('#action','remove');await p.fill('#units','1');await p.fill('#lossWhy','Damaged seal');await p.locator('#applyStock').click();await p.waitForTimeout(100)
  assert.deepEqual(await p.evaluate(()=>T.stock().qty),now);assert.equal((await p.evaluate(()=>T.asks()))[0].state,'Pending')
  await p.evaluate(()=>{modal.close();return approvalDesk()});assert.equal(await p.locator('[data-yes]').isDisabled(),true);await p.locator('[data-no]').click()
  // Recall blocks sale and transfer; the same person cannot release.
  await p.evaluate(()=>{modal.close();T.role('owner')})
  const code=await p.evaluate(()=>{const s=T.stock();return s.lots[Object.keys(s.lots).find(k=>s.lots[k].sku===0&&s.qty[k]>0)].code}),had=await p.evaluate(()=>T.avail(0))
  await p.evaluate(c=>T.hold(c,true),code);const left=await p.evaluate(()=>T.avail(0));assert.ok(left<had)
  await p.evaluate(()=>inventory('Mukono','held'));assert.match(await text('#invRows'),/ON RECALL/);await p.evaluate(()=>modal.close())
  assert.match(await p.evaluate(c=>T.hold(c,false).catch(e=>e.message),code),/different person/)
  await p.evaluate(async c=>{T.role('finance');await T.hold(c,false);T.role('owner')},code);assert.equal(await p.evaluate(()=>T.avail(0)),had)
  // Petty cash
  await p.locator('#desk').click();await p.fill('#drawerCash','60000');await p.locator('#toggleTill').click()
  const pay=async (n,why)=>{await p.evaluate(()=>registerView());await p.locator('#pettyCash').click();await p.fill('#pettyAmount',String(n));await p.fill('#pettyMemo',why);await p.locator('#payPetty').click();await p.waitForTimeout(80);await p.evaluate(()=>modal.close())}
  await pay(50001,'Boda delivery');assert.match(last(),/limit is/);await pay(15000,'abc');assert.match(last(),/five or more/);await pay(15000,'Boda delivery 14');assert.equal((await p.evaluate(()=>T.shift())).paid,15000)
  await pay(50000,'Too much for drawer');assert.match(last(),/not that much cash/)
  await p.evaluate(()=>registerView());assert.match(await text('#modal'),/Expected in drawer UGX 45,000/);await p.fill('#drawerCash','45000');await p.locator('#toggleTill').click();assert.match(last(),/Variance UGX 0/)
  // A large expense needs a second person; a small one does not.
  await p.evaluate(()=>dashboard());await p.locator('#books').click();await p.waitForSelector('#postBook')
  const spend=async n=>{await p.locator('#postBook').click();await p.fill('#amountBook',String(n));await p.fill('#memoBook','Generator repair');await p.locator('#saveBook').click();await p.waitForTimeout(150)}
  const count=()=>p.evaluate(()=>T.events().length),was=await count()
  await spend(500000);assert.equal(await count(),was+1);await spend(500001);assert.equal(await count(),was+1);await p.evaluate(()=>modal.close())
  await p.evaluate(()=>{T.role('finance');return approvalDesk()});assert.match(await text('#modal'),/Expense UGX 500,001/);await p.locator('[data-yes]').click();await p.waitForTimeout(100);assert.equal(await count(),was+2)
  // Business Central: one balanced file for all shops.
  await p.evaluate(()=>modal.close());await p.locator('#refreshBooks').click();await p.waitForSelector('[data-report="Business Central"]');await p.locator('[data-report="Business Central"]').click()
  const note=await text('.bookPaper'),m=note.match(/Debit (UGX [\d,]+) = Credit (UGX [\d,]+)/);assert.equal(m[1],m[2]);assert.match(note,/still need a Business Central number/)
  await p.locator('#mapBook').click();for(const x of await p.locator('#bcForm [data-code]').all())await x.fill('GL-1');await p.getByRole('button',{name:'Save account numbers'}).click();assert.match(await text('.bookPaper'),/import it as a general journal/)
  // Mobile money statement matching by network reference, and a receipt with altered names.
  assert.deepEqual(await p.evaluate(()=>T.names({ids:['a'],cuts:{a:2},what:[0],items:['2 × Gizzards Plate 500 g — UGX 28,600']})),['2 × Griller Plate · 0.96–1.19 kg','Item names corrected from the stock record'])
  assert.deepEqual(await p.evaluate(()=>T.names({ids:['a'],cuts:{a:2},what:[0],items:['2 × Griller Plate 0.96–1.19 kg — UGX 28,600']})),['2 × Griller Plate 0.96–1.19 kg — UGX 28,600'])
  assert.deepEqual(says.filter(x=>x.startsWith('ERROR')),[])
  console.log('Demo gaps passed: count, write-off, recall, petty cash, large expense, Business Central, receipt names')
 }
 {
  const {context,p,says,text,last}=await open(liveBody)
  const today=new Date(Date.now()+10800000).toISOString().slice(0,10),later=new Date(Date.now()+5*864e5).toISOString().slice(0,10)
  const lot=(sku,code,cost,expiry=later)=>({sku,code,cost,tax:'Exempt',expiry,expires:Date.parse(expiry)})
  await p.addInitScript(({db})=>{if(!localStorage.fakeDb){localStorage.fakeDb=JSON.stringify(db);localStorage.fakeUser='till'}},{db:{
   'staff/till@example.invalid':{branch:'Mukono',role:'cashier'},'staff/fin@example.invalid':{branch:'Mukono',role:'finance'},
   'inventory/Mukono':{lots:{A:lot(0,'A1',9000),B:lot(1,'B1',7000),Z:lot(1,'OLD',7000,'2026-01-05')},qty:{A:20,B:10,Z:0},limits:{},log:[]}}})
  await p.goto('https://shop.test/');await p.waitForFunction(()=>!$('mode').disabled)
  await p.locator('#mode').click();await p.waitForFunction(()=>pos)
  await p.locator('#desk').click();await p.fill('#drawerCash','20000');await p.locator('#toggleTill').click();await p.waitForFunction(()=>T.active()?.snapshot)
  const sell=async()=>{await p.evaluate(()=>change(0,1));await p.locator('[data-cash]').first().click();await p.locator('#sellCash').click();await p.waitForSelector('#lastSlip')}
  await sell();const db=()=>p.evaluate(()=>JSON.parse(localStorage.fakeDb))
  const sale=Object.entries(await db()).find(([k])=>k.startsWith('branches/Mukono/sales/')&&!k.includes('proof'))[1];assert.deepEqual(sale.what,[0])
  // Power cut with no internet: the till comes back with its shift, prices and stock, and keeps selling.
  p.down=true;await p.addInitScript(()=>{if(localStorage.noNet)Object.defineProperty(Navigator.prototype,'onLine',{get:()=>!localStorage.noNet,configurable:true})})
  await p.evaluate(()=>{localStorage.noNet='1'});await p.reload();await p.waitForFunction(()=>pos)
  assert.match(await text('#desk'),/Shift · 1 sale/);await sell();assert.match(await text('#cashDesk'),/waiting to sync/);assert.equal(await p.evaluate(()=>T.jobs().length),1)
  await p.reload();await p.waitForFunction(()=>pos);assert.match(await text('#desk'),/1 pending/);await sell();assert.equal(await p.evaluate(()=>T.jobs().length),2)
  // Internet returns: access is checked, then both sales sync once.
  p.down=false;await p.evaluate(()=>{delete localStorage.noNet;dispatchEvent(new Event('online'))});await p.waitForFunction(()=>T.jobs().length===0&&!T.restored())
  let d=await db();assert.equal(d['inventory/Mukono'].qty.A,17);assert.equal(d['branches/Mukono/registers/u-till'].count,3)
  // Petty cash and count on the live path.
  await p.evaluate(()=>registerView());await p.locator('#pettyCash').click();await p.fill('#pettyAmount','5000');await p.fill('#pettyMemo','Charcoal bag 22');await p.locator('#payPetty').click();await p.waitForFunction(()=>T.active().s.paid===5000);await p.evaluate(()=>modal.close())
  await p.evaluate(()=>stockCount());const box=p.locator('#countForm .priceRows input');await box.nth(0).fill('15');await box.nth(1).fill('10');await p.getByRole('button',{name:'Compare with records'}).click();await p.waitForFunction(()=>modal.textContent.includes('2 packs short'))
  d=await db();const ask=Object.entries(d).find(([k])=>k.startsWith('approvals/'))[1];assert.deepEqual([ask.type,ask.n,ask.way,ask.lotId],['Stock',2,'out','A'])
  // A dismissed cashier loses the till on return; an expired day signs out.
  await p.evaluate(()=>{modal.close();const x=JSON.parse(localStorage.fakeDb);window.keep=x['staff/till@example.invalid'];delete x['staff/till@example.invalid'];localStorage.fakeDb=JSON.stringify(x)});await p.reload();await p.waitForTimeout(400)
  assert.equal(await p.evaluate(()=>pos),false);assert.match(last(),/No branch assigned/);assert.equal(await p.evaluate(()=>localStorage['pearl:till']),undefined)
  // Finance: approve the count, close the period, and read only newer receipts afterwards.
  await p.evaluate(()=>{localStorage.fakeUser='fin';const x=JSON.parse(localStorage.fakeDb),ago=n=>({$t:Date.now()-n*864e5}),D=n=>T.day(n);for(let i=0;i<40;i++)x['branches/Mukono/sales/old'+i]={id:'old'+i,shop:'Mukono',total:14300,cost:9000,tax:0,method:'Cash',change:0,items:['1 × Griller Plate 0.96–1.19 kg — UGX 14,300'],paidAt:ago(20+i%5),uid:'x'};for(let i=0;i<18;i++)x['managementDemo/'+Object.keys(shops)[i]]={payload:'{"sales":[],"orders":[]}'};x['control/period']={id:'P1',type:'Close',after:D(10),before:'',until:1,reason:'October',date:D(9),created:ago(9),uid:'x'};x['periodHistory/P1']=x['control/period'];localStorage.fakeDb=JSON.stringify(x)})
  await p.evaluate(()=>{localStorage.setItem('demoOff','1')})
  await p.reload();await p.waitForFunction(()=>!$('mode').disabled);await p.locator('#mode').click();await p.waitForSelector('#toggleSpace').catch(async e=>{throw Error(says.slice(-3).join(' | ')+e)})
  await p.locator('#toggleSpace').click();await p.waitForFunction(()=>document.querySelector('#toggleSpace')?.textContent==='Open demo')
  await p.locator('#approvals').click();await p.locator('[data-yes]').click();await p.waitForFunction(()=>modal.textContent.includes('Approved'));d=await db()
  assert.equal(d['inventory/Mukono'].qty.A,15);assert.equal(d['approvals/'+ask.id].state,'Approved');assert.equal(d['inventoryEvents/'+ask.id].type,'Write-off')
  await p.evaluate(()=>modal.close());await p.evaluate(()=>T.close());const full=await p.evaluate(()=>({n:T.books().filter(e=>e.type==='Sale').length,s:T.st().end,from:T.from()}))
  assert.equal(full.n,43);assert.equal(full.from,'');d=await db();assert.equal(d['balances/P1'].sums.Mukono[4000],-40*14300)
  await p.evaluate(()=>T.close());const quick=await p.evaluate(()=>({n:T.books().filter(e=>e.type==='Sale').length,s:T.st().end,from:T.from()}))
  assert.equal(quick.n,3);assert.deepEqual(quick.s,full.s);assert.ok(quick.from)
  assert.equal(await p.evaluate(()=>T.books().filter(e=>e.type==='Expense'&&/Petty cash/.test(e.memo)).length),1)
  // Operations save per shop and month, leaving other shops untouched.
  await p.evaluate(()=>dashboard());await p.waitForSelector('#opsLaunch');await p.locator('#opsLaunch').click();await p.waitForSelector('#ops')
  const complain=async shop=>{await p.selectOption('#opBranch',shop);await p.locator('[data-op=t7]').click();await p.getByRole('button',{name:'Log complaint'}).click();for(const [k,v] of Object.entries({ref:'T-'+shop,receipt:'R1',owner:'CS',note:'Late'}))await p.fill('#opsForm [name='+k+']',v);await p.locator('#opsForm button').click();await p.waitForFunction(s=>document.querySelector('#ops').innerText.includes('T-'+s),shop)}
  await complain('Mukono');await complain('Bukoto');await complain('Mukono').catch(()=>{});await p.evaluate(()=>modal.close())
  d=await db();const month=today.slice(0,7),parts=Object.keys(d).filter(k=>k.startsWith('retailIntelligence/')).sort();assert.deepEqual(parts,['retailIntelligence/Bukoto_'+month,'retailIntelligence/Mukono_'+month]);assert.equal(d[parts[1]].rev,1)
  await p.evaluate(()=>T.tidy());d=await db();assert.equal('Z' in d['inventory/Mukono'].lots,Date.parse('2026-01-05')>Date.now()-60*864e5)
  assert.deepEqual(says.filter(x=>x.startsWith('ERROR')),[])
  console.log('Live gaps passed: reload without internet, sync once, revoked access, petty cash, count approval, closed totals, per-shop operations, batch tidy')
 }
}catch(e){console.log(e);process.exitCode=1}finally{await browser.close()}
