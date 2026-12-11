'use strict';
// Stable data contract, independent of application version; future schema migrations
// belong here, not in UI-specific version checks. Never silently discard unknown data.
const ProjectCore=(()=>{
 const FORMAT='BeatRenderProject',SCHEMA=1,MAX_TIME=86400;
 const own=(o,k)=>Object.hasOwn(o,k),fail=m=>{throw Error('Project: '+m)},obj=v=>v&&typeof v==='object'&&!Array.isArray(v),copy=v=>JSON.parse(JSON.stringify(v));
 const id=v=>typeof v==='string'&&v.length>0&&v.length<=512;
 const num=(v,a,b,k)=>{if(typeof v!=='number'||!Number.isFinite(v)||v<a-1e-8||v>b+1e-8)fail('invalid '+k);return v};
 const int=(v,a,b,k)=>{num(v,a,b,k);if(!Number.isInteger(v))fail('invalid '+k);return v};
 const bool=(v,k)=>{if(typeof v!=='boolean')fail('invalid '+k)};
 const list=(v,n,k)=>{if(!Array.isArray(v)||v.length>n)fail('invalid '+k);return v};
 const keys=(v,allowed,k)=>{if(!obj(v)||Object.keys(v).some(x=>!allowed.includes(x)))fail('unsupported '+k+' fields');return v};
 const exact=(v,allowed,k)=>{keys(v,allowed,k);for(const x of allowed)if(!Object.hasOwn(v,x))fail('missing '+k+'.'+x);return v};
 const nullableId=(v,ids,k)=>{if(v!==null&&(!id(v)||!ids.has(v)))fail('invalid '+k)};
 function jsonTree(v,depth=0){if(depth>64)fail('state nesting too deep');if(v===null||typeof v==='string'||typeof v==='boolean')return;
  if(typeof v==='number'){if(!Number.isFinite(v))fail('nonfinite value');return}
  if(Array.isArray(v)){for(const x of v)jsonTree(x,depth+1);return}
  if(!obj(v))fail('non-JSON state');for(const [k,x] of Object.entries(v)){if(['__proto__','prototype','constructor'].includes(k))fail('unsafe field');jsonTree(x,depth+1)}
 }
 const uiIds=['performanceEffect','performanceDuration','performanceIntensity','cueSnap','cueTolerance','audioVolume','timelineZoom','transitionDuration'];
 const boundsUI={performanceDuration:[.04,30],performanceIntensity:[0,100],cueTolerance:[0,250],audioVolume:[0,1],timelineZoom:[1,20],transitionDuration:[.1,60]};
 const stateKeys=['assets','hasMusic','hasLogo','musicDuration','preset','presetPicker','presetText','timeline','undo','redo','razor','cues','drop','dj','transport','cursor','ui','take','replay','collapsedTracks','panels','workspace','theme','fxTab','djOpen'];
 function envelope(state,appVersion){return {format:FORMAT,schemaVersion:SCHEMA,createdWith:appVersion,state:copy(state)}}
 function validate(raw,d){
  jsonTree(raw);exact(raw,['format','schemaVersion','createdWith','state'],'envelope');if(raw.format!==FORMAT||raw.schemaVersion!==SCHEMA)fail('unsupported schema; original file left untouched');
  if(typeof raw.createdWith!=='string'||raw.createdWith.length>100)fail('invalid creator metadata');
  const s=keys(raw.state,[...stateKeys,'lyrics'],'state');for(const k of stateKeys)if(!own(s,k))fail('missing state.'+k);const ids=new Set(),assets=list(s.assets,20,'assets');let images=0,videos=0;
  for(const a of assets){exact(a,['id','name','kind','duration','width','height'],'asset');if(typeof a.id!=='string'||!/^[a-zA-Z0-9_-]{1,128}$/.test(a.id)||ids.has(a.id)||typeof a.name!=='string'||!a.name.length||a.name.length>1024||!['image','video'].includes(a.kind))fail('invalid asset');ids.add(a.id);a.kind==='image'?images++:videos++;num(a.duration,.001,MAX_TIME,'asset duration');int(a.width,1,65536,'width');int(a.height,1,65536,'height')}
  if(images>16||videos>4)fail('too many assets');bool(s.hasMusic,'music flag');bool(s.hasLogo,'logo flag');num(s.musicDuration,s.hasMusic?.001:0,s.hasMusic?MAX_TIME:0,'music duration');
  const fx=new Set(d.fx.map(x=>x[0])),bands=['bass','sub','beat','mid','high'],transitions=['black','white','wipe-left','wipe-right','wipe-up'];
  function effect(e){exact(e,['on','value','mode','band'],'FX settings');bool(e.on,'FX on');num(e.value,0,100,'FX intensity');if(!['constant','react','both'].includes(e.mode)||!bands.includes(e.band))fail('invalid FX mode/band')}
  function region(r,clipIds){
   keys(r,['id','key','clipId','start','end','settings','drop','pad'],'region');if(!id(r.id)||!fx.has(r.key)&&!['drop','pad'].includes(r.key))fail('invalid FX region');
   num(r.start,0,MAX_TIME,'FX start');num(r.end,r.start+.04-1e-8,MAX_TIME,'FX end');if(r.clipId!=null&&!clipIds.has(r.clipId))fail('missing FX clip');
   if(r.settings){if(!fx.has(r.key))fail('invalid region settings');effect(r.settings)}
   if(r.key==='drop'){d.drop.validate(r.drop);if(r.pad)fail('invalid drop')}
   else if(r.key==='pad'){exact(r.pad,['key','name','intensity'],'pad');if(!fx.has(r.pad.key)||typeof r.pad.name!=='string')fail('invalid pad key');num(r.pad.intensity,0,100,'pad intensity')}
   else if(r.drop||r.pad)fail('unexpected region payload');
  }
  function model(m){
   exact(m,['clips','regions','hiddenTracks','selected','selectedFX','selectedFXIds'],'timeline');const cids=new Set(),rids=new Set();
   for(const c of list(m.clips,1000,'clips')){
    keys(c,['id','assetId','start','track','in','out','speed','fadeIn','fadeOut','fadeInType','fadeOutType','motion'],'clip');
    if(!id(c.id)||cids.has(c.id))fail('duplicate/invalid clip id');cids.add(c.id);d.timeline.validateClip(c,assets);
    for(const k of ['fadeIn','fadeOut'])if(c[k]!==undefined)num(c[k],0,MAX_TIME,'fade');
    for(const k of ['fadeInType','fadeOutType'])if(c[k]!==undefined&&!transitions.includes(c[k]))fail('invalid transition');
   }
   for(const r of list(m.regions,100,'regions')){region(r,cids);if(rids.has(r.id))fail('duplicate FX ID');rids.add(r.id)}
   for(const n of list(m.hiddenTracks,1000,'hidden tracks'))int(n,1,1000,'track');
   // The existing UI can retain a stale selection after removing another item.
   // Preserve only data; stale selection is rejected before any project is replaced.
   nullableId(m.selected,cids,'selected clip');nullableId(m.selectedFX,rids,'selected FX');
   for(const v of list(m.selectedFXIds,100,'selection'))if(!rids.has(v))fail('missing selected region');
  }
  model(s.timeline);
  for(const k of ['undo','redo'])for(const m of list(s[k],100,k)){if(typeof m!=='string')fail('invalid timeline history');const v=JSON.parse(m);jsonTree(v);model(v)}
  bool(s.razor,'razor');
  const p=s.preset;keys(p,['version','name','controls','colors','effects','director','fxLab','spectrumOverlay','curves'],'preset');
  exact(p.controls,Object.keys(d.controls),'preset controls');exact(p.colors,d.colors.map(x=>x[0]),'colors');exact(p.effects,[...fx],'global effects');for(const e of Object.values(p.effects))effect(e);
  d.validatePreset(p);if(typeof s.presetPicker!=='string'||typeof s.presetText!=='string')fail('invalid preset editor');
  const cueState=q=>{exact(q,['cues','selected','serial'],'cue state');const cs=d.cue.list(q.cues,s.musicDuration);nullableId(q.selected,new Set(cs.map(c=>c.id)),'cue selection');int(q.serial,0,1e9,'cue serial')};
  exact(s.cues,['current','undo','redo','collapsed'],'cues');cueState(s.cues.current);for(const k of ['undo','redo'])for(const q of list(s.cues[k],100,'cue history'))cueState(q);bool(s.cues.collapsed,'cue collapse');
  if(s.drop!==null){exact(s.drop,['preset','picker','saved','text'],'drop editor');d.drop.validate(s.drop.preset);for(const k of ['picker','saved','text'])if(typeof s.drop[k]!=='string')fail('invalid drop editor')}
  d.validateDJ(s.dj);
  exact(s.transport,['in','out','loop','monitorMuted'],'transport');for(const k of ['in','out'])if(s.transport[k]!==null)num(s.transport[k],0,MAX_TIME,'marker');bool(s.transport.loop,'loop');bool(s.transport.monitorMuted,'mute');num(s.cursor,0,MAX_TIME,'playhead');
  exact(s.ui,uiIds,'UI');for(const [k,b] of Object.entries(boundsUI))num(s.ui[k],...b,k);bool(s.ui.cueSnap,'snap');if(!fx.has(s.ui.performanceEffect)&&s.ui.performanceEffect!=='drop')fail('unknown pad assignment');
  bool(s.replay,'replay');if(s.replay&&!s.take)fail('missing performance take');
  if(s.take!==null){
   const t=s.take;keys(t,['version','start','end','keys','pads'],'take');if(t.version!==1||!s.hasMusic)fail('unsupported take');
   num(t.start,0,s.musicDuration,'take start');num(t.end,t.start,s.musicDuration+0.01,'take end');
   let last=t.start;const ks=list(t.keys,450000,'take keys');if(!ks.length)fail('empty take');
   for(const k of ks){exact(k,['t','state'],'take key');num(k.t,last,t.end,'key time');last=k.t;const v=k.state;exact(v,['colors','fx','scoped','showVisualizer','fit','zoom','panX','panY','ring','vignette','response'],'take visual state');
    if(!Array.isArray(v.colors)||v.colors.length!==d.colors.length)fail('invalid take color vector');v.colors.forEach((n,i)=>num(n,i===8?-180:i===7?-1:0,i===8?180:i===6?2.5:i===7?1:2,'take color'));
    exact(v.fx,[...fx],'take FX');Object.values(v.fx).forEach(effect);if(!obj(v.scoped))fail('invalid scoped take FX');Object.values(v.scoped).forEach(effect);
    bool(v.showVisualizer,'take visualizer');if(!['cover','contain'].includes(v.fit))fail('take fit');num(v.zoom,1,2,'take zoom');num(v.panX,-1,1,'pan X');num(v.panY,-1,1,'pan Y');num(v.vignette,0,1,'vignette');
    const rb={elastic:[0,1],elasticAmount:[0,1.5],kickImpact:[0,2],subGain:[0,2],shapeDistortion:[0,2],coreOpacity:[0,1],orbitSpeed:[-2,2],x:[0,1],y:[0,1],size:[.1,.43],width:[.001,.01],response:[0,3],glow:[0,2],logoScale:[.1,.9],logoOpacity:[0,1]};
    exact(v.ring,[...Object.keys(rb),'tint'],'take ring');for(const [r,b] of Object.entries(rb))num(v.ring[r],...b,r);if(!Array.isArray(v.ring.tint)||v.ring.tint.length!==3)fail('take tint');v.ring.tint.forEach(n=>num(n,0,1,'tint'));
    const a=v.response;keys(a,['attack','decay','mode','bpm','phase','offset','gain','driver','hold'],'take response');for(const [r,b] of Object.entries({attack:[.001,.1],decay:[.01,.5],bpm:[40,300],phase:[0,MAX_TIME],offset:[-.25,.25],gain:[0,12]}))num(a[r],...b,r);if(!['rhythm','transient','grid'].includes(a.mode)||a.driver!==undefined&&!['classic','hybrid','prism'].includes(a.driver))fail('take driver');if(a.hold!==undefined)num(a.hold,0,.1,'hold');
   }
   last=t.start;for(const r of list(t.pads,10000,'take pads')){region(r,new Set(s.timeline.clips.map(c=>c.id)));if(!['pad','drop'].includes(r.key)||r.start<last-1e-7)fail('invalid take pads');last=r.start}
  }
  for(const n of list(s.collapsedTracks,1000,'collapsed tracks'))int(n,1,1000,'track');if(!obj(s.panels)||Object.keys(s.panels).length>100)fail('invalid panels');for(const [k,v] of Object.entries(s.panels)){if(!id(k))fail('invalid panel id');bool(v,'panel')}
  // Schema-1 files created by 0.9.7 may contain the retired UI-only
  // mediaOpen preference. Migrate just that documented field; unknown
  // project data remains a hard error. panels.mediaPanel takes precedence.
  keys(s.workspace,['left','right','preview','mediaOpen'],'workspace');
  if(Object.hasOwn(s.workspace,'mediaOpen'))bool(s.workspace.mediaOpen,'legacy media panel');
  for(const k of ['left','right','preview'])if(Object.hasOwn(s.workspace,k))num(s.workspace[k],0,10000,'splitter');
  if(!obj(s.theme))fail('invalid skin');d.validateTheme(s.theme);bool(s.fxTab,'FX tab');bool(s.djOpen,'DJ panel');
  const result=copy(raw);
  if(own(s,'lyrics')){const L=typeof module!=='undefined'?require('./lyrics-core'):LyricsCore;result.state.lyrics=L.validate(s.lyrics,s.hasMusic?s.musicDuration:Math.max(0,d.timeline.total(s.timeline.clips)))}
  if(Object.hasOwn(result.state.workspace,'mediaOpen')){
   if(!Object.hasOwn(result.state.panels,'mediaPanel'))result.state.panels.mediaPanel=result.state.workspace.mediaOpen;
   delete result.state.workspace.mediaOpen;
  }
  return result;
 }
 return {FORMAT,SCHEMA,uiIds,envelope,validate};
})();
if(typeof module!=='undefined')module.exports=ProjectCore;
