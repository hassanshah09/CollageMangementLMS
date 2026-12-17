/** Local only. One action per distinct virtual student per stage, 500 per demo school.
 * Bounded loopback HTTP, actual store methods, in-memory SQLite snapshots. No production client. */
import {createServer} from 'node:http';
import {DatabaseSync} from 'node:sqlite';
import {MarkItStore} from '../server/store';
import {performance} from 'node:perf_hooks';
const concurrency=Number(process.argv[2]||64);
if(!Number.isInteger(concurrency)||concurrency<1||concurrency>500)throw Error('Choose concurrency from 1 to 500');
const db=new DatabaseSync(':memory:');
db.exec('CREATE TABLE snapshots(id INTEGER PRIMARY KEY, data TEXT)');
const write=db.prepare('INSERT OR REPLACE INTO snapshots VALUES (?,?)');
const schools:ReturnType<typeof seed>[]=[];
function seed(id:number){
 const store=new MarkItStore({schoolId:'test'+id,persistence:{loadRaw:()=>null,saveRaw:data=>{write.run(id,data)}}});
 return {store,students:store.getUsers().filter(u=>u.role==='student').slice(0,500)};
}
let offset=0;const day=new Date(Date.now()+86400000).toISOString().slice(0,10);
const server=createServer((req,res)=>{
 try{
  const idx=Number(req.url!.slice(1));
  const {store,students}=schools[Math.floor(idx/500)];
  const u=students[idx%500];
  const task=(idx+offset)%100;
  const result=task<35?store.getDeviceNotifications('test'+idx,u.id):
    task<60?store.getWorkspaceForUser(u,undefined,undefined,{includeYearAnalytics:false}):
    task<75?store.getApprovedResultsForStudent(u):
    task<90?store.getStudentFeeLockStatus(u):
    task<99?store.getStudentLeaveQuota(u.id):
    store.submitStudentLeave(u,{type:'Family',reason:'Simulation only',fromDate:day,toDate:day});
  if(result===undefined||(result && 'error' in result))throw Error(JSON.stringify(result));
  res.end(JSON.stringify(result));
 }catch(err){res.writeHead(500).end(String(err))}
});
async function run(){
 await new Promise<void>(r=>server.listen(0,'127.0.0.1',2048,r));
 const address=server.address() as {port:number};

 for(const n of [500,1000,5000,10000,25000,50000]){
  while(schools.length<n/500)schools.push(seed(schools.length));
  const times:number[]=[];
  let errors=0;
  const start=performance.now();
  await Promise.all(Array.from({length:concurrency},async(_,slot)=>{
   if(concurrency>64)await new Promise(r=>setTimeout(r,Math.floor(slot/32)*25));
   for(let i=slot;i<n;i+=concurrency){
    const t=performance.now();
    try{
     const res=await fetch('http://127.0.0.1:'+address.port+'/'+((i+offset)%n),{redirect:'error',signal:AbortSignal.timeout(10000)});
     const body=await res.text();
     if(!res.ok)throw Error(body);
    }catch(e){if(!errors++)console.error(String((e as Error).cause||e).slice(0,120))}
    times.push(performance.now()-t);
   }
  }));
  const seconds=(performance.now()-start)/1000;
  times.sort((a,b)=>a-b);
  console.log(JSON.stringify({n,concurrency,errors,seconds:+seconds.toFixed(2),successPerSec:Math.round((n-errors)/seconds),p95ms:Math.ceil(times[Math.ceil(n*.95)-1]),rssMB:Math.round(process.memoryUsage().rss/1048576)}));
  if(errors>n*.05||process.memoryUsage().rss>1500*1048576)break;
  offset++;
 }
}
run().finally(()=>{server.close();db.close()});
