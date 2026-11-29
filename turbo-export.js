'use strict';
// Experimental canvas -> VideoFrame -> WebCodecs AVC path. No readPixels in
// this transport. Hardware is requested, not guaranteed by the Web API.
const TurboExport=(()=>{
 const MAX_CHUNK=16*1024*1024,stamp=(i,fps)=>Math.round(i*1e6/fps);
 function configs({w,h,fps,mb}){
  const fs=Math.ceil(w/16)*Math.ceil(h/16),rate=fs*fps,levels=[['28',8192,245760,20],['29',8192,245760,50],['2a',8704,522240,50],['32',22080,589824,135],['33',36864,983040,240],['34',36864,2073600,240]];
  const level=levels.find(([,max,mbps,br])=>fs<=max&&rate<=mbps&&mb<=br)?.[0];if(!level)return [];
  return ['42e0','4200','6400','4d00'].map(profile=>({codec:'avc1.'+profile+level,width:w,height:h,bitrate:Math.round(mb*1e6),framerate:fps,hardwareAcceleration:'prefer-hardware',latencyMode:'realtime',avc:{format:'annexb'}}));
 }
 function timed(p,ms,message){let timer;return Promise.race([p,new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error(message)),ms)})]).finally(()=>clearTimeout(timer))}
 function chunkData(chunk,index,fps){
  if(chunk.timestamp!==stamp(index,fps)||!Number.isInteger(chunk.byteLength)||chunk.byteLength<5||chunk.byteLength>MAX_CHUNK||!['key','delta'].includes(chunk.type)||(!index&&chunk.type!=='key'))throw Error('WebCodecs dropped, reordered or invalid frame');
  const data=new Uint8Array(chunk.byteLength);chunk.copyTo(data);const types=new Set();for(let i=0;i+3<data.length;i++)if(data[i]===0&&data[i+1]===0&&data[i+2]===1){types.add(data[i+3]&31);i+=3}
  if(!types.has(1)&&!types.has(5)||chunk.type==='key'&&(!types.has(5)||!types.has(7)||!types.has(8)))throw Error('WebCodecs did not return valid Annex B AVC');
  return data;
 }
 function createWriter(config,total,send,{Encoder=globalThis.VideoEncoder,Frame=globalThis.VideoFrame,queueLimit=12,stallMs=1200,flushMs=8000}={}){
  if(typeof Encoder!=='function'||typeof Frame!=='function'||!Number.isInteger(total)||total<1||!Number.isInteger(queueLimit)||queueLimit<2||queueLimit>24||typeof send!=='function')throw Error('Invalid Turbo writer');
  const fps=config.framerate;let submitted=0,received=0,sent=0,bytes=0,tail=Promise.resolve(),failure=null,closed=false,forceKey=false,waiter=null,encoder;
  function wake(){const w=waiter;waiter=null;w?.(true)}
  function fail(e){if(!failure)failure=e instanceof Error?e:Error(String(e));wake()}
  function check(){if(failure)throw failure;if(closed)throw Error('Turbo writer closed')}
  function close(){if(closed)return;closed=true;try{if(encoder&&encoder.state!=='closed')encoder.close()}catch{}wake()}
  function output(chunk){
   if(closed||failure)return;
   try{
    const index=received;if(index>=submitted)throw Error('Unexpected AVC output');const data=chunkData(chunk,index,fps),ts=chunk.timestamp,key=chunk.type==='key';received++;
    tail=tail.then(async()=>{if(closed||failure)return;await send(data,index,ts,key);sent++;bytes+=data.byteLength;wake()}).catch(fail);
   }catch(e){fail(e)}
  }
  try{encoder=new Encoder({output,error:fail});encoder.configure(config)}catch(e){close();throw e}
  function progress(){return new Promise(resolve=>{let timer;const done=changed=>{clearTimeout(timer);if(waiter===done)waiter=null;resolve(changed)};waiter=done;timer=setTimeout(()=>done(false),stallMs)})}
  async function drain(){check();await timed(encoder.flush(),flushMs,'WebCodecs flush timed out');await timed(tail,flushMs,'AVC transfer timed out');check();if(received!==submitted||sent!==submitted)throw Error('WebCodecs did not produce every submitted frame');forceKey=true}
  async function submit(canvas,index){
   check();if(index!==submitted||index>=total)throw Error('Invalid Turbo frame order');
   while(submitted-sent>=queueLimit){if(!await progress()){check();await drain()}check()}
   const frame=new Frame(canvas,{timestamp:stamp(index,fps),duration:stamp(index+1,fps)-stamp(index,fps)});submitted++;
   try{encoder.encode(frame,{keyFrame:forceKey||index%Math.max(1,Math.round(fps*2))===0});forceKey=false}catch(e){fail(e);throw failure}finally{frame.close()}
  }
  async function finish(){check();if(submitted!==total)throw Error('Incomplete Turbo frame submission');try{await drain();return sent}finally{close()}}
  function abort(){fail(Error('Turbo export canceled'));close()}
  return {submit,finish,abort,wait:()=>tail,stats:()=>({rendered:submitted,queued:received,acknowledged:sent,batches:sent,compressedBytes:bytes})};
 }
 function probeCanvas(w,h){const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;const gl=canvas.getContext('webgl',{alpha:false,preserveDrawingBuffer:true});if(!gl)throw Error('WebGL probe unavailable');return {canvas,draw:i=>{gl.clearColor(i/8,.3,1-i/8,1);gl.clear(gl.COLOR_BUFFER_BIT)},close:()=>{gl.getExtension('WEBGL_lose_context')?.loseContext();canvas.width=1;canvas.height=1}}}
 async function probe(o,{Encoder=globalThis.VideoEncoder,Frame=globalThis.VideoFrame,makeCanvas=probeCanvas,canceled=()=>false}={}){
  if(o.codec!=='mp4'||typeof Encoder?.isConfigSupported!=='function'||typeof Frame!=='function')return {ok:false,reason:'WebCodecs AVC unavailable'};
  let canvas,writer;
  try{
   for(const config of configs(o)){
    if(canceled())return {ok:false,reason:'Canceled'};
    const support=await timed(Encoder.isConfigSupported(config),1800,'WebCodecs capability check timed out');if(!support?.supported)continue;
    if(canceled())return {ok:false,reason:'Canceled'};
    canvas=makeCanvas(o.w,o.h);writer=createWriter(config,6,async()=>{}, {Encoder,Frame,flushMs:4000});
    for(let i=0;i<6;i++){if(canceled())return {ok:false,reason:'Canceled'};canvas.draw(i);await writer.submit(canvas.canvas,i)}
    const count=await writer.finish();if(count!==6)throw Error('Incomplete AVC probe');return {ok:true,config,probeBytes:writer.stats().compressedBytes};
   }
   return {ok:false,reason:'No supported WebCodecs AVC configuration'};
  }catch(e){return {ok:false,reason:String(e.message||e)}}finally{writer?.abort();canvas?.close()}
 }
 return {configs,stamp,chunkData,createWriter,probe};
})();
if(typeof module!=='undefined')module.exports=TurboExport;
