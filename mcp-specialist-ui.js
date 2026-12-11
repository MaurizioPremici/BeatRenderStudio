'use strict';
// Adapters for specialist panels; no arbitrary DOM actions, file paths or JS evaluation.
const MCPSpecialist=(()=>{
 const copy=x=>JSON.parse(JSON.stringify(x));
 const names=new Set(['get_performance','set_performance_controls','performance_action','get_performance_take','prepare_performance_export','get_drop_toolbox','set_drop_preset','drop_action','set_fx_lab_solo','fx_lab_action','start_fx_lab_warmup','get_workspace','set_workspace','select_timeline']);
 const panels=['themePicker','mediaPanel','audioDriverPanel','beatSync','visualControlsPanel','fxLabPanel','performanceToolbox','dropToolbox','spectrumOverlayPanel','visualizer','timelinePanel','clipEditor','videoEditorPanel','lyricsPanel','spectraPanel','adaptivePanel','presetPanel','vignettePanel','spectrumPanel','audioMasterPanel','diagnosticPanel','exportPanel'];
 const takeInfo=t=>t?{start:t.start,end:t.end,keys:t.keys.length,pads:t.pads.length}:null;
 const perfState=()=>({recording:performanceIsRecording(),replay:performanceReplay(),take:takeInfo(liveTake),activeTake:takeInfo(recordingTake),controls:{effect:$('performanceEffect').value,intensity:Number($('performanceIntensity').value),duration:Number($('performanceDuration').value),cueSnap:$('cueSnap').checked,cueTolerance:Number($('cueTolerance').value)},audioMixPolicy:'Native visual REC/replay bypasses DJ and audio-master processing.'});
 const own=(o,k)=>Object.hasOwn(o,k);
 function perfControls(args){
  if(args.effect!==undefined&&!['drop',...FX.map(x=>x[0])].includes(args.effect))throw Error('Unknown pad effect');
  const vals={intensity:[0,100],duration:[.04,30],cueTolerance:[0,250]};
  for(const [k,[lo,hi]] of Object.entries(vals))if(own(args,k)&&(!Number.isFinite(args[k])||args[k]<lo||args[k]>hi||(k!=='duration'&&!Number.isInteger(args[k]))))throw Error('Invalid '+k);
  if(own(args,'cueSnap')&&typeof args.cueSnap!=='boolean')throw Error('Invalid cue snap');
  for(const [k,id] of [['effect','performanceEffect'],['intensity','performanceIntensity'],['duration','performanceDuration'],['cueTolerance','cueTolerance']])if(own(args,k))$(id).value=String(args[k]);
  if(own(args,'cueSnap'))$('cueSnap').checked=args.cueSnap;
  performanceRefresh();
 }
 function replay(on){
  if(performanceIsRecording())throw Error('Stop REC first');
  performanceRefresh();
  if(on&&(!liveTake||$('performanceReplay').disabled))throw Error('Replay unavailable; disable incompatible visual modules and record a take');
  $('performanceReplay').checked=on;$('performanceReplay').onchange();enabled();
  if(performanceReplay()!==on)throw Error('Replay state did not change');
 }
 async function perfAction(args){
  const a=args.action;
  if(a==='start'){
   if(performanceIsRecording())throw Error('Already recording');
   await performanceToggle({mcp:true,confirmed:args.confirmed===true});
   if(!performanceIsRecording())throw Error('REC did not start');
  }else if(a==='stop'){
   if(!performanceIsRecording())throw Error('No active recording');
   await performanceToggle({mcp:true});
   if(performanceIsRecording())throw Error('REC did not stop');
  }else if(a==='replay_on'||a==='replay_off')replay(a==='replay_on');
  else if(a==='clear'){
   if(args.confirmed!==true)throw Error('Explicit confirmation required to clear take');
   if(performanceIsRecording())throw Error('Stop REC first');
   $('performanceClear').onclick();enabled();
   if(liveTake)throw Error('Take was not cleared');
  }else if(a==='save'){
   if(args.confirmed!==true||!liveTake||performanceIsRecording())throw Error('Completed take and explicit save authorization required');
   $('performanceSave').onclick();return {...perfState(),note:'Native take JSON download requested; destination not verified'};
  }else if(a==='pad'){
   if(performanceReplay())throw Error('Disable replay before hitting a new pad');
   const r=performanceHit(true);
   return {...perfState(),hit:r};
  }else throw Error('Unknown performance action');
  return perfState();
 }
 function pageTake(args){
  const take=recordingTake||liveTake;if(!take)return {status:'not_available'};
  const section=args.section??'pads',cursor=args.cursor??0,limit=args.limit??20,rows=take[section];
  if(!['keys','pads'].includes(section)||!Number.isInteger(cursor)||cursor<0||cursor>rows.length||!Number.isInteger(limit)||limit<1||limit>100)throw Error('Invalid take page');
  const page=[];let size=0,i=cursor;
  for(;i<rows.length&&i<cursor+limit;i++){const v=rows[i],n=JSON.stringify(v).length;if(n>200000){page.push({omitted:true,index:i,reason:'Record exceeds MCP page size'});continue}if(size+n>200000&&page.length)break;page.push(v);size+=n}
  return {status:recordingTake?'recording':'completed',section,cursor,total:rows.length,nextCursor:i<rows.length?i:null,rows:page,take:takeInfo(take)};
 }
 function workspace(){
  return {dimensions:WorkspaceProject.snapshot(),theme:ThemeUI.projectSnapshot(),panels:Object.fromEntries(panels.map(id=>[id,!!$(id).open])),timelineZoom:Number($('timelineZoom').value),transitionDuration:Number($('transitionDuration').value),djOpen:!$('djConsole').hidden,cueCollapsed:CueUI.isCollapsed(),tab:$('colors').hidden?'fx':'color',collapsedTracks:[...tlCollapsedTracks].sort((a,b)=>a-b),selection:{clipId:timeline.selected,effectIds:WorkspaceCore.selected(timeline)}};
 }
 function setWorkspace(args){
  if(args.theme?.accent!==undefined&&!/^#[0-9a-f]{6}$/i.test(args.theme.accent))throw Error('Invalid theme accent color');
  if(args.trackCollapse&&!new Set([1,2,...timeline.clips.map(TimelineCore.track)]).has(args.trackCollapse.track))throw Error('Unknown track');
  if(args.dimensions){const next={...WorkspaceProject.snapshot()};for(const [k,v] of Object.entries(args.dimensions)){if(v===null)delete next[k];else next[k]=v}WorkspaceProject.restore(next)}
  if(args.theme)ThemeUI.restoreProject({...ThemeUI.projectSnapshot(),...args.theme});
  if(args.panels)for(const [k,v] of Object.entries(args.panels))$(k).open=v;
  if(args.timelineZoom!==undefined){$('timelineZoom').value=String(args.timelineZoom);tlZoom()}
  if(args.transitionDuration!==undefined)$('transitionDuration').value=String(args.transitionDuration);
  if(args.djOpen!==undefined)$(args.djOpen?'openDJMixer':'closeDJMixer').onclick();
  if(args.cueCollapsed!==undefined)CueUI.setCollapsed(args.cueCollapsed);
  if(args.tab!==undefined)switchTab(args.tab==='fx');
  if(args.trackCollapse){const {track,collapsed}=args.trackCollapse;if(collapsed)tlCollapsedTracks.add(track);else tlCollapsedTracks.delete(track);tlRender()}
  return workspace();
 }
 function selection(args){
  const options=['clipId','effectIds','clear'].filter(k=>own(args,k));
  if(options.length!==1||own(args,'clear')&&args.clear!==true)throw Error('Choose exactly one selection mode');
  if(args.clipId&&!timeline.clips.some(c=>c.id===args.clipId))throw Error('Unknown clip');
  if(args.effectIds&&(new Set(args.effectIds).size!==args.effectIds.length||args.effectIds.some(id=>!timeline.regions.some(r=>r.id===id))))throw Error('Unknown or duplicate effect ID');
  if(args.clipId){timeline.selected=args.clipId;timeline.selectedFX=null;timeline.selectedFXIds=[]}
  else WorkspaceCore.select(timeline,args.effectIds??[]);
  tlRender();controls();return workspace().selection;
 }
 async function call(name,args,api,startJob){
  const rev=()=>api.revision();
  switch(name){
   case 'get_performance':return {revision:rev(),...perfState()};
   case 'set_performance_controls':api.requireRevision(args,{allowRecording:true,allowReplay:true});perfControls(args);return {revision:rev(),...perfState()};
   case 'performance_action':{api.requireRevision(args,{allowRecording:true,allowReplay:true});const result=await perfAction(args);return {revision:rev(),...result}}
   case 'get_performance_take':return pageTake(args);
   case 'prepare_performance_export':api.requireRevision(args,{allowReplay:true});if(!liveTake)throw Error('No recorded take');segment(liveTake.start,liveTake.end,audio.duration);replay(true);$('start').value=String(liveTake.start);$('end').value=String(liveTake.end);spec();readJSON();return {revision:rev(),start:liveTake.start,end:liveTake.end,replay:true,exportStarted:false};
   case 'get_drop_toolbox':return {revision:rev(),...DropDiagnostic.mcpGet()};
   case 'set_drop_preset':api.requireRevision(args);return {preset:DropDiagnostic.mcpSet(JSON.parse(args.presetJson)),revision:rev()};
   case 'drop_action':{api.requireRevision(args);const result=DropDiagnostic.mcpAction(args);return {revision:rev(),...result}}
   case 'set_fx_lab_solo':api.requireRevision(args);FXLabUI.mcpSolo(args.effectId);return {revision:rev(),solo:FXLabUI.soloId(),fxLab:FXLabUI.snapshot()};
   case 'fx_lab_action':{api.requireRevision(args);const result=FXLabUI.mcpAction(args);return {revision:rev(),...result}}
   case 'start_fx_lab_warmup':return startJob('fx_lab_warmup',args,api,ctx=>FXLabUI.mcpWarmup(ctx.progress,ctx.cancelRequested),()=>{});
   case 'get_workspace':return {revision:rev(),...workspace()};
   case 'set_workspace':{api.requireRevision(args);const result=setWorkspace(args);return {revision:rev(),...result}}
   case 'select_timeline':{api.requireRevision(args);const result=selection(args);return {revision:rev(),...result}}
   default:throw Error('Unknown specialist operation');
  }
 }
 // Do not hash the active take's continuously advancing end/time samples.
 function signature(){return [performanceIsRecording(),performanceReplay(),takeInfo(liveTake),$('performanceEffect').value,$('performanceIntensity').value,$('performanceDuration').value,FXLabUI.soloId(),DropDiagnostic.snapshot()?.preset??null,workspace()]}
 return {has:name=>names.has(name),call,signature};
})();
