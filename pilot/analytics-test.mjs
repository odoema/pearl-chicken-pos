import {calculate,journal,sum,eat,nextDate} from './analytics.mjs'
import {seedInventory,details} from './inventory.mjs'
import fs from 'node:fs'
import vm from 'node:vm'
import {createRequire} from 'node:module'
import assert from 'node:assert/strict'
const {data,products}=vm.runInNewContext(fs.readFileSync('seed.cjs','utf8').split('if(process.argv')[0]+';({data,products})',{require:createRequire(import.meta.url),console})
const date=i=>nextDate('2026-12-24',-i)
const inv=seedInventory(data,products,date),stock={}
for(const [b,v] of Object.entries(data)){
 stock[b]=products.map((p,i)=>({i,...details(inv[b],i,date(0),date(-3))}))
 for(const r of v.sales)r.paidAt={toDate:()=>new Date(date(r.day)+'T12:00:00+03:00')}
}
const calc=f=>calculate(data,stock,products,{from:date(6),to:date(0),base:date(6),today:date(0),minimum:0,...f})
const rows=calc({}).rows
assert.equal(rows.length,5262);assert.equal(sum(rows),183626800)
assert.equal(sum(calc({day:date(0)}).rows),30680200)
assert.equal(eat(new Date('2026-12-23T21:00:00Z')),'2026-12-24')
const test=calc({branch:'Ntinda',other:'Mukono',method:'Cash',from:date(4),to:date(2)})
const independent=rows.filter(r=>['Ntinda','Mukono'].includes(r.shop)&&r.day<=4&&r.day>=2&&r.method==='Cash')
assert.deepEqual(test.rows.map(r=>r.id).sort(),independent.map(r=>r.id).sort())
assert.equal(sum(test.byBranch.Ntinda)+sum(test.byBranch.Mukono),sum(independent))
assert.equal(calc({product:'0'}).rows.length,rows.filter(r=>r.items.some(c=>c.includes('Griller Plate'))).length)
assert.equal(calc({from:'2021-01-01',to:'2021-01-02'}).rows.length,0)
assert.equal(calc({stock:'low'}).names.reduce((a,b)=>a+calc({stock:'low'}).stocks(b).length,0),50)
const entries=journal(rows)
assert.equal(entries.length,rows.length*2)
for(const idx of [4,5])assert.equal(entries.reduce((a,e)=>a+e[idx],0),sum(rows))
console.log('Passed. Comparison cash receipts and UGX:',test.rows.length,sum(test.rows))

