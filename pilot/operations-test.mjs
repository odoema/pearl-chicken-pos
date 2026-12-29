import fs from 'node:fs'
import vm from 'node:vm'
import {createRequire} from 'node:module'
import {buildSync} from 'esbuild'
import {chromium} from 'playwright-core'
const read=f=>fs.readFileSync(f,'utf8')
// Test-only in-memory demo. All requests are intercepted, including Firebase.
const data=vm.runInNewContext(read('seed.cjs').split('if(process.argv')[0]+';data',{require:createRequire(import.meta.url),console:{log(){}}})
let js=read('cloud.js').replaceAll('\r','').replace(/const ready=fetch[\s\S]*?const ref=/,"const ready=Promise.resolve();auth={currentUser:{uid:'local'}};admin=true;role=ownRole='owner';const ref=")
js+='\npos=true;cart=carts[1];shop=branch.value="Mukono";sample='+JSON.stringify(data)+';\n'+js.slice(js.indexOf(' stockDemo=seedInventory'),js.indexOf(' }\n disposeAnalytics();cart=carts[1]'))+'\nrender();window.testUI={openBooks,bookTabs,newEntry,barcodeDesk,devices,loyalty,corrections,compare(){state.branch="Mukono";state.other="Bukoto";paint()},report(tab){bookUI.tab=tab;renderBooks()}}'
const body=buildSync({stdin:{contents:js,resolveDir:process.cwd()},bundle:true,write:false}).outputFiles[0].text
const browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL||'chrome'})
try{
const p=await browser.newPage({serviceWorkers:'block',hasTouch:true})
await p.route('**/*',r=>{
 const f=new URL(r.request().url()).pathname.slice(1)||'index.html'
 return f==='cloud.js'?r.fulfill({body,contentType:'text/javascript'}):['index.html','app.js','dashboard.css','menu.webp','logo.png'].includes(f)?r.fulfill({path:'live/'+f}):r.abort()
})
const errors=[]
p.on('dialog',d=>{errors.push(d.message());d.dismiss()})
await p.goto('https://shop.test/')
p.on('pageerror',e=>errors.push(e.message))
const {default:assert}=await import('node:assert/strict')
p.setDefaultTimeout(6000)
p.removeAllListeners('dialog')
p.on('dialog',async d=>{if(d.type()==='confirm')await d.accept();else{errors.push(d.message());await d.dismiss()}})
await p.evaluate(()=>dashboard())
const click=label=>p.getByRole('button',{name:label,exact:true}).first().click()
await click('Retail operations')
await p.waitForSelector('#ops')
assert.equal(await p.title(),'Biyinzika Retail Intelligence')
const tab=i=>p.locator('[data-op=t'+i+']').click()
const text=()=>p.locator('#ops').innerText()
const submit=async (values={},fail=false)=>{
 for(const [k,v] of Object.entries(values)){
 const el=p.locator('#opsForm [name="'+k+'"]')
 if(await el.evaluate(e=>e.tagName==='SELECT'))await el.selectOption(v)
 else await el.fill(String(v))
 }
 await click('Save simulation')
 if(fail){assert.ok(await p.locator('#opsError').innerText());await p.keyboard.press('Escape')}
 else await p.waitForSelector('#opsForm',{state:'hidden'})
}
const names=await p.locator('#opBranch option').allTextContents()
assert.equal(names.length,18)
for(const n of names){
 await p.selectOption('#opBranch',n)
 assert.equal(await p.locator('.opRanks button').count(),18)
}
await p.selectOption('#opBranch','Mukono')
for(let i=0;i<11;i++){
 await tab(i)
 for(const width of [280,320,393,568,768,1024,1440]){
 await p.setViewportSize({width,height:780})
 const bad=await p.evaluate(()=>[...document.querySelectorAll('body,#ops,#ops .bookPaper,#ops button,#ops article,#ops .opLine,#ops strong')].filter(e=>e.scrollWidth>e.clientWidth+2||e.tagName==='BUTTON'&&e.scrollHeight>e.clientHeight+3).map(e=>e.outerHTML.slice(0,58)))
 assert.deepEqual(bad,[],i+' '+width+': '+bad)
 }
}
console.log('All 18 locations and 77 operations viewport checks passed')
await tab(1);await click('Set daily target');await submit({value:1234567});assert.match(await text(),/1,234,567/)
await click('Record deposit');await submit({ref:'TEST-BANK',value:240000});assert.match(await text(),/needs a second person/)
const act=async who=>{await click('Sales dashboard');await p.selectOption('#persona',who);await click('Retail operations');await tab(1)}
await act('finance');assert.equal(await p.getByRole('button',{name:'Record deposit'}).count(),0);await click('Verify against statement');await submit({evidence:'SLIP-01'});await act('owner')
await tab(2);await click('Request replenishment');await submit({qty:20});await click('Allocate');await submit();await click('Dispatch');await submit({lot:'DEMO-120',ref:'DN-001'});await click('Confirm delivery');await submit({proof:'POD-101'});assert.match(await text(),/On time and in full/)
await tab(3);await click('Log temperature');await submit({point:'Chiller 2',lot:'PC11-01A',reading:-11,limit:-18});await click('Document corrective action');await submit({note:'Checked by QA'})
await click('Compare weights');await submit({lot:'PC11-01A',issued:10,received:9.8,note:'Test scale'});assert.match(await text(),/2.00%/)
await tab(4);await click('Open recall');await submit({lot:'PC11-01A',note:'QA team'});await click('Record containment');await submit({proof:'QA-001'});await p.waitForFunction(()=>document.body.innerText.includes('QA-001'));await click('Release to sale');await submit({decision:'QA-002'});await p.waitForTimeout(100);assert.match(errors.pop(),/different person must release/);await p.evaluate(()=>modal.close());await act('finance');await tab(4);await click('Release to sale');await submit({decision:'QA-002'});await p.waitForFunction(()=>document.body.innerText.includes('QA-002'));await act('owner')
await tab(5);await click('Assign delivery');await submit({client:'Cafe',ref:'I-001',rider:'R10',expected:10000});await click('Record proof');await submit({proof:'POD001'});await click('Reconcile route');await submit({slip:'REF01'})
await tab(6);await click('New account');await submit({client:'C-TEST',limit:10000});await click('Record invoice');await submit({ref:'I-2',value:12000},true);await click('Record invoice');await submit({ref:'I-2',value:9900});await click('Apply payment');await submit({ref:'PMT-2'})
await tab(7);await click('Log complaint');await submit({ref:'T123',receipt:'R123',owner:'CS',note:'Test issue'});await click('Escalate');await submit({reason:'QA review'});await click('Resolve');await submit({solution:'Closed by QA'})
await tab(8);await click('Add location');await submit({b:'Demo Outpost',manager:'Owner',hours:'9 to 5'});assert.equal(await p.locator('#opBranch option').count(),19)
await click('Activate till Demo Outpost')
await p.waitForSelector('#opsLaunch');assert.equal(await p.locator('#scope option').count(),20)
await click('Retail operations');await tab(8);await click('Suspend till Demo Outpost')
await p.waitForSelector('#opsLaunch');await click('Retail operations');await tab(8)
assert.match(await text(),/POS suspended/)
await tab(9);await click('Book chicks or feed');await submit({client:'F001',qty:500});await click('Allocate batch');await submit({batch:'AG-99'});await click('Confirm collection');await submit({proof:'COL-1'})
await tab(10);await click('Map finance codes')
await p.locator('#opsForm input').evaluateAll(els=>els.forEach((e,i)=>e.value='AC'+i))
await submit()
for(const label of ['ready','already checked']){
 await click('Run local journal check')
 assert.match(await p.locator('#modal').innerText(),new RegExp('[1-9][0-9]* '+label))
 await p.evaluate(()=>document.getElementById('modal').close())
}
for(const name of ['Power BI sales','Power BI stock','BC journal staging','Operations history']){
 const [file]=await Promise.all([p.waitForEvent('download'),click(name)])
 const csv=fs.readFileSync(await file.path(),'utf8')
 assert.ok(csv.includes('DEMO')&&csv.length>300)
}
await click('Sales dashboard');await click('Retail operations');await tab(1);assert.match(await text(),/1,234,567/)
await tab(0);await click('Branch profit & loss');await p.waitForSelector('#bookTable');assert.match(await p.locator('.bookPaper').innerText(),/Income statement/)
await p.evaluate(()=>openTill('Mukono'));assert.equal(await p.locator('nav strong').innerText(),'Pearl Chicken');await p.evaluate(()=>clearBoard());assert.equal(await p.locator('#branch option').count(),18);assert.equal(await p.evaluate(()=>inDemo()),false);assert.deepEqual(errors,[])
console.log('Operations workflows and data exports passed')

}finally{await browser.close()}
