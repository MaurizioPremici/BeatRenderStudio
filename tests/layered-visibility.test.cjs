'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),os=require('node:os'),vm=require('node:vm'),{spawnSync}=require('node:child_process');
const T=require('../timeline'),V=require('../desktop/video.cjs'),{ffmpegPath,openEncoder}=require('../desktop/encode.cjs');
let n=0;const eq=(a,b)=>{assert.deepEqual(a,b);n++};const ok=(a,msg)=>{assert.ok(a,msg);n++};
let clips=T.place([],{id:'lower',assetId:'red',in:0,out:1,speed:1},0);
clips=T.place(clips,{id:'upper',assetId:'blue',in:0,out:.4,speed:1},.2);
eq(clips.map(c=>[c.start,c.track]),[[0,1],[.2,2]]);eq(T.total(clips),1);eq(T.locate(clips,.1).clip.id,'lower');eq(T.locate(clips,.3).clip.id,'upper');eq(T.locate(clips,.7).clip.id,'lower');
const visible=T.visibleClips(clips,[2]);eq(visible.map(c=>c.id),['lower']);eq(T.locate(visible,.3).clip.id,'lower');eq(T.visibleClips(clips,[1,2]),[]);eq(clips.length,2);
const upper=T.visibleClips(clips,[1]);eq(upper[0].start,.2);eq(T.locate(upper,.1),null);eq(T.rangesFor(upper,0,30,18).map(r=>[r.blank||false,r.count]),[[true,6],[false,12]]);
const split=T.split(clips,.3,'upper-right','upper');eq(split.map(c=>c.track),[1,2,2]);eq(T.locate(split,.45).clip.id,'upper-right');
const move=T.moveClip(clips,'upper',.5,2);eq(move[1].start,.5);eq(move[1].track,2);eq(T.moveClip(clips,'upper',.2,1)[1].track,3);
const settings={on:true,value:99,mode:'constant',band:'beat'},regs=[{id:'u',clipId:'upper',key:'zoom',start:.2,end:.6,settings},{id:'l',clipId:'lower',key:'noise',start:0,end:1,settings}];
const movedFX=T.editScopedRegion(regs[0],'move',10,1,clips);ok(Math.abs(movedFX.start-.2)<1e-8);ok(Math.abs(movedFX.end-.6)<1e-8);eq(movedFX.clipId,'upper');const base={zoom:settings,noise:settings};const s=T.scopedSettings(base,regs,.3,'lower');eq(s.zoom.on,false);eq(s.noise.on,true);eq(T.gate([1,1],[['zoom'],['noise']],regs,.3,'lower'),[0,1]);eq(T.gate([1,1],[['zoom'],['noise']],regs,.3,null),[0,0]);
const ui=fs.readFileSync(require.resolve('../timeline-ui.js'),'utf8'),app=fs.readFileSync(require.resolve('../app.js'),'utf8');
const timeline={clips,hiddenTracks:[],regions:regs,selected:null,selectedFX:null,undo:[],redo:[],importing:false,cursor:.3};let renders=0,previews=0;
const ctx=vm.createContext({TimelineCore:T,timeline,exporting:false,tlRender(){renders++},enabled(){},tlPreview(){previews++}});
vm.runInContext(ui.slice(ui.indexOf('function tlSnapshot'),ui.indexOf('function tlStatus'))+ui.slice(ui.indexOf('function tlTrackHidden'),ui.indexOf('function tlTrackLabel')),ctx);
ctx.tlToggleTrack(2);eq(Array.from(timeline.hiddenTracks),[2]);eq(previews,1);eq(timeline.undo.length,1);eq(ctx.tlTrackHidden(2),true);ctx.tlRestore(timeline.undo,timeline.redo);eq(Array.from(timeline.hiddenTracks),[]);ctx.tlRestore(timeline.redo,timeline.undo);eq(Array.from(timeline.hiddenTracks),[2]);ctx.tlToggleTrack(2);eq(Array.from(timeline.hiddenTracks),[]);ctx.exporting=true;ctx.tlToggleTrack(2);eq(Array.from(timeline.hiddenTracks),[]);
ok(ui.includes('tlTrackLabel(label,row,lane)'));ok(ui.includes('const visible=tlVisibleClips(),length=TimelineCore.total(visible)'));ok(app.includes('window.nativeMedia.start(renderClips,'));ok(app.includes('timeline.clips.length&&!renderClips.length)activeRenderer.rawImage'));ok(app.includes('TimelineCore.fadeAt(renderClips,t)'));
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'beat-layers-'));
const ff=args=>{const r=spawnSync(ffmpegPath(),['-hide_banner','-loglevel','error','-y',...args],{maxBuffer:10e6});if(r.status!==0)throw Error(r.stderr?.toString()||r.error);return r.stdout};
(async()=>{try{const assets=[];for(const color of ['red','blue']){const file=path.join(dir,color+'.mp4');ff(['-f','lavfi','-i','color='+color+':s=32x32:r=30:d=1','-c:v','libx264','-pix_fmt','yuv420p',file]);assets.push({id:color,path:file,...await V.probe(file)})}
 async function sample(cs,start,count,expected){const job=V.openTimeline(cs,assets,{w:32,h:32,fps:30,start,count});try{for(let i=0;i<count;i++){const f=await job.next(),r=f.bytes[0],b=f.bytes[2];const actual=r>170&&b<40?'red':b>170&&r<40?'blue':r<20&&b<20?'black':'other';eq(actual,expected(i))}}finally{await job.close()}}
 await sample(clips,0,30,i=>i>=6&&i<18?'blue':'red');await sample(visible,0,30,()=> 'red');await sample(upper,0,18,i=>i<6?'black':'blue');
 // Exercise a real encoded export from the same filtered video plan used by the app.
 const song=path.join(dir,'song.wav'),output=path.join(dir,'hidden-upper.mp4');ff(['-f','lavfi','-i','sine=frequency=440:duration=1','-c:a','pcm_s16le',song]);
 const o={w:1080,h:1080,fps:30,start:0,end:.3,mb:4,codec:'mp4',clean:true},plan=T.videoPlan(visible,0,30,9),job=V.openTimeline(visible,assets,{...o,start:plan.start,count:plan.count});let enc;
 try{enc=openEncoder(o,song,output);for(let i=0;i<9;i++){const f=await job.next();await enc.write(f.bytes)}await enc.finish();enc=null;}finally{await job.close();if(enc)await enc.cancel()}
 const decoded=ff(['-i',output,'-vf','scale=2:2','-f','rawvideo','-pix_fmt','rgb24','pipe:1']);eq(decoded.length,9*12);for(let i=0;i<decoded.length;i+=3)ok(decoded[i]>170&&decoded[i+2]<40,'hidden blue excluded from actual MP4');
 console.log(n+' layered/visibility assertions passed (model, simulated toggle, FFmpeg decoder and actual filtered MP4; no real GUI)');
 }finally{fs.rmSync(dir,{recursive:true,force:true})}})().catch(e=>{console.error(e);process.exitCode=1});
