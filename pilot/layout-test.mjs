import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
import fs from 'node:fs'
const browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL||'chrome'})
try{
 for(const root of ['../','live/']){
  const page=await browser.newPage({serviceWorkers:'block'})
  await page.route('**/*',route=>{
   const file=new URL(route.request().url()).pathname.slice(1)||'index.html'
   return ['index.html','app.js','dashboard.css','logo.png','menu.webp'].includes(file)&&fs.existsSync(root+file)?route.fulfill({path:root+file}):route.abort()
  })
  await page.goto('https://shop.test/')
  assert.equal(await page.locator('#filters button').count(),5)
  await page.locator('#grid article').first().click()
  if(root==='live/'){
   assert.doesNotMatch(await page.locator('body').innerText(),/[ÂÃâ�]/)
   await page.locator('#checkout').click()
   await page.selectOption('#slot',{index:1})
   for(const link of ['sms','wa'])assert.match(decodeURIComponent(await page.locator('#'+link).getAttribute('href')),/Preferred pickup: .* EAT/)
   await page.click('#saveBasket')
   await page.evaluate(()=>document.querySelector('dialog').close())
   await page.reload()
   await page.click('#reorder')
   assert.match(await page.locator('#items').innerText(),/Griller Plate/)
   await page.click('#forget')
   assert.equal(await page.locator('#reorder').count(),0)
  }
  for(const enlarged of [false,true]){
   if(enlarged)await page.evaluate(()=>{
    const sizes=[...document.querySelectorAll('*')].map(el=>[el,parseFloat(getComputedStyle(el).fontSize)])
    for(const [el,size] of sizes)el.style.fontSize=size*2+'px'
    document.querySelector('#grid h3').textContent='VeryLongProductName'.repeat(5)
    document.querySelector('#filters button').textContent='ExtraLongCategory'.repeat(4)
   })
   for(const width of [240,280,320,360,375,393,412,480,600,768,830,831,1024,1120,1121,1366,1920]){
    await page.setViewportSize({width,height:800})
    if(process.env.LAYOUT_CAPTURE&&width===393&&!enlarged&&root==='live/')await page.screenshot({path:process.env.LAYOUT_CAPTURE})
    const issues=await page.evaluate(()=>{
     const bad=[]
     if(document.documentElement.scrollWidth>innerWidth)bad.push('page')
     for(const el of document.querySelectorAll('nav,nav button,#filters,#filters button,#grid article,#grid h3,#grid small,#grid .row,#grid button,#mobile,#basket,#basket button')){
      if(!el.clientWidth)continue
      if(el.scrollWidth>el.clientWidth+1||el.scrollHeight>el.clientHeight+1&&el.id!=='basket')bad.push([el.clientWidth,el.scrollWidth,el.clientHeight,el.scrollHeight,el.outerHTML.slice(0,65)])
     }
     return bad
    })
    assert.deepEqual(issues,[],root+' '+width+' enlarged='+enlarged+' '+issues.slice(0,3))
   }
  }
  await page.close()
  console.log(root+' passed')
 }
}finally{await browser.close()}

