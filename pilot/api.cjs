const lib='./node_modules/firebase-tools/lib/',auth=require(lib+'auth'),project=process.env.FIREBASE_PROJECT,options={project}
if(!project)throw Error('Set FIREBASE_PROJECT to your own Firebase project ID')
auth.setActiveAccount(options,auth.getGlobalDefaultAccount())
const client=(host,apiVersion)=>new (require(lib+'apiv2').Client)({urlPrefix:'https://'+host+'.googleapis.com',apiVersion})
const path='/projects/'+project
module.exports=fn=>require(lib+'requireAuth').requireAuth(options).then(()=>fn({client,path,project,enable:x=>require(lib+'ensureApiEnabled').ensure(project,x+'.googleapis.com','pearl')})).catch(e=>{console.log(e.message);process.exitCode=1})

