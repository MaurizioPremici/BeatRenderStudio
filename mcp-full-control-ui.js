'use strict';
// Narrow adapter: calls existing application functions, not arbitrary DOM actions.
const MCPFullControl=(()=>{
 const copy=x=>JSON.parse(JSON.stringify(x));
 const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
 const deps=()=>({validatePreset,FX,COLORS,FXLabCore,AdaptiveFX,SpectrumOverlayCore});
 const current=()=>snapshot();
 const resultRevision=revision=>({revision:revision()});
 const visualNames=new Set(['set_global_effects','set_color_grading','set_fx_lab','set_director','reset_visual_effects','set_editor_controls']);
 function commitVisual(name,args,revision){
  const before=current(),plan=MCPVisualCore.plan(before,name,args,deps());
  if(plan.touched.includes('fxLab')&&FXLabUI.soloActive())throw Error('Clear FX LAB Solo before modifying its global configuration');
  function preflight(p){
   if(plan.touched.includes('director'))AdaptiveUI.assertAvailable(p.director??null);
   if(plan.touched.includes('fxLab'))FXLabUI.assertAvailable(p.fxLab??null);
   if(plan.touched.includes('spectrumOverlay'))SpectrumOverlayUI.assertAvailable(p.spectrumOverlay);
  }
  function apply(p){
   for(const k of plan.controlKeys){const el=$(k),v=p.controls[k];if(typeof v==='boolean')el.checked=v;else el.value=String(v)}
   if(plan.touched.includes('effects'))Object.assign(fxValues,copy(p.effects));
   if(plan.touched.includes('colors'))Object.assign(colorValues,p.colors);
   if(plan.touched.includes('director'))AdaptiveUI.set(p.director??null);
   if(plan.touched.includes('fxLab'))FXLabUI.set(p.fxLab??null);
   if(plan.touched.includes('spectrumOverlay'))SpectrumOverlayUI.set(p.spectrumOverlay??null);
   if(plan.controlKeys.includes('audioDriver'))$('audioDriver').dispatchEvent(new Event('change'));
   if(plan.controlKeys.some(k=>['bassBoost','kickBoost','masterVolume'].includes(k)))syncAudioMix();
   if(plan.controlKeys.includes('sensitivity'))updateSensitivityLabel();
   if(plan.controlKeys.includes('softVignette'))updateVignetteLabel();
   if(plan.controlKeys.some(k=>['beatMode','beatBpm','beatPhase','beatOffset','prismAttack','prismHold','prismDecay'].includes(k)))updateBeatSync();
   if(plan.controlKeys.includes('quality'))$('customBitrate').hidden=$('quality').checked;
   if(plan.controlKeys.includes('format'))previewSize();
   if(plan.controlKeys.some(k=>['fps','quality','bitrate'].includes(k)))spec();
   controls();enabled();readJSON();
  }
  function verified(expected,actual){
   for(const k of ['effects','colors','director','fxLab','spectrumOverlay','controls']){
    if(!same(expected[k]??null,actual[k]??null))throw Error('Readback mismatch: '+k);
   }
  }
  preflight(plan.next);
  try{apply(plan.next);verified(plan.next,current())}
  catch(e){try{apply(before);verified(before,current())}catch(rollback){throw Error('Visual update failed; rollback failed: '+rollback.message)}throw Error('Visual update rolled back: '+e.message)}
  return {...resultRevision(revision),changedSections:plan.touched,settings:current(),warning:AdaptiveUI.isEnabled()?'Director and explicit timeline regions may override global settings; verify rendered frames.':'Explicit timeline regions may override global effects; verify rendered frames.'};
 }
 function transportState(){return {playing:transportPlaying(),cursor:timeline.cursor,duration:transportDuration(),in:transport.in,out:transport.out,loop:transport.loop,monitorMuted:transport.monitorMuted,monitorVolume:Number($('audioVolume').value)}}
 async function transportAction(args,revision){
  const d=transportDuration(),a=args.action;
  if(Object.hasOwn(args,'time')&&!['set_in','set_out'].includes(a))throw Error('time is valid only for marker actions');
  if(Object.hasOwn(args,'volume')&&a!=='volume')throw Error('volume is valid only for volume action');
  if(a==='play'){if(!d)throw Error('No playable media');if(!transportPlaying()){if(audio.src){transportSilentPause();await audio.play()}else transportToggle()}}
  else if(a==='pause'){audio.pause();transportSilentPause();transportUpdate()}
  else if(a==='next_frame'||a==='prev_frame'){if(!d)throw Error('No playable media');$(a==='next_frame'?'nextFrame':'prevFrame').onclick()}
  else if(a==='set_in'||a==='set_out'){
   if(!Number.isFinite(args.time)||args.time<0||args.time>d)throw Error('Invalid marker time');
   const key=a==='set_in'?'in':'out',test={...transport};
   if(!transportMarker(test,key,args.time,d,Number($('fps').value),false)||Math.abs(test[key]-args.time)>1e-8)throw Error('Marker conflicts with current loop range');
   transportSetMarker(key,args.time,false);
  }
  else if(a==='clear_loop')$('clearLoop').onclick();
  else if(a==='loop_off'){transport.loop=false;transportUpdate()}
  else if(a==='loop_on'){if(!transportCurrentRange())throw Error('No valid loop range');if(!transport.loop)$('loopSelection').onclick()}
  else if(a==='mute'||a==='unmute'){const want=a==='mute';if(transport.monitorMuted!==want)$('muteAudio').onclick()}
  else if(a==='volume'){if(!Number.isFinite(args.volume)||args.volume<0||args.volume>1)throw Error('Invalid monitor volume');$('audioVolume').value=String(args.volume);syncMonitorAudio()}
  else throw Error('Unknown transport action');
  return {...resultRevision(revision),...transportState()};
 }
 function schema(){return {controls:PRESET_CONTROLS,colors:Object.fromEntries(COLORS.map(([k,label,min,max,neutral])=>[k,{label,min,max,neutral}])),effects:FX.map(([id,label])=>({id,label})),fxLab:FXLabCore.schema(),director:AdaptiveFX.schema(),spectrumOverlay:SpectrumOverlayCore.schema(),dj:DJMixer.schema(),resetScopes:MCPVisualCore.scopes,notes:['Native preset curves are legacy and ignored by the current renderer.','Timeline FX regions take priority over the same base effect.','Use actual frame previews to verify visual changes.']}}
 function coverage(){
  const span=transportDuration(),ranges=TimelineCore.bounds(tlVisibleClips()).map(b=>[Math.max(0,b.start),Math.min(span,b.end)]).filter(([a,b])=>b>a).sort((a,b)=>a[0]-b[0]);
  let t=0;const gaps=[];for(const [a,b] of ranges){if(a>t+1e-6)gaps.push([t,a]);t=Math.max(t,b)}if(t<span-1e-6)gaps.push([t,span]);return {duration:span,gapCount:gaps.length,gaps:gaps.slice(0,100),coveredSeconds:span-gaps.reduce((s,[a,b])=>s+b-a,0)};
 }
 async function diagnose(revision){
  const startRev=revision(),p=current(),issues=[],c=coverage(),s=SpectraUI.status();
  if(!renderer)issues.push({severity:'error',code:'RENDERER_UNAVAILABLE'});
  if(renderer?.labError||renderer?.overlayError||renderer?.lyricsError)issues.push({severity:'error',code:'SHADER_ERROR',detail:String(renderer.labError||renderer.overlayError||renderer.lyricsError)});
  if(typeof LyricsUI!=='undefined'){const l=LyricsUI.summary();if(l.enabled&&l.blocks>l.verifiedBlocks)issues.push({severity:'info',code:'LYRICS_REVIEW_REQUIRED',unreviewedBlocks:l.blocks-l.verifiedBlocks,estimatedWords:l.estimatedWords})}
  if(!audioReady)issues.push({severity:'warning',code:'AUDIO_NOT_READY'});
  if(c.gapCount)issues.push({severity:'warning',code:'VISIBLE_TIMELINE_GAPS',count:c.gapCount});
  if(p.director?.enabled&&timeline.regions.some(r=>r.settings))issues.push({severity:'info',code:'DIRECTOR_REGION_PRECEDENCE',effectIds:[...new Set(timeline.regions.filter(r=>r.settings).map(r=>r.key))]});
  if(FXLabUI.soloActive())issues.push({severity:'warning',code:'FX_LAB_SOLO'});
  if(prismDriverBlocked())issues.push({severity:'warning',code:'PRISM_NOT_READY',status:prismAnalysis.status});
  if(p.director?.enabled&&AdaptiveUI.rangeWarning())issues.push({severity:'warning',code:'DIRECTOR_CUE_RANGE',detail:AdaptiveUI.rangeWarning()});
  const native=await window.nativeMedia.status();
  if(revision()!==startRev)throw Error('Editor changed during diagnostic; read again');
  for(const [name,v] of Object.entries(native.tools??{}))if(!v.ok)issues.push({severity:'warning',code:'NATIVE_DEPENDENCY',tool:name,detail:v.error});
  return {revision:startRev,coverage:c,issues,native,spectra:s,exportReport:ExportUI.report(),dj:DJMixer.read(),visual:{enabledGlobalEffects:Object.entries(p.effects).filter(([,v])=>v.on).map(([id])=>id),directorEnabled:!!p.director?.enabled,fxLabEnabled:!!p.fxLab?.enabled,spectrumEnabled:!!p.spectrumOverlay?.enabled},limitations:'Structural snapshot only. No visual fidelity, musical accuracy or speed claim without measured evidence.'};
 }
 const names=new Set(['get_visual_state','get_editor_schema','get_global_effects','get_color_grading','get_fx_lab','get_director','get_editor_controls','get_dj_mixer','set_dj_mixer','get_transport','transport_action','diagnose_project','get_export_report',...visualNames]);
 async function call(name,args,{revision,idle,requireRevision}){
  if(visualNames.has(name)){
   // Native REC deliberately allows live visual sliders, but no audio mix,
   // driver, media, export or incompatible adaptive modules.
   const liveKeys=new Set(['showVisualizer','ringMode','elasticAmount','kickImpact','subGain','kickAttack','kickDecay','shapeDistortion','coreOpacity','orbitSpeed','ringColor','ringSize','ringWidth','ringResponse','ringGlow','ringX','ringY','logoScale','logoOpacity','sensitivity','softVignette','prismAttack','prismHold','prismDecay','beatMode','beatBpm','beatPhase','beatOffset','fit','zoom','panX','panY']);
   const allowRecording=name==='set_global_effects'||name==='set_color_grading'||name==='set_editor_controls'&&Object.keys(args.controls??{}).every(k=>liveKeys.has(k));
   requireRevision(args,{allowRecording});const result=commitVisual(name,args,revision);
   if(typeof performanceIsRecording==='function'&&performanceIsRecording())performanceTick();
   return {...result,revision:revision()}
  }
  const rev=()=>resultRevision(revision);
  switch(name){
   case 'get_visual_state':{const p=current();return {...rev(),...p,director:p.director??null,fxLabSolo:FXLabUI.soloActive()}}
   case 'get_editor_schema':return schema();
   case 'get_global_effects':return {...rev(),effects:current().effects};
   case 'get_color_grading':return {...rev(),colors:current().colors,limits:schema().colors};
   case 'get_fx_lab':return {...rev(),fxLab:FXLabUI.snapshot(),solo:FXLabUI.soloActive(),soloId:FXLabUI.soloId(),schema:FXLabCore.schema(),library:FXLabUI.mcpLibrary()};
   case 'get_director':return {...rev(),director:AdaptiveUI.snapshot()};
   case 'get_editor_controls':return {...rev(),controls:current().controls,schema:PRESET_CONTROLS};
   case 'get_dj_mixer':return {...rev(),...DJMixer.read(),schema:DJMixer.schema()};
   case 'set_dj_mixer':{requireRevision(args);const before=DJMixer.snapshot();DJMixer.validate(args.settings);try{DJMixer.set(args.settings,'mcp')}catch(e){try{DJMixer.set(before,'mcp-rollback')}catch(r){throw Error('DJ update and rollback failed: '+r.message)}throw e}return {...rev(),...DJMixer.read()}}
   case 'get_transport':return {...rev(),...transportState()};
   case 'transport_action':requireRevision(args);return transportAction(args,revision);
   case 'diagnose_project':idle();return diagnose(revision);
   case 'get_export_report':return {report:ExportUI.report()};
   default:throw Error('Unknown full-control operation');
  }
 }
 return {has:name=>names.has(name),call,signature:()=>[current().controls,DJMixer.snapshot(),transport.in,transport.out,transport.loop,transport.monitorMuted,$('audioVolume').value,FXLabUI.soloActive()]};
})();
