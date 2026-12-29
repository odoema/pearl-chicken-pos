import fs from 'node:fs'
import assert from 'node:assert/strict'
import {buildSync} from 'esbuild'
import * as sdk from 'firebase/firestore/lite'
import {createRequire} from 'node:module'
const {JSDOM}=createRequire(import.meta.url)(process.env.PEARL_UI)
export async function exercise({a,names,read,stock,src,app,receiveLot,port,projectId,approveCredit}){
 assert.equal(projectId,'demo-pearl-tests');assert.equal(port,8093)
 const b=names[0]
 await receiveLot(b,'ui-batch',0,20)
 const dom=new JSDOM(fs.readFileSync('live/index.html','utf8'),{url:'https://example.invalid/'})
 try{
 const w=dom.window,$=id=>w.document.getElementById(id),alerts=[]
 w.alert=msg=>alerts.push(msg);w.confirm=()=>true;w.scrollTo=()=>{}
 w.HTMLDialogElement.prototype.showModal=function(){this.open=true}
 w.HTMLDialogElement.prototype.close=function(){this.open=false}
 w.localStorage.shop=b
 w.sdk=sdk;w.testDb=a.db
 const cloud=src.replace(/import .* from 'firebase\/app'/,'').replace(/import .* from 'firebase\/auth'/,'').replace(/import (.*) from 'firebase\/firestore\/lite'/g,'const $1=window.sdk').replace(/let auth,db,admin=false[\s\S]*?const ref=/,"let auth={currentUser:{uid:'owner'}},db=window.testDb,admin=true,role='owner',ownRole='owner';const ready=Promise.resolve();const ref=")
 const js=buildSync({stdin:{contents:cloud+";window.testDesk=async(r,b)=>{role=r;admin=false;await taskBoard(b)};window.testPage=fetchReceipts", resolveDir:process.cwd()},bundle:true,write:false,minify:true}).outputFiles[0].text
 new Function('window','with(window){(function(){'+app+';\n'+js+'\npos=true;cart=carts[1];render()}).call(window)}')(w)
 const press=async id=>{await $(id).onclick();assert.deepEqual(alerts,[],id+' · '+alerts.join(', '))}
 await press('desk');$('drawerCash').value='20000';await press('toggleTill')
 const scan=async()=>{$('scanBox').value='PC001';await w.scanProduct();assert.deepEqual(alerts,[])}
 const pay=async()=>{await scan();await press('checkout');$('received').value='15000';$('received').oninput();assert.match($('change').textContent,/700/);await press('finish')}
 Object.defineProperty(w.navigator,'onLine',{configurable:true,value:false})
 await pay();assert.match($('modal').textContent,/PROVISIONAL/)
 assert.equal((await stock(b)).qty['ui-batch'],20)
 $('modal').close()
 Object.defineProperty(w.navigator,'onLine',{value:true})
 await w.reloadTill();await w.reloadTill()
 assert.equal((await stock(b)).qty['ui-batch'],19)
 assert.match($('desk').textContent,/1 sale/)
 await pay();assert.match($('modal').textContent,/Print receipt/)
 const receiptId=(await read(a.reg.current(b,a.uid))).last
 $('modal').close()
 await press('desk');await press('refundDesk');$('why').value='Test refund';$('refundId').value=receiptId;await press('refundSale')
 assert.equal(await read(a.ref('financeControl','paid-'+receiptId)),undefined)
 await w.approvalDesk();assert.equal($('modal').querySelector('[data-yes]').disabled,true)
 await approveCredit(receiptId)
 assert.equal((await read(a.ref('financeControl','paid-'+receiptId))).value,14300)
 $('modal').close();await press('desk');$('drawerCash').value='48600';await press('toggleTill')
 assert.equal(await read(a.reg.current(b,a.uid)),undefined)
 $('modal').close()
 await press('desk');$('drawerCash').value='0';await press('toggleTill')
 for(const method of ['MTN MoMo','Airtel Money']){
  await scan();await press('checkout');$('method').value=method;await $('method').onchange()
  $('checkedPay').checked=true;$('payRef').value='pay99001'
  $('member').value='CARD-99001';await press('finish')
  assert.match($('modal').textContent,/PAY99001/)
  $('modal').close()
 }
 assert.equal((await read(a.ref('members','CARD-99001'))).points,2)
 await press('desk');$('drawerCash').value='0';await press('toggleTill')
 await w.dashboard()
 await press('opsLaunch')
 $('ops').querySelector('[data-op=t1]').click()
 const opButton=label=>[...$('ops').querySelectorAll('button')].find(x=>x.textContent===label).click()
 opButton('Set daily target')
 $('opsForm').elements.namedItem('value').value='2345000'
 $('opsForm').requestSubmit()
 for(let i=0;i<100&&$('board').inert;i++)await new Promise(resolve=>setTimeout(resolve,40))
 assert.deepEqual(alerts,[])
 const record=await read(a.ref('retailIntelligence','Mukono_'+new Date(Date.now()+10800000).toISOString().slice(0,7)))
 assert.equal(JSON.parse(record.payload)[0].value,2345000)
 await w.dashboard();await press('opsLaunch')
 $('ops').querySelector('[data-op=t1]').click()
 assert.match($('ops').textContent,/2,345,000/)
 await w.dashboard(true)
 await $('brief').onclick()
 assert.equal(alerts.pop(),'Overview published.')
 assert.equal((await read(a.ref('briefings','current'))).rows.length,18)
 await press('shipment')
 assert.match($('board').textContent,/Shipment confirmations/)
 for(const r of ['supervisor','dispatch','rider','quality','director','auditor']){
  await w.testDesk(r,b)
  assert.match($('board').textContent,r==='director'?/Total sales/:r==='auditor'?/Inspect snapshot/:/17 accepted/)
 }
 const first=await w.testPage(b,null),second=await w.testPage(b,null)
 assert.ok(first.docs.length>0)
 assert.equal(first.docs.length,second.docs.length)
 console.log('PASS UI briefing, six workspaces and repeat accounting refresh')
 console.log('PASS UI operation persisted across reopening')
 console.log('PASS UI mobile reference verification and two stamps')
 console.log('PASS UI open, scan, offline cash, reconnect twice, online receipt, refund, shift close')
 }finally{dom.window.close()}
}
