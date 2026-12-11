'use strict';
// All jobs use existing native media/project/export paths. No arbitrary file paths or code.
const MCPOperations=(()=>{
 const jobs=MCPJobCore.create({id:()=>crypto.randomUUID()});
 const names=new Set(['start_media_import','start_video_download','remove_media','start_project_operation','start_export','get_jobs','get_job','cancel_job','get_project_status','edit_cues','get_preset_library','get_preset','preset_action','diagnostics_start','diagnostics_stop','get_diagnostic_report']);
 const copy=x=>JSON.parse(JSON.stringify(x));
 const summary=a=>({id:a.id,name:a.name,kind:a.kind==='image'?'image':'video',duration:a.duration,width:a.width,height:a.height});
 function ready(args,revision,allowReplay=false){
  if(revision()!==args.revision)throw Error('Editor changed before job start; read get_state and review');
  if(exporting||timeline.importing||performanceIsRecording()||(!allowReplay&&performanceReplay())||ProjectUI.busy()||DiagnosticUI.live()||SpectraUI.running())throw Error('Stop active editor operations before starting this job');
 }
 function start(kind,args,api,work,cancel,allowReplay=false){
  api.requireRevision(args,{allowReplay});
  if(DiagnosticUI.live()||SpectraUI.running()||ProjectUI.busy())throw Error('Stop diagnostics, Spectra or project operations first');
  return jobs.start(kind,async ctx=>{ready(args,api.revision,allowReplay);return work(ctx)},{cancel});
 }
 function publicURL(raw){
  let u;try{u=new URL(raw)}catch{throw Error('Invalid video URL')}
  const host=u.hostname.toLowerCase();
  if(!['http:','https:'].includes(u.protocol)||u.username||u.password||!host.includes('.')||/^[\d.]+$/.test(host)||host.startsWith('[')||host==='localhost'||/\.(local|internal|localhost)$/.test(host)||u.port&&u.port!=='80'&&u.port!=='443')throw Error('Use a public HTTP/HTTPS video URL without credentials');
  return u.href;
 }
 function beginImport(){audio.pause();transportSilentPause();timeline.importing=true;tlRender();enabled()}
 function endImport(){timeline.importing=false;tlRender();enabled();tlPreview(timeline.cursor)}
 async function importMedia(args,ctx){
  if(args.kind==='audio'&&$('song').files[0]&&args.replaceAudio!==true)throw Error('Replacing imported music requires explicit replaceAudio=true');
  beginImport();ctx.progress({phase:'choose_local_file'});
  try{
   if(args.kind==='audio'){
    const result=await window.nativeMedia.music();
    if(!result)return {status:'canceled'};
    ctx.progress({phase:'decode_audio'});
    // Same native loader as the GUI. Explicit replacement can reset cue
    // history and analysis; no claim of rollback on an invalid source.
    const mime=({mp3:'audio/mpeg',wav:'audio/wav',m4a:'audio/mp4',aac:'audio/aac',flac:'audio/flac',ogg:'audio/ogg',opus:'audio/ogg',aiff:'audio/aiff',aif:'audio/aiff',webm:'audio/webm'})[result.name.split('.').at(-1).toLowerCase()]||'application/octet-stream';
    const f=new File([result.bytes],result.name,{type:mime}),transfer=new DataTransfer();
    transfer.items.add(f);$('song').files=transfer.files;nativeSongId=result.id;await loadSong(f);
    if(!decodedAudio)return {status:'failed',error:'Audio decoding failed; inspect editor state before retry',name:result.name};
    if(!mediaMetadataReady)await new Promise((resolve,reject)=>{
     let timer;const clean=()=>{clearTimeout(timer);audio.removeEventListener('loadedmetadata',ok);audio.removeEventListener('error',bad)};
     const ok=()=>{if(mediaMetadataReady){clean();resolve()}},bad=()=>{clean();reject(Error('Audio metadata failed'))};
     timer=setTimeout(()=>{clean();reject(Error('Audio metadata timeout'))},10000);audio.addEventListener('loadedmetadata',ok);audio.addEventListener('error',bad);ok();
    });
    if(!audioReady)throw Error('New audio is not ready; inspect editor state');
    return {status:'done',name:result.name,duration:audio.duration,analysis:prismAnalysis.status};
   }
   const result=await (args.kind==='images'?window.nativeMedia.images():window.nativeMedia.local());
   result.assets.forEach(tlAddAsset);
   const imported=result.assets.map(summary),errors=result.errors??[];
   return {status:errors.length?(imported.length?'partial':'failed'):(imported.length?'done':'canceled'),assets:imported,errors,...(!imported.length&&errors.length?{error:errors.join(' · ')}:{})};
  }finally{endImport()}
 }
 async function download(args,url,ctx){
  beginImport();
  const panel=$('downloadPanel'),button=$('cancelDownload'),progress=$('downloadProgress'),phase=$('downloadPhase'),oldCancel=button.onclick;
  let unsub=null;
  function show(d){if(d.phase==='log')return;const p={phase:String(d.phase??'download'),percent:Number.isFinite(d.percent)?Math.max(0,Math.min(100,d.percent)):null,detail:String(d.detail??'').slice(0,300)};ctx.progress(p);if(p.percent!==null)progress.value=p.percent;else progress.removeAttribute('value');phase.textContent=p.phase+(p.percent===null?'':' · '+p.percent.toFixed(1)+'%')+(p.detail?' · '+p.detail:'')}
  try{
   panel.hidden=false;button.disabled=false;
   button.onclick=()=>{const j=jobs.active();if(j)jobs.cancel(j.id).catch(e=>{phase.textContent=e.message})};
   unsub=window.nativeMedia.onProgress(show);show({phase:'connect',percent:null});
   const asset=await window.nativeMedia.url(url,true,args.noAudio===true);
   tlAddAsset(asset);show({phase:'ready',percent:100});
   return {status:'done',asset:summary(asset)};
  }catch(e){phase.textContent='Download ended: '+e.message;if(ctx.cancelRequested())return {status:'canceled',detail:String(e.message||e)};throw e}
  finally{unsub?.();button.onclick=oldCancel;button.disabled=true;endImport()}
 }
 async function remove(args,ctx){
  const a=timeline.assets.find(x=>x.id===args.assetId);
  if(!a)throw Error('Unknown imported asset ID');
  const old=timeline.clips,affected=old.filter(c=>c.assetId===a.id);
  if(affected.length&&args.removeClips!==true)throw Error('Asset is used in timeline; removeClips=true requires explicit authorization');
  const next=old.filter(c=>c.assetId!==a.id),regions=TimelineCore.rebaseRegions(timeline.regions,old,next);
  beginImport();ctx.progress({phase:'remove_session_asset'});
  try{
   await window.nativeMedia.remove(a.id);
   if(a.video){a.video.pause();a.video.removeAttribute('src');a.video.load()}
   if(a.image){a.image.onload=null;a.image.onerror=null;a.image.removeAttribute('src')}
   timeline.assets=timeline.assets.filter(x=>x.id!==a.id);timeline.clips=next;timeline.regions=regions;
   timeline.hiddenTracks=timeline.hiddenTracks.filter(n=>next.some(c=>TimelineCore.track(c)===n));
   timeline.selected=null;timeline.selectedFX=null;timeline.selectedFXIds=[];timeline.undo=[];timeline.redo=[];
   timeline.lastStill=null;timeline.lastSourceId=null;timeline.activeVideo=null;
   if(!next.length)tlRestorePhoto();
   return {status:'done',assetId:a.id,removedClips:affected.length,undoHistoryCleared:true,originalFilesDeleted:false};
  }finally{endImport()}
 }
 function requireYes(v,label){if(v!==true)throw Error(label+' requires explicit user authorization')}
 function jobView(id){const j=jobs.get(id);return j.kind==='export'&&['running','canceling'].includes(j.status)?{...j,progress:ExportUI.report()}:j}
 function library(){return getLibrary().map(p=>p.name)}
 function findPreset(name){const p=getLibrary().find(x=>x.name===name);if(!p)throw Error('Unknown saved preset');return p}
 function presetAction(args,api){
  api.requireRevision(args);requireYes(args.confirmed,'Preset action');
  if(args.name!==args.name.trim()||!args.name)throw Error('Invalid preset name');
  const list=getLibrary(),index=list.findIndex(p=>p.name===args.name);
  if(args.action==='save'){
   if(index>=0&&args.replaceExisting!==true)throw Error('Preset exists; explicit replaceExisting true required');
   const p=validatePreset(snapshot(args.name),snapshot(),COLORS,FX);if(index>=0)list[index]=p;else list.push(p);
   localStorage.setItem(presetKey,JSON.stringify(list));refreshLibrary();$('savedPresets').value=String(index>=0?index:list.length-1);
  }else if(args.action==='delete'){
   if(index<0)throw Error('Unknown saved preset');list.splice(index,1);localStorage.setItem(presetKey,JSON.stringify(list));refreshLibrary();
  }else if(args.action==='load'){
   if(index<0)throw Error('Unknown saved preset');if(FXLabUI.soloActive())throw Error('Clear FX Lab Solo before loading a preset');
   const before=snapshot();validatePreset(list[index],before,COLORS,FX);
   try{applyPreset(list[index])}catch(e){try{applyPreset(before)}catch(r){throw Error('Preset apply and rollback failed: '+r.message)}throw Error('Preset apply rolled back: '+e.message)}
  }else throw Error('Unknown preset action');
  return {revision:api.revision(),action:args.action,name:args.name,presets:library(),current:snapshot()};
 }
 async function call(name,args,api){
  if(MCPVideoEditor.has(name))return MCPVideoEditor.call(name,args,api);
  if(MCPLyrics.has(name))return MCPLyrics.call(name,args,api,start);
  if(MCPLab.has(name))return MCPLab.call(name,args,api,start);
  if(MCPSpecialist.has(name))return MCPSpecialist.call(name,args,api,start);
  switch(name){
   case 'get_jobs':return {active:jobs.active(),jobs:jobs.list()};
   case 'get_job':return jobView(args.jobId);
   case 'cancel_job':return jobs.cancel(args.jobId);
   case 'get_project_status':return {revision:api.revision(),...ProjectUI.mcpStatus()};
   case 'start_media_import':return start('import_'+args.kind,args,api,ctx=>importMedia(args,ctx));
   case 'start_video_download':{requireYes(args.authorized,'Download and reuse rights');const url=publicURL(args.url);return start('download',args,api,ctx=>download(args,url,ctx),()=>window.nativeMedia.cancelDownload())}
   case 'remove_media':requireYes(args.confirmRemove,'Media removal');return start('remove_media',args,api,ctx=>remove(args,ctx));
   case 'start_project_operation':{
    requireYes(args.authorized,'Project operation');
    if(args.operation==='open'&&ProjectUI.mcpStatus().dirty&&args.discardUnsaved!==true)throw Error('Unsaved project: save first or explicitly authorize discardUnsaved=true');
    return start('project_'+args.operation,args,api,async ctx=>{ctx.progress({phase:'native_project_dialog'});return args.operation==='open'?ProjectUI.mcpOpen(args.discardUnsaved===true):ProjectUI.mcpSave(args.operation==='save_as')});
   }
   case 'start_export':{
    requireYes(args.authorized,'Export');
    if($('export').disabled||!tlVisibleClips().length)throw Error('Export unavailable; inspect project readiness and visible clips');
    segment($('start').value,$('end').value,audio.duration);
    return start('export',args,api,async ctx=>{
     if($('export').disabled||!tlVisibleClips().length)throw Error('Export became unavailable');
     const old=ExportUI.report()?.id;ctx.progress({phase:'preparing'});await nativeExport();const report=ExportUI.report();
     if(!report||report.id===old||!['done','canceled','failed'].includes(report.status))throw Error('No new completed native export report: '+$('status').textContent);
     return {status:report.status,report,...(report.status==='failed'?{error:report.failure?.message??'Export failed'}:{})};
    },()=>{$('cancel').onclick()},true);
   }
   case 'edit_cues':{api.requireRevision(args);const result=CueUI.mcpEdit(args.operations);return {...result,revision:api.revision()}}
   case 'get_preset_library':return {revision:api.revision(),current:snapshot().name,presets:library()};
   case 'get_preset':return {revision:api.revision(),preset:args.name?copy(findPreset(args.name)):snapshot()};
   case 'preset_action':return presetAction(args,api);
   case 'diagnostics_start':api.requireRevision(args);return DiagnosticUI.mcpStart(args.durationSeconds??30,args.pixelProbe??false);
   case 'diagnostics_stop':return DiagnosticUI.mcpStop();
   case 'get_diagnostic_report':return DiagnosticUI.mcpPage(args.section??'summary',args.cursor??0,args.limit??30);
   default:throw Error('Unknown editor operation');
  }
 }
 return {has:name=>names.has(name)||MCPSpecialist.has(name)||MCPLab.has(name)||MCPLyrics.has(name)||MCPVideoEditor.has(name),call,active:jobs.active,signature:()=>[ProjectUI.mcpName(),$('cueSnap').checked,$('cueTolerance').value,...CueUI.historyCounts(),MCPSpecialist.signature(),MCPLab.signature(),MCPLyrics.signature()]};
})();
