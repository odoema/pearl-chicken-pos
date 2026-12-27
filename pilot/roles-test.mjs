// Drives roles, approvals, prices and pickups in demo mode. No network or live data.
import fs from 'node:fs'
import vm from 'node:vm'
import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
import {buildSync} from 'esbuild'
import {chromium} from 'playwright-core'
const read=f=>fs.readFileSync(f,'utf8')
const data=vm.runInNewContext(read('seed.cjs').split('if(process.argv')[0]+';data',{require:createRequire(import.meta.url),console:{log(){}}})
let js=read('cloud.js').replaceAll('\r','').replace(/const ready=fetch[\s\S]*?const ref=/,"const ready=Promise.resolve();auth={currentUser:{uid:'local'}};admin=true;role=ownRole='owner';const ref=")
js+='\npos=true;cart=carts[1];shop=branch.value="Mukono";sample='+JSON.stringify(data)+';\n'+js.slice(js.indexOf(' stockDemo=seedInventory'),js.indexOf(' }\n disposeAnalytics();cart=carts[1]'))+'\nrender();window.quit=()=>{auth=null;leave()};window.peek=()=>({stock:roll(rowsOf(stockDemo,["Mukono"]),"available"),sales:sample.Mukono.sales.length,shift:here()?.s,rev:priceRev,credits:simEvents.filter(x=>x.type==="Credit note").length,closed,orders:sample.Mukono.orders})'
const body=buildSync({stdin:{contents:js,resolveDir:process.cwd()},bundle:true,write:false}).outputFiles[0].text
const browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL||'chrome'})
try{
 const p=await browser.newPage({serviceWorkers:'block'}),alerts=[]
 p.on('dialog',d=>{alerts.push(d.message());d.accept()});p.on('pageerror',e=>alerts.push(e.message))
 await p.route('**/*',r=>{const f=new URL(r.request().url()).pathname.slice(1)||'index.html'
  return f==='cloud.js'?r.fulfill({body,contentType:'text/javascript'}):fs.existsSync('live/'+f)?r.fulfill({path:'live/'+f}):r.abort()})
 await p.goto('https://shop.test/')
 const peek=()=>p.evaluate(()=>peek())
 const text=s=>p.locator(s).innerText(),as=async who=>{await p.evaluate(()=>{modal.close();return dashboard()});await p.selectOption('#persona',who)}
 const last=()=>alerts.at(-1)||''
 // Pickup: only a paid sale can hand it over.
 await p.locator('#desk').click();await p.fill('#drawerCash','0');await p.locator('#toggleTill').click()
 const start=await peek()
 await p.evaluate(()=>queueView())
 const options=await p.locator('.status').first().locator('option').allTextContents()
 assert.equal(options.includes('Collected'),false)
 await p.locator('.handover').first().click()
 const pick=start.orders.find(o=>['Received','Preparing','Ready'].includes(o.status))
 assert.match(await text('#locationText'),/hands over when paid/)
 await p.locator('.qty button').first().click()
 if(await p.locator('#cashDesk').count()){await p.locator('[data-cash]').first().click();await p.locator('#sellCash').click();await p.waitForTimeout(150);assert.match(last(),/worth less than pickup/)}
 await p.evaluate(()=>queueView());await p.locator('.handover').first().click()
 await p.locator('[data-cash]').first().click();await p.locator('#sellCash').click();await p.waitForSelector('#lastSlip')
 let now=await peek(),done=now.orders.find(o=>o.id===pick.id)
 assert.equal(done.status,'Collected');assert.ok(done.sale);assert.equal(now.sales,start.sales+1);assert.equal(now.shift.cash,pick.total)
 // Refund: the person who asks cannot approve.
 const receipt=done.sale
 await p.evaluate(()=>registerView());await p.locator('#refundDesk').click();await p.fill('#why','Damaged seal');await p.fill('#refundId',receipt);await p.locator('#refundSale').click();await p.waitForTimeout(100)
 assert.equal((await peek()).credits,now.credits,'asking must not post')
 await as('owner');assert.match(await text('#approvals'),/1/);await p.locator('#approvals').click();assert.equal(await p.locator('[data-yes]').isDisabled(),true)
 await as('manager');await p.locator('#approvals').click();assert.equal(await p.locator('[data-yes]').isDisabled(),true)
 await as('finance');await p.locator('#approvals').click();await p.locator('[data-yes]').click();await p.waitForTimeout(150)
 assert.equal((await peek()).credits,now.credits+1);assert.match(await text('#modal'),/Approved/)
 // Finance has no till, prices or stock changes. Managers have no ledger entries.
 await p.evaluate(()=>modal.close());assert.equal(await p.locator('#toTill').count(),0);assert.equal(await p.locator('#priceList').count(),0)
 await p.locator('#books').click();await p.waitForSelector('#bookTable');assert.equal(await p.locator('#postBook').count(),1);assert.equal(await p.locator('#buy').count(),0)
 // Closing a period is one person. Reopening needs two.
 await p.locator('[data-report="Period locks"]').click();await p.fill('#reason','Week closed');await p.locator('#changePeriod').click();await p.waitForTimeout(200)
 const cut=(await peek()).closed;assert.ok(cut)
 await p.fill('#closeDate','');await p.fill('#reason','Late supplier bill');await p.locator('#changePeriod').click();await p.waitForTimeout(200)
 assert.equal((await peek()).closed,cut);await as('finance');await p.locator('#approvals').click();assert.equal(await p.locator('[data-yes]').isDisabled(),true)
 await as('owner');await p.locator('#approvals').click();await p.locator('[data-yes]').click();await p.waitForTimeout(150);assert.equal((await peek()).closed,'')
 await as('manager');await p.locator('#books').click();await p.waitForSelector('#bookTable');assert.equal(await p.locator('#postBook').count(),0);assert.equal(await p.locator('#buy').count(),1)
 // Prices: a manager publishes, tills and the ledger follow, leaving demo restores the list.
 await as('manager');await p.locator('#priceList').click();await p.locator('.priceRows input').first().fill('15000');await p.fill('#priceWhy','January review');await p.getByRole('button',{name:'Review changes'}).click();await p.waitForTimeout(150)
 assert.equal((await peek()).rev,1);assert.match(await text('#modal'),/January review/)
 assert.match(await p.evaluate(()=>document.querySelector('#grid').textContent),/UGX 15,000/);assert.doesNotMatch(await p.evaluate(()=>document.querySelector('#grid').textContent),/Estimated/)
 await as('owner');await p.evaluate(()=>{openTill('Mukono');change(0,1)});assert.match(await text('#sum'),/15,000/)
 await p.locator('[data-cash]').first().click();await p.locator('#sellCash').click();await p.waitForSelector('#lastSlip')
 await p.evaluate(()=>dashboard());await p.locator('#books').click();await p.waitForSelector('#bookTable');assert.match(await text('.bookPaper'),/Balance sheet difference UGX 0/)
 await p.evaluate(()=>quit());assert.match(await p.evaluate(()=>products[0][2]+''),/14300/)
 const odd=alerts.filter(x=>!/^DEMO · |worth less|Replace the current|Clear basket|includes estimated prices/.test(x));assert.deepEqual(odd,[])
 console.log('Roles passed: paid handover, two-person refunds and reopening, role limits, published prices, balanced ledger')
}finally{await browser.close()}
