'use strict';
const CueCore=(()=>{
 const MAX=10000, EPS=1e-8, HEX=/^#[0-9a-f]{6}$/i;
 const copy=x=>JSON.parse(JSON.stringify(x));
 function validate(raw,duration){
  if(!raw||typeof raw!=='object'||Array.isArray(raw)||Object.keys(raw).some(k=>!['id','time','name','color'].includes(k)))throw Error('Invalid cue');
  if(typeof raw.id!=='string'||!raw.id||raw.id.length>128||!Number.isFinite(raw.time)||raw.time<0||!Number.isFinite(duration)||duration<=0||raw.time>duration+EPS||typeof raw.name!=='string'||!raw.name.trim()||raw.name.length>80||typeof raw.color!=='string'||!HEX.test(raw.color))throw Error('Invalid cue value');
  return {id:raw.id,time:Math.min(duration,raw.time),name:raw.name.trim(),color:raw.color.toLowerCase()};
 }
 function list(raw,duration){
  if(!Array.isArray(raw)||raw.length>MAX)throw Error('Cue limit');
  const ids=new Set(),out=raw.map(x=>{const c=validate(x,duration);if(ids.has(c.id))throw Error('Duplicate cue ID');ids.add(c.id);return c});
  return out.sort((a,b)=>a.time-b.time||a.id.localeCompare(b.id));
 }
 function add(cues,cue,duration){return list([...cues,cue],duration)}
 function edit(cues,id,patch,duration){
  if(!cues.some(c=>c.id===id)||!patch||Object.keys(patch).some(k=>!['time','name','color'].includes(k)))throw Error('Unknown cue or field');
  return list(cues.map(c=>c.id===id?{...c,...patch}:c),duration);
 }
 function remove(cues,id){return cues.filter(c=>c.id!==id)}
 function adjacent(cues,t,dir){
  if(dir>0)return cues.find(c=>c.time>t+EPS)||null;
  for(let i=cues.length-1;i>=0;i--)if(cues[i].time<t-EPS)return cues[i];
  return null;
 }
 // Only compensate a late human press, never move a hit into the future.
 // A cue may be used once per take. Enforce monotonic pad event time.
 function snap(cues,t,used,minTime,tolerance=.08){
  if(!Number.isFinite(t)||!Number.isFinite(minTime)||!Number.isFinite(tolerance)||tolerance<0||tolerance>.25)throw Error('Invalid cue snap');
  let best=null;
  for(const c of cues){if(c.time>t+EPS)break;if(c.time>=minTime-EPS&&t-c.time<=tolerance+EPS&&!used.has(c.id))best=c;}
  return best?{time:best.time,id:best.id}:{time:t,id:null};
 }
 return {MAX,validate,list,add,edit,remove,adjacent,snap,copy};
})();
if(typeof module!=='undefined')module.exports=CueCore;
