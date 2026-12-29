import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {setTimeout as delay} from 'node:timers/promises'
import {createServer} from 'node:net'
const check=createServer().listen(8093,'127.0.0.1')
await once(check,'listening')
await new Promise(resolve=>check.close(resolve))
const java=spawn(process.env.JAVA_EXE||'java',['-jar',process.env.FIRESTORE_JAR,'--host','127.0.0.1','--port','8093','--project_id','demo-pearl-tests','--rules','firestore.rules'],{windowsHide:true,stdio:['ignore','pipe','inherit']})
try{
 let ready=false
 java.stdout.on('data',buf=>{if(buf.toString().includes('Dev App Server is now running'))ready=true})
 for(let i=0;i<160&&!ready&&java.exitCode===null;i++)await delay(250)
 if(!ready)throw Error('Local emulator failed to start')
 await import(process.env.SUITE||'./emulator-test.mjs')
 if(!process.env.SUITE){
  const {execFileSync}=await import('node:child_process'),{mkdtempSync,readdirSync,rmSync}=await import('node:fs')
  const dir=mkdtempSync('./pearl-backup-'),go=(p,...a)=>execFileSync('node',['backup.mjs',...a],{env:{...process.env,HOME:dir,USERPROFILE:dir,PROJECT:p,FIRESTORE_EMULATOR_HOST:'127.0.0.1:8093'}}).toString()
  const first=go('demo-pearl-tests','save'),file=dir+'/'+readdirSync(dir)[0]
  go('','restore',file,'demo-pearl-restored');rmSync(file)
  const tail=t=>t.slice(t.indexOf('{'))
  if(tail(go('demo-pearl-restored','save'))!==tail(first))throw Error('Backup did not restore every record')
  rmSync(dir,{recursive:true})
  console.log('PASS backup and restore '+first.match(/(\d+) records/)[0])
 }
}catch(e){console.log(('FAIL '+e.stack+'\ncode '+e.code).split('\n').filter(l=>!l.includes('node_modules')).slice(0,9).join('\nFAIL '));process.exitCode=1}finally{java.kill()}

