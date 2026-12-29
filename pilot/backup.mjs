// Whole-database backup for Google Cloud Shell. Uses the signed-in gcloud account; reads only, except "restore".
import {execFileSync} from 'node:child_process'
import {writeFileSync,readFileSync} from 'node:fs'
import {gzipSync,gunzipSync} from 'node:zlib'
import {homedir} from 'node:os'
const [mode,file,target]=process.argv.slice(2),local=process.env.FIRESTORE_EMULATOR_HOST
const project=mode==='restore'?target:process.env.PROJECT||'pearl-chicken-odoema'
if(!['save','check','restore'].includes(mode)||(mode!=='save'&&!file)||(mode==='restore'&&!target)){console.error('Use: backup.mjs save | check FILE | restore FILE PROJECT');process.exit(1)}
const token=mode==='check'?'':local?'owner':execFileSync('gcloud',['auth','print-access-token']).toString().trim()
const root='projects/'+project+'/databases/(default)/documents',base=(local?'http://'+local:'https://firestore.googleapis.com')+'/v1/'
const call=async(path,body)=>{
 for(let i=0;;i++){
  const r=await fetch(base+path,{method:body?'POST':'GET',headers:{authorization:'Bearer '+token,'x-goog-user-project':project,'content-type':'application/json'},body:body&&JSON.stringify(body)})
  if(r.ok)return r.json()
  if(i===4||r.status<429)throw Error(r.status+' '+(await r.text()).slice(0,300))
  await new Promise(x=>setTimeout(x,1000*2**i))
 }
}
async function collections(parent){
 const ids=[];let pageToken
 do{const r=await call(parent+':listCollectionIds',{pageSize:200,pageToken});ids.push(...r.collectionIds||[]);pageToken=r.nextPageToken}while(pageToken)
 return ids
}
const enc=p=>p.split('/').map(encodeURIComponent).join('/').replaceAll('%28default%29','(default)')
// Shops hold their own records. Include each sale's proof records in recovery tests.
const NESTED=new Set(['branches','sales'])
async function walk(parent,out){
 for(const id of await collections(enc(parent))){
  let page=''
  do{
   // showMissing finds records stored under a parent that has no document of its own, such as branches.
   const r=await call(enc(parent)+'/'+encodeURIComponent(id)+'?pageSize=300&showMissing=true'+(page?'&pageToken='+encodeURIComponent(page):''))
   for(const d of r.documents||[]){
    if(d.createTime)out.push({path:d.name.slice(root.length+1),fields:d.fields||{}})
    if(NESTED.has(id))await walk(d.name,out)
   }
   page=r.nextPageToken
  }while(page)
 }
 return out
}
const count=docs=>{const n={};for(const d of docs){const k=d.path.split('/').filter((_,i)=>i%2===0).join('/');n[k]=(n[k]||0)+1}return n}
if(mode==='save'){
 const docs=await walk(root,[]),name=homedir()+'/pearl-backup-'+new Date().toISOString().slice(0,16).replace(/[-:]/g,'').replace('T','-')+'.json.gz'
 if(!docs.length)throw Error('Nothing was read. No backup written.')
 writeFileSync(name,gzipSync(JSON.stringify({project,taken:new Date().toISOString(),docs})),{mode:0o600})
 console.log('SAVED',name,docs.length,'records');console.log(count(JSON.parse(gunzipSync(readFileSync(name))).docs))
}else{
 const b=JSON.parse(gunzipSync(readFileSync(file)))
 console.log(b.project,b.taken,b.docs.length,'records');console.log(count(b.docs))
 if(mode==='restore'){
  if((await collections(root)).length)throw Error(project+' already has data. Restore only into an empty project.')
  for(let i=0;i<b.docs.length;i+=200)await call(root+':commit',{writes:b.docs.slice(i,i+200).map(d=>({update:{name:root+'/'+d.path,fields:d.fields},currentDocument:{exists:false}}))})
  console.log('RESTORED into',project)
 }
}
