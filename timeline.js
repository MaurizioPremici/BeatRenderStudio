'use strict';
// Pure timeline model. Clips are contiguous and non-destructive; source time = in + localTime * speed.
const TimelineCore=(()=>{
 const duration=c=>(c.out-c.in)/c.speed;
 function total(clips){return clips.reduce((s,c)=>s+duration(c),0)}
 function validateClip(c,assets){const a=assets.find(x=>x.id===c.assetId);if(!a||![c.in,c.out,c.speed].every(Number.isFinite)||c.in<0||c.out>a.duration+1e-6||c.out-c.in<.04||c.speed<.25||c.speed>4)throw Error('Invalid clip');return c}
 function locate(clips,t){let start=0;for(let i=0;i<clips.length;i++){const c=clips[i],end=start+duration(c);if(t>=start-1e-9&&t<end-1e-9)return {clip:c,index:i,start,end,source:Math.max(c.in,Math.min(c.out,c.in+(t-start)*c.speed))};start=end}return null}
 function split(clips,t,id){const hit=locate(clips,t);if(!hit||hit.source-hit.clip.in<.04||hit.clip.out-hit.source<.04)throw Error('Place the playhead inside a clip, away from its edges');const c=hit.clip;return [...clips.slice(0,hit.index),{...c,out:hit.source},{...c,id,in:hit.source},...clips.slice(hit.index+1)]}
 function rangesFor(clips,start,fps,count){if(!Number.isFinite(start)||start<0||![30,60].includes(fps)||!Number.isInteger(count)||count<=0||count>432000)throw Error('Invalid render range');const result=[];for(let i=0;i<count;i++){const hit=locate(clips,start+i/fps);if(!hit)throw Error('Video timeline too short');const last=result.at(-1);if(last&&last.index===hit.index)last.count++;else result.push({index:hit.index,assetId:hit.clip.assetId,source:hit.source,out:hit.clip.out,speed:hit.clip.speed,count:1})}return result}
 function gate(levels,fx,regions,t){const scoped=new Set(regions.map(r=>r.key));return levels.map((v,i)=>!scoped.has(fx[i][0])||regions.some(r=>r.key===fx[i][0]&&t>=r.start&&t<r.end)?v:0)}
 // Edits are computed from the original interval, not accumulated pointer deltas.
 const minFX=.04;
 function editRegion(r,kind,delta,limit){
  if(![r.start,r.end,delta,limit].every(Number.isFinite)||r.start<0||r.end-r.start<minFX-1e-8||limit<r.end-1e-8)throw Error('Invalid FX region');
  const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));
  if(kind==='move'){const start=clamp(r.start+delta,0,Math.max(0,limit-(r.end-r.start)));return {...r,start,end:start+(r.end-r.start)}}
  if(kind==='left')return {...r,start:clamp(r.start+delta,0,r.end-minFX)};
  if(kind==='right')return {...r,end:clamp(r.end+delta,r.start+minFX,limit)};
  throw Error('Invalid FX edit');
 }
 function splitRegion(regions,id,t,newId){const i=regions.findIndex(r=>r.id===id),r=regions[i];if(!r||!Number.isFinite(t)||t-r.start<minFX-1e-8||r.end-t<minFX-1e-8)throw Error('Split inside the effect, away from its edges');return [...regions.slice(0,i),{...r,end:t},{...r,...(r.settings?{settings:{...r.settings}}:{}),id:newId,start:t},...regions.slice(i+1)]}
 function regionColor(key,fx){const i=fx.findIndex(f=>f[0]===key);return `hsl(${((Math.max(0,i)*137.508)%360).toFixed(2)} ${[68,77,85][Math.max(0,i)%3]}% ${[34,43,52][Math.floor(Math.max(0,i)/3)%3]}%)`}
 function projectDuration(clips,audioDuration){return Number.isFinite(audioDuration)&&audioDuration>0?audioDuration:total(clips)}
 // The final decoded frame is held after video ends. Tail-only exports first
 // decode up to one second of the last clip to obtain that frame reliably.
 function videoPlan(clips,start,fps,count){const end=total(clips);if(!clips.length||!Number.isFinite(start)||start<0||![30,60].includes(fps)||!Number.isInteger(count)||count<=0)throw Error('Invalid video plan');const tail=start>=end;const decodeStart=tail?Math.max(end-duration(clips.at(-1)),end-1):start;const limit=tail?Math.ceil(fps):count;let n=0;while(n<limit&&locate(clips,decodeStart+n/fps))n++;if(!n)throw Error('No video frame');return {start:decodeStart,count:n,preload:tail}}
 // Re-anchor clip effects to source time when a clip is trimmed, moved, sped up or split.
 function bounds(clips=[]){let start=0;return clips.map(c=>{const b={c,start,end:start+duration(c)};start=b.end;return b})}
 function rebaseRegions(regions,before,after,splitMap={}){const old=bounds(before),next=bounds(after);const result=[];for(const r of regions){if(!r.clipId){result.push(r);continue}const b=old.find(x=>x.c.id===r.clipId);if(!b)continue;const a0=b.c.in+(r.start-b.start)*b.c.speed,a1=b.c.in+(r.end-b.start)*b.c.speed;for(const n of next.filter(x=>x.c.id===r.clipId||x.c.id===splitMap[r.clipId])){const lo=Math.max(a0,n.c.in),hi=Math.min(a1,n.c.out);if((hi-lo)/n.c.speed<.04-1e-8)continue;result.push({...r,...(r.settings?{settings:{...r.settings}}:{}),id:n.c.id===r.clipId?r.id:r.id+'-'+n.c.id,clipId:n.c.id,start:n.start+(lo-n.c.in)/n.c.speed,end:n.start+(hi-n.c.in)/n.c.speed})}}return result}
 function scopeRegion(r,clips){const b=bounds(clips).find(x=>r.start>=x.start&&r.start<x.end);return b?{...r,clipId:b.c.id,end:Math.min(r.end,b.end)}:{...r,clipId:null}}
 function scopedSettings(base,regions,t){const settings={...base};for(const r of regions){if(r.settings)settings[r.key]={...base[r.key],on:false}}for(const r of regions){if(t>=r.start&&t<r.end&&r.settings)settings[r.key]=r.settings}return settings}
 function fadeAt(clips,t){const last=clips.at(-1),end=total(clips);if(last&&t>=end&&last.fadeOut>0)return {amount:1,white:last.fadeOutType==='white'?1:0,mode:0};const hit=locate(clips,t);if(!hit)return {amount:0,white:0,mode:0};const c=hit.clip,d=hit.end-hit.start,local=t-hit.start;const fi=Math.min(d,Math.max(0,c.fadeIn||0)),fo=Math.min(d,Math.max(0,c.fadeOut||0));const a=fi?Math.max(0,1-local/fi):0,b=fo?Math.max(0,1-(d-local)/fo):0;const type=a>=b?c.fadeInType:c.fadeOutType;return {amount:Math.max(a,b),white:type==='white'?1:0,mode:({'wipe-left':1,'wipe-right':2,'wipe-up':3})[type]||0}}
 // Internal edit clipboard: copy only model data, never native media or files.
 function copyItem(kind,id,clips,regions){
  if(kind==='fx'){const r=regions.find(x=>x.id===id);return r?{kind,region:JSON.parse(JSON.stringify(r))}:null}
  if(kind==='clip'){const b=bounds(clips).find(x=>x.c.id===id);if(!b)return null;return {kind,clip:{...b.c},regions:regions.filter(r=>r.clipId===id).map(r=>({...JSON.parse(JSON.stringify(r)),start:r.start-b.start,end:r.end-b.start}))}}
  return null
 }
 function pasteItem(item,clips,regions,assets,targetId,at,limit,id){
  if(!item)throw Error('Clipboard is empty');
  if(item.kind==='clip'){
   if(clips.length>=1000||regions.length+item.regions.length>100)throw Error('Timeline limit reached');
   const c=validateClip({...item.clip,id:id()},assets),target=clips.findIndex(x=>x.id===targetId),index=target<0?clips.length:target+1;
   const start=total(clips.slice(0,index)),next=[...clips.slice(0,index),c,...clips.slice(index)];
   const copied=item.regions.map(r=>({...JSON.parse(JSON.stringify(r)),id:id(),clipId:c.id,start:start+r.start,end:start+r.end}));
   return {clips:next,regions:[...rebaseRegions(regions,clips,next),...copied],selected:c.id,selectedFX:null}
  }
  if(item.kind==='fx'){
   if(regions.length>=100)throw Error('Maximum 100 FX regions');
   const b=bounds(clips).find(x=>x.c.id===targetId),lo=b?.start??0,hi=b?.end??limit;
   if(!Number.isFinite(hi)||hi-lo<minFX-1e-8)throw Error('No room for effect');
   const len=item.region.end-item.region.start,start=Math.max(lo,Math.min(Number.isFinite(at)?at:lo,hi-minFX));
   const r=scopeRegion({...JSON.parse(JSON.stringify(item.region)),id:id(),clipId:null,start,end:Math.min(start+len,hi)},clips);
   if(r.end-r.start<minFX-1e-8)throw Error('No room for effect');
   return {clips,regions:[...regions,r],selected:null,selectedFX:r.id}
  }
  throw Error('Invalid clipboard item')
 }
 return {copyItem,pasteItem,bounds,rebaseRegions,scopeRegion,scopedSettings,fadeAt,duration,total,validateClip,locate,split,rangesFor,gate,editRegion,splitRegion,regionColor,projectDuration,videoPlan};
})();
if(typeof module!=='undefined')module.exports=TimelineCore;
