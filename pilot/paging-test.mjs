import fs from 'node:fs'
import assert from 'node:assert/strict'
const src=fs.readFileSync('cloud.js','utf8')
const body=src.slice(src.indexOf('const receiptPages='),src.indexOf('let simEvents=[]'))
const branches=Array.from({length:18},(_,i)=>'Branch '+i)
let reads=0
const db=Object.fromEntries(branches.map(b=>[b,Array.from({length:1201},(_,i)=>({id:b+'-'+i,data:()=>({paidAt:Math.floor(i/4)})}))]))
const mocks={auth:{currentUser:{}},db,collection:(db,_,b)=>db[b],query:(rows,...clauses)=>({rows,clauses}),where:(_,op,min)=>({min}),startAfter:after=>({after}),orderBy:()=>({}),limit:n=>({n}),getDocs:async({rows,clauses})=>{
 const {min,after,n}=Object.assign({},...clauses)
 const first=after?rows.indexOf(after)+1:min!=null?rows.findIndex(x=>x.data().paidAt>=min):0
 const docs=first<0?[]:rows.slice(first,first+n)
 reads+=docs.length
 return {docs,size:docs.length}
}}
const fetchPage=new Function(...Object.keys(mocks),body+';return fetchReceipts')(...Object.values(mocks))
async function check(n){
 const views=await Promise.all(branches.map(b=>fetchPage(b,null)))
 for(const {docs} of views)assert.equal(new Set(docs.map(x=>x.id)).size,n)
}
await check(1201)
assert.equal(reads,1201*18)
for(const b of branches)db[b].push({id:b+'-late',data:()=>({paidAt:300})})
reads=0
await check(1202)
assert.equal(reads,36)
console.log('PASS 21,618 simulated receipts across 18 sites plus 18 same-time arrivals. Refresh read 36 records.')
