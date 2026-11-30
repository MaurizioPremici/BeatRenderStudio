'use strict';
// Select an actual end-to-end path only among candidates that passed pixel
// parity. Trials use the normal renderer/writer, real native MP4 encoder and
// temporary files. A transport is never selected merely because bytes are fewer.
const ExportPipeline=(()=>{
 const now=()=>performance.now(),cache=new Map();
 function sender(selection,ipc,{fetcher=globalThis.fetch,canceled=()=>false,onBatch=()=>{},timeoutMs=30000}={}){
  let seq=0,frames=0;
  return async(bytes,count)=>{
   if(canceled())throw Error('Export canceled');
   const start=now();let result;
   if(selection.frameTransport==='stream'){
    if(typeof selection.streamURL!=='string'||!/^beatframes:\/\/stream\/[a-f0-9-]{36}$/.test(selection.streamURL))throw Error('Invalid local frame pipe');
    const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),timeoutMs);
    try{
     const response=await fetcher(selection.streamURL+'/'+seq+'/'+count,{method:'POST',body:bytes,credentials:'omit',cache:'no-store',signal:controller.signal});
     result=await response.json();if(!response.ok)throw Error(result?.error||'Frame pipe rejected');if(result.sequence!==seq)throw Error('Frame pipe acknowledgment mismatch');
    }finally{clearTimeout(timer)}
   }else result=await ipc(bytes,count);
   frames+=count;if(!result||result.submittedFrames!==frames)throw Error('Native frame count mismatch');
   seq++;onBatch({roundTripMs:now()-start,pipeWriteMs:Number(result.pipeWriteMs)||0,receiveMs:Number(result.receiveMs)||0});return result;
  }
 }
 function select(rows,{total,probeMs=0,baselineKey='sync-rgba/ipc'}={}){
  // Require two completed independent measurements before preferring a new
  // path. Invalid/incomplete trials are never silently counted as fast.
  const groups=new Map();
  for(const r of rows){if(!r.ok||!Number.isFinite(r.msPerFrame)||r.msPerFrame<=0)continue;const key=r.path+'/'+r.transport;const arr=groups.get(key)||[];arr.push(r);groups.set(key,arr)}
  const baseline=groups.get(baselineKey);if(!baseline||baseline.length<2)return null;
  const encoder=baseline[0].encoder;if(!baseline.every(r=>r.encoder===encoder))return null;
  const candidates=[];
  for(const [key,all] of groups){if(all.length<2||!all.every(r=>r.encoder===encoder))continue;const mean=all.reduce((a,r)=>a+r.msPerFrame,0)/all.length;
   candidates.push({key,path:all[0].path,transport:all[0].transport,encoder,meanMsPerFrame:mean,rangeMs:[Math.min(...all.map(x=>x.msPerFrame)),Math.max(...all.map(x=>x.msPerFrame))]})}
  const base=candidates.find(x=>x.key===baselineKey);if(!base||candidates.length<2)return null;
  candidates.sort((a,b)=>a.meanMsPerFrame-b.meanMsPerFrame);
  const gain=x=>Number.isFinite(total)?(base.meanMsPerFrame-x.rangeMs[1])*total-probeMs:null;
  const fastest=candidates.find(x=>x.key!==base.key&&x.meanMsPerFrame<=base.meanMsPerFrame*.97&&x.rangeMs[1]<=base.rangeMs[1]*1.03&&(gain(x)===null||gain(x)>0));
  // Prefer proven speed, not an arbitrary preference for new transports.
  // A small noisy win is not sufficient to change the stable baseline.
  const chosen=fastest??base;
  return {chosen,baseline:base,candidates,calibrationCostMs:probeMs,projectedSavingMs:Number.isFinite(total)?(base.meanMsPerFrame-chosen.meanMsPerFrame)*total-probeMs:null,conservativeSavingMs:gain(chosen)}
 }
 function create({api,w,h,fps,mb,total,signature='',canceled=()=>false}){
  // Short exports keep the existing GPU-only selection. Do not spend a
  // material fraction of the job starting encoders to optimize a few frames.
  if(!api?.pipelineVersion||total<1800)return null;
  const count=total>=3600?36:24,limit=Math.min(10000,Math.max(3500,total*1.3));
  let spent=0;
  async function benchmark(modes,render,{baselinePath=modes[0]}={}){
   if(!modes.includes(baselinePath))throw Error('Missing calibration baseline');
   const baselineKey=baselinePath+'/ipc',cacheKey=JSON.stringify([w,h,fps,mb,total,count,modes,baselineKey,signature]);
   const prior=signature&&cache.get(cacheKey);
   if(prior)return {...prior,reused:true,probeMs:0,originalProbeMs:prior.probeMs,result:select(prior.rows,{total,probeMs:0,baselineKey})};
   const rows=[],begin=now(),baseline={path:baselinePath,transport:'ipc',pixelFormat:baselinePath.endsWith('rgb24')?'rgb24':'rgba'};
   const alternatives=modes.flatMap(path=>['ipc','stream'].map(transport=>({path,transport,pixelFormat:path.endsWith('rgb24')?'rgb24':'rgba'}))).filter(m=>m.path+'/'+m.transport!==baselineKey);
   // Try alternate pixel format first: it can reduce the dominant traffic.
   // Then the same renderer's binary transport; other paths are optional.
   const priority=m=>m.transport==='ipc'&&m.path!=='sync-rgba'?0:m.transport==='stream'&&m.path===baselinePath?1:m.transport==='stream'&&m.path!=='sync-rgba'?2:3;
   alternatives.sort((x,y)=>priority(x)-priority(y));
   const candidates=[baseline,...alternatives];
   // Bracket the primary challenger with the existing preferred IPC path.
   // Measure remaining challengers in pairs so a budget stop never makes
   // a single fast measurement sufficient.
   const schedule=[{...baseline,round:0},...(alternatives.length?[{...alternatives[0],round:0}]:[]),{...baseline,round:1},...(alternatives.length?[{...alternatives[0],round:1}]:[]),...alternatives.slice(1).flatMap(m=>[{...m,round:0},{...m,round:1}])];
   try{
    for(const mode of schedule){
     if(canceled())throw Error('Export canceled');
     if(spent+now()-begin>=limit)break;
     if(rows.some(r=>r.path===mode.path&&r.transport===mode.transport&&!r.ok))continue;
     let job=null,writer=null,done=false,batchMs=0,pipeMs=0,receiveMs=0;
     try{
      const started=now();
      job=await api.probeStart({w,h,fps,mb,count,pixelFormat:mode.pixelFormat,frameTransport:mode.transport,timeoutMs:Math.max(1000,Math.min(8000,Math.ceil(limit-spent-(now()-begin))))});
      if(canceled())throw Error('Export canceled');
      if(!job?.id||job.frameTransport!==mode.transport)throw Error('Native trial transport mismatch');
      const bpp=mode.pixelFormat==='rgb24'?3:4,size=w*h*bpp,capacity=ExportCore.batchLimit(w,h,bpp);
      const send=sender(job,(bytes,n)=>api.probeFrames(job.id,bytes,n),{canceled,timeoutMs:8000,onBatch:x=>{batchMs+=x.roundTripMs;pipeMs+=x.pipeWriteMs;receiveMs+=x.receiveMs}});
      writer=ExportCore.createBatchWriter(size,capacity,send);
      const work=now();await render(mode.path,writer,count);
      if(await writer.finish()!==count)throw Error('Incomplete trial');
      const native=await api.probeFinish(job.id);done=true;
      if(native?.verification?.frames!==count||native.submittedFrames!==count)throw Error('Trial verification mismatch');
      const elapsed=now()-work;
      rows.push({...mode,count,ok:true,encoder:job.encoder,msPerFrame:elapsed/count,wallMs:now()-started,nativeMs:native.ms,pipeWriteMs:pipeMs,receiveMs,batchRoundTripMs:batchMs,verifiedFrames:count});
     }catch(e){rows.push({...mode,count,ok:false,error:String(e.message||e).slice(0,240)})}
     finally{
      if(job&&!done)await api.probeCancel().catch(()=>{});
      await writer?.wait();
     }
    }
   }finally{spent+=now()-begin}
   const probeMs=now()-begin,result=select(rows,{total,probeMs:spent,baselineKey});
   const measured={count,rounds:2,probeMs,totalCalibrationMs:spent,budgetMs:limit,baselineKey,rows,result,complete:candidates.every(c=>rows.filter(r=>r.ok&&r.path===c.path&&r.transport===c.transport).length===2)};
   // A partial comparison may still establish a safe winner against the
   // established path. Cache only measured pairs in this process, so repeated
   // exports do not repeatedly spend the same calibration budget. Negative
   // results are cached too; they keep the existing GPU choice.
   if(rows.length&&signature&&!canceled()){if(cache.size>=4)cache.delete(cache.keys().next().value);cache.set(cacheKey,measured)}
   return measured;
  }
  return {benchmark};
 }
 return {sender,select,create};
})();
if(typeof module!=='undefined')module.exports=ExportPipeline;
