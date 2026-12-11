'use strict';
// Diagnostics are local and opt-in. JSON plans contain validated data, never code.
const DiagnosticUI=(()=>{
 const D=DiagnosticCore,by=id=>document.getElementById(id),copy=x=>JSON.parse(JSON.stringify(x));
 const safeUI=new Set(['preset','adaptiveEnabled','adaptiveMode','adaptiveIntensity','adaptiveHold','adaptiveTransition','performanceEffect','performanceDuration','performanceIntensity','cueSnap','cueTolerance','cueTime','cueColor','cueName','audioVolume','timelineZoom','transitionDuration','fadeIn','fadeOut','fadeInType','fadeOutType','trimIn','trimOut','clipSpeed','dropPreset','dropDuration','dropIntensity','dropProfile',...DropCore.channels.map(x=>'drop-'+x[0])]);
 const safeClicks=new Set(['cueAdd','cueApply','cueDelete','cueUndo','cueRedo','cuePrev','cueNext','cueFold','performancePad','markIn','markOut','clearLoop','loopSelection','prevFrame','nextFrame','jumpIn','jumpOut','muteAudio','reset','undoTimeline','redoTimeline','splitClip','applyTrim','applyFade','razorFX','dropInsert','dropReadSelected','dropUpdate','djResetAll','djBeatPrev','djBeatNext','djSync','djTap']);
 let cap=null,lastReport=null,armed=null,runner=null,canceled=false,startWall=0,lastStateWall=-Infinity,lastPixelWall=-Infinity,probeIndex=0,segment=null,generation=0,deadline=0,analysis=[],onsets=[],epoch=0;
 const status=t=>{by('diagStatus').textContent=t};
 const clock=()=>({wall:performance.now()-startWall,media:Number.isFinite(audio.currentTime)?audio.currentTime:null,cursor:timeline.cursor});
 const getDuration=()=>Number.isFinite(audio.duration)&&audio.duration>0?audio.duration:0;
 const live=()=>!!cap;
 function controlId(el){return el?.dataset?.diagId||el?.dataset?.param||el?.id||(el?.dataset?.fxId?'fxRegion:'+el.dataset.fxId:null)}
 function inventory(){
  return Array.from(document.querySelectorAll('button,input,select,textarea,summary')).filter(el=>!el.closest('#diagnosticPanel')).map(el=>controlId(el)||(el.matches('summary')?'summary:'+String(el.parentElement?.id||el.parentElement?.dataset?.group||'unnamed'):'unidentified:'+el.tagName.toLowerCase()));
 }
 function readSafe(el){
  if(!el)return null;
  if(el.type==='checkbox')return el.checked;
  if(el.tagName==='SELECT')return el.value;
  if(['range','number'].includes(el.type))return Number.isFinite(el.valueAsNumber)?el.valueAsNumber:null;
  if(el.type==='color')return el.value;
  return null; // No file paths, URLs, text contents or typed credentials.
 }
 function extras(){const out={};for(const id of safeUI){const el=by(id);if(el&&id!=='cueName')out[id]=readSafe(el)}return out}
 function state(){
  const p=snapshot(),dj=DJMixer.read();
  return {controls:p.controls,colors:p.colors,effects:p.effects,director:p.director??null,fxLab:p.fxLab??null,spectrumOverlay:p.spectrumOverlay??null,preset:by('preset').value,ui:extras(),drop:DropDiagnostic.snapshot()?.preset??null,timeline:JSON.parse(tlSnapshot()),cues:CueUI.get(),transport:{loop:transport.loop,in:transport.in,out:transport.out,muted:transport.monitorMuted,playing:transportPlaying()},audio:{ready:audioReady,requested:by('audioDriver').value,effective:PrismDriver.mode(responseSettings()),prismStatus:prismAnalysis.status,generation:songGeneration},dj:{requested:dj.requested,effective:dj.effective,ready:dj.ready,error:dj.error,revision:dj.revision,applied:dj.applied},performance:{recording:performanceIsRecording(),replay:performanceReplay(),take:liveTake?{start:liveTake.start,end:liveTake.end,pads:liveTake.pads.length,keys:liveTake.keys.length}:null,activeTake:recordingTake?{pads:recordingTake.pads.length,keys:recordingTake.keys.length}:null},busy:{exporting,importing:timeline.importing}};
 }
 function captureState(force=false){
  if(!cap)return;const now=performance.now();if(!force&&now-lastStateWall<150)return;lastStateWall=now;cap.register(inventory());if(cap.state(clock(),state()).length)epoch++;
 }
 function collectOnsets(){
  if(!cap)return;
  const key=songGeneration+':'+prismAnalysis.status;
  if(onsets.some(x=>x.key===key))return;
  const prism=prismAnalysis.data,c=previewSpectrum;
  const bounded=arr=>({total:arr.length,rows:arr.slice(0,12000)});
  onsets.push({key,sourceGeneration:songGeneration,prismStatus:prismAnalysis.status,classicTransient:bounded((c?.transients?.hits||[]).map(h=>[h.t,h.strength])),classicRhythm:bounded((c?.rhythm?.hits||[]).map(h=>[h.t,h.strength])),prism:bounded(prism?Array.from(prism.events,(t,i)=>[t,prism.strengths[i]]):[]),note:'Detector events, not independent ground truth.'});
  if(onsets.length>12)onsets.shift();
 }
 function start(plan=null){
  if(cap)throw Error('Stop previous diagnostics first');if(exporting||timeline.importing||(typeof SpectraUI!=='undefined'&&SpectraUI.running()))throw Error('Stop export/import/Spectra before recording diagnostics');
  startWall=performance.now();lastStateWall=-Infinity;lastPixelWall=-Infinity;probeIndex=0;segment=null;analysis=[];onsets=[];epoch=0;
  const meta={appVersion:'0.9.8',schema:1,startedAt:new Date().toISOString(),userAgent:navigator.userAgent,source:{duration:getDuration(),sampleRate:decodedAudio?.sampleRate??null,channels:decodedAudio?.numberOfChannels??null,samples:decodedAudio?.length??null,songGeneration,assets:timeline.assets.map(a=>({id:a.id,kind:a.kind,duration:a.duration,width:a.width??null,height:a.height??null}))},fxOrder:FX.map(x=>x[0]),fxLabOrder:FXLabCore.ids,pixelProbe:by('diagPixels').checked,plan};
  cap=new D.Capture(meta,state());cap.register(inventory());collectOnsets();lastReport=null;DJMixer.telemetry(true);
  by('diagToggle').textContent='Diagnostics ON';by('diagToggle').setAttribute('aria-pressed','true');by('diagStop').disabled=false;by('diagSave').disabled=true;status('Capturing local diagnostics…');
 }
 function note(id,kind,detail={}){if(cap)cap.event({...clock(),id,kind,...detail})}
 function stop(reason='manual stop',extra={}){clearTimeout(mcpTimer);mcpTimer=null;
  if(!cap)return lastReport;
  captureState(true);collectOnsets();cap.finish(clock(),reason);
  lastReport=cap.report(true);Object.assign(lastReport,{onsets,analysis,...extra});cap=null;segment=null;DJMixer.telemetry(false);
  by('diagToggle').textContent='Diagnostics OFF';by('diagToggle').setAttribute('aria-pressed','false');by('diagStop').disabled=false;by('diagSave').disabled=false;status('Captured '+lastReport.counts.frames+' frames · '+lastReport.counts.events+' events · '+lastReport.counts.pixels+' pixel probes');
  return lastReport;
 }
 function observe(e){
  if(!cap||!e.target?.closest)return;
  const el=e.target.closest('button,input,select,textarea,summary,audio');if(!el||el.closest('#diagnosticPanel'))return;
  const id=controlId(el)||(el.matches('summary')?'summary:'+String(el.parentElement?.id||el.parentElement?.dataset?.group||'unnamed'):'unidentified:'+el.tagName.toLowerCase());
  if(e.type==='click'&&!el.matches('button,summary,input[type=checkbox],audio'))return;
  note(id,e.type,{requested:readSafe(el),origin:e.isTrusted?'user':'synthetic',disabled:!!el.disabled});
  const session=cap;queueMicrotask(()=>{if(cap===session)try{captureState(true)}catch(err){note('diagnostic','error',{message:String(err.message||err).slice(0,300)})}});
 }
 for(const ev of ['click','input','change'])document.addEventListener(ev,observe,true);
 document.addEventListener('keydown',e=>{if(!cap||e.target?.closest?.('input,textarea,select,[contenteditable]')||e.isComposing)return;if(['KeyM','KeyI','KeyO','Space','Enter','NumpadEnter','Backspace','Delete','Escape'].includes(e.code))note('key:'+e.code,'keydown',{repeat:!!e.repeat,origin:e.isTrusted?'user':'synthetic'})},true);
 document.addEventListener('beatrender-dj-action',e=>{if(cap){note(e.detail.id,'dj-setting',e.detail);captureState(true)}});
 for(const ev of ['play','pause','seeking','seeked','ended','error','waiting','playing'])audio.addEventListener(ev,()=>{note('audio:'+ev,'media',{paused:audio.paused,seeking:audio.seeking});if(cap)try{captureState(true)}catch{}});
 function pixels(args,drawn,blank,visibleId){
  if(!cap||!by('diagPixels').checked||!drawn||blank||!args||exporting)return;
  const now=performance.now();if(now-lastPixelWall<500||cap.pixels.length>=D.LIMITS.pixels)return;
  lastPixelWall=now;
  const gl=renderer.gl,w=canvas.width,h=canvas.height,levels=Array.from(args[2]),indices=[...levels.map((v,i)=>v>0.0001?{id:FX[i][0],i,level:v}:null).filter(Boolean),...Object.entries(args[13]?.effects??{}).filter(([,v])=>v.amount>.0001).map(([id,v])=>({id,lab:true,level:v.amount})),...(args[13]?.spectrumLayers??[]).map((s,i)=>({id:'spectrumOverlay:'+s.style,overlay:true,i,level:s.opacity/100}))];
  if(!w||!h||w*h>1048576||!indices.length)return;
  const target=indices[probeIndex++%indices.length],actual=new Uint8Array(w*h*4),comparison=new Uint8Array(actual.length);
  const started=performance.now(),read=bytes=>{gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,bytes);const err=gl.getError();if(err!==gl.NO_ERROR)throw Error('WebGL readback/draw error '+err)};
  let redrawn=false,result;
  try{
   read(actual);const altered=args.slice(),fx=levels.slice();altered[13]={...args[13],effects:{...(args[13]?.effects??{})},probe:true};if(target.overlay)altered[13].spectrumLayers=args[13].spectrumLayers.filter((_,i)=>i!==target.i);else if(target.lab)delete altered[13].effects[target.id];else{fx[target.i]=0;altered[2]=fx}redrawn=true;renderer.draw(...altered);read(comparison);
   result={...clock(),segment,effect:target.id,level:target.level,bank:target.overlay?'spectrumOverlay':target.lab?'fxLab':'legacy',visibleId,width:w,height:h,method:'actual frame vs same texture/time with one FX level zero',...D.pixelDelta(actual,comparison),status:'MEASURED'};
  }catch(e){result={...clock(),segment,effect:target.id,status:'INCONCLUSIVE',error:String(e.message||e)}}
  finally{if(redrawn)try{const original=args.slice();original[13]={...args[13],probe:true};renderer.draw(...original);const err=gl.getError();if(err!==gl.NO_ERROR)throw Error('WebGL restore '+err)}catch(e){result={...result,status:'INCONCLUSIVE',restoreError:String(e.message||e)};say('Diagnostics: frame restore failed')}}
  cap.pixel({...result,overheadMs:performance.now()-started});
 }
 function frame(d){
  if(!cap)return;
  try{
   const timing=clock(),requested=by('audioDriver').value,effective=PrismDriver.mode(d.response),glError=renderer.gl.getError(),dj=DJMixer.read();
   cap.frame({...timing,segment,epoch,shaderTime:d.args?.[0]??null,sampleTime:d.sampleTime,requested,effective,fallback:requested!==effective,prismStatus:prismAnalysis.status,gain:d.response.gain,response:d.response,playing:transportPlaying(),seeking:audio.seeking,visibleId:d.visibleId,blank:d.blank,raw:d.raw,energy:d.energy,bands:Array.from(d.bands),effects:Array.from(d.effects),adaptive:d.adaptive??null,colors:d.colors??null,fxLab:d.lab??{},spectrumLayers:d.spectrumLayers??[],drawn:d.drawn&&glError===renderer.gl.NO_ERROR,drawError:d.error||null,glError,width:canvas.width,height:canvas.height,ring:d.args?.[8]??null,drop:d.args?.[12]??null,dj:{revision:dj.applied,telemetry:dj.telemetry??null}});
   captureState();collectOnsets();pixels(d.args,d.drawn&&glError===renderer.gl.NO_ERROR,d.blank,d.visibleId);
  }catch(e){note('diagnostic','error',{message:String(e.message||e).slice(0,300)})}
 }
 function partial(path,value){
  const parts=path.split('.'),[group,key,field]=parts,p={version:1,name:'Diagnostic'};
  if(parts.length===2&&group==='controls'&&Object.hasOwn(PRESET_CONTROLS,key))p.controls={[key]:value};
  else if(parts.length===2&&group==='colors'&&COLORS.some(x=>x[0]===key))p.colors={[key]:value};
  else if(parts.length===3&&group==='effects'&&FX.some(x=>x[0]===key)&&['on','value','mode','band'].includes(field))p.effects={[key]:{[field]:value}};
  else return null;
  return p;
 }
 function validateSet(path,value){
  const parts=path.split('.');
  if(parts.length===2&&parts[0]==='dj'){DJMixer.validate({[parts[1]]:value});return}
  const p=partial(path,value);if(p){validatePreset(p,snapshot(),COLORS,FX);return}
  const [group,id,...rest]=parts;if(group!=='ui'||rest.length||!safeUI.has(id))throw Error('Unsupported diagnostic parameter '+path);
  const el=by(id);if(!el)throw Error('Control not available '+id);
  if(el.type==='checkbox'){if(typeof value!=='boolean')throw Error('Boolean required')}
  else if(el.tagName==='SELECT'){if(typeof value!=='string'||!Array.from(el.options).some(o=>o.value===value))throw Error('Unknown option')}
  else if(el.type==='number'||el.type==='range'){if(typeof value!=='number'||!Number.isFinite(value)||el.min!==''&&value<Number(el.min)||el.max!==''&&value>Number(el.max))throw Error('Value outside control range')}
  else if(el.type==='color'){if(typeof value!=='string'||!/^#[0-9a-f]{6}$/i.test(value))throw Error('Invalid color')}
  else if(id==='cueName'){if(typeof value!=='string'||!value.trim()||value.length>80)throw Error('Invalid cue name')}
  else throw Error('Unsupported diagnostic parameter');
 }
 function findParam(path){if(path.startsWith('controls.'))return by(path.slice(9));if(path.startsWith('ui.'))return by(path.slice(3));return Array.from(document.querySelectorAll('[data-param]')).find(el=>el.dataset.param===path)}
 function findClick(id){if(safeClicks.has(id))return by(id);if(id.startsWith('reset:'))return Array.from(document.querySelectorAll('button[data-diag-id]')).find(el=>el.dataset.diagId===id);return null}
 const api=()=>({duration:getDuration(),validateSet,validatePreset:p=>validatePreset(p,snapshot(),COLORS,FX),canClick:id=>!!findClick(id)});
 function armPlan(raw){
  if(runner||cap)throw Error('Stop active diagnostics first');
  if(!audioReady)throw Error('Import music and wait for audio analysis first');
  armed=D.validatePlan(raw,api());
  by('diagnosticPanel').open=true;by('diagRun').disabled=false;status('Armed: '+armed.name+' · '+armed.steps.length+' steps. Press Play or Run plan. No actions until then.');return armed;
 }
 function saveState(){
  return {songGeneration,preset:snapshot(),presetPicker:by('preset').value,presetText:by('presetJSON').value,drop:DropDiagnostic.snapshot(),ui:extras(),dj:DJMixer.snapshot(),timeline:JSON.parse(tlSnapshot()),undo:timeline.undo.slice(),redo:timeline.redo.slice(),razor:timeline.razor,cues:CueUI.fullSnapshot(),transport:{in:transport.in,out:transport.out,loop:transport.loop,monitorMuted:transport.monitorMuted},cursor:audio.currentTime};
 }
 async function restoreState(s){
  if(s.songGeneration!==songGeneration)throw Error('Song changed; original project cannot be restored automatically');
  audio.pause();
  Object.assign(timeline,s.timeline,{undo:s.undo,redo:s.redo,razor:s.razor});CueUI.restoreFull(s.cues);
  applyPreset(s.preset);by('preset').value=s.presetPicker;
  DJMixer.set(s.dj,'rollback',true);
  if(s.drop)DropDiagnostic.restore(s.drop);
  for(const id of ['performanceEffect','performanceDuration','performanceIntensity','cueSnap','cueTolerance','audioVolume','timelineZoom','transitionDuration']){
   const el=by(id),v=s.ui[id];if(el&&v!==undefined&&v!==null){if(el.type==='checkbox')el.checked=v;else el.value=String(v)}
  }
  Object.assign(transport,s.transport);tl('muteAudio').setAttribute('aria-pressed',String(transport.monitorMuted));tl('muteAudio').textContent=transport.monitorMuted?'×♪':'♪';syncMonitorAudio();tlZoom();
  tlRender();transportSeek(s.cursor,false);await seek(Math.min(s.cursor,Math.max(0,getDuration()-.001)));by('presetJSON').value=s.presetText;transportUpdate();
  // Check relevant model state; do not claim an exact rollback if an existing handler failed.
  const current=snapshot(),model=JSON.parse(tlSnapshot());
  const equal=(a,b)=>D.diff(a,b).length===0;
  if(!equal(current.controls,s.preset.controls)||!equal(current.colors,s.preset.colors)||!equal(current.effects,s.preset.effects)||!equal(current.director??null,s.preset.director??null)||!equal(current.fxLab??null,s.preset.fxLab??null)||!equal(current.spectrumOverlay??null,s.preset.spectrumOverlay??null)||!equal(model,s.timeline)||!equal(DJMixer.snapshot(),s.dj)||!equal(CueUI.fullSnapshot(),s.cues)||!equal(DropDiagnostic.snapshot(),s.drop))throw Error('Rollback state differs; inspect report');
 }
 function check(){if(canceled)throw Error('Canceled by user');if(songGeneration!==generation)throw Error('Song changed');if(performance.now()>deadline)throw Error('Diagnostic deadline exceeded');if(exporting||timeline.importing||performanceIsRecording())throw Error('Editor became busy')}
 const sleep=ms=>new Promise(r=>setTimeout(r,ms));
 async function waitFor(fn,timeout,label){
  const end=performance.now()+timeout;
  while(!fn()){check();if(performance.now()>end)throw Error(label+' timed out');await sleep(20)}check();
 }
 async function ready(){
  if(!audioReady)throw Error('Audio unavailable');
  if(by('audioDriver').value!=='classic'){ensurePrismAnalysis();await waitFor(()=>prismAnalysis.status==='ready'||prismAnalysis.status==='failed',180000,'PRISM analysis');if(prismAnalysis.status!=='ready')throw Error('PRISM failed: '+prismAnalysis.detail)}
  if(!BeatRenderDJCore.neutral(DJMixer.snapshot())){let failed=null;audioGraph().catch(e=>{failed=e});await waitFor(()=>{const d=DJMixer.read();return failed||d.error||(d.ready&&d.applied===d.revision)},10000,'DJ audio processor');if(failed||DJMixer.read().error)throw Error('DJ audio unavailable: '+(failed?.message||DJMixer.read().error));await sleep(50);check()}
 }
 async function seekTo(t){
  audio.pause();transport.loop=false;
  const target=Math.min(Math.max(0,t),Math.max(0,getDuration()-.001));
  transportSeek(target,false);await waitFor(()=>!audio.seeking&&Math.abs(audio.currentTime-target)<.03,6000,'Seek');
 }
 // Fixed 5 ms numerical sampling is separate from the actual displayed frames.
 // Segment start/end and the sampling grid are reproducible across drivers.
 async function trace(s,label){
  const response=responseSettings(),rows=[],step=.005,n=Math.ceil((s.end-s.start)/step);
  if(!previewSpectrum||n>12000||analysis.reduce((sum,x)=>sum+x.rows.length,0)+n>36000)return;
  const q=x=>Math.round(x*1e6)/1e6;
  for(let i=0;i<n;i++){
   const t=s.start+i*step;if(t>=s.end)break;const e=sampleDrivenSpectrum(previewSpectrum,t,60,response),g=reactiveEnergy(e,response.gain);
   rows.push([q(t),q(e.beat),q(g.beat),q(g.bass),q(g.mid),q(g.high),q(g.sub)]);
   if(i%1000===999){await sleep(0);check()}
  }
  analysis.push({label,requested:by('audioDriver').value,effective:PrismDriver.mode(response),response,stepSeconds:step,columns:['t','beatRaw','beatEffective','bass','mid','high','sub'],rows,method:'Numerical driver sampling, not displayed frames or ground truth.'});
 }
 async function step(s){
  check();
  if(s.op==='set'){
   validateSet(s.path,s.value);
   if(s.path.startsWith('dj.'))DJMixer.set({[s.path.slice(3)]:s.value},'plan');
   else{
    if(s.path.startsWith('effects.')&&timeline.selectedFX){timeline.selectedFX=null;timeline.selectedFXIds=[];controls()}
    const el=findParam(s.path);if(!el||el.disabled)throw Error('Control disabled or unavailable: '+s.path);
    ControlReset.set(el,s.value);
   }
  }else if(s.op==='preset'){applyPreset(s.preset)}
  else if(s.op==='click'){const el=findClick(s.id);if(!el||el.disabled)throw Error('Command unavailable: '+s.id);el.click()}
  else if(s.op==='seek'){await seekTo(s.time)}
  else if(s.op==='play'){await ready();await audio.play()}
  else if(s.op==='pause'){audio.pause()}
  else if(s.op==='wait'){const end=performance.now()+s.ms;while(performance.now()<end){check();await sleep(Math.min(25,Math.max(0,end-performance.now())))}}
  else if(s.op==='segment'){
   audio.pause();await ready();await seekTo(s.start);
   segment=s.label||'segment '+s.start+'–'+s.end;const label=segment;
   note('segment','start',{label,requestedStart:s.start,requestedEnd:s.end,actualStart:audio.currentTime});
   try{await audio.play();await waitFor(()=>audio.currentTime>=s.end||audio.ended,Math.ceil((s.end-s.start)*1000)+8000,'Playback segment')}
   finally{audio.pause();note('segment','end',{label,actualEnd:audio.currentTime});segment=null}
   await trace(s,label);
  }
  await sleep(20);check();captureState(true);
 }
 async function execute(plan){
  const saved=saveState();validatePreset(saved.preset,saved.preset,COLORS,FX);audio.pause();canceled=false;generation=songGeneration;deadline=performance.now()+360000;
  start(plan);let reason='plan completed',stepsCompleted=0;
  try{
   timeline.selectedFX=null;timeline.selectedFXIds=[];controls();transport.loop=false;
   for(const [i,s] of plan.steps.entries()){
    check();note('plan','step-start',{index:i,action:s});status('Test '+(i+1)+' / '+plan.steps.length+' · '+s.op);
    try{await step(s);stepsCompleted++;note('plan','step-end',{index:i,status:'EXECUTED_NOT_CERTIFIED'})}
    catch(e){note('plan','step-end',{index:i,status:'ERROR',message:String(e.message||e)});throw e}
   }
  }catch(e){reason=String(e.message||e)}
  finally{
   audio.pause();stop(reason,{planResult:{stepsCompleted,stepsTotal:plan.steps.length,completed:stepsCompleted===plan.steps.length,reason}});
   try{await restoreState(saved);lastReport.rollback={status:'MODEL_RESTORED',note:'Playback remains paused; media unchanged. Audio delay buffers are not restored.'}}
   catch(e){lastReport.rollback={status:'ERROR',message:String(e.message||e)}}
   status('Plan: '+reason+' · '+stepsCompleted+'/'+plan.steps.length+' · rollback '+lastReport.rollback.status);
  }
  return lastReport;
 }
 function launch(){
  if(runner||!armed)return;
  const plan=armed;
  try{D.validatePlan(plan,api());if(!audioReady||exporting||timeline.importing||performanceIsRecording()||performanceReplay()||(typeof SpectraUI!=='undefined'&&SpectraUI.running())||by('directorConnect').getAttribute('aria-pressed')==='true'||cap)throw Error('Stop current capture, import/export/REC/replay/MCP and load music first')}
  catch(e){status(String(e.message||e));return}
  armed=null;by('diagRun').disabled=true;by('diagToggle').disabled=true;
  runner=execute(plan).catch(e=>{status('Plan error: '+String(e.message||e))}).finally(()=>{runner=null;by('diagToggle').disabled=false;by('diagRun').disabled=!armed});
 }
 document.addEventListener('click',e=>{
  if(runner&&e.isTrusted&&!e.target?.closest?.('#diagStop')){e.preventDefault();e.stopImmediatePropagation();return}
  if(!runner&&armed&&e.target?.closest?.('#togglePlay')){e.preventDefault();e.stopImmediatePropagation();launch()}
 },true);
 for(const ev of ['pointerdown','keydown','input','change','drop'])document.addEventListener(ev,e=>{
  if(!runner||!e.isTrusted||e.target?.closest?.('#diagStop'))return;
  if(ev==='keydown'&&e.code==='Escape')canceled=true;
  e.preventDefault();e.stopImmediatePropagation();
 },true);
 function compact(report){
  const {frames,events,stateChanges,analysis,onsets,...rest}=report;
  return {...rest,detailOmitted:true,recentEvents:events?.slice(-100),recentStateChanges:stateChanges?.slice(-50),analysis:analysis?.map(({rows,...a})=>({...a,rowCount:rows.length})),onsets:onsets?.map(x=>({...x,classicTransient:{total:x.classicTransient.total},classicRhythm:{total:x.classicRhythm.total},prism:{total:x.prism.total}}))};
 }
 async function stopCopy(){
  if(runner){canceled=true;await runner}else if(cap)stop();
  if(!lastReport)return;
  const full=JSON.stringify(lastReport),body=full.length<=500000?full:JSON.stringify(compact(lastReport));
  await copyPresetText(body);status(full.length<=500000?'Full report copied':'Summary copied · Save JSON for full trace');
 }
 by('diagToggle').onclick=()=>{try{if(cap)stop();else{armed=null;by('diagRun').disabled=true;start()}}catch(e){status(String(e.message||e))}};
 by('diagStop').onclick=()=>stopCopy().catch(e=>status('Copy: '+e.message));
 by('diagRun').onclick=launch;
 by('diagSave').onclick=()=>{if(!lastReport)return;const url=URL.createObjectURL(new Blob([JSON.stringify(lastReport)],{type:'application/json'})),a=make('a',{href:url,download:'BeatRender-Diagnostics.json'});a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)};
 by('diagSchema').onclick=async()=>{try{await copyPresetText(JSON.stringify({version:1,type:'beatrender-diagnostic',name:'Test',limits:D.LIMITS,controls:PRESET_CONTROLS,colors:Object.fromEntries(COLORS.map(([k,,min,max])=>[k,[min,max]])),effects:FX.map(x=>x[0]),effectFields:{on:'boolean',value:[0,100],mode:['constant','react','both'],band:['bass','sub','beat','mid','high']},dj:DJMixer.schema(),directorSchema:AdaptiveFX.schema(),fxLabSchema:FXLabCore.schema(),spectrumOverlaySchema:SpectrumOverlayCore.schema(),ui:[...safeUI],click:[...safeClicks],reset:'reset:<registered parameter path>',duration:getDuration(),steps:[{op:'set',path:'controls.audioDriver',value:'hybrid'},{op:'set',path:'controls.sensitivity',value:100},{op:'segment',start:0,end:Math.min(5,getDuration()),label:'Hybrid 100'}]},null,2));status('Diagnostic schema copied')}catch(e){status(e.message)}};
 window.addEventListener('error',e=>{note('window','error',{message:String(e.message||'JavaScript error').slice(0,300)})});
 window.addEventListener('unhandledrejection',e=>{note('window','error',{message:String(e.reason?.message||'Unhandled rejection').slice(0,300)})});
 function disarm(){if(!runner){armed=null;by('diagRun').disabled=true}}
 let mcpTimer=null;
 function mcpStart(seconds,pixelProbe){
  if(runner||cap)throw Error('Diagnostic capture already active');
  if(!Number.isInteger(seconds)||seconds<1||seconds>120||typeof pixelProbe!=='boolean')throw Error('Invalid diagnostic capture options');
  disarm();by('diagPixels').checked=pixelProbe;start();
  mcpTimer=setTimeout(()=>{if(cap)try{stop('MCP duration elapsed')}catch(e){status('Diagnostic stop: '+e.message)}},seconds*1000);
  return {status:'capturing',durationSeconds:seconds,pixelProbe};
 }
 function mcpStop(){
  if(runner)throw Error('Stop the local diagnostic plan from its UI');
  const r=stop('MCP stop');
  return {status:r?'completed':'not_available',counts:r?.counts??null,dropped:r?.dropped??null,ended:r?.ended??null};
 }
 function mcpPage(section,cursor,limit){
  if(!['summary','frames','events','stateChanges','pixelSamples','coverage','analysis','onsets'].includes(section)||!Number.isInteger(cursor)||cursor<0||!Number.isInteger(limit)||limit<1||limit>100)throw Error('Invalid diagnostic page');
  if(!lastReport)return {status:cap?'capturing':'not_available'};
  const rows=lastReport[section]??[];
  if(!Array.isArray(rows)||cursor>rows.length)throw Error('Invalid diagnostic cursor');
  const page=[];let size=0,i=cursor;
  for(;i<rows.length&&i<cursor+limit;i++){
   const row=rows[i],n=JSON.stringify(row).length;
   if(n>200000){page.push({omitted:true,index:i,reason:'Single record exceeds MCP page size; use local Save JSON'});continue}
   if(size+n>200000&&page.length)break;
   page.push(row);size+=n;
  }
  return {status:'completed',section,cursor,total:rows.length,nextCursor:i<rows.length?i:null,rows:page,meta:{appVersion:lastReport.meta.appVersion,startedAt:lastReport.meta.startedAt,pixelProbe:lastReport.meta.pixelProbe},counts:lastReport.counts,dropped:lastReport.dropped,ended:lastReport.ended,limitations:lastReport.limitations};
 }
 return {live,frame,armPlan,disarm,mcpStart,mcpStop,mcpPage};
})();
