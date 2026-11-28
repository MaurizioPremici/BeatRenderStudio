'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),{spawnSync}=require('node:child_process'),{performance}=require('node:perf_hooks');
const V=require('../desktop/video.cjs'),{ffmpegPath}=require('../desktop/encode.cjs');
const d=fs.mkdtempSync(path.join(os.tmpdir(),'beat-fast-import-'));let n=0;const eq=(a,b)=>{assert.deepEqual(a,b);n++};const ok=a=>{assert.ok(a);n++};
function ff(args){const r=spawnSync(ffmpegPath(),['-hide_banner','-loglevel','error','-y',...args],{encoding:'utf8'});if(r.status!==0)throw Error(r.stderr||r.error);return r.stdout}
(async()=>{try{
 const fmt=V.downloadFormat(true);ok(fmt.startsWith('bv[vcodec^=avc1]'));ok(fmt.includes('bv[vcodec^=vp9]'));ok(!fmt.includes('+ba'));ok(V.downloadFormat(false).includes('+ba[acodec^=mp4a]'));
 const source=path.join(d,'source.mkv'),vp=path.join(d,'vp9.mkv');
 ff(['-f','lavfi','-i','testsrc2=s=320x180:r=30:d=2','-c:v','libvpx-vp9','-deadline','realtime','-cpu-used','8',vp]);
 const events=[];const a=await V.preparePreview(vp,d,{notify:e=>events.push(e)});eq(a.mode,'remux-webm');eq((await V.inspect(a.file)).video.codec_name,'vp9');ok(!events.some(e=>e.phase==='proxy'));ok(events.some(e=>e.phase==='log'&&e.detail.includes('vp9')));
 const hash=f=>ff(['-i',f,'-map','0:v:0','-c:v','copy','-f','hash','-hash','sha256','-']).trim();eq(hash(vp),hash(a.file));
 const av={video:{width:1080,height:1920,pix_fmt:'yuv420p',codec_name:'av1'},audio:[],videoCount:1,format:'matroska,webm'};eq(V.previewMode(av,'a.webm'),'direct-webm');eq(V.previewMode(av,'a.mkv'),'remux-webm');
 const args=V.fastProxyArgs('a','b',true);ok(args.includes('h264_videotoolbox'));eq(args[args.indexOf('-allow_sw')+1],'0');ok(V.fastProxyArgs('a','b',false).includes('ultrafast'));
 // A non-square-pixel source requires conversion, even if the H.264 stream is valid.
 ff(['-f','lavfi','-i','testsrc2=s=1280x720:r=30:d=20','-vf','setsar=4/3','-c:v','libx264','-preset','ultrafast','-threads','4',source]);
 const info=await V.inspect(source);eq(V.previewMode(info,source),'encode');let t=performance.now();await V.proxy(source,path.join(d,'old.webm'),{info});const old=performance.now()-t;
 t=performance.now();const fast=await V.fastProxy(source,path.join(d,'fast.mp4'),{info,platform:'linux'});const newer=performance.now()-t;
 eq(fast.encoder,'libx264');eq((await V.inspect(path.join(d,'fast.mp4'))).video.codec_name,'h264');ok(fs.existsSync(source));ok(Math.abs((await V.probe(path.join(d,'fast.mp4'))).duration-info.duration)<.1);
 console.log(`${n} fast import assertions passed. 20s 720p synthetic conversion: VP8 ${old.toFixed(0)}ms vs H264 CPU ${newer.toFixed(0)}ms (Linux only).`);
 }finally{fs.rmSync(d,{recursive:true,force:true})}})().catch(e=>{console.error(e);process.exitCode=1});
