'use strict';
// Pure timeline model. Clips may be stacked; legacy clips without placement are contiguous. Non-destructive; source time = in + localTime * speed.
const TimelineCore=(()=>{
 const duration=c=>(c.out-c.in)/c.speed;
 const layered=clips=>clips.some(c=>c.start!==undefined||c.track!==undefined);
 const track=c=>c.track??1;
 function total(clips){return bounds(clips).reduce((s,b)=>Math.max(s,b.end),0)}
 function explicit(clips){return bounds(clips).map(b=>({...b.c,start:b.start,track:track(b.c)}))}
 function visibleClips(clips,hiddenTracks=[]){const hidden=new Set(hiddenTracks);return explicit(clips).filter(c=>!hidden.has(track(c)))}
 function nextTrack(clips){return Math.max(0,...clips.map(track))+1}
 function place(clips,c,start,lane=nextTrack(clips)){if(!Number.isFinite(start)||start<0||!Number.isInteger(lane)||lane<1||lane>1000)throw Error('Invalid clip placement');return [...explicit(clips),{...c,start,track:lane}]}
 function moveClip(clips,id,start,lane){const next=explicit(clips),c=next.find(x=>x.id===id);if(!c||!Number.isFinite(start)||start<0||!Number.isInteger(lane)||lane<1||lane>1000)throw Error('Invalid clip placement');const conflict=next.some(x=>x.id!==id&&track(x)===lane&&start<x.start+duration(x)-1e-8&&start+duration(c)>x.start+1e-8);c.start=start;c.track=conflict?nextTrack(next):lane;return next}
 function locateBounds(bs,t,id){let result=null;for(const b of bs){if((id===undefined||b.c.id===id)&&t>=b.start-1e-9&&t<b.end-1e-9&&(!result||track(b.c)>=track(result.c)))result=b}if(!result)return null;const {c,index,start,end}=result;return {clip:c,index,start,end,source:Math.max(c.in,Math.min(c.out,c.in+(t-start)*c.speed))}}
 function validateClip(c,assets){const a=assets.find(x=>x.id===c.assetId);if(!a||(c.start!==undefined&&(!Number.isFinite(c.start)||c.start<0||c.start>86400))||(c.track!==undefined&&(!Number.isInteger(c.track)||c.track<1||c.track>1000))||![c.in,c.out,c.speed].every(Number.isFinite)||c.in<0||c.out>a.duration+1e-6||c.out-c.in<.04||c.speed<.25||c.speed>4)throw Error('Invalid clip');return c}
 function locate(clips,t,id){return locateBounds(bounds(clips),t,id)}
 function split(clips,t,id,selectedId){const hit=locate(clips,t,selectedId);if(!hit||hit.source-hit.clip.in<.04||hit.clip.out-hit.source<.04)throw Error('Place the playhead inside a clip, away from its edges');const c=hit.clip;return [...clips.slice(0,hit.index),{...c,out:hit.source},{...c,id,in:hit.source,...(layered(clips)?{start:t,track:track(c)}:{})},...clips.slice(hit.index+1)]}
 function rangesFor(clips,start,fps,count){if(!Number.isFinite(start)||start<0||![30,60].includes(fps)||!Number.isInteger(count)||count<=0||count>432000)throw Error('Invalid render range');const result=[],bs=bounds(clips),end=total(clips);for(let i=0;i<count;i++){const t=start+i/fps,hit=locateBounds(bs,t);if(!hit&&(!layered(clips)||t>=end-1e-9))throw Error('Video timeline too short');const index=hit?.index??-1,last=result.at(-1);if(last&&last.index===index)last.count++;else result.push(hit?{index,assetId:hit.clip.assetId,source:hit.source,out:hit.clip.out,speed:hit.clip.speed,count:1}:{index:-1,blank:true,count:1})}return result}
 function gate(levels,fx,regions,t,visibleId){const scoped=new Set(regions.map(r=>r.key));return levels.map((v,i)=>!scoped.has(fx[i][0])||regions.some(r=>r.key===fx[i][0]&&t>=r.start&&t<r.end&&(visibleId===undefined||!r.clipId||r.clipId===visibleId))?v:0)}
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
 function editScopedRegion(r,kind,delta,limit,clips=[]){const b=r.clipId?bounds(clips).find(x=>x.c.id===r.clipId):null;if(!b)return editRegion(r,kind,delta,limit);const edited=editRegion({...r,start:r.start-b.start,end:r.end-b.start},kind,delta,b.end-b.start);return {...edited,start:edited.start+b.start,end:edited.end+b.start}}
 function splitRegion(regions,id,t,newId){const i=regions.findIndex(r=>r.id===id),r=regions[i];if(!r||!Number.isFinite(t)||t-r.start<minFX-1e-8||r.end-t<minFX-1e-8)throw Error('Split inside the effect, away from its edges');return [...regions.slice(0,i),{...r,end:t},{...r,...(r.settings?{settings:{...r.settings}}:{}),id:newId,start:t},...regions.slice(i+1)]}
 function regionColor(key,fx){const i=fx.findIndex(f=>f[0]===key);return `hsl(${((Math.max(0,i)*137.508)%360).toFixed(2)} ${[68,77,85][Math.max(0,i)%3]}% ${[34,43,52][Math.floor(Math.max(0,i)/3)%3]}%)`}
 function projectDuration(clips,audioDuration){return Number.isFinite(audioDuration)&&audioDuration>0?audioDuration:total(clips)}
 // The final decoded frame is held after video ends. Tail-only exports first
 // decode up to one second of the last clip to obtain that frame reliably.
 function videoPlan(clips,start,fps,count){const end=total(clips);if(!clips.length||!Number.isFinite(start)||start<0||![30,60].includes(fps)||!Number.isInteger(count)||count<=0)throw Error('Invalid video plan');const tail=start>=end;const final=locate(clips,Math.max(0,end-.000001));const decodeStart=tail?Math.max(final?.start??0,end-1):start;const limit=tail?Math.ceil(fps):count;let n=0;while(n<limit&&decodeStart+n/fps<end-1e-9)n++;if(!n)throw Error('No video frame');return {start:decodeStart,count:n,preload:tail}}
 // Re-anchor clip effects to source time when a clip is trimmed, moved, sped up or split.
 function bounds(clips=[]){let cursor=0;return clips.map((c,index)=>{const start=c.start??cursor,b={c,index,start,end:start+duration(c)};if(c.start===undefined)cursor=b.end;else cursor=Math.max(cursor,b.end);return b})}
 function rebaseRegions(regions,before,after,splitMap={}){const old=bounds(before),next=bounds(after);const result=[];for(const r of regions){if(!r.clipId){result.push(r);continue}const b=old.find(x=>x.c.id===r.clipId);if(!b)continue;const a0=b.c.in+(r.start-b.start)*b.c.speed,a1=b.c.in+(r.end-b.start)*b.c.speed;for(const n of next.filter(x=>x.c.id===r.clipId||x.c.id===splitMap[r.clipId])){const lo=Math.max(a0,n.c.in),hi=Math.min(a1,n.c.out);if((hi-lo)/n.c.speed<.04-1e-8)continue;result.push({...r,...(r.settings?{settings:{...r.settings}}:{}),id:n.c.id===r.clipId?r.id:r.id+'-'+n.c.id,clipId:n.c.id,start:n.start+(lo-n.c.in)/n.c.speed,end:n.start+(hi-n.c.in)/n.c.speed})}}return result}
 function scopeRegion(r,clips,targetId){const b=locate(clips,r.start,targetId);return b?{...r,clipId:b.clip.id,end:Math.min(r.end,b.end)}:{...r,clipId:null}}
 function scopedSettings(base,regions,t,visibleId){const settings={...base};for(const r of regions){if(r.settings)settings[r.key]={...base[r.key],on:false}}for(const r of regions){if(t>=r.start&&t<r.end&&r.settings&&(visibleId===undefined||!r.clipId||r.clipId===visibleId))settings[r.key]=r.settings}return settings}
 function fadeAt(clips,t){const end=total(clips),last=locate(clips,Math.max(0,end-.000001))?.clip;if(last&&t>=end&&last.fadeOut>0)return {amount:1,white:last.fadeOutType==='white'?1:0,mode:0};const hit=locate(clips,t);if(!hit)return {amount:0,white:0,mode:0};const c=hit.clip,d=hit.end-hit.start,local=t-hit.start;const fi=Math.min(d,Math.max(0,c.fadeIn||0)),fo=Math.min(d,Math.max(0,c.fadeOut||0));const a=fi?Math.max(0,1-local/fi):0,b=fo?Math.max(0,1-(d-local)/fo):0;const type=a>=b?c.fadeInType:c.fadeOutType;return {amount:Math.max(a,b),white:type==='white'?1:0,mode:({'wipe-left':1,'wipe-right':2,'wipe-up':3})[type]||0}}
 // Internal edit clipboard: copy only model data, never native media or files.
 function resizeStill(clips,id,edge,delta,assets){
  const bs=bounds(clips),b=bs.find(x=>x.c.id===id),a=b&&assets.find(x=>x.id===b.c.assetId);
  if(!b||a?.kind!=='image'||!['left','right'].includes(edge)||!Number.isFinite(delta))throw Error('Invalid still resize');
  const c=b.c,minimum=Math.max(.04,.04/c.speed),maximum=(a.duration-c.in)/c.speed;
  if(!Number.isFinite(maximum)||maximum<minimum)throw Error('Invalid still duration');
  const peers=bs.filter(x=>x.c.id!==id&&track(x.c)===track(c));
  const left=Math.max(0,...peers.filter(x=>x.end<=b.start+1e-8).map(x=>x.end));
  const right=Math.min(86400,...peers.filter(x=>x.start>=b.end-1e-8).map(x=>x.start));
  let start=b.start,end=b.end;
  if(edge==='left')start=Math.max(left,end-maximum,Math.min(end-minimum,start+delta));
  else end=Math.min(right,start+maximum,Math.max(start+minimum,end+delta));
  const d=end-start;
  return {...c,start,track:track(c),out:Math.min(a.duration,c.in+d*c.speed),fadeIn:Math.min(d,c.fadeIn||0),fadeOut:Math.min(d,c.fadeOut||0)};
 }
 function resizeStillRegions(regions,c){const end=c.start+duration(c);return regions.flatMap(r=>{if(r.clipId!==c.id)return [r];const start=Math.max(r.start,c.start),stop=Math.min(r.end,end);return stop-start>=.04-1e-8?[{...r,start,end:stop}]:[]})}
 // Drop a transition on an actual clip boundary, not an arbitrary frame.
 // Adjacent clips dip to a colour / wipe; this is not a two-source crossfade.
 function transitionAtCut(clips,lane,t,type,seconds,tolerance){
  if(!['black','white','wipe-left','wipe-right','wipe-up'].includes(type)||!Number.isFinite(t)||!Number.isFinite(seconds)||seconds<=0||seconds>60||!Number.isFinite(tolerance)||tolerance<0)throw Error('Invalid transition');
  const bs=bounds(clips).filter(b=>track(b.c)===lane),edges=bs.flatMap(b=>[{t:b.start,b,key:'in'},{t:b.end,b,key:'out'}]);
  edges.sort((a,b)=>Math.abs(a.t-t)-Math.abs(b.t-t));const near=edges[0];if(!near||Math.abs(near.t-t)>tolerance)throw Error('Drop a transition near a clip edge or cut');
  const left=bs.find(b=>Math.abs(b.end-near.t)<1e-6),right=bs.find(b=>Math.abs(b.start-near.t)<1e-6),half=left&&right?seconds/2:seconds;
  return clips.map(c=>{let n=c;if(left?.c.id===c.id)n={...n,fadeOut:Math.min(duration(c),half),fadeOutType:type};if(right?.c.id===c.id)n={...n,fadeIn:Math.min(duration(c),half),fadeInType:type};return n});
 }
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
   const start=layered(clips)||item.clip.start!==undefined?Math.max(0,Number.isFinite(at)?at:total(clips)):total(clips.slice(0,index)),next=layered(clips)||item.clip.start!==undefined?place(clips,c,start):[...clips.slice(0,index),c,...clips.slice(index)];
   const copied=item.regions.map(r=>({...JSON.parse(JSON.stringify(r)),id:id(),clipId:c.id,start:start+r.start,end:start+r.end}));
   return {clips:next,regions:[...rebaseRegions(regions,clips,next),...copied],selected:c.id,selectedFX:null}
  }
  if(item.kind==='fx'){
   if(regions.length>=100)throw Error('Maximum 100 FX regions');
   const b=bounds(clips).find(x=>x.c.id===targetId),lo=b?.start??0,hi=b?.end??limit;
   if(!Number.isFinite(hi)||hi-lo<minFX-1e-8)throw Error('No room for effect');
   const len=item.region.end-item.region.start,start=Math.max(lo,Math.min(Number.isFinite(at)?at:lo,hi-minFX));
   const r=scopeRegion({...JSON.parse(JSON.stringify(item.region)),id:id(),clipId:null,start,end:Math.min(start+len,hi)},clips,b?.c.id);
   if(r.end-r.start<minFX-1e-8)throw Error('No room for effect');
   return {clips,regions:[...regions,r],selected:null,selectedFX:r.id}
  }
  throw Error('Invalid clipboard item')
 }
 return {resizeStill,resizeStillRegions,transitionAtCut,layered,track,explicit,visibleClips,nextTrack,place,moveClip,copyItem,pasteItem,bounds,rebaseRegions,scopeRegion,scopedSettings,fadeAt,duration,total,validateClip,locate,split,rangesFor,gate,editRegion,editScopedRegion,splitRegion,regionColor,projectDuration,videoPlan};
})();
if(typeof module!=='undefined')module.exports=TimelineCore;
