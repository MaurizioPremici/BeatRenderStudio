'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs/promises'),os=require('node:os'),path=require('node:path'),{execFileSync}=require('node:child_process');
const E=require('../desktop/encode.cjs'),{createPipelineProbe,silence}=require('../desktop/export-probe.cjs'),{createFramePipe}=require('../desktop/frame-pipe.cjs');
(async()=>{
 let n=0;const eq=(a,b)=>{assert.deepStrictEqual(a,b);n++},ok=(a,m)=>{assert.ok(a,m);n++};
 const dir=await fs.mkdtemp(path.join(os.tmpdir(),'br-pipeline-tests-')),pipe=createFramePipe(),P=createPipelineProbe(pipe),base={w:1920,h:1080,fps:30,mb:8,count:12};
 function pixels(o,index){const stride=o.pixelFormat==='rgb24'?3:4,b=Buffer.allocUnsafe(o.w*o.h*stride);for(let y=0,p=0;y<o.h;y++)for(let x=0;x<o.w;x++,p+=stride){b[p]=(x*3+y*7+index*19)&255;b[p+1]=(x*11+y*2+index*11)&255;b[p+2]=(x*2+y*13+index*5)&255;if(stride===4)b[p+3]=255}return b}
 try{
  await assert.rejects(P.start({...base,pixelFormat:'rgba',frameTransport:'ipc',count:73}));n++;
  for(const [w,h,fps] of [[1920,1080,30],[1080,1080,60]]){
   const settings={...base,w,h,fps},o={...settings,codec:'mp4',start:0,end:settings.count/fps};
   const hashes=[];const music=path.join(dir,'source-'+fps+'.wav');await fs.writeFile(music,silence(o.end+.1));
   for(const pixelFormat of ['rgba','rgb24']){
    const opts={...o,pixelFormat};const frames=Array.from({length:settings.count},(_,i)=>pixels(opts,i));
    for(const frameTransport of ['ipc','stream']){
     const trial=await P.start({...settings,pixelFormat,frameTransport});eq(trial.frameTransport,frameTransport);ok(P.active());let seq=0,at=0;
     while(at<frames.length){const count=Math.min(E.batchLimit(opts),frames.length-at),bytes=Buffer.concat(frames.slice(at,at+count));let result;
      if(frameTransport==='ipc')result=await P.frames(trial.id,bytes,count);else{const response=await pipe.handle(new Request(trial.streamURL+'/'+seq+'/'+count,{method:'POST',body:bytes}));eq(response.status,200);result=await response.json();eq(result.sequence,seq++)}
      at+=count;eq(result.submittedFrames,at);ok(result.pipeWriteMs>=0);
     }
     const report=await P.finish(trial.id);eq(report.verification.frames,settings.count);eq(report.verification.fps,fps);eq(report.verification.width,w);eq(report.verification.height,h);ok(report.pipeWriteMs>0);ok(!P.active());console.log(JSON.stringify({w,h,fps,pixelFormat,frameTransport,ms:report.ms,pipeMs:report.pipeWriteMs}));
    }
    const out=path.join(dir,pixelFormat+'-'+fps+'.mp4'),enc=E.openEncoder(opts,music,out);
    for(let i=0;i<frames.length;){const count=Math.min(E.batchLimit(opts),frames.length-i);await enc.writeBatch(Buffer.concat(frames.slice(i,i+count)),count);i+=count}
    await enc.finish();eq(enc.stats().verification.frames,settings.count);eq((await fs.stat(out)).size,enc.stats().verification.bytes);
    const hash=map=>execFileSync(E.ffmpegPath(),['-v','error','-i',out,'-map',map,...(map==='0:v:0'?['-pix_fmt','rgb24']:['-c:a','pcm_s16le']),'-f','hash','-hash','sha256','pipe:1']).toString();
    hashes.push([hash('0:v:0'),hash('0:a:0')]);
   }
   eq(hashes[0],hashes[1]);
  }
  const canceled=await P.start({...base,pixelFormat:'rgb24',frameTransport:'stream'});await P.cancel();ok(!P.active());eq((await pipe.handle(new Request(canceled.streamURL+'/0/1',{method:'POST',body:new Uint8Array(4)}))).status,404);
  const old=path.join(dir,'old.mp4');await fs.writeFile(old,'previous valid output');const bad=E.openEncoder({...base,codec:'mp4',start:0,end:.4},path.join(dir,'source-30.wav'),old);await bad.write(pixels({...base,pixelFormat:'rgba'},0));await assert.rejects(bad.finish());n++;eq(await fs.readFile(old,'utf8'),'previous valid output');
  ok(!(await fs.readdir(dir)).some(s=>s.startsWith('.beatrender-')));
  console.log(n+' real FFmpeg/Node pipeline and exact decoded RGB/audio checks passed (CPU encoder; Node protocol simulation)');
 }finally{await P.cancel();await fs.rm(dir,{recursive:true,force:true})}
})().catch(e=>{console.error(e);process.exitCode=1});
