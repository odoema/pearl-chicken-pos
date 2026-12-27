import assert from 'node:assert/strict'
import {blank,receive,deduct,transfer,details,seedInventory} from './inventory.mjs'
import fs from 'node:fs'
import vm from 'node:vm'
const src=fs.readFileSync('live/app.js','utf8')
const {shops,products}=vm.runInNewContext(src.slice(src.indexOf('const shops'),src.indexOf('const estimate'))+';({shops,products})')
const day='2026-12-24',a=blank(),b=blank()
for(const [code,d] of [['late',30],['old',22],['first',24]])receive(a,code,{code,sku:0,expiry:'2026-12-'+d},5)
assert.deepEqual(deduct(a,{0:7},day,products).cuts,{first:5,late:2})
assert.throws(()=>deduct(a,{0:1,1:1},day,products))
assert.equal(a.qty.late,3)
assert.throws(()=>transfer(a,b,'old',1,day))
assert.throws(()=>transfer(a,b,'late',4,day))
transfer(a,b,'late',2,day)
assert.equal(a.qty.late+b.qty.late,3)
assert.equal(b.lots.late.expiry,'2026-12-30')
assert.equal(details(a,0,day,'2026-12-27').expired,5)
assert.equal(details(a,0,day,'2026-12-27').low,true)
const data=vm.runInNewContext(fs.readFileSync('seed.cjs','utf8').split('if(process.argv')[0]+';data',{require:(await import('node:module')).createRequire(import.meta.url),console})
const date=i=>new Date(Date.UTC(2026,11,24-i)).toISOString().slice(0,10)
const stocks=seedInventory(data,products,date)
const rows=Object.values(stocks).flatMap(s=>Array.from(products,(_,i)=>details(s,i,date(0),date(-3))))
assert.equal(rows.length,414)
assert.ok(Object.values(stocks).every(s=>Object.values(s.lots).every(l=>products[l.sku][2]>0)),'unpriced packs hold no demo stock')
const x=Object.keys(a.lots).find(k=>a.qty[k]>0&&a.lots[k].expiry>=day),free=details(a,0,day,day).available
a.blocked={[x]:'someone'};assert.ok(details(a,0,day,day).available<free,'recall leaves stock');assert.throws(()=>transfer(a,b,x,1,day),/recall/)
console.log('Units, low, expiring, expired',rows.reduce((a,r)=>a+r.available,0),rows.filter(r=>r.low).length,rows.reduce((a,r)=>a+r.soon,0),rows.reduce((a,r)=>a+r.expired,0))
