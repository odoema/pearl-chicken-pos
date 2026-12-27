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
const issues=new Map()
let count=0
async function check(name,action){
 await p.evaluate(()=>document.querySelector('dialog').close())
 await p.evaluate(action)
 for(const [width,height,scale] of [[240,540,1],[320,568,1],[393,850,1],[568,320,1],[768,1024,1],[900,650,1],[1024,768,1],[1440,900,1],[320,640,2],[393,820,2],[820,600,2],[1280,780,2]]){
  await p.setViewportSize({width,height})
  const bad=await p.evaluate(scale=>{
   const root=document.querySelector('dialog[open]')||document.body
   if(!root.querySelector('h1,h2,h3,button'))throw Error('empty screen')
   const els=[root,...root.querySelectorAll('*')].filter(e=>e.clientWidth&&e.closest('table')===null)
   const original=els.map(e=>e.style.fontSize)
   if(scale>1){
    const sizes=els.map(e=>parseFloat(getComputedStyle(e).fontSize))
    els.forEach((e,i)=>e.style.fontSize=sizes[i]*scale+'px')
   }
   const result=[]
   for(const cell of root.querySelectorAll('td:not(:first-child),th')){
    if(getComputedStyle(cell).whiteSpace!=='nowrap')result.push('split table cells')
   }
   const search=root.querySelector('#invFind')
   if(search&&search.clientWidth<Math.min(165,innerWidth*.64))result.push('short inventory prompt')
   for(const e of els){
    if(e.matches('input,select,svg,figure'))continue
    // Long reports and charts must scroll within their panel, never the page.
    if(e.matches('.timeline,.tableWrap,.bookTabs,.opTabs,article:has(> .heatLine)')&&getComputedStyle(e).overflowX==='auto'&&e.clientWidth<=innerWidth)continue
    const x=e.scrollWidth-e.clientWidth,y=e.scrollHeight-e.clientHeight
    if(x>1||y>3&&e.matches('button,.ring,.ringText,.columns,.kpi,article'))result.push(e.textContent.slice(0,22)+' '+x+' '+getComputedStyle(e).overflowX+' '+(e.id||e.className||e.tagName)+':'+(x>1?'width':'height'))
   }
   if(scale>1)els.forEach((e,i)=>e.style.fontSize=original[i])
   return [...new Set(result)]
  },scale)
  count++
  for(const b of bad)if(!issues.has(b))issues.set(b,[name,width,scale])
 }
 if(process.env.SCREEN_DIR&&['Dashboard','Compare','Inventory','Trial balance','Till','Cash'].includes(name)){
  await p.setViewportSize({width:393,height:820})
  await p.screenshot({path:process.env.SCREEN_DIR+'/'+name+'.png',fullPage:!await p.locator('dialog[open]').count()})
 }
 console.log(name,issues.size)
}
await check('Pickup review',async()=>{pos=false;change(0,1);await $('checkout').onclick();pos=true;render()})
await check('Till',()=>change(0,1))
await check('Basket',()=>document.querySelector('#basket').classList.add('open'))
await check('Register',()=>registerView())
await p.evaluate(async()=>{$('drawerCash').value=10000;await $('toggleTill').onclick()})
await check('Open shift',()=>registerView())
for(const method of ['Cash','MTN MoMo','Airtel Money','Card'])await check(method,'(async()=>{await $("checkout").onclick();$("method").value='+JSON.stringify(method)+';$("method").dispatchEvent(new Event("change"))})()')
await check('Close report',()=>report())
for(const fn of ['barcodeDesk','devices','loyalty','corrections'])await check(fn,'testUI.'+fn+'()')
await check('Pickups',()=>queueView())
await check('Inventory',()=>inventory('Mukono'))
await check('Stock form',()=>stockEdit('Mukono',0))
for(const action of ['limit','transfer','remove'])await check(action,'(async()=>{await stockEdit("Mukono",0);$("action").value="'+action+'";if(!$("action").value)throw Error("missing action");$("action").onchange()})()')
await check('Dashboard',()=>dashboard())
await check('Compare',()=>testUI.compare())
await check('Journal',()=>$('docs').click())
await check('Receipt',()=>{$('docs').click();$('results').querySelector('button').click()})
await check('Accounting',()=>testUI.openBooks())
for(const tab of await p.evaluate(()=>testUI.bookTabs))await check(tab,'testUI.report('+JSON.stringify(tab)+')')
await check('Entry',()=>testUI.newEntry())
for(const kind of ['Supplier payment','Settlement','Credit note','Reconcile','Journal','Opening'])await check(kind,'testUI.newEntry();$("kind").value='+JSON.stringify(kind)+';$("kind").onchange()')
console.log(count,Object.fromEntries(issues))
if(errors.length)throw Error(errors.join('; '))
if(issues.size)process.exitCode=1
}finally{await browser.close()}
