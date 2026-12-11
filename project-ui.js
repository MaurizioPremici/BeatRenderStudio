'use strict';
// A project is an editable snapshot plus its media, not a version-specific preset.
// Native IO stages a complete archive before the live session is replaced.
const ProjectUI=(()=>{
 const by=id=>document.getElementById(id),copy=v=>JSON.parse(JSON.stringify(v));
 let busy=false,restoring=false,saved=null,fileName=null;
 const api=()=>window.nativeProject;
 const deps=()=>({timeline:TimelineCore,drop:DropCore,cue:CueCore,fx:FX,colors:COLORS,controls:PRESET_CONTROLS,validatePreset:p=>validatePreset(p,snapshot(),COLORS,FX,true),validateDJ:p=>BeatRenderDJCore.validate(p,BeatRenderDJCore.defaults()),validateTheme:p=>{const n=ThemeCore.normalize(p);if(Object.keys(p).length!==Object.keys(n).length||Object.keys(n).some(k=>n[k]!==p[k]))throw Error('Unsupported project skin')}});
 const panelKey=e=>e.id|| (e.dataset.group?'fx:'+e.dataset.group:e.dataset.labGroup?'lab-group:'+e.dataset.labGroup:e.dataset.labEffect?'lab-effect:'+e.dataset.labEffect:null);
 function cleanSelection(m){
  const clips=new Set(m.clips.map(c=>c.id)),regions=new Set(m.regions.map(r=>r.id));
  if(!clips.has(m.selected))m.selected=null;if(!regions.has(m.selectedFX))m.selectedFX=null;m.selectedFXIds=(m.selectedFXIds||[]).filter(id=>regions.has(id));return m
 }
 function cueSnapshot(){const s=CueUI.fullSnapshot();for(const q of [s.current,...s.undo,...s.redo])if(!q.cues.some(c=>c.id===q.selected))q.selected=null;return s}
 function capture(){
  const song=by('song').files[0],hasMusic=!!song&&!!audio.src,hasLogo=!!renderer?.hasLogo;
  if(hasMusic&&(!Number.isFinite(audio.duration)||audio.duration<=0||!decodedAudio))throw Error('Wait for music analysis before saving');
  if(hasLogo&&!logoFile)throw Error('Logo source unavailable; reload the logo');
  const ui={};for(const id of ProjectCore.uiIds){const el=by(id);ui[id]=el.type==='checkbox'?el.checked:el.tagName==='SELECT'?el.value:Number(el.value)}
  const panels={};for(const e of document.querySelectorAll('details')){const k=panelKey(e);if(k)panels[k]=e.open}
  const history=arr=>arr.map(x=>JSON.stringify(cleanSelection(JSON.parse(x))));
  return ProjectCore.envelope({
   ...(typeof LyricsUI!=='undefined'&&LyricsUI.hasDocument()?{lyrics:LyricsUI.snapshot()}:{}),
   assets:timeline.assets.map(a=>({id:a.id,name:a.name,kind:a.kind==='image'?'image':'video',duration:a.duration,width:a.width,height:a.height})),hasMusic,hasLogo,musicDuration:hasMusic?audio.duration:0,
   preset:snapshot(),presetPicker:by('preset').value,presetText:by('presetJSON').value,
   timeline:cleanSelection(JSON.parse(tlSnapshot())),undo:history(timeline.undo),redo:history(timeline.redo),razor:!!timeline.razor,cues:cueSnapshot(),drop:DropDiagnostic.snapshot(),dj:DJMixer.snapshot(),
   transport:{in:transport.in,out:transport.out,loop:transport.loop,monitorMuted:transport.monitorMuted},cursor:timeline.cursor,ui,take:liveTake?copy(liveTake):null,replay:performanceReplay(),
   collapsedTracks:[...tlCollapsedTracks],panels,workspace:WorkspaceProject.snapshot(),theme:ThemeUI.projectSnapshot(),fxTab:!by('effects').hidden,djOpen:!by('djConsole').hidden
  },'0.9.10')
 }
 function signature(p){const v=copy(p.state);delete v.cursor;delete v.panels;delete v.workspace;delete v.fxTab;delete v.djOpen;delete v.collapsedTracks;delete v.presetText;delete v.presetPicker;delete v.undo;delete v.redo;delete v.razor;delete v.timeline.selected;delete v.timeline.selectedFX;delete v.timeline.selectedFXIds;return JSON.stringify(v)}
 function hasWork(){return timeline.assets.length>0||!!audio.src||!!renderer?.hasLogo||timeline.regions.length>0||!!liveTake||(typeof LyricsUI!=='undefined'&&LyricsUI.hasDocument())}
 function dirty(){if(!hasWork()&&!saved)return false;try{return saved===null||signature(capture())!==saved}catch{return true}}
 function status(t){by('projectStatus').textContent=t;by('projectStatus').title=t;say(t)}
 function blocked(){return busy||logoPending||exporting||timeline.importing||performanceIsRecording()||DiagnosticUI.live()||SpectraUI.running()}
 function begin(t){if(blocked())throw Error('Stop REC, diagnostics, analysis, import or export first');audio.pause();transportSilentPause();busy=true;timeline.importing=true;document.querySelector('main').inert=true;document.querySelector('header').inert=true;by('djConsole').inert=true;enabled();status(t)}
 function end(){restoring=false;busy=false;timeline.importing=false;document.querySelector('main').inert=false;document.querySelector('header').inert=false;by('djConsole').inert=false;enabled();tlRender();CueUI.render();performanceRefresh()}
 function refreshName(){by('projectName').textContent=fileName||'Untitled';by('projectName').title=fileName||'Unsaved project'}
 async function save(as){
  if(!api())throw Error('Restart BeatRender desktop to enable projects');
  if(blocked())throw Error('Stop active operations before saving');
  if(FXLabUI.soloActive())throw Error('Clear FX LAB Solo before saving; the solo monitor is not part of the project');
  const p=ProjectCore.validate(capture(),deps());begin('Saving project and original media…');
  try{const logo=p.state.hasLogo?{name:logoFile.name,bytes:new Uint8Array(await logoFile.arrayBuffer())}:null;
   const result=await api().save(p,as,nativeSongId,logo);if(!result){status('Save canceled');return {status:'canceled'}}
   fileName=result.name;saved=signature(p);refreshName();status('Saved '+result.name+' · '+(result.bytes/1048576).toFixed(1)+' MiB');return {status:'done',name:result.name,bytes:result.bytes};
  }finally{end()}
 }
 function dataFile(x,type){return x?new File([x.bytes],x.name,{type}):null}
 function inputFile(id,file){const el=by(id);el.value='';if(file){const t=new DataTransfer();t.items.add(file);el.files=t.files}}
 function mime(name){return ({mp3:'audio/mpeg',wav:'audio/wav',m4a:'audio/mp4',aac:'audio/aac',flac:'audio/flac',ogg:'audio/ogg',opus:'audio/ogg',aiff:'audio/aiff',aif:'audio/aiff',webm:'audio/webm'})[name.split('.').at(-1).toLowerCase()]||'application/octet-stream'}
 function mediaReady(el,event,ready,start){
  return new Promise((resolve,reject)=>{let timer;const clean=()=>{clearTimeout(timer);el.removeEventListener(event,on);el.removeEventListener('error',bad)};
   const on=()=>{if(ready()){clean();resolve()}},bad=()=>{clean();reject(Error('Project media could not be decoded'))};
   timer=setTimeout(()=>{clean();reject(Error('Project media preparation timed out'))},30000);el.addEventListener(event,on);el.addEventListener('error',bad);try{start?.();on()}catch(e){clean();reject(e)}
  })
 }
 function disposeAssets(list){for(const a of list){if(a.video){a.video.pause();a.video.removeAttribute('src');a.video.load()}if(a.image){a.image.onload=null;a.image.onerror=null;a.image.removeAttribute('src')}}}
 async function prepareAsset(a){
  if(a.kind==='image'){const image=new Image();image.crossOrigin='anonymous';await mediaReady(image,'load',()=>image.complete&&image.naturalWidth>0,()=>image.src=a.url);return {...a,image}}
  const video=document.createElement('video');video.muted=true;video.playsInline=true;video.preload='auto';video.crossOrigin='anonymous';
  try{await mediaReady(video,'loadeddata',()=>video.readyState>=2,()=>video.src=a.url);return {...a,video}}catch(e){video.removeAttribute('src');video.load();throw e}
 }
 async function prepareMusic(x,expected){
  if(!x)return {file:null,url:null,id:null,decoded:null,spectrum:null};
  const file=dataFile(x,mime(x.name)),decoder=new AudioContext();let decoded;try{decoded=await decoder.decodeAudioData(await file.arrayBuffer())}finally{await decoder.close()}
  if(Math.abs(decoded.duration-expected)>.1)throw Error('Saved music duration differs from decoded media');
  const url=URL.createObjectURL(file),probe=document.createElement('audio');probe.preload='metadata';
  try{await mediaReady(probe,'loadedmetadata',()=>Number.isFinite(probe.duration)&&probe.duration>0,()=>{probe.src=url;probe.load()});
   if(Math.abs(probe.duration-expected)>.05)throw Error('Saved music duration differs from media clock');
   return {file,url,id:x.id,decoded,spectrum:new OfflineSpectrum(decoded)}
  }catch(e){URL.revokeObjectURL(url);throw e}finally{probe.removeAttribute('src');probe.load()}
 }
 async function installMusic(m){
  songGeneration++;SpectraUI.invalidate();prismAnalysis.reset();audio.pause();nativeSongId=m.id;decodedAudio=m.decoded;previewSpectrum=m.spectrum;mediaMetadataReady=false;audioReady=false;songURL=m.url;inputFile('song',m.file);
  if(m.file){by('songName').textContent=m.file.name;await mediaReady(audio,'loadedmetadata',()=>Number.isFinite(audio.duration)&&audio.duration>0&&audio.readyState>=1,()=>{audio.src=m.url;audio.load()});mediaMetadataReady=true;audioReady=!!m.decoded}
  else{audio.removeAttribute('src');audio.load();by('songName').textContent='No music loaded'}
  updateBeatSync();enabled()
 }
 function restorePanels(s){
  for(const e of document.querySelectorAll('details')){const k=panelKey(e);if(k&&Object.hasOwn(s.panels,k))e.open=s.panels[k]}
  FXLabUI.rebuild();
  for(const e of document.querySelectorAll('details')){const k=panelKey(e);if(k&&Object.hasOwn(s.panels,k))e.open=s.panels[k]}
 }
 async function apply(s,media){
  // Live take/replay is restored last so normal preset validators stay active.
  recordingTake=null;liveTake=null;by('performanceReplay').checked=false;
  await installMusic(media.music);
  logoFile=media.logo?.file??null;inputFile('logo',logoFile);if(logoFile)renderer.setLogo(media.logo.image);else renderer.clearLogo();
  timeline.activeVideo?.pause();timeline.activeVideo=null;timeline.lastStill=null;timeline.lastSourceId=null;timeline.blank=false;timeline.ignoreSeek=undefined;photoReady=false;
  timeline.assets=media.assets;Object.assign(timeline,copy(s.timeline),{undo:s.undo.slice(),redo:s.redo.slice(),razor:s.razor});tlCollapsedTracks.clear();for(const n of s.collapsedTracks)tlCollapsedTracks.add(n);
  if(typeof LyricsUI!=='undefined')LyricsUI.restoreProject(s.lyrics??null);
  CueUI.restoreFull(s.cues);applyPreset(s.preset,true);by('preset').value=s.presetPicker;if(!by('preset').value)by('preset').value='Custom';by('presetJSON').value=s.presetText;
  DJMixer.set(s.dj,'project',true);if(s.drop)DropDiagnostic.restore(s.drop);
  for(const [id,v] of Object.entries(s.ui)){const el=by(id);if(typeof v==='boolean')el.checked=v;else el.value=String(v)}
  Object.assign(transport,s.transport);by('muteAudio').setAttribute('aria-pressed',String(transport.monitorMuted));by('muteAudio').textContent=transport.monitorMuted?'×♪':'♪';
  liveTake=s.take?copy(s.take):null;by('performanceReplay').checked=s.replay;
  if(s.replay&&(AdaptiveUI.isEnabled()||FXLabUI.inUse()||SpectrumOverlayUI.inUse()))throw Error('Project contains incompatible replay and Director/FX LAB/overlay states');
  syncAudioMix();syncMonitorAudio();performanceRefresh();tlZoom();switchTab(s.fxTab);WorkspaceProject.restore(s.workspace);ThemeUI.restoreProject(s.theme);restorePanels(s);by('djConsole').hidden=!s.djOpen;
  renderer.resetLabHistory();if(!timeline.clips.length)tlRestorePhoto();tlRender();tlSeek(s.cursor,false);if(media.music.file)await seek(Math.min(s.cursor,Math.max(0,audio.duration-.001)));timeline.cursor=s.cursor;tlPosition();transportUpdate();enabled();
 }
 async function open({mcp=false,discardUnsaved=false}={}){
  if(!api())throw Error('Restart BeatRender desktop to enable projects');if(blocked())throw Error('Stop active operations before opening a project');
  if(dirty()){if(mcp){if(!discardUnsaved)throw Error('Unsaved project; explicit discard authorization required')}else if(!confirm('Open another project? Unsaved edits in the current project will be replaced only after the new project has been validated. Save first if you want to keep them.'))return {status:'canceled'}}
  if(!renderer)throw Error('WebGL renderer unavailable');const previous=capture().state,oldMedia={assets:timeline.assets.slice(),music:{file:by('song').files[0]??null,url:songURL??null,id:nativeSongId,decoded:decodedAudio,spectrum:previewSpectrum},logo:logoFile?{file:logoFile,image:renderer.logoSource}:null};
  const oldName=fileName,oldSaved=saved;let result=null,activated=false,committed=false,staged={assets:[],music:null,logo:null};
  begin('Opening and verifying project…');restoring=true;
  try{
   result=await api().prepare();if(!result){status('Open canceled');return {status:'canceled'}}
   const p=ProjectCore.validate(result.project,deps()),s=p.state;
   if(!!result.music!==s.hasMusic||!!result.logo!==s.hasLogo||result.assets.length!==s.assets.length)throw Error('Project media mismatch');
   for(const a of result.assets)staged.assets.push(await prepareAsset(a));
   staged.music=await prepareMusic(result.music,s.musicDuration);
   if(result.logo){const file=dataFile(result.logo,'application/octet-stream');staged.logo={file,image:await decodeLogoSource(file)}}
   await api().activate(result.token);activated=true;await apply(s,staged);
   const check=capture().state,canon=v=>Array.isArray(v)?v.map(canon):v&&typeof v==='object'?Object.fromEntries(Object.keys(v).sort().map(k=>[k,canon(v[k])])):v;
   const eq=(a,b)=>JSON.stringify(canon(a))===JSON.stringify(canon(b));
   for(const k of ['assets','hasMusic','hasLogo','preset','timeline','undo','redo','cues','dj','transport','ui','take','replay'])if(!eq(check[k],s[k]))throw Error('Restored project state differs: '+k);
   if(typeof LyricsCore!=='undefined'&&!eq(check.lyrics??LyricsCore.empty(),s.lyrics??LyricsCore.empty()))throw Error('Restored project lyrics differ');
   if(s.drop&&!eq(check.drop?.preset,s.drop.preset))throw Error('Restored drop preset differs');
   if(!eq(check.theme,ThemeCore.obsidian(s.theme)))throw Error('Restored project theme differs');
   await api().finish(result.token,true);committed=true;disposeAssets(oldMedia.assets);if(oldMedia.music.url&&oldMedia.music.url!==songURL)URL.revokeObjectURL(oldMedia.music.url);
   DiagnosticUI.disarm();fileName=result.name;saved=signature(capture());refreshName();status('Opened '+result.name+' · schema '+p.schemaVersion+' · music analysis regenerated');return {status:'done',name:result.name,schemaVersion:p.schemaVersion};
  }catch(e){
   if(result&&!committed){try{await api().finish(result.token,false)}catch(err){console.error('Project native rollback:',err);throw Error(e.message+'; native rollback failed: '+err.message)}}
   if(activated&&!committed){try{await apply(previous,oldMedia);fileName=oldName;saved=oldSaved;refreshName()}catch(err){throw Error(e.message+'; workspace rollback failed: '+err.message)}}
   throw e
  }finally{if(!committed){disposeAssets(staged.assets);if(staged.music?.url&&staged.music.url!==songURL)URL.revokeObjectURL(staged.music.url)}end()}
 }
 function run(fn){return ()=>Promise.resolve().then(fn).catch(e=>status('Project: '+e.message))}
 function init(){
  by('projectOpen').onclick=run(open);by('projectSave').onclick=run(()=>save(false));by('projectSaveAs').onclick=run(()=>save(true));refreshName();
  document.addEventListener('keydown',e=>{if(busy){e.preventDefault();e.stopImmediatePropagation();return}if(e.repeat||e.altKey||!(e.metaKey||e.ctrlKey))return;const key=e.key.toLowerCase();if(key==='s'||key==='o'){e.preventDefault();e.stopImmediatePropagation();if(key==='o')run(open)();else run(()=>save(e.shiftKey))()}},true);
  window.addEventListener('beforeunload',e=>{if(busy||dirty()){e.preventDefault();e.returnValue=false}})
 }
 window.addEventListener('DOMContentLoaded',init);
 return {restoring:()=>restoring,busy:()=>busy,mcpName:()=>fileName||null,mcpStatus:()=>({name:fileName||null,dirty:dirty(),busy:blocked()}),mcpOpen:discardUnsaved=>open({mcp:true,discardUnsaved}),mcpSave:as=>save(as)};
})();
