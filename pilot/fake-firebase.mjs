// Test double for the Firebase modules: an in-browser store that survives a reload and fails when offline.
const load=()=>JSON.parse(localStorage.fakeDb||'{}',(k,v)=>v&&typeof v==='object'&&'$t' in v?stampOf(v.$t):v)
const stampOf=t=>({toDate:()=>new Date(t),toMillis:()=>t,toJSON:()=>({$t:t})})
const save=d=>{localStorage.fakeDb=JSON.stringify(d)}
const net=()=>{if(!navigator.onLine||window.serverDown)throw Object.assign(Error('offline'),{code:'unavailable'})}
const NOW={now:1}
const clean=v=>v===NOW?stampOf(Date.now()):v instanceof Date?stampOf(+v):Array.isArray(v)?v.map(clean):v&&typeof v==='object'&&!v.toJSON?Object.fromEntries(Object.entries(v).map(([k,x])=>[k,clean(x)])):v
const val=v=>v instanceof Date?+v:v?.toMillis?v.toMillis():v
const snap=(r,v)=>({id:r.id,ref:r,exists:()=>v!==undefined,data:()=>v})
export const initializeApp=()=>({}),getFirestore=()=>({}),serverTimestamp=()=>NOW
export const collection=(db,...p)=>({col:p.join('/')}),query=(c,...f)=>({...c,f:[...(c.f||[]),...f]})
export const where=(k,o,v)=>({k,o,v}),orderBy=(k,d)=>({by:k,d}),limit=n=>({n})
export const doc=(x,...p)=>{const path=x.col?[x.col,...(p.length?p:[crypto.randomUUID()])]:p;return {path:path.join('/'),id:path.at(-1).split('/').at(-1)}}
export async function getDoc(r){
 net();window.reads=(window.reads||0)+1
 if(r.path==='control/access'&&localStorage.fakeUser!=='owner')throw Object.assign(Error('no'),{code:'permission-denied'})
 return snap(r,load()[r.path])
}
export async function getDocs(q){
 net();const d=load();let out=Object.keys(d).filter(k=>k.startsWith(q.col+'/')&&!k.slice(q.col.length+1).includes('/')).map(k=>snap({path:k,id:k.split('/').at(-1)},d[k]))
 for(const f of q.f||[]){
  if(f.k)out=out.filter(x=>{const a=val(x.data()[f.k]),b=Array.isArray(f.v)?f.v:val(f.v);return f.o==='=='?a===b:f.o==='>='?a>=b:f.o==='<'?a<b:b.includes(a)})
  if(f.by)out.sort((a,b)=>(val(a.data()[f.by])-val(b.data()[f.by]))*(f.d==='desc'?-1:1))
  if(f.n)out=out.slice(0,f.n)
 }
 window.docsRead=(window.docsRead||0)+out.length
 return {docs:out,size:out.length}
}
export async function setDoc(r,v){net();const d=load();d[r.path]=clean(v);save(d)}
export async function updateDoc(r,v){net();const d=load();d[r.path]={...d[r.path],...clean(v)};save(d)}
export async function deleteDoc(r){net();const d=load();delete d[r.path];save(d)}
export async function runTransaction(db,fn){
 net();const w=[],out=await fn({get:getDoc,set:(r,v)=>w.push(()=>setDoc(r,v)),update:(r,v)=>w.push(()=>updateDoc(r,v)),delete:r=>w.push(()=>deleteDoc(r))})
 for(const x of w)await x()
 return out
}
export const browserPopupRedirectResolver={},browserLocalPersistence={}
export class GoogleAuthProvider{setCustomParameters(){}}
const auth={authStateReady:async()=>{}}
const user=()=>localStorage.fakeSigned?{uid:'u-'+localStorage.fakeUser,email:localStorage.fakeUser+'@example.invalid'}:null
export const initializeAuth=()=>{auth.currentUser=user();return auth}
export async function signInWithPopup(){net();localStorage.fakeSigned='1';auth.currentUser=user();return {user:auth.currentUser}}
export async function signOut(){delete localStorage.fakeSigned;auth.currentUser=null}
export const startAfter=d=>({after:d}),writeBatch=()=>{throw Error("Use emulator for batch tests")}
