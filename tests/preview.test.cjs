'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),{spawnSync}=require('node:child_process'),{performance}=require('node:perf_hooks');
const V=require('../desktop/video.cjs'),{ffmpegPath}=require('../desktop/encode.cjs');
const d=fs.mkdtempSync(path.join(os.tmpdir(),'beat-fast-preview-'));let n=0;const eq=(a,b)=>{assert.deepEqual(a,b);n++};const ok=a=>{assert.ok(a);n++};
function ff(args){const r=spawnSync(ffmpegPath(),['-hide_banner','-loglevel','error','-y',...args],{encoding:'utf8'});if(r.status!==0)throw Error(r.stderr||r.error)}
(async()=>{try{
 const mp4=path.join(d,'source.mp4'),webm=path.join(d,'source.webm'),mkv=path.join(d,'source.mkv'),unsupported=path.join(d,'unsupported.mkv');
 ff(['-f','lavfi','-i','testsrc2=s=640x360:r=30:d=3','-c:v','libx264','-preset','ultrafast','-pix_fmt','yuv420p',mp4]);
 ff(['-i',mp4,'-c:v','copy',mkv]);ff(['-i',mp4,'-c:v','libvpx','-deadline','realtime','-cpu-used','8',webm]);ff(['-i',mp4,'-c:v','ffv1',unsupported]);
 const events=[],notify=e=>events.push(e);const sub=name=>fs.mkdtempSync(path.join(d,name));
 let t=performance.now();const a=await V.preparePreview(mp4,sub('direct'),{notify});const directMs=performance.now()-t;
 eq(a.mode,'direct-mp4');eq(a.file,mp4);eq(a.mime,'video/mp4');eq(a.width,640);eq(a.height,360);eq(events.at(-1).percent,100);ok(!events.some(e=>e.phase==='proxy'));
 const b=await V.preparePreview(webm,sub('web'));eq(b.mode,'direct-webm');eq(b.file,webm);eq(b.mime,'video/webm');
 const c=await V.preparePreview(mkv,sub('remux'));eq(c.mode,'remux-mp4');eq(c.mime,'video/mp4');eq((await V.inspect(c.file)).video.codec_name,'h264');ok(fs.existsSync(mkv));
 function hashVideo(file){const r=spawnSync(ffmpegPath(),['-v','error','-i',file,'-map','0:v:0','-c:v','copy','-f','hash','-hash','sha256','-'],{encoding:'utf8'});if(r.status!==0)throw Error(r.stderr);return r.stdout.trim()}
 eq(hashVideo(mkv),hashVideo(c.file));
 const f=await V.preparePreview(unsupported,sub('fallback'));eq(f.mode,'encode');eq(f.mime,'video/mp4');eq((await V.inspect(f.file)).video.codec_name,'h264');eq(f.width,640);eq(f.height,360);ok(fs.existsSync(unsupported));
 eq(await V.stripAudio(mp4,d),mp4);ok(fs.existsSync(mp4));
 const control=path.join(d,'control.webm');t=performance.now();ff(['-i',mp4,'-map','0:v:0','-an','-vf','scale=960:540:force_original_aspect_ratio=decrease:force_divisible_by=2,setsar=1,fps=30','-c:v','libvpx','-deadline','realtime','-cpu-used','6','-b:v','1500k',control]);const oldMs=performance.now()-t;
 console.log(`${n} preview assertions passed. Synthetic 3s 640x360 H264: direct ${directMs.toFixed(0)}ms vs old full VP8 conversion ${oldMs.toFixed(0)}ms (Linux, not Mac benchmark)`);
 }finally{fs.rmSync(d,{recursive:true,force:true})}})().catch(e=>{console.error(e);process.exitCode=1});
