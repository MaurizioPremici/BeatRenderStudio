'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),{execFileSync}=require('node:child_process'),E=require('../desktop/encode.cjs'),C=require('../export-core');
let n=0;const eq=(a,b)=>{assert.deepEqual(a,b);n++},ok=(a,m)=>{assert.ok(a,m);n++};
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'br-fast-encode-')),f=name=>path.join(dir,name),ff=(a,input)=>execFileSync(E.ffmpegPath(),['-hide_banner','-loglevel','error','-y',...a],{input,maxBuffer:40e6});
(async()=>{try{
 const o={w:1080,h:1080,fps:30,start:.15,end:.55,mb:8,codec:'mp4',clean:true};
 eq(E.frameBytes(o),4665600);eq(E.frameBytes({...o,pixelFormat:'rgb24'}),3499200);eq(E.batchLimit(o),7);eq(E.batchLimit({...o,pixelFormat:'rgb24'}),8);eq(C.batchLimit(o.w,o.h,4),7);eq(C.batchLimit(o.w,o.h,3),8);eq(C.batchLimit(1920,1080,3),5);
 assert.throws(()=>E.validate({...o,pixelFormat:'nv12'}));n++;
 const args=E.args({...o,pixelFormat:'rgb24'},'a','b');eq(args[args.indexOf('-pix_fmt')+1],'rgb24');
 ff(['-f','lavfi','-i','sine=frequency=110:sample_rate=48000:duration=1','-c:a','pcm_s16le',f('source.wav')]);
 for(const fps of [30,60]){
  const opts={...o,fps},count=E.frameCount(opts);let results=[];
  for(const pixelFormat of ['rgba','rgb24']){
   const settings={...opts,pixelFormat},out=f(pixelFormat+'-'+fps+'.mp4'),progress=[],enc=E.openEncoder(settings,f('source.wav'),out,opts.start,{onProgress:p=>progress.push(p)}),size=E.frameBytes(settings),cap=E.batchLimit(settings),writer=C.createBatchWriter(size,cap,(bytes,count)=>enc.writeBatch(bytes,count));
   try{for(let i=0;i<count;i++){const buf=writer.pixels(),stride=pixelFormat==='rgba'?4:3;for(let p=0,j=0;p<buf.length;p+=stride,j++){const x=j%o.w,y=Math.floor(j/o.w);buf[p]=(x*3+y*7+i*19)&255;buf[p+1]=(x*11+y*2+i*11)&255;buf[p+2]=(x*2+y*13+i*5)&255;if(stride===4)buf[p+3]=255}const wait=writer.commit();if(wait)await wait}eq(await writer.finish(),count);await enc.finish();ok(progress.some(p=>p.ended&&p.encodedFrames===count));
    const probe=JSON.parse(execFileSync('ffprobe',['-v','error','-count_frames','-show_streams','-of','json',out]));const v=probe.streams.find(x=>x.codec_type==='video');eq(v.codec_name,'h264');eq(Number(v.nb_read_frames),count);eq(v.avg_frame_rate,fps+'/1');
    const rgb=ff(['-i',out,'-map','0:v:0','-vf','scale=32:32','-f','rawvideo','-pix_fmt','rgb24','pipe:1']);const audio=ff(['-i',out,'-map','0:a:0','-f','s16le','pipe:1']);results.push({rgb,audio});console.log(pixelFormat+' '+fps+' fps: '+writer.stats().batches+' batches, '+(count*size)+' bytes');
   }finally{await enc.cancel()}
  }
  eq(results[0].rgb,results[1].rgb);eq(results[0].audio,results[1].audio);
 }
 const bad=E.openEncoder({...o,pixelFormat:'rgb24'},f('source.wav'),f('bad.mp4'));await assert.rejects(bad.write(Buffer.alloc(E.frameBytes(o))),/Invalid frame batch/);n++;await bad.cancel();ok(!fs.existsSync(f('bad.mp4')));ok(!fs.readdirSync(dir).some(x=>x.startsWith('.beatrender-')));
 console.log(n+' exact RGB24 / RGBA native MP4 checks passed');
}finally{fs.rmSync(dir,{recursive:true,force:true})}})().catch(e=>{console.error(e);process.exitCode=1});
