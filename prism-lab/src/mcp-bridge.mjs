// Typed data commands for the existing PRISM editor; no arbitrary script evaluation.
const clone=v=>JSON.parse(JSON.stringify(v));
const own=(o,k)=>Object.hasOwn(o,k);
const fail=m=>{throw Error(m)};
const object=(v,allowed)=>{if(!v||typeof v!=='object'||Array.isArray(v)||Object.keys(v).some(k=>!allowed.includes(k)))fail('Unknown PRISM argument');return v};
const number=(v,lo,hi,label)=>{if(typeof v!=='number'||!Number.isFinite(v)||v<lo||v>hi)fail('Invalid '+label);return v};
const boolean=(v,label)=>{if(typeof v!=='boolean')fail('Invalid '+label);return v};
const choose=(v,values,label)=>{if(!values.includes(v))fail('Unknown '+label);return v};
const text=(v,max,label)=>{if(typeof v!=='string'||!v.trim()||v.length>max)fail('Invalid '+label);return v};
const ASPECTS=['source','16:9','9:16','1:1','4:5'];
const SOURCES=['none','low','mid','high','energy','beat','tempo','sine','triangle','square','saw','random'];
export function createPrismMCP(ctx,hooks,{session=crypto.randomUUID()}={}){
 const {store,audio,media,view,tempo,snapshots,recorder}=ctx;
 const catalog=hooks.catalog,definitions=new Map(catalog.map(e=>[e.id,e]));
 let last='',counter=0,importing=false;
 const mediaSummary=()=>media.items.map(({id,name,kind,width,height})=>({id,name,kind,width,height}));
 const snapSummary=()=>snapshots.list.map(({id,name,state})=>({id,name,effects:state.effects.length,seed:state.seed}));
 const presets=()=>hooks.getPresets().map(({id,name,builtIn,effects})=>({id,name,builtIn:!!builtIn,effects:effects.length}));
 function revision(){
  const s=JSON.stringify([store.serialize(),store.selected,view.playing,view.aspect,view.pan,view.resMode,view.perform,view.abHeld,view.autopilot,view.morphTime,view.outputHeight,tempo.auto,tempo.auto?null:tempo.bpm,audio.fileName,audio.precision.enabled,audio.precision.offsetMs,media.active.id,mediaSummary(),snapSummary(),presets(),ctx.midi?.mappings??[],hooks.autopilotSettings?.()??null,recorder.recording,importing]);
  if(s!==last){last=s;counter++}return session+':'+counter
 }
 function state(args={}){
  const cursor=args.cursor??0,limit=args.limit??30;
  if(!Number.isInteger(cursor)||cursor<0||cursor>store.effects.length||!Number.isInteger(limit)||limit<1||limit>100)fail('Invalid PRISM stack page');
  return {prismRevision:revision(),stack:{seed:store.seed,selected:store.selected,total:store.effects.length,cursor,nextCursor:cursor+limit<store.effects.length?cursor+limit:null,effects:clone(store.effects.slice(cursor,cursor+limit)),canUndo:store.canUndo,canRedo:store.canRedo},
   view:{playing:view.playing,time:view.time,aspect:view.aspect,pan:clone(view.pan),resMode:view.resMode,perform:view.perform,bypass:view.abHeld,autopilot:view.autopilot,morphTime:view.morphTime,outputHeight:view.outputHeight,interacting:view.interacting},
   audio:{name:audio.fileName,playing:audio.playing,duration:Number.isFinite(audio.audioEl.duration)?audio.audioEl.duration:null,time:audio.audioEl.currentTime,precision:{enabled:audio.precision.enabled,status:audio.precision.status,offsetMs:audio.precision.offsetMs,eventCount:audio.precision.eventCount},bpm:tempo.bpm,tempoAuto:tempo.auto},media:mediaSummary(),activeMediaId:media.active.id,snapshots:snapSummary(),presets:presets(),autopilotSettings:hooks.autopilotSettings?.()??null,midi:ctx.midi?{mappings:clone(ctx.midi.mappings),supported:ctx.midi.supported,connected:ctx.midi.connected,devices:ctx.midi.devices,learning:ctx.midi.learning}:null,recording:{active:recorder.recording,elapsed:recorder.elapsed,report:hooks.recordReport()},importing,renderSize:ctx.renderer.renderSize};
 }
 function requireRevision(args,{stack=false}={}){
  if(args.prismRevision!==revision())fail('Stale PRISM revision; read get_prism_state and review');
  if(importing||view.interacting)fail('Finish PRISM import or slider gesture first');
  if(stack&&view.autopilot)fail('Disable autopilot before editing the stack');
 }
 const effect=uid=>{const e=store.get(uid);if(!e)fail('Unknown PRISM effect instance');return e};
 const confirmed=args=>{if(args.confirmed!==true)fail('Explicit user confirmation required')};
 function schema(){return {effects:catalog.map(({id,name,category,description,params,feedback})=>({id,name,category,description,params,feedback:!!feedback})),bindings:{sources:SOURCES,amount:[-1,1],smoothing:[0,.95],rate:[.02,4],beats:[.25,16]},controls:{aspect:ASPECTS,pan:[-1,1],resMode:['full','draft'],bpm:[40,220],offsetMs:[-250,250]},limitations:['PRISM Lab is a separate editor; its stack and media do not modify Classic.','Audio analysis and recording are asynchronous. Inspect actual playback and output status.','Native microphone/webcam permission policy remains unchanged.']}}
 function stack(args){
  requireRevision(args,{stack:true});
  const a=args.action,fields={add:['effectId'],remove:['uid','confirmed'],duplicate:['uid'],move:['uid','index'],enable:['uid','enabled'],lock:['uid','locked'],reset:['uid','confirmed'],param:['uid','param','value'],binding:['uid','param','binding'],select:['uid'],undo:[],redo:[],randomize:['seed','confirmed']}[a];
  if(!Array.isArray(fields))fail('Unknown stack action');object(args,['prismRevision','action',...fields]);
  if(a==='add'){if(!definitions.has(args.effectId))fail('Unknown PRISM shader');if(store.effects.length>=256)fail('PRISM MCP stack limit');store.addEffect(args.effectId)}
  else if(a==='undo'||a==='redo'){if(!(a==='undo'?store.canUndo:store.canRedo))fail('Nothing to '+a);store[a]()}
  else if(a==='randomize'){confirmed(args);if(args.seed!==undefined&&(!Number.isInteger(args.seed)||args.seed<0||args.seed>4294967295))fail('Invalid seed');store.randomize(args.seed)}
  else if(a==='select'){if(args.uid!==null)effect(args.uid);store.select(args.uid)}
  else{
   const e=effect(args.uid);
   if(a==='remove'){confirmed(args);store.removeEffect(e.uid)}
   else if(a==='duplicate'){if(store.effects.length>=256)fail('PRISM MCP stack limit');store.duplicateEffect(e.uid)}
   else if(a==='move'){if(!Number.isInteger(args.index)||args.index<0||args.index>=store.effects.length)fail('Invalid final stack index');const from=store.effects.indexOf(e);store.moveEffect(e.uid,args.index>from?args.index+1:args.index)}
   else if(a==='enable')store.setEnabled(e.uid,boolean(args.enabled,'enabled'));
   else if(a==='lock')store.setLocked(e.uid,boolean(args.locked,'locked'));
   else if(a==='reset'){confirmed(args);store.resetEffect(e.uid)}
   else if(a==='param'||a==='binding'){
    const p=definitions.get(e.type)?.params.find(p=>p.key===args.param);if(!p)fail('Unknown shader parameter');
    if(a==='param'){const v=number(args.value,p.min,p.max,'parameter');if(p.options&&!Number.isInteger(v))fail('Invalid option index');store.setParam(e.uid,p.key,v)}
    else{
     let b=args.binding;
     if(b!==null){
      object(b,['source','amount','smoothing','invert','rate','sync','beats']);choose(b.source,SOURCES,'binding source');number(b.amount,-1,1,'amount');number(b.smoothing,0,.95,'smoothing');boolean(b.invert,'invert');
      if(own(b,'rate'))number(b.rate,.02,4,'rate');if(own(b,'sync'))boolean(b.sync,'sync');if(own(b,'beats'))number(b.beats,.25,16,'beats');b=clone(b)
     }
     store.setBinding(e.uid,p.key,b)
    }
   }
  }
  return state();
 }
 async function controls(args){
  requireRevision(args);const keys=['playing','aspect','panX','panY','resMode','perform','bypass','bpm','tempoAuto','precision','offsetMs','autopilot','autopilotSettings','confirmed'];object(args,['prismRevision',...keys]);
  for(const k of ['playing','perform','bypass','tempoAuto','precision','autopilot','confirmed'])if(own(args,k))boolean(args[k],k);
  if(own(args,'aspect'))choose(args.aspect,ASPECTS,'aspect');if(own(args,'resMode'))choose(args.resMode,['full','draft'],'resolution mode');
  for(const k of ['panX','panY'])if(own(args,k))number(args[k],-1,1,k);
  if(own(args,'bpm'))number(args.bpm,40,220,'BPM');if(own(args,'offsetMs')&&(!Number.isInteger(args.offsetMs)||Math.abs(args.offsetMs)>250))fail('Invalid precision offset');
  if(args.autopilot===true&&!view.autopilot)confirmed(args);
  if(own(args,'autopilotSettings')){
   const p=object(args.autopilotSettings,['pool','every','order','morph']);
   if(own(p,'pool'))choose(p.pool,['presets','snapshots','both'],'autopilot pool');
   if(own(p,'every'))choose(p.every,['1B','2B','4B','8B','16B','4b','8b','16b','32b','64b','5s','10s','20s','30s','60s'],'autopilot interval');
   if(own(p,'order'))choose(p.order,['sequence','random'],'autopilot order');
   if(own(p,'morph'))number(p.morph,0,4,'morph time');
  }
  if(recorder.recording&&['aspect','resMode','panX','panY'].some(k=>own(args,k)))fail('Stop recording before changing framing');
  if(args.aspect!==undefined)hooks.setAspect(args.aspect);if(args.resMode!==undefined)hooks.setResMode(args.resMode);
  if(args.panX!==undefined)view.pan.x=args.panX;if(args.panY!==undefined)view.pan.y=args.panY;
  if(args.perform!==undefined)ctx.togglePerform(args.perform);if(args.bypass!==undefined)hooks.setBypass(args.bypass);
  if(args.bpm!==undefined)tempo.setBpm(args.bpm);if(args.tempoAuto!==undefined)tempo.setAuto(args.tempoAuto);
  if(args.precision!==undefined)audio.setPrecision(args.precision);if(args.offsetMs!==undefined)audio.precision.setOffset(args.offsetMs);
  if(args.autopilotSettings!==undefined)hooks.configureAutopilot(args.autopilotSettings);
  if(args.autopilot!==undefined&&args.autopilot!==view.autopilot)ctx.toggleAutopilot(args.autopilot);
  if(args.playing!==undefined){ctx.setPlaying(args.playing);if(args.playing&&audio.hasFile)await audio.play()}
  return state();
 }
 async function action(args){
  requireRevision(args);const a=args.action,fields={apply_preset:['id','confirmed'],preset_save:['name','confirmed'],preset_rename:['id','name','confirmed'],preset_delete:['id','confirmed'],midi_map:['control','target','confirmed'],midi_remove:['control','confirmed'],midi_clear:['confirmed'],snapshot_add:[],snapshot_recall:['id','confirmed'],snapshot_delete:['id','confirmed'],snapshot_rename:['id','name'],media_activate:['id'],media_remove:['id','confirmed'],seek:['time'],rewind:[],feedback_reset:['uid'],tempo_resync:[],open_export:[],record_start:['confirmed','aspect','resolution','format','duration'],record_stop:[],save_project:['confirmed'],export_frame:['confirmed']}[a];
  if(!Array.isArray(fields))fail('Unknown PRISM action');object(args,['prismRevision','action',...fields]);
  let note=null;
  if(a==='apply_preset'){confirmed(args);if(view.autopilot)fail('Disable autopilot before selecting a preset');const p=hooks.getPresets().find(p=>p.id===args.id);if(!p)fail('Unknown PRISM preset');hooks.applyPreset(p)}
  else if(a==='preset_save'){confirmed(args);hooks.savePreset(text(args.name,40,'preset name'))}
  else if(a==='preset_rename'){confirmed(args);hooks.renamePreset(text(args.id,150,'preset ID'),text(args.name,40,'preset name'))}
  else if(a==='preset_delete'){confirmed(args);hooks.deletePreset(text(args.id,150,'preset ID'))}
  else if(a==='midi_map'||a==='midi_remove'||a==='midi_clear'){
   confirmed(args);const midi=ctx.midi;if(!midi)fail('MIDI mapping unavailable');
   if(a==='midi_clear')midi.clear();
   else{
    const control=text(args.control,20,'MIDI control'),m=/^(cc|note):(\d{1,2}):(\d{1,3})$/.exec(control);
    if(!m||Number(m[2])>15||Number(m[3])>127||control!==m[1]+':'+Number(m[2])+':'+Number(m[3]))fail('Invalid MIDI control: cc/note channel 0-15 number 0-127');
    if(a==='midi_remove'){if(!midi.mappings.some(m=>m.control===control))fail('Unknown MIDI mapping');midi.remove(control)}
    else{
     const t=args.target;object(t,['kind','effect','key','index','id','action']);let target;
     if(t.kind==='param'){object(t,['kind','effect','key']);const e=definitions.get(t.effect),p=e?.params.find(p=>p.key===t.key);if(!p)fail('Unknown MIDI parameter target');target={kind:'param',effect:e.id,key:p.key,label:e.name+' · '+(p.label??p.key)}}
     else if(t.kind==='snapshot'){object(t,['kind','index']);if(!Number.isInteger(t.index)||t.index<0||t.index>=snapshots.list.length)fail('Unknown snapshot slot');target={kind:'snapshot',index:t.index,label:'Snapshot '+(t.index+1)}}
     else if(t.kind==='preset'){object(t,['kind','id']);const p=hooks.getPresets().find(p=>p.id===t.id);if(!p)fail('Unknown MIDI preset target');target={kind:'preset',id:p.id,label:p.name}}
     else if(t.kind==='action'){object(t,['kind','action']);choose(t.action,['tap','autopilot','play'],'MIDI action');target={kind:'action',action:t.action,label:t.action}}
     else fail('Unknown MIDI target');
     const same=(x,y)=>x?.kind===y.kind&&(y.kind==='param'?x.effect===y.effect&&x.key===y.key:y.kind==='snapshot'?x.index===y.index:y.kind==='preset'?x.id===y.id:x.action===y.action);
     const next=midi.mappings.filter(m=>m.control!==control&&!same(m.target,target));
     if(next.length>=256)fail('MIDI mapping limit');midi.replaceAll([...next,{control,target}]);
    }
   }
   note='Software mapping changed; no hardware connection or MIDI permission granted';
  }
  else if(a==='snapshot_add'){if(snapshots.full)fail('All snapshot slots are occupied');const n=snapshots.list.length;await ctx.takeSnapshot();if(snapshots.list.length!==n+1)fail('Snapshot not created')}
  else if(a.startsWith('snapshot_')){
   const i=snapshots.list.findIndex(s=>s.id===args.id);if(i<0)fail('Unknown snapshot ID');
   if(a==='snapshot_recall'){confirmed(args);if(view.autopilot)fail('Disable autopilot before recall');ctx.recallSnapshot(i)}
   else if(a==='snapshot_delete'){confirmed(args);snapshots.remove(args.id)}
   else snapshots.rename(args.id,text(args.name,40,'snapshot name'))
  }else if(a==='media_activate'||a==='media_remove'){
   if(recorder.recording)fail('Stop PRISM recording before editing media');const item=media.items.find(m=>m.id===args.id);if(!item)fail('Unknown PRISM media ID');
   if(a==='media_activate'){media.activate(item.id);media.setPlaying(view.playing)}
   else{confirmed(args);if(item.kind==='procedural')fail('Built-in sources cannot be removed');media.remove(item.id)}
  }else if(a==='seek'){if(recorder.recording)fail('Stop recording before seek');if(!audio.hasFile||!Number.isFinite(audio.audioEl.duration))fail('No audio loaded');audio.audioEl.currentTime=number(args.time,0,audio.audioEl.duration,'seek time');audio.precision.resetCursor()}
  else if(a==='rewind'){if(recorder.recording)fail('Stop recording before rewind');media.rewind();if(audio.hasFile){audio.audioEl.currentTime=0;audio.precision.resetCursor()}}
  else if(a==='feedback_reset'){effect(args.uid);ctx.resetFeedback(args.uid)}
  else if(a==='tempo_resync')tempo.resync();
  else if(a==='open_export'){if(recorder.recording||!hooks.recordingSupported())fail('PRISM recording unavailable');ctx.openExportDialog();note='Native PRISM export dialog requested; no file written'}
  else if(a==='record_start'){
   confirmed(args);if(recorder.recording||hooks.recordReport()?.status==='finalizing'||!hooks.recordingSupported())fail('PRISM recording unavailable');
   const aspect=choose(args.aspect??view.aspect,ASPECTS,'aspect'),resolution=choose(args.resolution??'1080',['720','1080','source'],'resolution'),format=choose(args.format??'webm',['webm','mp4'],'format'),duration=choose(args.duration??'manual',['manual','audio'],'duration');
   if(format==='mp4'&&!hooks.mp4Supported())fail('MP4 not supported by this PRISM MediaRecorder');if(duration==='audio'&&!audio.hasFile)fail('No audio loaded for audio-length recording');
   hooks.startRecording({aspect,resolution,format,duration});if(!recorder.recording)fail('PRISM recording did not start')
  }else if(a==='record_stop'){if(!recorder.recording)fail('No PRISM recording active');recorder.stop();note='Recording stop requested; poll recording report for generated blob, not a verified saved file'}
  else if(a==='save_project'){confirmed(args);ctx.saveProject();note='PRISM project download requested; destination and file verification are user-controlled'}
  else if(a==='export_frame'){confirmed(args);await ctx.exportFrame();note='PRISM frame download requested; destination and file verification are user-controlled'}
  return {...state(),note}
 }
 async function load(args){
  requireRevision(args);if(recorder.recording||view.autopilot)fail('Stop recording and autopilot before PRISM import');
  object(args,['prismRevision','kind','confirmed','name','bytes','mime']);
  const kind=choose(args.kind,['image','video','audio','project'],'media kind'),name=text(args.name,255,'file name');
  if((kind==='audio'&&audio.hasFile)||kind==='project')confirmed(args);
  if(!(args.bytes instanceof Uint8Array)||args.bytes.byteLength===0||args.bytes.byteLength>256*1024*1024)fail('Invalid PRISM import bytes');
  importing=true;
  try{
   const f=new File([args.bytes],name,{type:args.mime??'application/octet-stream'});
   if(kind==='image'||kind==='video'){await media.addFile(f,kind);media.setPlaying(view.playing)}
   else if(kind==='audio'){await audio.loadFile(f);if(view.playing)await audio.play();hooks.refreshMedia()}
   else await hooks.loadProject(f);
   return {status:'done',kind,name,state:state()}
  }finally{importing=false}
 }
 async function call(name,args={}){
  if(name==='get_prism_state')return state(args);
  if(name==='get_prism_schema')return schema();
  if(name==='edit_prism_stack')return stack(args);
  if(name==='set_prism_controls')return controls(args);
  if(name==='prism_action')return action(args);
  if(name==='import_file'){const result=await load(args);return {...result,state:state()}}
  if(name==='preview_prism_frame'){
   if(importing)fail('PRISM import active');
   const rev=revision(),c=await ctx.captureFrame({width:Math.min(640,ctx.canvas.width)}),data=c.toDataURL('image/jpeg',.78).split(',')[1];
   if(revision()!==rev)fail('PRISM changed during preview; retry after pausing');
   return {meta:{prismRevision:rev,width:c.width,height:c.height,time:view.time,playing:view.playing,rendered:true},image:{mimeType:'image/jpeg',data}}
  }
  fail('Unknown PRISM operation')
 }
 return {call,revision};
}
export function installPrismMCP(ctx,hooks){
 const api=globalThis.prismMCP;if(!api)return;
 const mcp=createPrismMCP(ctx,hooks);
 api.onRequest(async req=>{
  try{const result=await mcp.call(req.name,req.args);await api.reply(req.id,result,null)}
  catch(e){try{await api.reply(req.id,null,String(e?.message??e))}catch{}}
 });
 api.ready().catch(e=>console.warn('PRISM MCP:',e.message));
}
