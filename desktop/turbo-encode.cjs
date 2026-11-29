'use strict';
// Already-compressed AVC access units from WebCodecs. Never re-encode video.
const {spawn,execFile}=require('node:child_process');
const {promisify}=require('node:util');
const fs=require('node:fs'),path=require('node:path'),{randomUUID}=require('node:crypto');
const {validate,frameCount,ffmpegPath,audioFilters,progressParser}=require('./encode.cjs');
const exec=promisify(execFile),MAX_CHUNK=16*1024*1024;
const timestamp=(index,fps)=>Math.round(index*1e6/fps);
function ffprobePath(){const ff=ffmpegPath(),sibling=path.join(path.dirname(ff),'ffprobe');return path.isAbsolute(ff)&&fs.existsSync(sibling)?sibling:'ffprobe'}
async function available(signal){try{const [f]=await Promise.all([exec(ffmpegPath(),['-hide_banner','-bsfs'],{timeout:5000,maxBuffer:256*1024,signal}),exec(ffprobePath(),['-version'],{timeout:5000,maxBuffer:256*1024,signal})]);return /^setts\s*$/m.test(f.stdout)}catch(e){if(signal?.aborted)throw Error('Export canceled');return false}}
function nalTypes(data){const types=new Set();for(let i=0;i+3<data.length;i++){if(data[i]===0&&data[i+1]===0&&data[i+2]===1){types.add(data[i+3]&31);i+=3}}return types}
function validateChunk(data,index,ts,key,expected,fps){
 if(!(data instanceof Uint8Array)||data.byteLength<5||data.byteLength>MAX_CHUNK||!Number.isInteger(index)||index!==expected||ts!==timestamp(index,fps)||typeof key!=='boolean'||(index===0&&!key))throw Error('Invalid or out-of-order AVC chunk');
 const types=nalTypes(data);if(!types.has(1)&&!types.has(5))throw Error('AVC chunk has no coded picture');if(key&&(!types.has(5)||!types.has(7)||!types.has(8)))throw Error('AVC key chunk missing IDR/SPS/PPS');
}
function muxArgs(o,audio,out,audioStart=o.start){
 validate(o);if(o.codec!=='mp4'||!Number.isFinite(audioStart)||audioStart<0)throw Error('Turbo is MP4 only');
 const step=60000/o.fps,duration=(frameCount(o)/o.fps).toFixed(8);
 const a=['-hide_banner','-loglevel','error','-nostats','-stats_period','0.25','-progress','pipe:1','-y','-f','h264','-framerate',String(o.fps),'-i','pipe:0','-ss',String(audioStart),'-i',audio,'-map','0:v:0','-map','1:a:0','-c:v','copy','-bsf:v',`setts=pts=N*${step}:dts=N*${step}:duration=${step}:time_base=1/60000`,'-video_track_timescale','60000','-t',duration];
 const af=audioFilters(o);if(af)a.push('-af',af);if(o.clean)a.push('-map_metadata','-1','-map_metadata:s','-1','-map_chapters','-1');return [...a,'-c:a','aac','-b:a','192k','-ar','48000','-movflags','+faststart',out];
}
async function verifyMP4(file,o,signal){
 const {stdout}=await exec(ffprobePath(),['-v','error','-show_entries','stream=codec_type,codec_name,width,height,has_b_frames,avg_frame_rate,time_base,start_time,duration,nb_frames','-of','json',file],{timeout:15000,maxBuffer:256*1024,signal});
 const streams=JSON.parse(stdout).streams??[],v=streams.find(s=>s.codec_type==='video'),a=streams.find(s=>s.codec_type==='audio'),total=frameCount(o),[num,den]=String(v?.avg_frame_rate).split('/').map(Number),vs=Number(v?.start_time),vd=Number(v?.duration),as=Number(a?.start_time),ad=Number(a?.duration);
 if(v?.codec_name!=='h264'||v.width!==o.w||v.height!==o.h||v.has_b_frames!==0||Number(v.nb_frames)!==total||num/den!==o.fps||v.time_base!=='1/60000'||!Number.isFinite(vs)||Math.abs(vs)>1e-6||!Number.isFinite(vd)||Math.abs(vd-total/o.fps)>2e-6||a?.codec_name!=='aac'||!Number.isFinite(as)||Math.abs(as)>.025||!Number.isFinite(ad)||Math.abs(ad-total/o.fps)>.1)throw Error('Turbo output failed frame count, timing or stream verification; retry with Auto encoder');
 return {frames:total,fps:o.fps,duration:total/o.fps};
}
function openTurboEncoder(o,audio,out,audioStart=o.start,{onProgress=()=>{}}={}){
 validate(o);const temp=path.join(path.dirname(out),`.beatrender-${randomUUID()}.mp4`),total=frameCount(o),verifyAbort=new AbortController();
 const child=spawn(ffmpegPath(),muxArgs(o,audio,temp,audioStart),{stdio:['pipe','pipe','pipe'],shell:false});let stderr='',error=null,finished=false,cancelled=false,committed=false,writing=false,sent=0,stopping=null,finalizing=null;
 child.stderr.on('data',d=>stderr=(stderr+d.toString()).slice(-8000));child.stdout.on('data',progressParser(p=>{try{onProgress(p)}catch{}}));child.on('error',e=>error=e);child.stdin.on('error',e=>error=e);
 const exit=new Promise(resolve=>child.on('close',code=>{finished=true;resolve(code)}));const cleanup=()=>{try{fs.unlinkSync(temp)}catch{}};
 const failure=()=>Error(error?.message||stderr||'Turbo muxer stopped');
 async function stop(){if(committed)return;if(stopping)return stopping;cancelled=true;verifyAbort.abort();stopping=(async()=>{try{child.stdin.destroy();if(!finished){child.kill('SIGTERM');const timer=setTimeout(()=>{if(!finished)child.kill('SIGKILL')},1500);timer.unref?.();try{await exit}finally{clearTimeout(timer)}}}finally{cleanup()}})();return stopping}
 async function writeChunk(data,index,ts,key){
  if(finished||error||cancelled||finalizing)throw failure();if(writing||sent>=total)throw Error('Invalid pending AVC write');validateChunk(data,index,ts,key,sent,o.fps);writing=true;
  try{await new Promise((resolve,reject)=>child.stdin.write(Buffer.from(data.buffer,data.byteOffset,data.byteLength),e=>e?reject(e):resolve()));if(cancelled||error)throw failure();sent++;return {submittedFrames:sent}}finally{writing=false}
 }
 async function finish(){if(finalizing)return finalizing;finalizing=(async()=>{try{if(writing||sent!==total||cancelled)throw Error('Incomplete or canceled Turbo export');child.stdin.end();const code=await exit;if(code!==0||error||cancelled)throw Error(cancelled?'Export canceled':stderr||error?.message||`FFmpeg ${code}`);await verifyMP4(temp,o,verifyAbort.signal);if(cancelled)throw Error('Export canceled');fs.renameSync(temp,out);committed=true;return out}catch(e){await stop();throw e}})();return finalizing}
 return {writeChunk,finish,cancel:stop};
}
module.exports={available,openTurboEncoder,muxArgs,validateChunk,verifyMP4,timestamp,nalTypes,MAX_CHUNK};
