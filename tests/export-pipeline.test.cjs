'use strict';
const assert=require('node:assert/strict'),P=require('../export-pipeline');globalThis.ExportCore=require('../export-core');
let n=0;const eq=(a,b)=>{assert.deepStrictEqual(a,b);n++};
const row=(path,transport,ms,encoder='h264_videotoolbox',ok=true)=>({path,transport,msPerFrame:ms,encoder,ok});
const base=[row('sync-rgba','ipc',15),row('sync-rgba','ipc',15.2)];
eq(P.select(base),null);
const fast=[...base,row('pbo-rgba','ipc',11),row('pbo-rgba','ipc',12),row('pbo-rgb24','stream',9),row('pbo-rgb24','stream',9.4)];
eq(P.select(fast,{total:6615}).chosen.key,'pbo-rgb24/stream');
eq(P.select(fast,{total:6615,baselineKey:'pbo-rgba/ipc'}).baseline.key,'pbo-rgba/ipc');
eq(P.select(fast,{total:6615,baselineKey:'pbo-rgba/ipc',probeMs:90000}).chosen.key,'pbo-rgba/ipc');
eq(P.select(fast,{total:6615,baselineKey:'pbo-rgba/ipc'}).chosen.key,'pbo-rgb24/stream');
eq(P.select(fast,{baselineKey:'missing/ipc'}),null);
eq(P.select([...base,row('pbo-rgb24','ipc',1)]),null);
eq(P.select([...base,row('pbo-rgb24','ipc',1,'libx264'),row('pbo-rgb24','ipc',1,'libx264')]),null);
eq(P.select([...base,row('pbo-rgb24','ipc',1,'h264_videotoolbox',false),row('pbo-rgb24','ipc',1,'h264_videotoolbox',false)]),null);
eq(P.select([...base,row('pbo-rgba','ipc',14.9),row('pbo-rgba','ipc',15)]).chosen.key,'sync-rgba/ipc');
eq(P.select([...base,row('pbo-rgba','ipc',1),row('pbo-rgba','ipc',20)]).chosen.key,'sync-rgba/ipc');
eq(P.select([...base,row('pbo-rgba','ipc',1),row('pbo-rgba','ipc',20),row('pbo-rgb24','ipc',12),row('pbo-rgb24','ipc',12.1)]).chosen.key,'pbo-rgb24/ipc');
eq(P.create({api:{pipelineVersion:1},total:1799}),null);
eq(P.create({api:{},total:7000}),null);
(async()=>{
 let sent=0,seen=[],metrics=[];
 const ipc=P.sender({frameTransport:'ipc'},async(bytes,count)=>{sent+=count;return {submittedFrames:sent,pipeWriteMs:1}},{onBatch:x=>metrics.push(x)});
 eq((await ipc(new Uint8Array(8),2)).submittedFrames,2);eq((await ipc(new Uint8Array(4),1)).submittedFrames,3);eq(metrics.length,2);
 const url='beatframes://stream/aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee';
 let f=0;const stream=P.sender({frameTransport:'stream',streamURL:url},null,{fetcher:async(u,o)=>{const a=u.split('/').slice(-2).map(Number);seen.push([a,o.body.byteLength]);f+=a[1];return {ok:true,json:async()=>({sequence:a[0],submittedFrames:f,receiveMs:.2,pipeWriteMs:1})}}});
 eq((await stream(new Uint8Array(12),3)).submittedFrames,3);eq((await stream(new Uint8Array(4),1)).submittedFrames,4);eq(seen,[[[0,3],12],[[1,1],4]]);
 await assert.rejects(P.sender({frameTransport:'stream',streamURL:'https://remote.test'},null)(new Uint8Array(1),1));n++;
 await assert.rejects(P.sender({frameTransport:'ipc'},async()=>({submittedFrames:2}))(new Uint8Array(1),1));n++;
 await assert.rejects(P.sender({frameTransport:'stream',streamURL:url},null,{fetcher:async()=>({ok:true,json:async()=>({sequence:7,submittedFrames:1})})})(new Uint8Array(1),1));n++;
 await assert.rejects(P.sender({frameTransport:'ipc'},async()=>({submittedFrames:1}),{canceled:()=>true})(new Uint8Array(1),1));n++;
 // Run the real benchmark orchestration against a deterministic fake native
 // encoder and frame transport. No GPU or Electron behavior is inferred.
 let trial=null,starts=0,finishes=0,cancels=0;const oldFetch=globalThis.fetch;
 const write=async(bytes,count)=>{if(!trial)throw Error('No trial');const bpp=trial.opts.pixelFormat==='rgb24'?3:4;eq(bytes.byteLength,trial.opts.w*trial.opts.h*bpp*count);trial.sent+=count;return {submittedFrames:trial.sent,pipeWriteMs:1}};
 const api={pipelineVersion:1,async probeStart(opts){if(trial)throw Error('Overlap');starts++;trial={id:String(starts),opts,sent:0};return {id:trial.id,encoder:'fixture',frameTransport:opts.frameTransport,streamURL:url}},async probeFrames(id,bytes,count){eq(id,trial.id);return write(bytes,count)},async probeFinish(id){eq(id,trial.id);eq(trial.sent,trial.opts.count);const frames=trial.sent;trial=null;finishes++;return {ms:1,submittedFrames:frames,verification:{frames}}},async probeCancel(){trial=null;cancels++}};
 globalThis.fetch=async(u,o)=>{const [sequence,count]=u.split('/').slice(-2).map(Number),r=await write(o.body,count);return {ok:true,json:async()=>({...r,sequence,receiveMs:.2})}};
 try{
  const benchmark=P.create({api,w:4,h:4,fps:30,mb:8,total:2400,signature:'fixture'});
  const render=async(path,writer,count)=>{for(let i=0;i<count;i++){writer.pixels().fill(i);const pending=writer.commit();if(pending)await pending}};
  const measured=await benchmark.benchmark(['sync-rgba','pbo-rgb24'],render);eq(measured.rows.length,8);eq(measured.complete,true);eq(starts,8);eq(finishes,8);eq(cancels,0);eq(measured.rows.every(r=>r.ok&&r.verifiedFrames===24),true);
  const cached=await benchmark.benchmark(['sync-rgba','pbo-rgb24'],render);eq(cached.reused,true);eq(cached.probeMs,0);eq(starts,8);
 }finally{globalThis.fetch=oldFetch}
 console.log(n+' export pipeline selection / sender / orchestration checks passed (simulated native bridge)');
})().catch(e=>{console.error(e);process.exitCode=1});
