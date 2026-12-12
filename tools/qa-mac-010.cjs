'use strict';
// External QA client and Electron harness: never install in the application checkout.
const {app,dialog}=require('electron'), A=require('node:assert/strict'), fs=require('node:fs'), p=require('node:path'), os=require('node:os'), cp=require('node:child_process'), rl=require('node:readline'), crypto=require('node:crypto');
const repo=fs.realpathSync(process.env.BR_QA_REPO), run=fs.realpathSync(process.env.BR_QA_RUN), root=p.dirname(run), mode='fixture';
const hex=b=>crypto.createHash('sha256').update(b).digest('hex'), hash=f=>hex(fs.readFileSync(f)), own=f=>p.join(run,f), file=(f)=>fs.existsSync(own(f));
const safe=(x)=>JSON.parse(JSON.stringify(x,(k,v)=>typeof v==='string'?v.split(run).join('<RUN>').split(repo).join('<DEV>').split(root).join('<ROOT>'):v));
A.equal(os.homedir(),own('home')); A.equal(process.env.BEATRENDER_PID,undefined);A.ok(process.env.BEATRENDER_LYRICS_MODEL);
const git=(...a)=>cp.execFileSync('git',a,{cwd:repo,encoding:'utf8'}).trim(), tested=process.env.BR_QA_COMMIT;
A.equal(git('rev-parse','HEAD'),tested); A.equal(git('status','--porcelain','--untracked-files=no'),'');
app.setName('BeatRender QA 0.9.10'); for(const [k,d] of Object.entries({userData:'electron',sessionData:'session',logs:'logs',home:'home',temp:'tmp'})){fs.mkdirSync(own(d),{recursive:true,mode:0o700});app.setPath(k,own(d));}
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function until(f,ms,label){const end=Date.now()+ms;for(;;){const x=await f();if(x)return x;if(Date.now()>end)throw Error('Timeout: '+label);await sleep(35);}}
const emit=(label,data)=>{const s=JSON.stringify(safe(data));console.log(label+' '+s);};
const dialogTrace=[], selections=[];
function pick(which,name){selections.push({which,name});}
for(const [name,which] of [['showOpenDialog','open'],['showSaveDialog','save']]){
 const real=dialog[name].bind(dialog);
 dialog[name]=async(owner,opts)=>{
  const q=selections.shift(); A.ok(q,`Unplanned native dialog ${which}`); A.equal(q.which,which);
  const path=q.name===null?null:own(q.name); const entry={which,name:q.name,kind:opts.filters?.[0]?.name||opts.title||'',mode}; dialogTrace.push(entry);emit('DIALOG',entry);
  if(mode==='native'){
   if(!owner.isDestroyed())owner.setTitle('BeatRenderDEV 9ec23eb — '+(q.name||'Cancel this dialog'));
   const res=await real(owner,{...opts,defaultPath:path||run});entry.canceled=res.canceled;const chosen=which==='open'?res.filePaths?.[0]:res.filePath;
   if(!res.canceled){A.ok(chosen&&p.resolve(chosen).startsWith(run+'/'),'Native dialog must not leave DEV fixture directory');if(path)A.equal(p.resolve(chosen),path);}
   return res;
  }
  // This is the sole fixture seam. The real renderer, IPC, archive/media/encoder and files are not mocked.
  await sleep(110);entry.canceled=!path;
  return which==='open'?{canceled:!path,filePaths:path?[path]:[]}:{canceled:!path,filePath:path||undefined};
 };
}
const wav=()=>{const sr=24000,n=sr*8,b=Buffer.alloc(44+n*2);b.write('RIFF');b.writeUInt32LE(36+2*n,4);b.write('WAVE',8);b.write('fmt ',12);b.writeUInt32LE(16,16);b.writeUInt16LE(1,20);b.writeUInt16LE(1,22);b.writeUInt32LE(sr,24);b.writeUInt32LE(sr*2,28);b.writeUInt16LE(2,32);b.writeUInt16LE(16,34);b.write('data',36);b.writeUInt32LE(n*2,40);for(let i=0;i<n;i++){const t=i/sr;const kick=Math.exp(-16*(t%.5));b.writeInt16LE(Math.round((Math.sin(2*Math.PI*72*t)*kick*.61+.06*Math.sin(2*Math.PI*345*t))*32767),44+i*2);}fs.writeFileSync(own('qa.wav'),b);};
function fixtures(){wav();const ff=(...args)=>cp.execFileSync('ffmpeg',['-v','error','-y',...args]);
 ff('-f','lavfi','-i','testsrc2=size=384x216:rate=30','-frames:v','1','-threads','1',own('qa.png'));
 ff('-f','lavfi','-i','color=c=orange:s=384x216','-frames:v','1','-threads','1',own('qa-unused.png'));
 ff('-f','lavfi','-i','testsrc2=size=320x180:rate=30','-t','3','-c:v','libx264','-pix_fmt','yuv420p','-an',own('qa.mp4'));
 cp.execFileSync('/usr/bin/say',['-o',own('speech.aiff'),'This is a local video editing test. The music follows the words.']);
 ff('-i',own('speech.aiff'),'-af','apad','-t','8','-ar','24000','-ac','1',own('speech.wav'));
 return Object.fromEntries(['qa.wav','qa.png','qa-unused.png','qa.mp4','speech.wav'].map(f=>[f,hash(own(f))]));
}
const child=()=>{
 const proc=cp.spawn(process.env.BR_QA_NODE,[p.join(repo,'mcp/server.cjs')],{cwd:repo,env:process.env,stdio:['pipe','pipe','pipe']});
 const pending=new Map();let id=0;const lines=rl.createInterface({input:proc.stdout});proc.stderr.on('data',s=>process.stderr.write(s));proc.stdin.on('error',()=>{});
 function fail(e){for(const q of pending.values()){clearTimeout(q.timer);q.reject(e)}pending.clear();}
 proc.on('error',fail);proc.on('exit',(c,s)=>fail(Error(`MCP exited ${c??s}`)));
 lines.on('line',l=>{try{const x=JSON.parse(l),q=pending.get(x.id);if(!q)return;clearTimeout(q.timer);pending.delete(x.id);x.error?q.reject(Error(x.error.message)):q.resolve(x.result);}catch(e){fail(e);}});
 const send=o=>proc.stdin.write(JSON.stringify({jsonrpc:'2.0',...o})+'\n');
 return {ask:(method,params)=>new Promise((resolve,reject)=>{const k=++id,timer=setTimeout(()=>{pending.delete(k);reject(Error('STDIO timeout '+method));},29000);pending.set(k,{resolve,reject,timer});send({id:k,method,params});}),notify:(method,params)=>send({method,params}),close:()=>{lines.close();proc.stdin.end();proc.kill();}};
};
async function runSuite(w,report){
 const js=s=>w.executeJavaScript(s,true);
 report.file=await js('location.href'); A.equal(require('node:url').fileURLToPath(report.file),p.join(repo,'index.html'));
 report.browser=await js(`({webgl:!!renderer?.gl && !renderer.gl.isContextLost(),sandbox:typeof require==='undefined',ipc:!!window.nativeMedia})`);A.ok(report.browser.webgl&&report.browser.sandbox&&report.browser.ipc);
 if(await js(`document.querySelector('#directorConnect').textContent==='MCP OFF'`))await js(`document.querySelector('#directorConnect').click()`);
 await until(()=>js(`document.querySelector('#directorConnect').textContent==='MCP ON'`),5000,'MCP ON');
 const sessionDir=p.join(os.homedir(),'.beatrender-mcp-010');A.deepEqual(fs.readdirSync(sessionDir).filter(n=>/^session-\d+\.json$/.test(n)),[`session-${process.pid}.json`]);
 const c=child();let currentCase='discovery';
 try{
 report.identity=await c.ask('initialize',{protocolVersion:'2025-11-25',capabilities:{},clientInfo:{name:'BeatRenderDEV-independent-qa',version:'1'}});
 A.equal(report.identity.serverInfo.version,'0.9.10-dev.2'); c.notify('notifications/initialized',{});
 const {tools}=await c.ask('tools/list',{});report.catalog=tools.map(t=>t.name);A.equal(new Set(report.catalog).size,94);A.equal(report.catalog.length,94);
 const ep=own('requests.ndjson');
 async function call(name,args={},imgOut){const t=Date.now();let r;try{r=await c.ask('tools/call',{name,arguments:args});}catch(e){fs.appendFileSync(ep,JSON.stringify(safe({case:currentCase,name,args,error:e.message,ms:Date.now()-t}))+'\n');throw e;}
  if(r.isError){const e=r.content[0].text;fs.appendFileSync(ep,JSON.stringify(safe({case:currentCase,name,args,error:e,ms:Date.now()-t}))+'\n');throw Error(name+': '+e);}
  const d=JSON.parse(r.content[0].text),image=r.content.find(x=>x.type==='image'); let proof=null;
  if(image){const bytes=Buffer.from(image.data,'base64');A.equal(image.mimeType,'image/jpeg');A.equal(bytes.readUInt16BE(0),0xffd8);A.equal(bytes.readUInt16BE(bytes.length-2),0xffd9);proof={sha256:hex(bytes),bytes:bytes.length,width:d.width,height:d.height};if(imgOut)fs.writeFileSync(own(imgOut),bytes);}
  const summary={keys:Object.keys(d),...(d.status?{status:d.status}:{}),...(d.revision?{revision:d.revision}:{}),...(d.id?{id:d.id}:{}),...(d.error?{jobError:d.error}:{}),...(proof?{image:proof}:{})};
  fs.appendFileSync(ep,JSON.stringify(safe({case:currentCase,name,args,ms:Date.now()-t,...summary}))+'\n');
  return proof?{...d,image:proof}:d;
 }
 const state=()=>call('get_state'), rev=async()=> (await state()).revision, wcall=async(name,args)=>call(name,{revision:await rev(),...args});
 const stable=x=>({assets:x.assets,tracks:x.tracks,clips:x.clips,effects:x.effects,audio:x.audio});
 const untilJob=(id,ms=900000)=>until(async()=>{const j=await call('get_job',{jobId:id});return ['done','failed','partial','canceled'].includes(j.status)&&j;},ms,'job '+id);
 const start=async(name,args)=>{const j=await wcall(name,args);A.equal(j.status,'queued');A.ok(j.id);return j;};
 const job=async(name,args,want='done')=>{const j=await start(name,args),end=await untilJob(j.id);A.equal(end.status,want,end.error||JSON.stringify(end.result));return end;};
 const err=(fn,re)=>A.rejects(fn,re);
 const nrows=report.tests;
 async function t(name,fn){currentCase=name;const startAt=Date.now();let row;try{row={name,status:'PASS',evidence:await fn()};}catch(e){row={name,status:'FAIL',error:e.message};}row.ms=Date.now()-startAt;nrows.push(row);emit('CASE',row);return row.evidence;}
 const read=(name,test)=>t(name,async()=>test(await call(name)));
 const jpg=async(f)=>{const x=await call('preview_frame',{},f);A.ok(x.rendered&&x.image.width>0&&x.image.height>0);return x;};

 // Dedicated smoke: real Electron, WebGL, Whisper, native project and MP4;
 // ONLY the file chooser responses are fixtures.
 await t('identity',async()=>{const s=await state();A.equal(s.appVersion,'0.9.10');A.equal(s.mcpVersion,'0.9.10-dev.2');A.equal(s.assets.length,0);return {tools:report.catalog.length,version:s.appVersion};});
 await t('local_asr',async()=>{
  const e=await call('get_lyrics_engine');A.equal(e.ready,true);
  pick('open','speech.wav');await job('start_media_import',{kind:'audio'});
  const j=await job('start_lyrics_transcription',{start:0,end:7.8,language:'en',maxWords:7,replaceExisting:false});
  const l=await call('get_lyrics');A.ok(l.words>0&&l.cues.length>0);A.ok(l.cues.every(x=>x.start>=0&&x.end<=7.800001&&x.words.length>0));
  return {words:l.words,blocks:l.blocks,estimatedWords:l.estimatedWords,recognition:j.result?.track?.lastRecognition||null,fixture:'macOS synthesized speech; singing accuracy not tested'};
 });
 let photos=[];
 await t('music_and_assets',async()=>{pick('open','qa.wav');await job('start_media_import',{kind:'audio',replaceAudio:true});A.equal((await call('get_lyrics')).blocks,0);pick('open','qa.png');await job('start_media_import',{kind:'images'});pick('open','qa-unused.png');await job('start_media_import',{kind:'images'});photos=(await state()).assets.filter(a=>a.kind==='image');A.equal(photos.length,2);await wcall('reset_visual_effects',{scopes:['all_global']});return {photos:photos.length};});
 A.ok(photos.length===2,'required media missing');
 await t('rhythm_plan_and_motion',async()=>{
  const m=await until(async()=>{const v=await call('analyze_music',{start:0,end:6,maxEvents:32});return v.status==='ready'&&v;},60000,'PRISM');A.ok(m.events.length);
  const plan=await call('plan_rhythm_montage',{assetIds:photos.map(a=>a.id),start:0,end:4,minShot:.25,maxShot:2.8,targetShot:1.5,style:'clean',motion:true,replaceExisting:true});
  A.ok(plan.clips.length>=2&&plan.clips.every(c=>c.motion));
  await wcall('apply_montage',{clips:plan.clips,effects:plan.effects,replaceExisting:true});
  const s=await state();A.ok(s.clips.every(c=>c.motion));
  await wcall('apply_video_edits',{authorized:true,operations:[{type:'motion_preset',clipId:s.clips[0].id,name:'Slow push'}]});
  const a=await call('get_edit_analysis',{track:1});A.ok(typeof a==='object');
  return {shots:plan.clips.length,cuts:plan.cutTimes.length,motion:true,analysis:a};
 });
 await t('text_edit_and_history',async()=>{
  await wcall('edit_lyrics',{operations:[{type:'add',start:0,end:1,text:'TEST CAPTION',style:{animation:'none',size:13,enter:0,exit:0,y:50}}]});
  const l=await call('get_lyrics'),id=l.cues[0].id;A.equal(l.cues[0].text,'TEST CAPTION');
  await wcall('edit_lyrics',{operations:[{type:'word',id,index:0,text:'EDITED'}]});A.equal((await call('get_lyrics')).cues[0].text,'EDITED CAPTION');
  await wcall('lyrics_history',{action:'undo'});A.equal((await call('get_lyrics')).cues[0].text,'TEST CAPTION');
  await wcall('lyrics_history',{action:'redo'});A.equal((await call('get_lyrics')).cues[0].text,'EDITED CAPTION');
  A.equal(await js("document.querySelectorAll('#lyricsTrack .lyricsClip').length"),1);
  return {editable:true,undo:true,redo:true,realTextLane:true};
 });
 await t('preview_text_pixels',async()=>{
  await call('seek',{time:.5});const on=await jpg('text-on.jpg');
  await wcall('edit_lyrics',{operations:[{type:'enable',enabled:false}]});const off=await jpg('text-off.jpg');
  A.notEqual(on.image.sha256,off.image.sha256);
  await wcall('edit_lyrics',{operations:[{type:'enable',enabled:true}]});
  return {on:on.image.sha256,off:off.image.sha256};
 });
 await t('portable_project',async()=>{
  const before=await state(),textBefore=(await call('get_lyrics')).cues;
  A.equal(before.audio.prismStatus,'ready','Expected completed rhythm analysis before saving');
  pick('save','lyrics-editor.beatrender');await job('start_project_operation',{operation:'save_as',authorized:true});
  await wcall('edit_lyrics',{operations:[{type:'enable',enabled:false}]});
  pick('open','lyrics-editor.beatrender');const opened=await job('start_project_operation',{operation:'open',authorized:true,discardUnsaved:true});
  const restored=await until(async()=>{const q=await state();return q.audio.ready&&!q.busy&&q;},10000,'project media ready');
  A.equal(restored.audio.driver,before.audio.driver);A.equal(restored.audio.duration,before.audio.duration);A.deepEqual(restored.clips,before.clips);
  const l=await call('get_lyrics');A.deepEqual(l.cues,textBefore);A.equal(l.enabled,true);
  // PRISM is derived data, not saved in the project archive. Classic mode
  // intentionally leaves it idle until an explicit analyze_music request.
  const initialPrismStatus=restored.audio.prismStatus;
  const analysis=await until(async()=>{const q=await call('analyze_music',{start:0,end:6,maxEvents:32});if(q.status==='failed')throw Error('Restored PRISM analysis failed: '+q.detail);return q.status==='ready'&&q;},60000,'regenerated PRISM after project reopen');
  A.ok(analysis.events.length>0&&analysis.windows.length>0);
  const after=await state();A.equal(after.audio.prismStatus,'ready');A.deepEqual(after.clips,before.clips);A.deepEqual((await call('get_lyrics')).cues,textBefore);
  return {archiveBytes:fs.statSync(own('lyrics-editor.beatrender')).size,sha256:hash(own('lyrics-editor.beatrender')),openStatus:opened.status,driver:restored.audio.driver,initialPrismStatus,finalPrismStatus:after.audio.prismStatus,attacks:analysis.events.length,lyrics:true,motion:true};
 });
 await t('actual_mp4_overlay',async()=>{
  await wcall('set_audio_driver',{driver:'classic'});await wcall('set_editor_controls',{controls:{start:0,end:1,fps:'30',format:'0',codec:'mp4'}});
  const render=async(name)=>{pick('save',name);const start=Date.now();const j=await job('start_export',{authorized:true});const elapsedMs=Date.now()-start;const f=own(name);
   const probe=JSON.parse(cp.execFileSync('ffprobe',['-v','error','-show_entries','stream=codec_name,codec_type,width,height,nb_frames,duration','-of','json',f],{encoding:'utf8'}));
   A.ok(probe.streams.some(x=>x.codec_name==='h264'&&Number(x.nb_frames)>0));A.ok(probe.streams.some(x=>x.codec_name==='aac'));
   cp.execFileSync('ffmpeg',['-v','error','-i',f,'-f','null','-']);
   const pixels=cp.execFileSync('ffmpeg',['-v','error','-ss','0.5','-i',f,'-frames:v','1','-f','rawvideo','-pix_fmt','rgb24','-'],{maxBuffer:24*1024*1024});A.equal(pixels.length,1920*1080*3);
   return {pixels,elapsedMs,streams:probe.streams,bytes:fs.statSync(f).size,sha256:hash(f),report:j.result?.report||null};
  };
  await wcall('edit_lyrics',{operations:[{type:'enable',enabled:false}]});const off=await render('without-lyrics.mp4');
  await wcall('edit_lyrics',{operations:[{type:'enable',enabled:true}]});const on=await render('with-lyrics.mp4');
  let changed=0,abs=0;for(let i=0;i<on.pixels.length;i+=3){const delta=Math.abs(on.pixels[i]-off.pixels[i])+Math.abs(on.pixels[i+1]-off.pixels[i+1])+Math.abs(on.pixels[i+2]-off.pixels[i+2]);if(delta>60)changed++;abs+=delta}
  A.ok(changed>1000,'expected a visible caption difference in decoded MP4');
  const mv=await wcall('set_spectrum_overlay',{settings:{enabled:true,style:'neuralSpectrum',followDirector:false,x:50,y:50,width:70,height:65,scale:100,opacity:90,neuralColor:'#35ded0',graphOpacity:85,neuralOpacity:100}});
  A.equal(mv.spectrumOverlay.style,'neuralSpectrum');A.equal(mv.spectrumOverlay.neuralColor,'#35ded0');
  const withMV=await render('with-musicvisualizer.mp4');let spectrumChanged=0;
  for(let i=0;i<on.pixels.length;i+=3)if(Math.abs(withMV.pixels[i]-on.pixels[i])+Math.abs(withMV.pixels[i+1]-on.pixels[i+1])+Math.abs(withMV.pixels[i+2]-on.pixels[i+2])>60)spectrumChanged++;
  A.ok(spectrumChanged>1000,'expected visible MusicVisualizer in decoded MP4');
  await wcall('set_spectrum_overlay',{settings:{graphOpacity:0,neuralOpacity:100}});
  const neuralOnly=await render('musicvisualizer-neural-only.mp4');let neuralChanged=0;
  for(let i=0;i<on.pixels.length;i+=3)if(Math.abs(neuralOnly.pixels[i]-on.pixels[i])+Math.abs(neuralOnly.pixels[i+1]-on.pixels[i+1])+Math.abs(neuralOnly.pixels[i+2]-on.pixels[i+2])>30)neuralChanged++;
  A.ok(neuralChanged>50,'expected separately visible neural network in decoded MP4');delete neuralOnly.pixels;
  await wcall('set_spectrum_overlay',{settings:{enabled:false,style:'bars'}});
  delete withMV.pixels;delete on.pixels;delete off.pixels;
  return {off,on,withMusicVisualizer:withMV,neuralOnly,neuralChangedPixels:neuralChanged,spectrumChangedPixels:spectrumChanged,changedPixels:changed,meanAbsoluteDelta:abs/(1920*1080*3),note:'one-second A/B smoke, not a long-song speed benchmark'};
 });
 }finally{c.close();if(await js("document.querySelector('#directorConnect').textContent==='MCP ON'")){await js("document.querySelector('#directorConnect').click()");await until(()=>js("document.querySelector('#directorConnect').textContent==='MCP OFF'"),3000,'MCP OFF').catch(()=>{});}}
}
const report={tested,mode,arch:process.arch,electron:process.versions.electron,platform:process.platform,fixtures:fixtures(),tests:[],dialogTrace};
let finished=false;
function finish(e){if(finished)return;finished=true;if(e)report.fatal=String(e.stack||e);report.sourcesUnchanged=Object.entries(report.fixtures).every(([f,h])=>hash(own(f))===h);report.remainingDialogs=selections.length;report.counts=Object.fromEntries(['PASS','FAIL'].map(s=>[s,report.tests.filter(t=>t.status===s).length]));fs.writeFileSync(own('results.json'),JSON.stringify(safe(report),null,2)+'\n');emit('SUMMARY',{counts:report.counts,fatal:report.fatal||null,sourcesUnchanged:report.sourcesUnchanged,remainingDialogs:report.remainingDialogs});app.exit(e||report.counts.FAIL||!report.sourcesUnchanged?1:0);}
const watchdog=setTimeout(()=>finish(Error('QA watchdog')),1500000);
app.once('browser-window-created',(_e,b)=>{b.webContents.once('did-finish-load',()=>runSuite(b.webContents,report).then(()=>{clearTimeout(watchdog);finish()},e=>{clearTimeout(watchdog);finish(e)}));});
require(p.join(repo,'desktop/main.cjs'));
