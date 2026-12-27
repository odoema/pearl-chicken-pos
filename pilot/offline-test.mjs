// The real service worker: open a till, stop the server, reload, and keep selling.
import fs from 'node:fs'
import http from 'node:http'
import assert from 'node:assert/strict'
import {buildSync} from 'esbuild'
import {chromium} from 'playwright-core'
const body=buildSync({stdin:{contents:fs.readFileSync('cloud.js','utf8')+'\nwindow.T={active:()=>here(),jobs:()=>jobs()}',resolveDir:process.cwd()},bundle:true,write:false,alias:Object.fromEntries(['firebase/app','firebase/auth','firebase/firestore/lite'].map(x=>[x,'./fake-firebase.mjs']))}).outputFiles[0].text
const types={html:'text/html',js:'text/javascript',css:'text/css',png:'image/png',webp:'image/webp',webmanifest:'application/manifest+json'}
const server=http.createServer((q,r)=>{
 const f=new URL(q.url,'http://x').pathname.slice(1)||'index.html'
 if(f==='__/firebase/init.json')return r.end('{"projectId":"x"}')
 if(!fs.existsSync('live/'+f)){r.statusCode=404;return r.end()}
 r.setHeader('content-type',types[f.split('.').at(-1)]||'text/plain');r.setHeader('cache-control','no-cache');r.end(f==='cloud.js'?body:fs.readFileSync('live/'+f))
})
await new Promise(x=>server.listen(0,'127.0.0.1',x))
const url='http://127.0.0.1:'+server.address().port+'/',browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL||'chrome'})
try{
 const context=await browser.newContext(),p=await context.newPage(),says=[]
 p.setDefaultTimeout(8000);p.on('dialog',d=>{says.push(d.message());d.accept()});p.on('pageerror',e=>says.push('ERROR '+e.message))
 await p.addInitScript(()=>{if(!localStorage.fakeDb){const later=new Date(Date.now()+5*864e5).toISOString().slice(0,10);localStorage.fakeUser='till';localStorage.fakeDb=JSON.stringify({'staff/till@example.invalid':{branch:'Mukono',role:'cashier'},'inventory/Mukono':{lots:{A:{sku:0,code:'A1',cost:9000,tax:'Exempt',expiry:later,expires:Date.parse(later)}},qty:{A:20},limits:{},log:[]}})}})
 await p.goto(url);await p.evaluate(()=>navigator.serviceWorker.ready)
 assert.ok(await p.evaluate(()=>!!navigator.serviceWorker.controller||new Promise(r=>navigator.serviceWorker.oncontrollerchange=()=>r(true))))
 await p.locator('#mode').click();await p.waitForFunction(()=>pos)
 await p.locator('#desk').click();await p.fill('#drawerCash','20000');await p.locator('#toggleTill').click();await p.waitForFunction(()=>T.active()?.snapshot)
 await new Promise(x=>{server.close(x);server.closeAllConnections()});await context.setOffline(true)
 await p.reload();await p.waitForFunction(()=>pos)
 assert.match(await p.locator('#desk').innerText(),/Shift/);assert.equal(await p.locator('#grid article').count(),19)
 await p.evaluate(()=>change(0,1));await p.locator('[data-cash]').first().click();await p.locator('#sellCash').click();await p.waitForFunction(()=>T.jobs().length===1)
 assert.deepEqual(says.filter(x=>x.startsWith('ERROR')),[])
 console.log('Offline reload with the real service worker passed')
}catch(e){console.log(e);process.exitCode=1}finally{await browser.close();server.close()}
