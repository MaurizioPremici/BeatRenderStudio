'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),{execFileSync}=require('node:child_process');
const E=require('../desktop/encode.cjs'),T=require('../desktop/turbo-encode.cjs');
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'br-turbo-test-')),f=n=>path.join(dir,n),ff=args=>execFileSync(E.ffmpegPath(),['-hide_banner','-loglevel','error','-y',...args],{maxBuffer:24e6});
let n=0;const eq=(a,b)=>{assert.deepEqual(a,b);n++},ok=x=>{assert.ok(x);n++};
function probe(file,args){return JSON.parse(execFileSync('ffprobe',['-v','error',...args,'-of','json',file],{maxBuffer:2e6}))}
(async()=>{try{
 ok(await T.available());ff(['-f','lavfi','-i','sine=frequency=110:sample_rate=48000:duration=2','-metadata','title=Private source title','-c:a','pcm_s16le',f('source.wav')]);
 for(const fps of [30,60]){
  const o={w:1080,h:1080,fps,start:.25,end:.65,mb:4,codec:'mp4',clean:true},count=E.frameCount(o),raw=f('fixture-'+fps+'.h264'),out=f('turbo-'+fps+'.mp4');
  ff(['-f','lavfi','-i',`testsrc2=s=${o.w}x${o.h}:r=${fps}:d=0.4`,'-frames:v',String(count),'-c:v','libx264','-profile:v','baseline','-preset','ultrafast','-tune','zerolatency','-bf','0','-x264-params','aud=1:repeat-headers=1:keyint=6','-f','h264',raw]);
  const packets=probe(raw,['-show_packets','-show_entries','packet=pos,size,flags']).packets,bytes=fs.readFileSync(raw);eq(packets.length,count);
  const chunks=packets.map((p,i)=>({data:bytes.subarray(Number(p.pos),Number(p.pos)+Number(p.size)),index:i,ts:T.timestamp(i,fps),key:p.flags.includes('K')}));
  for(const c of chunks)T.validateChunk(c.data,c.index,c.ts,c.key,c.index,fps);
  const c0=chunks[0];assert.throws(()=>T.validateChunk(c0.data,1,c0.ts,true,0,fps));n++;assert.throws(()=>T.validateChunk(c0.data,0,1,true,0,fps));n++;assert.throws(()=>T.validateChunk(new Uint8Array(10),0,0,true,0,fps));n++;
  const events=[],enc=T.openTurboEncoder(o,f('source.wav'),out,o.start,{onProgress:p=>events.push(p)});try{for(const c of chunks)await enc.writeChunk(c.data,c.index,c.ts,c.key);eq(await enc.finish(),out);ok(events.some(p=>p.ended&&p.encodedFrames===count));eq(await T.verifyMP4(out,o),{frames:count,fps,duration:count/fps});
   const p=probe(out,['-select_streams','v:0','-show_packets','-show_entries','packet=pts,dts,duration']).packets;eq(p.map(x=>[Number(x.pts),Number(x.dts),Number(x.duration)]),Array.from({length:count},(_,i)=>[i*60000/fps,i*60000/fps,60000/fps]));
   const decode=src=>ff(['-i',src,'-map','0:v:0','-vf','scale=64:64','-f','rawvideo','-pix_fmt','rgb24','pipe:1']);eq(decode(raw),decode(out));const audio=ff(['-i',out,'-map','0:a:0','-f','s16le','pipe:1']);ok(audio.length>30000);
   const baseline=f('raw-'+fps+'.mp4'),legacy=E.openEncoder(o,f('source.wav'),baseline),frame=Buffer.alloc(o.w*o.h*4);try{for(let i=0;i<count;i++)await legacy.write(frame);await legacy.finish();eq(audio,ff(['-i',baseline,'-map','0:a:0','-f','s16le','pipe:1']))}finally{await legacy.cancel()}
   console.log(fps+' FPS: '+count+' exact CFR packets; stream copy preserves decoded pixels; compressed '+bytes.length+' B vs RGBA '+(count*o.w*o.h*4)+' B');
  }finally{await enc.cancel()}
  const bad=T.openTurboEncoder(o,f('source.wav'),f('bad.mp4'));await assert.rejects(bad.finish());n++;ok(!fs.existsSync(f('bad.mp4')));
  const canceled=T.openTurboEncoder(o,f('source.wav'),f('cancel.mp4'));await canceled.cancel();ok(!fs.existsSync(f('cancel.mp4')));ok(!fs.readdirSync(dir).some(x=>x.startsWith('.beatrender-')));
 }
 console.log(n+' Turbo mux checks passed (real FFmpeg using software-generated AVC fixture, not WebCodecs hardware)');
}finally{fs.rmSync(dir,{recursive:true,force:true})}})().catch(e=>{console.error(e);process.exitCode=1});
