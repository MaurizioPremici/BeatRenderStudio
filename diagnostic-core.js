'use strict';
const DiagnosticCore=(()=>{
 const LIMITS=Object.freeze({steps:120,durationMs:180000,events:6000,frames:18000,pixels:800,snapshots:1200});
 const copy=x=>JSON.parse(JSON.stringify(x));
 const own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
 function object(v,keys,label){if(!v||typeof v!=='object'||Array.isArray(v)||Object.keys(v).some(k=>!keys.includes(k)))throw Error('Invalid '+label);return v}
 function num(x,lo,hi,label){if(typeof x!=='number'||!Number.isFinite(x)||x<lo||x>hi)throw Error('Invalid '+label);return x}
 function validatePlan(p,api){
  object(p,['version','type','name','steps'],'diagnostic plan');
  if(p.version!==1||p.type!=='beatrender-diagnostic'||typeof p.name!=='string'||!p.name.trim()||p.name.length>100||!Array.isArray(p.steps)||!p.steps.length||p.steps.length>LIMITS.steps)throw Error('Invalid diagnostic plan header');
  let duration=0;
  const steps=p.steps.map((s,i)=>{
   const label='step '+(i+1);
   object(s,['op','path','value','preset','id','time','start','end','ms','label'],label);
   const fields={set:['op','path','value'],preset:['op','preset'],click:['op','id'],seek:['op','time'],play:['op'],pause:['op'],wait:['op','ms'],segment:['op','start','end','label']}[s.op];
   if(!Array.isArray(fields))throw Error('Unknown action in '+label);
   object(s,fields,label);
   switch(s.op){
    case 'set':if(typeof s.path!=='string'||!own(s,'value'))throw Error('Missing set value');api.validateSet(s.path,s.value);break;
    case 'preset':api.validatePreset(s.preset);break;
    case 'click':if(typeof s.id!=='string'||!api.canClick(s.id))throw Error('Action not allowed: '+s.id);break;
    case 'seek':num(s.time,0,api.duration,label);break;
    case 'wait':duration+=num(s.ms,0,15000,label);break;
    case 'segment':num(s.start,0,api.duration,label);num(s.end,s.start+.05,Math.min(api.duration,s.start+60),label);if(s.label!==undefined&&(typeof s.label!=='string'||s.label.length>100))throw Error('Invalid segment label');duration+=(s.end-s.start)*1000;break;
   }
   return copy(s);
  });
  if(duration>LIMITS.durationMs)throw Error('Plan exceeds 180 seconds of segments and waits');
  return {version:1,type:p.type,name:p.name.trim(),steps};
 }
 function pixelDelta(a,b){
  if(!a||!b||a.length!==b.length||a.length<4||a.length%4)throw Error('Invalid RGBA buffers');
  let sum=0,max=0,changed=0,hashA=2166136261,hashB=2166136261;
  for(let i=0;i<a.length;i+=4){let hit=false;for(let j=0;j<3;j++){const x=a[i+j],y=b[i+j],d=Math.abs(x-y);sum+=d;max=Math.max(max,d);hit=hit||d!==0;hashA=Math.imul(hashA^x,16777619);hashB=Math.imul(hashB^y,16777619)}if(hit)changed++}
  return {pixels:a.length/4,meanAbs:sum/(a.length*.75*255),changedFraction:changed/(a.length/4),maxAbs:max/255,actualHash:(hashA>>>0).toString(16).padStart(8,'0'),comparisonHash:(hashB>>>0).toString(16).padStart(8,'0')};
 }
 function diff(before,after){
  const out=[];
  function walk(a,b,path){
   if(Object.is(a,b))return;
   if(a&&b&&typeof a==='object'&&typeof b==='object'&&!Array.isArray(a)&&!Array.isArray(b)){for(const k of new Set([...Object.keys(a),...Object.keys(b)]))walk(a[k],b[k],path?path+'.'+k:k);return}
   if(JSON.stringify(a)!==JSON.stringify(b))out.push({path,before:a===undefined?null:a,after:b===undefined?null:b});
  }
  walk(before,after,'');return out;
 }
 class Capture{
  constructor(meta,initial){this.meta=copy(meta);this.initial=copy(initial);this.last=copy(initial);this.events=[];this.frames=[];this.pixels=[];this.snapshots=[];this.dropped={events:0,frames:0,pixels:0,snapshots:0};this.coverage=new Map();this.inventory=new Set();this.ended=null}
  push(kind,v){if(this[kind].length>=LIMITS[kind]){this.dropped[kind]++;return false}this[kind].push(copy(v));return true}
  register(ids){for(const id of ids)if(typeof id==='string'&&id&&this.inventory.size<4000)this.inventory.add(id)}
  event(v){if(v.id){this.register([v.id]);this.coverage.set(v.id,(this.coverage.get(v.id)||0)+1)}this.push('events',v)}
  state(clock,next){const changes=diff(this.last,next);if(changes.length){this.push('snapshots',{...clock,changes});this.last=copy(next)}return changes}
  frame(v){this.push('frames',v)}
  pixel(v){this.push('pixels',v)}
  finish(clock,reason){this.ended={...clock,reason}}
  summary(){
   const groups=new Map();
   for(const f of this.frames){const key=JSON.stringify([f.segment||null,f.epoch??null,f.requested,f.effective,f.gain,f.fallback,f.playing,f.visibleId||null]);let g=groups.get(key);if(!g){g={segment:f.segment||null,epoch:f.epoch??null,requested:f.requested,effective:f.effective,gain:f.gain,fallback:f.fallback,playing:f.playing,visibleId:f.visibleId||null,frames:0,drawErrors:0,firstMedia:f.media,lastMedia:f.media,peak:{},effectPeak:[],maxFrameGapMs:0,lastWall:null};groups.set(key,g)}g.frames++;g.drawErrors+=f.drawn?0:1;g.lastMedia=f.media;if(g.lastWall!==null)g.maxFrameGapMs=Math.max(g.maxFrameGapMs,f.wall-g.lastWall);g.lastWall=f.wall;for(const [k,v] of Object.entries(f.energy||{}))if(Number.isFinite(v))g.peak[k]=Math.max(g.peak[k]||0,v);for(const [i,v] of (f.effects||[]).entries())if(Number.isFinite(v))g.effectPeak[i]=Math.max(g.effectPeak[i]||0,v);}
   return [...groups.values()].map(({lastWall,...g})=>g);
  }
  report(detail=true){const coverage=[...this.inventory].sort().map(id=>({id,observed:this.coverage.get(id)||0,status:this.coverage.has(id)?'OBSERVED_NOT_CERTIFIED':'NOT_RUN'}));const r={schema:1,meta:this.meta,initial:this.initial,final:this.last,ended:this.ended,counts:{events:this.events.length,frames:this.frames.length,pixels:this.pixels.length,stateChanges:this.snapshots.length},dropped:this.dropped,coverage,summary:this.summary(),pixelSamples:this.pixels,limitations:['Observed control events are not proof of success. Inspect state changes and renderer evidence.','No independent onset annotations or physical audio/display latency measurement.','Pixel probes compare the same source texture and shader time; not aesthetic judgments.','Readback introduces overhead; do not treat probe-mode FPS as normal playback performance.','Native export and separate PRISM Lab window are not instrumented by this capture.']};if(detail){r.events=this.events;r.frames=this.frames;r.stateChanges=this.snapshots}else{r.recentEvents=this.events.slice(-100);r.recentStateChanges=this.snapshots.slice(-50)}return r}
 }
 return {LIMITS,validatePlan,pixelDelta,diff,Capture};
})();
if(typeof module!=='undefined')module.exports=DiagnosticCore;
