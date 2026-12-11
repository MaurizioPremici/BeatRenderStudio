# Runner riproducibile BeatRenderDEV — collaudo MCP

Eseguire su macOS ARM64 con Node, FFmpeg/ffprobe e Electron 40.10.6. Richiede Git, il checkout DEV separato e il build `npm run build:prism` nella copia DEV. Il runner controlla l’hash esatto e rifiuta una worktree sporca. Non riutilizzare la directory di un run precedente. Non aprire progetti utente.

Recuperare questo file dal repository, impostare `DOC` al percorso assoluto di questa pagina e usare il launcher sotto. Il test del download usa il file pubblico [MDN CC0 flower.mp4](https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4) e richiede rete e yt-dlp. Per la modalità nativa impostare `DIALOGS=native` (invece di `fixture`): osservare le righe `DIALOG`, annullare il primo picker e poi scegliere nell’ordine `qa.png`, `qa.mp4`, `qa.wav`, salvare/riaprire `native.beatrender` e salvare `native.mp4` nella directory stampata. Questo secondo passaggio è un test separato, non sostituisce i 54 casi deterministici.

```bash
r="$HOME/BeatRenderDEV"
# Il report è pubblicato su un commit di sola documentazione successivo.
# Se il checkout non è già sul commit candidato esatto, usare una worktree DEV separata.
tested=c971d13bd7ed078532d35d6222a86d1e6d22fa19
repo="$r/repo"
if [[ "$(git -C "$repo" rev-parse HEAD)" != "$tested" ]]; then
  repo="$r/qa-source-c971d13"
  git -C "$r/repo" worktree add --detach "$repo" "$tested"
fi
(cd "$repo" && npm run build:prism)
qa="$r/qa-reproduction"
mkdir -p "$qa" "$r/evidence"
python3 -c 'from pathlib import Path; import sys; text=Path(sys.argv[1]).read_text(); Path(sys.argv[2]).write_text(text.split("```javascript\n",1)[1].split("\n```",1)[0]+"\n")' "$DOC" "$qa/runner.cjs"
printf '%s\n' '{"name":"beatrenderdev-qa-099","version":"0.9.8","private":true,"main":"runner.cjs"}' > "$qa/package.json"
run="$(mktemp -d "$r/evidence/mcp099.XXXXXXXX")"
mkdir -m 700 "$run/home" "$run/tmp" "$run/electron"
node_bin="$(node -p 'process.execPath')"
printf 'Directory del collaudo: %s\n' "$run"
(
  unset BEATRENDER_PID ELECTRON_RUN_AS_NODE NODE_OPTIONS
  export BR_QA_ROOT="$r" BR_QA_REPO="$repo" BR_QA_RUN="$run" BR_QA_NODE="$node_bin" BR_QA_DIALOGS="${DIALOGS:-fixture}"
  export HOME="$run/home" TMPDIR="$run/tmp/"
  cd "$repo"
  "$r/runtime/node_modules/electron/dist/Electron.app/Contents/MacOS/Electron" "$qa" "--user-data-dir=$run/electron" 2>&1 | tee "$run/run.log"
  exit "${PIPESTATUS[0]}"
)
```

La build `runtime/` può essere ricreata con `npm --prefix "$HOME/BeatRenderDEV/runtime" install --save-exact electron@40.10.6` se non è già presente. Conservare gli output in `evidence`, non aggiungere media o profili al repository.

## Runner (da copiare fuori dal checkout)

```javascript
'use strict';
// External QA client and Electron harness: never install in the application checkout.
const {app,dialog}=require('electron'), A=require('node:assert/strict'), fs=require('node:fs'), p=require('node:path'), os=require('node:os'), cp=require('node:child_process'), rl=require('node:readline'), crypto=require('node:crypto');
const root=fs.realpathSync(process.env.BR_QA_ROOT), repo=fs.realpathSync(process.env.BR_QA_REPO||p.join(root,'repo')), run=fs.realpathSync(process.env.BR_QA_RUN), mode=process.env.BR_QA_DIALOGS||'fixture';
const hex=b=>crypto.createHash('sha256').update(b).digest('hex'), hash=f=>hex(fs.readFileSync(f)), own=f=>p.join(run,f), file=(f)=>fs.existsSync(own(f));
const safe=(x)=>JSON.parse(JSON.stringify(x,(k,v)=>typeof v==='string'?v.split(run).join('<RUN>').split(repo).join('<DEV>').split(root).join('<ROOT>'):v));
A.ok(repo===p.join(root,'repo')||repo.startsWith(root+'/')); A.ok(run.startsWith(root+'/evidence/')); A.equal(os.homedir(),own('home')); A.equal(process.env.BEATRENDER_PID,undefined);
const git=(...a)=>cp.execFileSync('git',a,{cwd:repo,encoding:'utf8'}).trim(), tested='c971d13bd7ed078532d35d6222a86d1e6d22fa19';
A.equal(git('rev-parse','HEAD'),tested); A.equal(git('status','--porcelain'),'');
app.setName('BeatRenderDEV QA 0.9.9'); for(const [k,d] of Object.entries({userData:'electron',sessionData:'session',logs:'logs',home:'home',temp:'tmp'})){fs.mkdirSync(own(d),{recursive:true,mode:0o700});app.setPath(k,own(d));}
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
 return Object.fromEntries(['qa.wav','qa.png','qa-unused.png','qa.mp4'].map(f=>[f,hash(own(f))]));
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
 const sessionDir=p.join(os.homedir(),'.beatrender-mcp');A.deepEqual(fs.readdirSync(sessionDir).filter(n=>/^session-\d+\.json$/.test(n)),[`session-${process.pid}.json`]);
 const c=child();let currentCase='discovery';
 try{
 report.identity=await c.ask('initialize',{protocolVersion:'2025-11-25',capabilities:{},clientInfo:{name:'BeatRenderDEV-independent-qa',version:'1'}});
 A.equal(report.identity.serverInfo.version,'0.9.9-dev.2'); c.notify('notifications/initialized',{});
 const {tools}=await c.ask('tools/list',{});report.catalog=tools.map(t=>t.name);A.equal(new Set(report.catalog).size,54);A.equal(report.catalog.length,54);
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
 const untilJob=(id,ms=mode==='native'?120000:30000)=>until(async()=>{const j=await call('get_job',{jobId:id});return ['done','failed','partial','canceled'].includes(j.status)&&j;},ms,'job '+id);
 const start=async(name,args)=>{const j=await wcall(name,args);A.equal(j.status,'queued');A.ok(j.id);return j;};
 const job=async(name,args,want='done')=>{const j=await start(name,args),end=await untilJob(j.id);A.equal(end.status,want,end.error||JSON.stringify(end.result));return end;};
 const err=(fn,re)=>A.rejects(fn,re);
 const nrows=report.tests;
 async function t(name,fn){currentCase=name;const startAt=Date.now();let row;try{row={name,status:'PASS',evidence:await fn()};}catch(e){row={name,status:'FAIL',error:e.message};}row.ms=Date.now()-startAt;nrows.push(row);emit('CASE',row);return row.evidence;}
 const read=(name,test)=>t(name,async()=>test(await call(name)));
 const jpg=async(f)=>{const x=await call('preview_frame',{},f);A.ok(x.rendered&&x.image.width>0&&x.image.height>0);return x;};
 const snap=()=>call('get_visual_state');
 const manual={version:1,enabled:true,mode:'manual',intensity:100,cues:[{label:'QA fixed bright cue',start:0,end:1.9,composition:'overlay',fadeIn:0,fadeOut:0,colors:{brightness:145}}]};
 let photo,unused,video;
 await read('get_state',s=>{A.ok(s.revision);A.equal(s.appVersion,'0.9.8');A.equal(s.assets.length,0);return {appVersion:s.appVersion,empty:true};});
 if(mode==='native'){
  // Native UI rerun: the operator selects the printed exact fixture/output; no picker responses are simulated.
  await t('start_media_import',async()=>{pick('open',null);const cancel=await job('start_media_import',{kind:'images'},'canceled');pick('open','qa.png');const im=await job('start_media_import',{kind:'images'});photo=im.result.assets[0];pick('open','qa.mp4');const vid=await job('start_media_import',{kind:'videos'});pick('open','qa.wav');const wav=await job('start_media_import',{kind:'audio'});return {cancel:cancel.status,image:photo,video:vid.result.assets[0],audio:wav.result};});
  await t('start_project_operation',async()=>{pick('save','native.beatrender');const saved=await job('start_project_operation',{operation:'save_as',authorized:true});pick('open','native.beatrender');const opened=await job('start_project_operation',{operation:'open',authorized:true,discardUnsaved:true});return {saved:saved.result,opened:opened.result,sha256:hash(own('native.beatrender'))};});
  await t('start_export',async()=>{await wcall('apply_montage',{replaceExisting:true,clips:[{assetId:photo?.id||'missing',start:0,out:2}],effects:[]});await wcall('set_editor_controls',{controls:{start:0,end:1}});pick('save','native.mp4');const j=await job('start_export',{authorized:true});return {status:j.status,sha256:hash(own('native.mp4'))};});
  return;
 }
 await t('start_media_import',async()=>{
  pick('open',null);const q=await start('start_media_import',{kind:'images'});report.firstJob=q.id;const d0=await untilJob(q.id);A.equal(d0.status,'canceled');A.equal((await state()).assets.length,0);
  pick('open','qa.png');photo=(await job('start_media_import',{kind:'images'})).result.assets[0];pick('open','qa-unused.png');unused=(await job('start_media_import',{kind:'images'})).result.assets[0];
  pick('open','qa.mp4');video=(await job('start_media_import',{kind:'videos'})).result.assets[0];pick('open','qa.wav');const a=await job('start_media_import',{kind:'audio'});const s=await state();A.equal(s.assets.length,3);A.equal(s.audio.ready,true);A.equal(s.audio.duration,8);A.equal(a.result.duration,8);
  const denied=await job('start_media_import',{kind:'audio'},'failed');A.match(denied.error,/replaceAudio/);return {images:2,videos:1,audioSeconds:8,fileDialog:'fixture seam',cancel:d0.status,replaceGuard:denied.error};});
 await t('get_jobs',async()=>{const d=await call('get_jobs');A.equal(d.active,null);A.ok(d.jobs.some(j=>j.id===report.firstJob));return {records:d.jobs.length,active:d.active};});
 await t('get_job',async()=>{const j=await call('get_job',{jobId:report.firstJob||'missing'});A.equal(j.status,'canceled');await err(()=>call('get_job',{jobId:'unknown-qa-job'}),/Unknown editor job/);return {status:j.status,invalidIdRejected:true};});
 await read('get_effects',s=>{A.equal(s.effects.length,36);return {effects:s.effects.length,bands:s.bands};});
 await read('get_visual_state',s=>{A.equal(Object.keys(s.colors).length,9);A.equal(Object.keys(s.effects).length,36);A.ok(s.fxLab&&s.spectrumOverlay&&s.controls);return {colors:9,effects:36,fxLab:true,overlay:true};});
 await read('get_editor_schema',s=>{A.equal(s.colors.brightness.neutral,100);A.ok(s.resetScopes.includes('fx_lab'));A.equal(s.effects.length,36);return {effects:36,neutralBrightness:100,resetScopes:s.resetScopes};});
 await read('get_global_effects',s=>{A.equal(Object.keys(s.effects).length,36);A.ok(Object.values(s.effects).some(e=>!e.on));return {effects:36,includesDisabled:true};});
 await read('get_color_grading',s=>{A.equal(Object.keys(s.colors).length,9);A.equal(s.limits.hue.neutral,0);return {controls:9};});
 await read('get_fx_lab',s=>{A.equal(s.solo,false);A.ok(s.fxLab&&s.schema);return {enabled:s.fxLab.enabled,solo:s.solo};});
 await read('get_director',s=>{A.equal(s.director,null);return {initialDirector:null};});
 await read('get_editor_controls',s=>{A.ok(s.schema.start&&s.schema.audioDriver);A.equal(typeof s.controls.softVignette,'number');return {controls:Object.keys(s.controls).length,framing:s.controls.fit};});
 await read('get_dj_mixer',s=>{A.equal(typeof s.requested.enabled,'boolean');A.ok(s.effective&&s.schema);return {enabled:s.requested.enabled,ready:s.ready};});
 await read('get_transport',s=>{A.equal(s.playing,false);A.equal(s.duration,8);return {duration:s.duration,playing:s.playing,monitorVolume:s.monitorVolume};});
 await read('get_project_status',s=>{A.equal(s.name,null);A.equal(typeof s.dirty,'boolean');return {name:s.name,dirty:s.dirty};});
 await read('get_preset_library',s=>{A.deepEqual(s.presets,[]);return {presets:s.presets,current:s.current};});
 await read('get_preset',s=>{A.ok(s.preset.name&&s.preset.colors&&s.preset.controls);return {name:s.preset.name,brightness:s.preset.colors.brightness};});
 await t('set_audio_driver',async()=>{for(const driver of ['classic','hybrid','prism']){await wcall('set_audio_driver',{driver});A.equal((await state()).audio.driver,driver);}return {drivers:['classic','hybrid','prism']};});
 await t('analyze_music',async()=>{const x=await until(async()=>{const v=await call('analyze_music',{start:0,end:6,maxEvents:32});return v.status==='ready'&&v;},14000,'PRISM');A.ok(x.events.length&&x.windows.length);return {attacks:x.events.length,windows:x.windows.length,duration:x.duration};});
 let spec;
 const spectraReady=async()=>until(async()=>{const s=await call('spectra_extract');return s.status==='ready'&&s;},16000,'Spectra');
 await t('spectra_extract',async()=>{spec=await spectraReady();A.ok(spec.analysisId);return {status:spec.status,sourceDuration:spec.sourceDuration,summary:spec.summary&&{attackCount:spec.summary.attackCount,frames:spec.summary.frameCount}};});
 await t('spectra_get_map',async()=>{const analysisId=spec?.analysisId||'missing';const a=await call('spectra_get_map',{analysisId,view:'frames',limit:3});A.equal(a.analysisId,analysisId);A.ok(a.nextCursor>0,JSON.stringify(a).slice(0,550));const b=await call('spectra_get_map',{analysisId,view:'frames',limit:3,cursor:a.nextCursor});A.notDeepEqual(a,b);return {view:'frames',nextCursor:a.nextCursor,page2:b.nextCursor};});
 await read('spectra_director_schema',s=>{A.equal(s.directorSchema.version,1);A.equal(s.effects.length,36);return {schema:s.directorSchema.version,effects:s.effects.length};});
 await t('inspect_media',async()=>{const a=await call('inspect_media',{assetId:photo?.id||'missing'},'source.jpg'),b=await call('inspect_media',{assetId:video?.id||'missing',sourceTime:.5},'video.jpg');A.equal(a.kind,'image');A.equal(b.kind,'video');A.notEqual(a.image.sha256,b.image.sha256);await err(()=>call('inspect_media',{assetId:video.id,sourceTime:20}),/outside video/);return {photo:a.image,video:b.image,invalidTimestampRejected:true};});
 await t('plan_montage',async()=>{const b=await state();const d=await call('plan_montage',{assetIds:[photo?.id||'missing'],start:0,end:3,attacksPerCut:2,style:'clean',replaceExisting:false});A.ok(d.clips.length);A.deepEqual(stable(await state()),stable(b));return {proposedClips:d.clips.length,unchanged:true};});
 await t('apply_montage',async()=>{const d=await wcall('apply_montage',{replaceExisting:false,clips:[{ref:'qa-photo',assetId:photo?.id||'missing',start:0,out:3,track:1},{ref:'qa-video',assetId:video?.id||'missing',start:3,out:1,track:1}],effects:[]});A.equal(d.clips,2);const s=await state();A.equal(s.clips.length,2);await err(()=>wcall('apply_montage',{replaceExisting:false,clips:[{assetId:photo.id,start:.5,out:1,track:1}]}),/overlap/i);A.deepEqual(stable(await state()),stable(s));return {clips:d.clips,overlapRejected:true};});
 await t('edit_timeline',async()=>{const s=await state(),id=s.clips[0]?.id||'missing';await wcall('edit_timeline',{operations:[{type:'effect',effect:{key:'bloom',clipId:id,start:1.8,end:2.5,value:35,mode:'constant'}},{type:'visibility',track:1,visible:true}]});const b=await state();A.equal(b.effects.length,1);await err(()=>wcall('edit_timeline',{operations:[{type:'remove_effect',effectId:b.effects[0].id},{type:'remove',clipId:'missing'}]}),/Unknown clip/);A.deepEqual(stable(await state()),stable(b));return {effects:1,batchRollbackVerified:true};});
 await t('undo',async()=>{await wcall('undo',{});const d=await state();A.equal(d.effects.length,0);A.equal(d.clips.length,2);return {effects:0,clips:2};});
 await t('redo',async()=>{await wcall('redo',{});const d=await state();A.equal(d.effects.length,1);return {effects:1};});
 await t('seek',async()=>{const d=await call('seek',{time:.6});A.equal(d.cursor,.6);A.equal((await state()).playing,false);return {cursor:d.cursor,paused:true};});
 await t('preview_frame',async()=>{const f=await jpg('preview-initial.jpg');A.ok(f.clipId);return f.image;});
 await t('set_global_effects',async()=>{const vs=await snap(),s=await state();await err(()=>call('set_global_effects',{revision:'stale',effects:{bloom:{on:false}}}),/Stale/);await wcall('set_global_effects',{effects:{vignette:{on:true,value:38,mode:'constant'}}});const d=await call('get_global_effects');A.equal(d.effects.vignette.value,38);A.deepEqual((await snap()).fxLab,vs.fxLab);A.deepEqual(stable(await state()),stable(s));return {vignette:d.effects.vignette,staleRejected:true};});
 await t('set_color_grading',async()=>{const s=await state();await wcall('set_color_grading',{colors:{brightness:132,green:107}});const d=await call('get_color_grading');A.equal(d.colors.brightness,132);A.equal(d.colors.green,107);A.deepEqual(stable(await state()),stable(s));return {brightness:132,green:107};});
 await t('set_fx_lab',async()=>{await wcall('set_fx_lab',{settingsJson:JSON.stringify({enabled:true,effects:{prismaticRefraction:{on:true,amount:26,mode:'constant'}}})});const d=await call('get_fx_lab');A.equal(d.fxLab.effects.prismaticRefraction.amount,26);return {effect:'prismaticRefraction',amount:26,enabled:d.fxLab.enabled};});
 await t('set_director',async()=>{const b=await jpg('director-before.jpg'),f=(await call('get_fx_lab')).fxLab;await wcall('set_director',{directorJson:JSON.stringify(manual),replaceExisting:false});const s=await call('get_director');A.equal(s.director.cues.length,1);A.deepEqual((await call('get_fx_lab')).fxLab,f);const a=await jpg('director-after.jpg');A.notEqual(a.image.sha256,b.image.sha256);await err(()=>wcall('set_director',{directorJson:'null',replaceExisting:false}),/replaceExisting/);return {before:b.image.sha256,after:a.image.sha256,fxLabPreserved:true,requiresReplace:true};});
 await t('spectra_apply_director',async()=>{const lab=(await call('get_fx_lab')).fxLab,analysisId=spec?.analysisId||'missing';const presetJson=JSON.stringify({version:1,name:'QA Spectra visual proof',director:{...manual,cues:[{...manual.cues[0],colors:{brightness:75}}]}});await err(()=>wcall('spectra_apply_director',{analysisId:'obsolete',presetJson,replaceExisting:true}),/Stale Spectra/);const b=await jpg('spectra-before.jpg');const v=await wcall('spectra_apply_director',{analysisId,presetJson,replaceExisting:true});const a=await jpg('spectra-after.jpg');A.notEqual(a.image.sha256,b.image.sha256);A.equal(v.cues,1);A.deepEqual((await call('get_fx_lab')).fxLab,lab);return {cues:v.cues,before:b.image.sha256,after:a.image.sha256,fxLabPreserved:true};});
 await t('spectra_cancel',async()=>{const v=await call('spectra_extract',{force:true});const d=await call('spectra_cancel');A.equal(d.status,'canceled',`start=${v.status}; end=${d.status}`);A.ok(await spectraReady());return {started:v.status,stopped:d.status,restart:'ready'};});
 await t('set_spectrum_overlay',async()=>{const s=await state();const d=await wcall('set_spectrum_overlay',{settings:{enabled:true,followDirector:false,style:'dots',opacity:93,colorA:'#20A0F0'}});A.equal(d.spectrumOverlay.enabled,true);A.equal(d.spectrumOverlay.style,'dots');A.deepEqual(stable(await state()),stable(s));return {style:d.spectrumOverlay.style,enabled:true};});
 await t('set_editor_controls',async()=>{const b=await snap();await wcall('set_editor_controls',{controls:{softVignette:37,showVisualizer:true,sensitivity:124}});const a=await call('get_editor_controls');A.equal(a.controls.softVignette,37);A.equal(a.controls.showVisualizer,true);A.equal(a.controls.sensitivity,124);A.deepEqual((await snap()).fxLab,b.fxLab);return {softVignette:37,circular:true,sensitivity:124};});
 await t('reset_visual_effects',async()=>{const s=await state(),v=await snap(),before=await jpg('neutral-before.jpg');await wcall('reset_visual_effects',{scopes:['all_global']});const a=await snap(),after=await jpg('neutral-after.jpg');A.ok(Object.values(a.effects).every(x=>!x.on));for(const [k,o] of Object.entries((await call('get_editor_schema')).colors))A.equal(a.colors[k],o.neutral);A.equal(a.fxLab.enabled,false);A.deepEqual(a.fxLab.effects,v.fxLab.effects);A.equal(a.director.enabled,false);A.equal(a.spectrumOverlay.enabled,false);A.equal(a.controls.softVignette,0);A.equal(a.controls.showVisualizer,false);A.deepEqual(stable(await state()),stable(s));for(const k of Object.keys(v.controls).filter(k=>!['softVignette','showVisualizer'].includes(k)))A.equal(a.controls[k],v.controls[k],k);A.notEqual(before.image.sha256,after.image.sha256);const source=await call('inspect_media',{assetId:photo.id},'neutral-source.jpg');return {before:before.image,after:after.image,source:source.image,retainedTimelineRegions:s.effects.length,audioFramingResolutionUnchanged:true};});
 await t('transport_action',async()=>{const tr=(action,more={})=>wcall('transport_action',{action,...more});await tr('set_in',{time:.2});await tr('set_out',{time:2});A.equal((await tr('loop_on')).loop,true);A.equal((await tr('loop_off')).loop,false);A.equal((await tr('mute')).monitorMuted,true);A.equal((await tr('unmute')).monitorMuted,false);A.ok(Math.abs((await tr('volume',{volume:.72})).monitorVolume-.72)<.011);const n=await tr('next_frame'),b=await tr('prev_frame');A.ok(n.cursor>b.cursor);A.equal((await tr('play')).playing,true);await sleep(120);A.equal((await tr('pause')).playing,false);await tr('clear_loop');const end=await call('get_transport');A.equal(end.in,null);A.equal(end.out,null);return {actions:12,cursor:end.cursor,playing:end.playing,loop:end.loop};});
 await t('set_dj_mixer',async()=>{await wcall('set_dj_mixer',{settings:{enabled:true,low:3,fader:87}});const d=await call('get_dj_mixer');A.equal(d.requested.low,3);A.equal(d.requested.enabled,true);A.equal(d.requested.fader,87);await wcall('set_dj_mixer',{settings:{enabled:false,low:0,fader:100}});return {requested:{enabled:true,low:3,fader:87},effective:d.effective.low,ready:d.ready,adapterError:d.error};});
 await t('edit_cues',async()=>{const s=await state(),edit=operations=>wcall('edit_cues',{operations});const d=await edit([{type:'add',time:1.1,name:'QA marker',color:'#AA3377'}]);const id=d.created[0];A.ok(id);A.notEqual(d.revision,s.revision);A.equal((await state()).revision,d.revision);await err(()=>edit([{type:'edit',cueId:id,name:'should roll back'},{type:'remove',cueId:'missing'}]),/Unknown cue ID/);A.equal((await state()).cues[0].name,'QA marker');await edit([{type:'edit',cueId:id,time:1.2}]);A.equal((await edit([{type:'undo'}])).cues[0].time,1.1);A.equal((await edit([{type:'redo'}])).cues[0].time,1.2);return {created:1,atomicBatch:true,history:true,revisionUpdated:true};});
 await t('preset_action',async()=>{const f='QA disposable preset';await wcall('preset_action',{action:'save',name:f,confirmed:true});A.ok((await call('get_preset_library')).presets.includes(f));const s=await call('get_preset',{name:f});A.equal(s.preset.name,f);await err(()=>wcall('preset_action',{action:'save',name:f,confirmed:true}),/replaceExisting/);await wcall('set_color_grading',{colors:{brightness:120}});await wcall('preset_action',{action:'load',name:f,confirmed:true});A.equal((await call('get_color_grading')).colors.brightness,s.preset.colors.brightness);await wcall('preset_action',{action:'delete',name:f,confirmed:true});A.ok(!(await call('get_preset_library')).presets.includes(f));return {save:true,load:true,delete:true,overwriteGuard:true};});
 await t('diagnostics_start',async()=>{const d=await wcall('diagnostics_start',{durationSeconds:4,pixelProbe:false});A.equal(d.status,'capturing');await sleep(400);return {status:d.status,durationSeconds:d.durationSeconds};});
 await t('diagnostics_stop',async()=>{const d=await call('diagnostics_stop');A.equal(d.status,'completed');A.ok(d.counts.frames>0);return {status:d.status,counts:d.counts};});
 await t('get_diagnostic_report',async()=>{const d=await call('get_diagnostic_report',{section:'frames',cursor:0,limit:2});A.equal(d.status,'completed');A.equal(d.rows.length,2);const n=await call('get_diagnostic_report',{section:'frames',cursor:d.nextCursor,limit:2});A.equal(n.cursor,d.nextCursor);A.notDeepEqual(n.rows,d.rows);return {total:d.total,firstPage:d.rows.length,nextCursor:d.nextCursor};});
 await t('diagnose_project',async()=>{const d=await call('diagnose_project');A.equal(d.native.arch,'arm64');A.ok(d.native.tools.ffmpeg.ok);A.ok(d.coverage.gapCount>0);return {coverage:d.coverage,codes:d.issues.map(i=>i.code),ffmpeg:d.native.tools.ffmpeg.ok};});
 await t('open_export',async()=>{const r=await call('open_export');A.equal(r.opened,true);A.equal(await js(`document.querySelector('#exportPanel').open`),true);return {opened:true,ready:r.ready,noWrite:true};});
 await t('remove_media',async()=>{const before=await state();const reject=await job('remove_media',{assetId:photo?.id||'missing',confirmRemove:true},'failed');A.match(reject.error,/used in timeline/);const d=await job('remove_media',{assetId:unused?.id||'missing',confirmRemove:true});const a=await state();A.equal(a.assets.length,before.assets.length-1);A.ok(!a.assets.some(x=>x.id===unused.id));A.deepEqual(a.clips,before.clips);A.ok(file('qa-unused.png'));return {usedGuard:reject.error,removedClips:d.result.removedClips,sourceHash:hash(own('qa-unused.png'))};});
 await t('start_video_download',async()=>{const url='https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4';await err(()=>wcall('start_video_download',{url,authorized:false}),/authorization/);const d=await job('start_video_download',{url,authorized:true,noAudio:true});const s=await state();A.ok(s.assets.some(x=>x.id===d.result.asset.id&&x.kind==='video'));return {fixture:'MDN CC0 flower.mp4',duration:d.result.asset.duration,imported:true};});
 await t('cancel_job',async()=>{const url='https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4';const before=await state(),j=await start('start_video_download',{url,authorized:true,noAudio:true});await call('cancel_job',{jobId:j.id});const d=await untilJob(j.id);A.equal(d.status,'canceled',d.error||JSON.stringify(d.result));A.deepEqual((await state()).assets,before.assets);return {kind:d.kind,status:d.status,cancelRequested:d.cancelRequested,mediaBinUnchanged:true};});
 await t('start_project_operation',async()=>{await err(()=>wcall('start_project_operation',{operation:'save_as',authorized:false}),/authorization/);pick('save',null);const c0=await job('start_project_operation',{operation:'save_as',authorized:true},'canceled');pick('save','qa.beatrender');const a=await job('start_project_operation',{operation:'save_as',authorized:true});A.ok(fs.statSync(own('qa.beatrender')).size>0);const b=await job('start_project_operation',{operation:'save',authorized:true});const s=await state();await wcall('set_color_grading',{colors:{brightness:119}});await err(()=>wcall('start_project_operation',{operation:'open',authorized:true}),/Unsaved/);pick('open','qa.beatrender');const d=await job('start_project_operation',{operation:'open',authorized:true,discardUnsaved:true});const z=await until(async()=>{const q=await state();return q.audio.prismStatus===s.audio.prismStatus&&q;},15000,'PRISM re-analysis after project reopen');A.deepEqual(stable(z),stable(s));A.equal((await call('get_color_grading')).colors.brightness,100);return {saveAs:a.status,save:b.status,open:d.status,cancel:c0.status,bytes:fs.statSync(own('qa.beatrender')).size,sha256:hash(own('qa.beatrender')),dirtyGuard:true,roundtrip:true,dialog:'fixture seam'};});
 await t('start_export',async()=>{await err(()=>wcall('start_export',{authorized:false}),/authorization/);await wcall('set_editor_controls',{controls:{start:0,end:1}});pick('save','qa-render.mp4');const j=await job('start_export',{authorized:true});const f=own('qa-render.mp4');const probe=JSON.parse(cp.execFileSync('ffprobe',['-v','error','-show_entries','stream=codec_name,codec_type,nb_frames,width,height,duration','-of','json',f],{encoding:'utf8'}));A.ok(probe.streams.some(x=>x.codec_name==='h264'&&Number(x.nb_frames)>0));A.ok(probe.streams.some(x=>x.codec_name==='aac'));cp.execFileSync('ffmpeg',['-v','error','-i',f,'-f','null','-']);return {status:j.status,streams:probe.streams,sha256:hash(f),bytes:fs.statSync(f).size,dialog:'fixture seam'};});
 await t('get_export_report',async()=>{const d=await call('get_export_report');A.equal(d.report?.status,'done',JSON.stringify(d.report).slice(0,300));return {status:d.report.status,codec:d.report.codec,frames:d.report.metrics?.frames??null,verification:d.report.verification??null};});
 const testedNames=nrows.map(x=>x.name), missing=report.catalog.filter(n=>!testedNames.includes(n));A.equal(testedNames.length,54);A.deepEqual(missing,[]);A.equal(new Set(testedNames).size,54);
 }finally{c.close();if(await js(`document.querySelector('#directorConnect').textContent==='MCP ON'`)){await js(`document.querySelector('#directorConnect').click()`);await until(()=>js(`document.querySelector('#directorConnect').textContent==='MCP OFF'`),3000,'MCP OFF').catch(()=>{});}}
}
const report={tested,mode,arch:process.arch,electron:process.versions.electron,platform:process.platform,fixtures:fixtures(),tests:[],dialogTrace};
function finish(e){if(e)report.fatal=String(e.stack||e);report.sourcesUnchanged=Object.entries(report.fixtures).every(([f,h])=>hash(own(f))===h);report.remainingDialogs=selections.length;report.counts=Object.fromEntries(['PASS','FAIL'].map(s=>[s,report.tests.filter(t=>t.status===s).length]));fs.writeFileSync(own('results.json'),JSON.stringify(safe(report),null,2)+'\n');emit('SUMMARY',{counts:report.counts,fatal:report.fatal||null,sourcesUnchanged:report.sourcesUnchanged,remainingDialogs:report.remainingDialogs});app.exit(e||report.counts.FAIL||!report.sourcesUnchanged?1:0);}
const guard=setTimeout(()=>finish(Error('QA watchdog')),mode==='native'?420000:180000);
app.once('browser-window-created',(_e,b)=>{b.webContents.once('did-finish-load',()=>runSuite(b.webContents,report).then(()=>{clearTimeout(guard);finish();},e=>{clearTimeout(guard);finish(e);}));});
require(p.join(repo,'desktop/main.cjs'));
```
