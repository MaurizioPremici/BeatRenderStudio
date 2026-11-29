'use strict';
// Select an actual end-to-end path only among candidates that passed pixel
// parity. Trials use the normal renderer/writer, real native MP4 encoder and
// temporary files. A transport is never selected merely because bytes are fewer.
const ExportPipeline=(()=>{
 const now=()=>performance.now(),cache=new Map();
 function sender(selection,ipc,{fetcher=globalThis.fetch,canceled=()=>false,onBatch=()=>{}}={}){
  let seq=0,frames=0;
  return async(bytes,count)=>{
   if(canceled())throw Error('Export canceled');
   const start=now();let result;
   if(selection.frameTransport==='stream'){
    if(typeof selection.streamURL!=='string'||!/^beatframes:\/\/stream\/[a-f0-9-]{36}$/.test(selection.streamURL))throw Error('Invalid local frame pipe');
    const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),30000);
    try{
     const response=await fetcher(selection.streamURL+'/'+seq+'/'+count,{method:'POST',body:bytes,credentials:'omit',cache:'no-store',signal:controller.signal});
     result=await response.json();if(!response.ok)throw Error(result?.error||'Frame pipe rejected');if(result.sequence!==seq)throw Error('Frame pipe acknowledgment mismatch');
    }finally{clearTimeout(timer)}
   }else result=await ipc(bytes,count);
   frames+=count;if(!result||result.submittedFrames!==frames)throw Error('Native frame count mismatch');
   seq++;onBatch({roundTripMs:now()-start,pipeWriteMs:Number(result.pipeWriteMs)||0,receiveMs:Number(result.receiveMs)||0});return result;
  }
 }
 function select(rows,{total,probeMs=0}={}){
  // Require two completed independent measurements before preferring a new
  // path. Invalid/incomplete trials are never silently counted as fast.
  const groups=new Map();
  for(const r of rows){if(!r.ok||!Number.isFinite(r.msPerFrame)||r.msPerFrame<=0)continue;const key=r.path+'/'+r.transport;const arr=groups.get(key)||[];arr.push(r);groups.set(key,arr)}
  const baseline=groups.get('sync-rgba/ipc');if(!baseline||baseline.length<2)return null;
  const encoder=baseline[0].encoder;if(!baseline.every(r=>r.encoder===encoder))return null;
  const candidates=[];
  for(const [key,all] of groups){if(all.length<2||!all.every(r=>r.encoder===encoder))continue;const mean=all.reduce((a,r)=>a+r.msPerFrame,0)/all.length;
   candidates.push({key,path:all[0].path,transport:all[0].transport,encoder,meanMsPerFrame:mean,rangeMs:[Math.min(...all.map(x=>x.msPerFrame)),Math.max(...all.map(x=>x.msPerFrame))]})}
  const base=candidates.find(x=>x.key==='sync-rgba/ipc');if(!base||candidates.length<2)return null;
  candidates.sort((a,b)=>a.meanMsPerFrame-b.meanMsPerFrame);
  const fastest=candidates.find(x=>x.key!==base.key&&x.meanMsPerFrame<=base.meanMsPerFrame*.97&&x.rangeMs[1]<=base.rangeMs[1]*1.03);
  // Prefer proven speed, not an arbitrary preference for new transports.
  // A small noisy win is not sufficient to change the stable baseline.
  const chosen=fastest??base;
  return {chosen,baseline:base,candidates,projectedSavingMs:Number.isFinite(total)?Math.max(0,(base.meanMsPerFrame-chosen.meanMsPerFrame)*total-probeMs):null}
 }
 function create({api,w,h,fps,mb,total,signature='',canceled=()=>false}){
  if(!api?.pipelineVersion||total<600)return null;
  const count=total>=1800?48:24,limit=Math.min(24000,Math.max(8000,total*3));
  async function benchmark(modes,render){
   const cacheKey=JSON.stringify([w,h,fps,mb,count,modes,signature]);const prior=signature&&cache.get(cacheKey);if(prior)return {...prior,reused:true,probeMs:0,originalProbeMs:prior.probeMs};
   const rows=[],begin=now(),candidates=modes.flatMap(path=>['ipc','stream'].map(transport=>({path,transport,pixelFormat:path.endsWith('rgb24')?'rgb24':'rgba'})));
   // Baseline first, then reverse the order on the second round. A global
   // budget stops additional trials (one native trial has a 30 s watchdog).
   for(let round=0;round<2;round++){
    for(const mode of round?candidates.slice().reverse():candidates){
     if(canceled())throw Error('Export canceled');
     if(now()-begin>limit)break;
     if(rows.some(r=>r.path===mode.path&&r.transport===mode.transport&&!r.ok))continue;
     let job=null,writer=null,done=false,batchMs=0,pipeMs=0,receiveMs=0;
     try{
      const started=now();job=await api.probeStart({w,h,fps,mb,count,pixelFormat:mode.pixelFormat,frameTransport:mode.transport});
      if(canceled())throw Error('Export canceled');
      if(!job?.id||job.frameTransport!==mode.transport)throw Error('Native trial transport mismatch');
      const bpp=mode.pixelFormat==='rgb24'?3:4,size=w*h*bpp,capacity=ExportCore.batchLimit(w,h,bpp);
      const send=sender(job,(bytes,n)=>api.probeFrames(job.id,bytes,n),{canceled,onBatch:x=>{batchMs+=x.roundTripMs;pipeMs+=x.pipeWriteMs;receiveMs+=x.receiveMs}});
      writer=ExportCore.createBatchWriter(size,capacity,send);
      const work=now();await render(mode.path,writer,count);
      if(await writer.finish()!==count)throw Error('Incomplete trial');
      const native=await api.probeFinish(job.id);done=true;
      if(native?.verification?.frames!==count||native.submittedFrames!==count)throw Error('Trial verification mismatch');
      const elapsed=now()-work;
      rows.push({...mode,round,count,ok:true,encoder:job.encoder,msPerFrame:elapsed/count,wallMs:now()-started,nativeMs:native.ms,pipeWriteMs:pipeMs,receiveMs,batchRoundTripMs:batchMs,verifiedFrames:count});
     }catch(e){rows.push({...mode,round,count,ok:false,error:String(e.message||e).slice(0,240)})}
     finally{
      if(job&&!done)await api.probeCancel().catch(()=>{});
      await writer?.wait();
     }
    }
   }
   const probeMs=now()-begin,result=select(rows,{total,probeMs});
   const measured={count,rounds:2,probeMs,rows,result,complete:candidates.every(c=>rows.filter(r=>r.ok&&r.path===c.path&&r.transport===c.transport).length===2)};
   // Cache only a completed comparison (explicitly rejected paths count as
   // examined) in this process and for identical sample parameters.
   const examined=candidates.every(c=>{const a=rows.filter(r=>r.path===c.path&&r.transport===c.transport);return a.some(r=>!r.ok)||a.length===2});
   if(result&&examined&&signature){if(cache.size>=4)cache.delete(cache.keys().next().value);cache.set(cacheKey,measured)}
   return measured;
  }
  return {benchmark};
 }
 return {sender,select,create};
})();
if(typeof module!=='undefined')module.exports=ExportPipeline;
