'use strict';
// Bounded in-memory operation registry; no new process, network service or scheduler.
const MCPJobCore=(()=>{
 const copy=x=>JSON.parse(JSON.stringify(x));
 const terminal=new Set(['done','partial','canceled','failed']);
 function create({id,now=()=>Date.now(),schedule=fn=>setTimeout(fn,0),maxRecords=24}={}){
  if(typeof id!=='function')throw Error('Job ID provider required');
  const records=new Map();let active=null;
  function view(j,detail=true){if(!j)return null;return copy({id:j.id,kind:j.kind,status:j.status,createdAt:j.createdAt,startedAt:j.startedAt,finishedAt:j.finishedAt,cancelRequested:j.cancelRequested,cancellable:j.status==='queued'||!!j.cancel&&['running','canceling'].includes(j.status),progress:j.progress,error:j.error,...(detail?{result:j.result}:{})})}
  function finish(j,status,result=null,error=null){j.status=status;j.result=result;j.error=error;j.finishedAt=now();j.cancel=null;if(active===j)active=null}
  function start(kind,work,{cancel=null}={}){
   if(active)throw Error('Another editor job is active: '+active.id);
   if(typeof work!=='function')throw Error('Invalid editor job');
   const j={id:id(),kind,status:'queued',createdAt:now(),startedAt:null,finishedAt:null,cancelRequested:false,cancel,progress:null,error:null,result:null};
   if(records.has(j.id))throw Error('Duplicate job ID');
   records.set(j.id,j);active=j;
   while(records.size>maxRecords)records.delete(records.keys().next().value);
   schedule(async()=>{
    if(active!==j||j.status!=='queued')return;
    j.status='running';j.startedAt=now();
    const ctx={progress:p=>{if(active===j)j.progress=copy(p)},cancelRequested:()=>j.cancelRequested};
    try{const r=await work(ctx);const status=r?.status??'done';if(!terminal.has(status))throw Error('Invalid operation result status');finish(j,status,r,status==='failed'?String(r?.error??'Operation failed').slice(0,2000):null)}
    catch(e){finish(j,'failed',null,String(e?.message??e).slice(0,2000))}
   });
   return view(j);
  }
  function lookup(jobId){const j=records.get(jobId);if(!j)throw Error('Unknown editor job ID');return j}
  async function cancel(jobId){
   const j=lookup(jobId);
   if(terminal.has(j.status))return view(j);
   if(j.status==='queued'){j.cancelRequested=true;finish(j,'canceled',{status:'canceled',reason:'Canceled before start'});return view(j)}
   if(j.cancelRequested)return view(j);
   if(typeof j.cancel!=='function')throw Error('This native operation cannot be canceled through MCP; dismiss its dialog if available');
   j.cancelRequested=true;j.status='canceling';
   try{await j.cancel()}catch(e){if(!terminal.has(j.status)){j.cancelRequested=false;j.status='running';throw Error('Cancellation request failed: '+e.message)}}
   return view(j);
  }
  return {start,cancel,get:id=>view(lookup(id)),list:()=>[...records.values()].reverse().map(j=>view(j,false)),active:()=>view(active,false)};
 }
 return {create};
})();
if(typeof module!=='undefined')module.exports=MCPJobCore;
