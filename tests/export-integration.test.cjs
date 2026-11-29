'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),E=require('../export-core');
const app=fs.readFileSync(path.join(__dirname,'../app.js'),'utf8');
const body=app.slice(app.indexOf('async function nativeExport(){'),app.indexOf('// JSON editor:'));
const cancel=app.slice(app.indexOf('function cancelNativeJob(){'),app.indexOf("audio.addEventListener('ended'",app.indexOf('function cancelNativeJob(){')));
const uiSource=fs.readFileSync(path.join(__dirname,'../export-ui.js'),'utf8');
let n=0;const eq=(a,b)=>{assert.deepEqual(a,b);n++},ok=(a,m)=>{assert.ok(a,m);n++};
async function fixture(kind='normal',legacy=false){
 const el={},events=[],out=[],draws=[],uploads=[],times=[],batches=[],locks=[];const get=id=>el[id]??={value:'0',textContent:'',checked:false};
 for(const [id,value] of Object.entries({start:'.1',end:'.5',fps:'30',codec:'mp4',bitrate:'8',encoderMode:'auto'}))get(id).value=value;
 get('song').files=[{name:'fixture.wav'}];get('quality').checked=true;get('clean').checked=true;
 const spans=[{count:5,value:10},{count:2,value:0},{count:5,value:20}];
 const frames=spans.flatMap(s=>Array.from({length:s.count},()=>s.value));
 let reads=0,readIndex=0,source=0,drawMode=0,index=0,cancels=0,finishes=0,closed=0,tick=0;
 const canvas={width:4,height:4},timeline={clips:[{}],lastStill:'before',lastSourceId:'before',blank:true},audio={duration:1,pause(){}};
 const state={response:{gain:1},fit:'cover',zoom:1,panX:0,panY:0,ring:{},vignette:0};
 const renderer={resetLabHistory(){},rawImage(w,h,b){uploads.push(b[0]);source=b[0]},clearBlack(){drawMode=0},draw(...args){draws.push(args);drawMode=1},gl:{RGBA:1,UNSIGNED_BYTE:2,NO_ERROR:0,getError(){return 0},readPixels(x,y,w,h,format,type,bytes){bytes.fill(0);bytes[0]=index++;bytes[1]=source;bytes[2]=drawMode}}};
 function packet(value,count){return {w:2,h:2,count,bytes:new Uint8Array(16).fill(value)}}
 const win={nativeMedia:{async start(c,o){eq(o.count,12);eq(o.start,.1)},async close(){closed++},async next(){reads++;return packet(frames[readIndex++],1)}},nativeRender:{
 async start(o){eq(o.exportId,'fixture-id');eq(o.encoderMode,'auto');return kind==='prepare-cancel'?false:{started:true,note:'H.264 software'}},
 async cancel(){cancels++},
 async finish(){finishes++;if(kind==='final-cancel'||kind==='late-cancel'){get('cancel').onclick();if(kind==='final-cancel')throw Error('Export canceled')}return '/fixture.mp4'},
 async frame(bytes){return send(bytes,1)}
 }};
 async function send(bytes,count){const before=Array.from(bytes);await Promise.resolve();eq(Array.from(bytes),before);if(kind==='write-error')throw Error('fixture encoder failure');batches.push(count);for(let i=0;i<count;i++)out.push(Array.from(bytes.subarray(i*64,i*64+3)))}
 if(!legacy){win.nativeRender.frames=send;win.nativeMedia.nextSpan=async()=>{const s=spans[readIndex++];reads++;if(kind==='render-cancel'&&reads===2)get('cancel').onclick();return packet(s.value,s.count)}}
 const env={$:get,window:win,ExportCore:E,ExportUI:{begin(x){events.push(['begin',x.total])},phase(p){events.push([p])},selection(){},update(s,sourceTransfers){events.push(['update',s.rendered,sourceTransfers])},end(p,d){events.push(['end',p,d])}},audio,decodedAudio:{},previewSpectrum:{},prismDriverBlocked:()=>false,segment:(a,b)=>[Number(a),Number(b)],format:()=>['fixture',4,4,8],performanceAudioSettings:()=>({}),nativeSongId:'song',crypto:{randomUUID:()=> 'fixture-id'},renderer,canvas,timeline,tlVisibleClips:()=>timeline.clips,TimelineCore:{videoPlan:(c,start,fps,count)=>({start,count}),locate(c,t){const i=Math.round((t-.1)*30);return i>=5&&i<7?null:{clip:{id:i<5?'p':'q'}}},fadeAt:()=>({amount:0,white:0,mode:0})},performanceVisual:t=>{times.push(t);return state},sampleDrivenSpectrum:()=>({bands:[.1,.2]}),reactiveEnergy:e=>e,resolveVisualEffects:()=>({effects:[.2],colors:[1],lab:{liquidDistortion:{amount:.3}},spectrumLayers:[{style:'bars'}]}),applySensitivity:v=>v,DropCore:{at:()=>({})},performanceRegions:()=>[],songGeneration:4,performance:{now:()=>++tick*10},setTimeout:f=>{f();return 0},say(){},console:{warn(){}},finish(){},onLock:v=>locks.push(v)};
 const make=new Function('env','const {'+Object.keys(env).join(',')+'}=env;let exporting=false,nativeExporting=false,nativeCancelled=false,nativePreparing=false,nativeCancelTask=null,nativeTurboWriter=null;function lock(v){exporting=v;onLock(v)}\n'+cancel+'\n'+body+'\nreturn nativeExport;');
 await make(env)();
 return {out,draws,uploads,times,batches,locks,events,reads,cancels,finishes,closed,result:get('result').textContent,timeline};
}
(async()=>{
 const a=await fixture(),b=await fixture('normal',true);
 eq(a.out,b.out);eq(a.out.map(x=>x[0]),Array.from({length:12},(_,i)=>i));eq(a.uploads,[10,0,20]);eq(a.reads,3);eq(b.reads,12);eq(a.batches,[4,4,4]);eq(b.batches,Array(12).fill(1));eq(a.draws.length,10);
 eq(a.times,Array.from({length:12},(_,i)=>.1+i/30));ok(a.draws.every(x=>x[13].strict&&x[13].sourceTime===x[0]&&x[13].spectrumLayers[0].style==='bars'));eq(a.locks,[true,false]);eq(a.events.at(-1),['end','done','/fixture.mp4']);eq(a.cancels,0);eq(a.finishes,1);eq(a.closed,1);eq(a.timeline.lastStill,null);eq(a.timeline.lastSourceId,null);eq(a.timeline.blank,false);
 for(const [kind,outcome] of [['prepare-cancel','canceled'],['render-cancel','canceled'],['write-error','failed'],['final-cancel','canceled'],['late-cancel','done']]){
  const r=await fixture(kind);eq(r.events.at(-1)[1],outcome);eq(r.locks,[true,false]);if(kind==='prepare-cancel'){eq(r.reads,0);eq(r.cancels,0)}else{eq(r.cancels,1);eq(r.closed,1)}if(kind==='write-error'||kind==='render-cancel')eq(r.finishes,0);if(outcome!=='done')eq(r.result,'');
 }
 const elements={},get=id=>elements[id]??={textContent:'',dataset:{},removeAttribute(k){delete this[k]}};let now=0,handler,init,cleared=0,cancelled=0;get('cancel').click=()=>cancelled++;
 const ui=new Function('ExportCore','document','window','performance','localStorage','setInterval','clearInterval',uiSource+'\nreturn ExportUI')(E,{getElementById:get},{nativeRender:{onProgress:f=>handler=f},addEventListener:(e,f)=>init=f},{now:()=>now},{getItem:()=>null,setItem(){}},()=>1,()=>cleared++);
 init();ui.begin({id:'job',total:300,fps:30,w:1920,h:1080});eq(get('exportRenderBar').value,0);eq(get('exportEncodedFrames').textContent,'Waiting for FFmpeg');
 handler({exportId:'other',phase:'encoding',encodedFrames:999});eq(get('exportEncodedFrames').textContent,'Waiting for FFmpeg');
 ui.phase('rendering');now=2000;ui.update({rendered:60,batches:15},1);eq(get('exportRenderBar').value,60);eq(get('exportETA').textContent,'00:08');handler({exportId:'job',phase:'encoding',encodedFrames:42,bytes:1048576});now=2300;ui.update({rendered:66,batches:16},1);eq(get('exportEncodeBar').value,42);eq(get('exportFileSize').textContent,'1.0 MiB');
 ui.update({rendered:300,batches:75},3);ui.phase('finalizing');eq(get('exportProgressPercent').textContent,'100.0% frames');ok(get('exportProgressPhase').textContent.includes('Finalizing'));eq(get('exportETA').textContent,'—');get('exportProgressCancel').onclick();eq(cancelled,1);
 ui.end('done','/fixture.mp4');eq(get('exportProgressPercent').textContent,'100% · Saved');eq(get('exportEncodeBar').value,300);ok(cleared>0);eq(get('exportProgressDismiss').hidden,false);get('exportProgressDismiss').onclick();eq(get('exportProgressPanel').hidden,true);
 console.log(n+' export orchestration / progress assertions passed (simulated renderer and IPC)');
})().catch(e=>{console.error(e);process.exitCode=1});
