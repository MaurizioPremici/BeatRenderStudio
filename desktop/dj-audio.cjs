'use strict';
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),{spawn}=require('node:child_process');
const D=require('../dj-core.js');
const SR=48000;
function wavHeader(bytes){
 if(!Number.isSafeInteger(bytes)||bytes<0||bytes>0xffffffff-36)throw Error('DJ audio exceeds WAV limit');
 const b=Buffer.alloc(44);b.write('RIFF',0);b.writeUInt32LE(bytes+36,4);b.write('WAVEfmt ',8);b.writeUInt32LE(16,16);b.writeUInt16LE(3,20);b.writeUInt16LE(2,22);b.writeUInt32LE(SR,24);b.writeUInt32LE(SR*8,28);b.writeUInt16LE(8,32);b.writeUInt16LE(32,34);b.write('data',36);b.writeUInt32LE(bytes,40);return b;
}
async function writeAll(f,b,pos){let n=0;while(n<b.length){const r=await f.write(b,n,b.length-n,pos+n);if(!r.bytesWritten)throw Error('DJ audio write failed');n+=r.bytesWritten}}
async function prepareDJAudio(opts,source,ffmpegPath,signal,notify=()=>{}){
 if(!Object.hasOwn(opts,'dj'))return null;
 const s=D.validate(opts.dj);if(D.neutral(s))return null;
 if(signal?.aborted)throw Error('Export canceled');
 const duration=Math.ceil((opts.end-opts.start)*opts.fps-1e-9)/opts.fps;
 if(!Number.isFinite(duration)||duration<=0||duration>7201)throw Error('Invalid DJ export duration');
 const dir=await fs.promises.mkdtemp(path.join(os.tmpdir(),'beatrender-dj-')),file=path.join(dir,'processed.wav');
 const cleanup=()=>fs.promises.rm(dir,{recursive:true,force:true}).catch(()=>{});
 let child,handle,finished=false;
 try{
  handle=await fs.promises.open(file,'wx');await writeAll(handle,wavHeader(0),0);
  const dsp=new D.DSP(SR);dsp.set(s);
  child=spawn(ffmpegPath,['-hide_banner','-loglevel','error','-ss',String(opts.start),'-i',source,'-t',String(duration),'-vn','-sn','-dn','-ac','2','-ar',String(SR),'-f','f32le','pipe:1'],{stdio:['ignore','pipe','pipe'],shell:false});
  let stderr='',failure=null,carry=Buffer.alloc(0),bytes=0,lastNotify=0;
  child.stderr.on('data',d=>stderr=(stderr+d.toString()).slice(-4000));child.on('error',e=>failure=e);
  const exit=new Promise(resolve=>child.on('close',resolve));
  const abort=()=>child?.kill('SIGTERM');signal?.addEventListener('abort',abort,{once:true});if(signal?.aborted)abort();
  try{
   for await(const incoming of child.stdout){
    if(signal?.aborted)throw Error('Export canceled');
    const buf=carry.length?Buffer.concat([carry,incoming]):incoming,aligned=buf.length-buf.length%8;carry=Buffer.from(buf.subarray(aligned));
    if(!aligned)continue;
    const count=aligned/8,l=new Float32Array(count),r=new Float32Array(count),a=new Float32Array(count),b=new Float32Array(count),out=Buffer.allocUnsafe(aligned);
    for(let i=0;i<count;i++){l[i]=buf.readFloatLE(i*8);r[i]=buf.readFloatLE(i*8+4)}
    dsp.process([l,r],[a,b]);
    for(let i=0;i<count;i++){out.writeFloatLE(a[i],i*8);out.writeFloatLE(b[i],i*8+4)}
    if(bytes+out.length>0xffffffff-36||bytes+out.length>Math.ceil(duration*SR+SR)*8)throw Error('DJ audio length exceeded');
    await writeAll(handle,out,44+bytes);bytes+=out.length;const now=Date.now();if(now-lastNotify>=250){lastNotify=now;notify({audioSeconds:bytes/8/SR,audioDuration:duration})}
   }
   const code=await exit;if(signal?.aborted)throw Error('Export canceled');if(code!==0||failure||carry.length||bytes===0)throw Error(failure?.message||stderr||'DJ audio decode failed');
   await writeAll(handle,wavHeader(bytes),0);await handle.close();handle=null;finished=true;notify({audioSeconds:bytes/8/SR,audioDuration:duration});return {file,cleanup,frames:bytes/8,sampleRate:SR};
  }finally{signal?.removeEventListener('abort',abort)}
 }finally{if(!finished){try{child?.kill('SIGTERM')}catch{}try{await handle?.close()}catch{}await cleanup()}}
}
module.exports={prepareDJAudio,wavHeader};
