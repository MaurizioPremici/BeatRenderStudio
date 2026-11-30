'use strict';
// A short, private real MP4 benchmark uses the actual encoder/FFmpeg settings.
// Never touches user media or the selected output; one bounded trial at a time.
const fs=require('node:fs/promises'),os=require('node:os'),path=require('node:path');
const {randomUUID}=require('node:crypto'),{performance}=require('node:perf_hooks');
const E=require('./encode.cjs');
function silence(seconds){
 const samples=Math.ceil(seconds*48000),b=Buffer.alloc(44+samples*2);
 b.write('RIFF');b.writeUInt32LE(b.length-8,4);b.write('WAVEfmt ',8);b.writeUInt32LE(16,16);b.writeUInt16LE(1,20);b.writeUInt16LE(1,22);b.writeUInt32LE(48000,24);b.writeUInt32LE(96000,28);b.writeUInt16LE(2,32);b.writeUInt16LE(16,34);b.write('data',36);b.writeUInt32LE(samples*2,40);return b
}
function createPipelineProbe(pipe,{select=E.selectEncoder,openEncoder=E.openEncoder}={}){
 let active=null;
 const current=id=>{if(!active||active.id!==id||active.controller.signal.aborted)throw Error('No active export trial');return active};
 async function cleanup(t){if(t.clean)return t.clean;t.clean=(async()=>{clearTimeout(t.timer);t.endpoint?.close();try{await t.encoder?.cancel()}finally{if(t.dir)await fs.rm(t.dir,{recursive:true,force:true});if(active===t)active=null}})();return t.clean}
 async function start(raw){
  if(active)throw Error('Export trial already running');
  if(!raw||!['ipc','stream'].includes(raw.frameTransport)||!['rgba','rgb24'].includes(raw.pixelFormat)||!Number.isInteger(raw.count)||raw.count<12||raw.count>72)throw Error('Invalid export trial');
  const o=E.validate({w:raw.w,h:raw.h,fps:raw.fps,mb:raw.mb,codec:'mp4',start:0,end:raw.count/raw.fps,pixelFormat:raw.pixelFormat,encoderMode:'auto'});
  if(E.frameCount(o)!==raw.count)throw Error('Invalid trial frame count');
  const t={id:randomUUID(),controller:new AbortController(),dir:null,encoder:null,endpoint:null,clean:null,timer:null};active=t;
  try{
   const timeout=Number.isFinite(raw.timeoutMs)?Math.max(1000,Math.min(30000,Math.round(raw.timeoutMs))):30000;
   t.timer=setTimeout(()=>{if(active===t)void cancel().catch(console.error)},timeout);t.timer.unref?.();
   const selected=await select(o,{signal:t.controller.signal});current(t.id);
   t.dir=await fs.mkdtemp(path.join(os.tmpdir(),'beatrender-probe-'));current(t.id);
   const music=path.join(t.dir,'probe.wav'),out=path.join(t.dir,'probe.mp4');await fs.writeFile(music,silence(o.end+.15));current(t.id);
   t.encoder=openEncoder(o,music,out,0,{encoder:selected.encoder});
   t.transport=raw.frameTransport;t.started=performance.now();
   if(t.transport==='stream')t.endpoint=pipe.open({write:(bytes,count)=>t.encoder.writeBatch(bytes,count),frameBytes:E.frameBytes(o),maxBatch:E.batchLimit(o),total:raw.count});
   return {id:t.id,frameTransport:t.transport,encoder:selected.encoder,streamURL:t.endpoint?.url??null};
  }catch(e){if(t.clean){try{await t.clean}finally{if(t.dir)await fs.rm(t.dir,{recursive:true,force:true}).catch(()=>{})}}else await cleanup(t);throw e}
 }
 async function frames(id,bytes,count){const t=current(id);if(t.transport!=='ipc'||!t.encoder)throw Error('Trial uses another frame transport');return t.encoder.writeBatch(bytes,count)}
 async function finish(id){
  const t=current(id);try{const file=await t.encoder.finish();current(id);const stats=t.encoder.stats();if(!stats.verification)throw Error('Trial file not verified');return {ms:performance.now()-t.started,...stats}}finally{await cleanup(t)}
 }
 async function cancel(){const t=active;if(!t)return;t.controller.abort();await cleanup(t)}
 return {start,frames,finish,cancel,active:()=>!!active};
}
module.exports={createPipelineProbe,silence};
