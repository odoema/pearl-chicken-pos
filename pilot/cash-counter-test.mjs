// Drives the cash counter in demo mode. No network or live data.
import fs from 'node:fs'
import vm from 'node:vm'
import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
import {buildSync} from 'esbuild'
import {chromium} from 'playwright-core'
const read=f=>fs.readFileSync(f,'utf8')
const data=vm.runInNewContext(read('seed.cjs').split('if(process.argv')[0]+';data',{require:createRequire(import.meta.url),console:{log(){}}})
let js=read('cloud.js').replaceAll('\r','').replace(/const ready=fetch[\s\S]*?const ref=/,"const ready=Promise.resolve();auth={currentUser:{uid:'local'}};admin=true;role=ownRole='owner';const ref=")
js+='\npos=true;cart=carts[1];shop=branch.value="Mukono";sample='+JSON.stringify(data)+';\n'+js.slice(js.indexOf(' stockDemo=seedInventory'),js.indexOf(' }\n disposeAnalytics();cart=carts[1]'))+'\nrender();window.peek=()=>({stock:roll(rowsOf(stockDemo,["Mukono"]),"available"),sales:sample.Mukono.sales.length,shift:here()?.s})'
const body=buildSync({stdin:{contents:js,resolveDir:process.cwd()},bundle:true,write:false}).outputFiles[0].text
const browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL||'chrome'})
try{
 const p=await browser.newPage({serviceWorkers:'block'}),alerts=[]
 p.on('dialog',d=>{alerts.push(d.message());d.accept()});p.on('pageerror',e=>alerts.push(e.message))
 await p.route('**/*',r=>{const f=new URL(r.request().url()).pathname.slice(1)||'index.html'
  return f==='cloud.js'?r.fulfill({body,contentType:'text/javascript'}):fs.existsSync('live/'+f)?r.fulfill({path:'live/'+f}):r.abort()})
 await p.goto('https://shop.test/')
 const peek=()=>p.evaluate(()=>peek())
 assert.equal(await p.locator('#cashDesk').count(),0,'no selling without a shift')
 await p.locator('#desk').click();await p.fill('#drawerCash','10000');await p.locator('#toggleTill').click()
 const before=await peek()
 await p.fill('#scanBox','PC001');await p.keyboard.press('Enter');await p.fill('#scanBox','PC001');await p.keyboard.press('Enter')
 assert.equal(await p.locator('#sellCash').isDisabled(),true)
 await p.fill('#cashIn','28000');assert.match(await p.locator('#cashDesk').innerText(),/Still to pay\s+UGX 600/)
 assert.equal(await p.locator('#sellCash').isDisabled(),true)
 await p.keyboard.press('Enter');assert.equal((await peek()).sales,before.sales,'short cash never sells')
 await p.fill('#cashIn','30000');assert.match(await p.locator('#cashChange').innerText(),/1,400/)
 await p.keyboard.press('Enter');await p.waitForSelector('#lastSlip')
 let now=await peek()
 assert.deepEqual([now.sales-before.sales,before.stock-now.stock,now.shift.cash,now.shift.count],[1,2,28600,1])
 assert.match(await p.locator('#cashDesk').innerText(),/1,400/)
 await p.locator('#lastSlip').click();assert.match(await p.locator('#modal').innerText(),/2 × Griller Plate[\s\S]*Change UGX 1,400/)
 await p.evaluate(()=>modal.close())
 // Exact cash, double submission, and a new total clearing the old cash figure.
 await p.locator('#grid article').nth(1).click();assert.equal(await p.locator('#lastSlip').count(),0)
 await p.locator('[data-cash]').first().click();assert.match(await p.locator('#cashChange').innerText(),/UGX 0/)
 await p.locator('#grid article').nth(1).click();assert.equal(await p.inputValue('#cashIn'),'')
 await p.locator('[data-cash]').first().click()
 await p.evaluate(()=>{const f=$('cashDesk');f.requestSubmit();f.requestSubmit()});await p.waitForSelector('#lastSlip')
 now=await peek();assert.deepEqual([now.shift.count,now.shift.cash],[2,50600])
 // Out of stock blocks the sale before money is recorded.
 await p.evaluate(()=>change(9,99));await p.locator('[data-cash]').first().click();await p.locator('#sellCash').click();await p.waitForTimeout(200)
 assert.match(alerts.join(),/requested/);assert.equal((await peek()).shift.count,2)
 assert.equal(alerts.length,1,alerts.join())
 await p.evaluate(()=>{cart=carts[1]={};change(0,1)});
 for(const m of ['MTN MoMo','Airtel Money','Card']){await p.locator('[data-pay="'+m+'"]').click();assert.equal(await p.inputValue('#method'),m);await p.evaluate(()=>modal.close())}
 // Till and dashboard are always one tap apart.
 await p.locator('#view').click();await p.waitForSelector('#opsLaunch');assert.equal(await p.locator('#view').innerText(),'Point of sale')
 await p.locator('#view').click();assert.equal(await p.locator('#cashDesk').isVisible(),true);assert.equal(await p.locator('#view').innerText(),'Dashboard')
 // Public orders reach the branch by SMS, call or mobile money.
 await p.evaluate(()=>{pos=false;cart=carts[0]={0:1};render();$('checkout').onclick()})
 const order=await p.locator('#modal').innerText();for(const w of ['Open SMS','Call +256788234792','MTN MoMo / Airtel Money','Copy request'])assert.ok(order.includes(w),w)
 assert.match(await p.locator('#modal a').first().getAttribute('href'),/^sms:\+256788234792\?body=Pickup%20request/)
 console.log('Cash counter passed: short cash, change, exact, double tap, stock check, shift totals, receipt, mobile money, view switch, SMS orders')
}finally{await browser.close()}
