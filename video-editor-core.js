'use strict';
// Advanced edits are pure and atomic. Ripple affects only the named video
// lane; lyrics, music, cue markers and global FX remain on the song clock.
const VideoEditorCore=(()=>{
 const T=typeof module!=='undefined'?require('./timeline'):TimelineCore;
 const M=typeof module!=='undefined'?require('./clip-motion'):ClipMotionCore;
 const copy=v=>JSON.parse(JSON.stringify(v)),own=(o,k)=>Object.hasOwn(o,k),MIN=.04,EPS=1e-7;
 const fail=m=>{throw Error('Video editor: '+m)};
 const num=(v,a,b,k)=>{if(!Number.isFinite(v)||v<a-EPS||v>b+EPS)fail('invalid '+k);return v};
 const track=v=>{if(!Number.isInteger(v)||v<1||v>1000)fail('invalid lane');return v};
 const fields=(v,ks)=>{if(!v||typeof v!=='object'||Array.isArray(v)||Object.keys(v).some(k=>!ks.includes(k)))fail('invalid operation fields')};
 const duration=s=>Number.isFinite(s.audioDuration)&&s.audioDuration>0?s.audioDuration:86400;
 const byLane=(clips,n)=>T.bounds(clips).filter(b=>T.track(b.c)===n).sort((a,b)=>a.start-b.start);
 function verify(clips,s){
  if(clips.length>1000)fail('clip limit');const ids=new Set(),ends=new Map();
  for(const b of T.bounds(clips).sort((a,b)=>a.start-b.start)){
   const c=b.c,n=T.track(c),asset=s.assets.find(a=>a.id===c.assetId);
   T.validateClip(c,s.assets);if(c.motion)M.validate(c.motion,asset.duration);
   if(ids.has(c.id)||b.start<(ends.get(n)??0)-EPS||b.end>duration(s)+EPS||b.end-b.start<MIN-EPS)fail('overlap, duplicate ID or project bounds');
   ids.add(c.id);ends.set(n,b.end)
  }
 }
 function edit(s,ops,id){
  if(!Array.isArray(ops)||!ops.length||ops.length>100||typeof id!=='function')fail('invalid edit batch');
  let clips=T.explicit(copy(s.clips)),regions=copy(s.regions),selected=s.selected??null;
  verify(clips,s);
  const find=v=>{const c=clips.find(c=>c.id===v);if(!c)fail('unknown clip');return c};
  const source=c=>s.assets.find(a=>a.id===c.assetId);
  function setEnd(c,t){const len=t-c.start;if(len<MIN-EPS)fail('cut too close to clip start');c.out=c.in+len*c.speed}
  function setStart(c,t,oldEnd){const len=oldEnd-t;if(len<MIN-EPS)fail('cut too close to clip end');if(source(c).kind==='image')c.out=c.in+len*c.speed;else c.in=c.out-len*c.speed;c.start=t}
  for(const op of ops){
   const old=copy(clips),splitMap={};let changed=true;
   switch(op?.type){
    case 'ripple_delete':{fields(op,['type','clipId']);const c=find(op.clipId),end=c.start+T.duration(c),delta=T.duration(c),lane=T.track(c);clips=clips.filter(x=>x.id!==c.id);for(const x of clips)if(T.track(x)===lane&&x.start>=end-EPS)x.start=Math.max(0,x.start-delta);if(selected===c.id)selected=null;break}
    case 'ripple_trim':{
     fields(op,['type','clipId','in','out','speed']);const c=find(op.clipId),oldDuration=T.duration(c),end=c.start+oldDuration,lane=T.track(c);
     if(own(op,'in'))c.in=num(op.in,0,source(c).duration,'in');if(own(op,'out'))c.out=num(op.out,0,source(c).duration,'out');if(own(op,'speed'))c.speed=num(op.speed,.25,4,'speed');T.validateClip(c,s.assets);
     const delta=T.duration(c)-oldDuration;for(const x of clips)if(x.id!==c.id&&T.track(x)===lane&&x.start>=end-EPS)x.start+=delta;break
    }
    case 'close_gaps':{
     fields(op,['type','track','keepLeading']);const bs=byLane(clips,track(op.track));if(!bs.length)fail('empty lane');if(op.keepLeading!==undefined&&typeof op.keepLeading!=='boolean')fail('invalid keepLeading');let cursor=op.keepLeading?bs[0].start:0;for(const b of bs){b.c.start=cursor;cursor+=T.duration(b.c)}break
    }
    case 'insert_gap':{
     fields(op,['type','track','time','duration']);const lane=track(op.track),t=num(op.time,0,duration(s),'gap start'),len=num(op.duration,MIN,60,'gap duration');
     if(byLane(clips,lane).some(b=>b.start<t-EPS&&b.end>t+EPS))fail('split the crossing clip before inserting a gap');
     let moved=0;for(const c of clips)if(T.track(c)===lane&&c.start>=t-EPS){c.start+=len;moved++}if(!moved)fail('no later clips to move');break
    }
    case 'fill_gap':{
     fields(op,['type','assetId','track','start','end']);const a=s.assets.find(a=>a.id===op.assetId&&a.kind==='image');if(!a)fail('choose an imported still image');
     const start=num(op.start,0,duration(s),'gap start'),end=num(op.end,start+MIN,duration(s),'gap end');
     const c={id:id(),assetId:a.id,start,track:track(op.track),in:0,out:end-start,speed:1};clips.push(c);selected=c.id;break
    }
    case 'roll_cut':{
     fields(op,['type','leftId','rightId','time']);const a=find(op.leftId),b=find(op.rightId);if(a===b||T.track(a)!==T.track(b)||Math.abs(a.start+T.duration(a)-b.start)>EPS)fail('rolling edit requires adjacent clips on one lane');
     const outerEnd=b.start+T.duration(b),t=num(op.time,a.start+MIN,outerEnd-MIN,'new cut');setEnd(a,t);setStart(b,t,outerEnd);break
    }
    case 'split_all':{
     fields(op,['type','time','track']);const t=num(op.time,0,duration(s),'cut time'),lane=op.track===undefined?null:track(op.track);
     const hits=T.bounds(clips).filter(b=>(lane===null||T.track(b.c)===lane)&&t>b.start+MIN&&t<b.end-MIN);
     if(!hits.length)fail('no clips crossing that time');for(const b of hits){const newId=id();clips=T.split(clips,t,newId,b.c.id);splitMap[b.c.id]=newId}break
    }
    case 'set_motion':{
     fields(op,['type','clipId','motion']);const c=find(op.clipId);if(op.motion===null)delete c.motion;else c.motion=M.validate(op.motion,source(c).duration);changed=false;break
    }
    case 'motion_preset':{
     fields(op,['type','clipId','name']);const c=find(op.clipId);c.motion=M.preset(op.name,c);changed=false;break
    }
    default:fail('unknown operation')
   }
   for(const c of clips)for(const k of ['fadeIn','fadeOut'])if(c[k]!==undefined)c[k]=Math.min(c[k],T.duration(c));
   verify(clips,s);
   if(changed)regions=T.rebaseRegions(regions,old,clips,splitMap);
   if(regions.length>100)fail('FX region limit');
  }
  return {clips,regions,hiddenTracks:(s.hiddenTracks??[]).filter(n=>clips.some(c=>T.track(c)===n)),selected:clips.some(c=>c.id===selected)?selected:null,selectedFX:null,selectedFXIds:[]}
 }
 function nearest(events,t,tolerance=.12){
  let lo=0,hi=events.length;while(lo<hi){const m=(lo+hi)>>1;if(events[m][0]<t)lo=m+1;else hi=m}
  let best=null;for(const i of [lo-1,lo]){const e=events[i];if(e&&Math.abs(e[0]-t)<=tolerance+EPS&&(!best||Math.abs(e[0]-t)<Math.abs(best[0]-t)))best=e}return best
 }
 function analysis(s,events=[],tolerance=.1,selectedTrack=1){
  const limit=Number.isFinite(s.audioDuration)&&s.audioDuration>0?s.audioDuration:T.total(s.clips),visible=T.visibleClips(s.clips,s.hiddenTracks??[]),ranges=T.bounds(visible).map(b=>[Math.max(0,b.start),Math.min(limit,b.end)]).filter(([a,b])=>b>a).sort((a,b)=>a[0]-b[0]);let end=0;
  const gaps=[];for(const [a,b] of ranges){if(a>end+EPS)gaps.push([end,a]);end=Math.max(end,b)}if(end<limit-EPS)gaps.push([end,limit]);
  const bs=byLane(s.clips,selectedTrack),cuts=[];
  for(let i=1;i<bs.length;i++){const a=bs[i-1],b=bs[i];if(Math.abs(a.end-b.start)>EPS)continue;const e=nearest(events,b.start,tolerance);cuts.push({leftId:a.c.id,rightId:b.c.id,time:b.start,nearestAttack:e?.[0]??null,deltaMs:e?Math.round((e[0]-b.start)*1000*1000)/1000:null,strength:e?.[1]??null})}
  const matched=cuts.filter(c=>c.nearestAttack!==null),errors=matched.map(c=>Math.abs(c.deltaMs)).sort((a,b)=>a-b);
  return {duration:limit,gapCount:gaps.length,gaps:gaps.slice(0,100),coveredSeconds:limit-gaps.reduce((a,[x,y])=>a+y-x,0),track:selectedTrack,cuts:cuts.slice(0,200),cutCount:cuts.length,matchedCuts:matched.length,medianMatchedErrorMs:errors.length?errors[Math.floor(errors.length/2)]:null,toleranceMs:tolerance*1000,note:'Measured attacks, not certified beats. Only adjacent cuts are compared.'}
 }
 // Overview envelope, bounded sampling budget; use the PRISM attack detector
 // for timing, never infer exact transients from this decimated drawing.
 function peaks(channels,bins=2048,budget=1500000){
  if(!Array.isArray(channels)||!channels.length||!channels[0].length)return [];
  const n=channels[0].length,count=Math.min(4096,Math.max(1,Math.floor(bins)),n),stride=Math.max(1,Math.ceil(n*channels.length/budget)),out=[];
  for(let b=0;b<count;b++){const a=Math.floor(b*n/count),z=Math.floor((b+1)*n/count);let lo=0,hi=0;for(const ch of channels)for(let i=a;i<z;i+=stride){const v=ch[i];if(Number.isFinite(v)){lo=Math.min(lo,v);hi=Math.max(hi,v)}}out.push([lo,hi])}return out
 }
 function plan(s,data,args={},offset=0){
  if(!data||!data.events||!data.strengths||!data.bands?.[3]?.length||!Number.isFinite(data.step)||data.step<=0)fail('PRISM analysis not ready');
  fields(args,['start','end','assetIds','minShot','maxShot','targetShot','style','motion','replaceExisting','track']);
  const d=duration(s),start=num(args.start??0,0,d-.1,'start'),end=num(args.end??Math.min(d,start+30),start+.1,d,'end');
  if(end-start>600)fail('plan at most 10 minutes per request');
  const min=num(args.minShot??.5,.12,30,'min shot'),max=num(args.maxShot??4,min,60,'max shot'),target=num(args.targetShot??1.8,min,max,'target shot'),style=args.style??'clean',lane=track(args.track??1);
  if(!['clean','cinematic','techno','phonk','gabber'].includes(style))fail('unknown montage style');
  if(args.motion!==undefined&&typeof args.motion!=='boolean'||args.replaceExisting!==undefined&&typeof args.replaceExisting!=='boolean')fail('invalid montage option');
  const wanted=args.assetIds??s.assets.map(a=>a.id);if(!Array.isArray(wanted)||!wanted.length||wanted.length>64||new Set(wanted).size!==wanted.length)fail('select unique imported assets');
  const assets=wanted.map(id=>{const a=s.assets.find(a=>a.id===id);if(!a)fail('unknown media');return a});
  const usableMax=Math.max(...assets.map(a=>a.duration)),maxLen=Math.min(max,usableMax);if(maxLen<min)fail('sources shorter than minimum shot');
  const events=[];for(let i=0;i<data.events.length;i++){const t=Math.round((data.events[i]+offset)*1e6)/1e6,strength=Number(data.strengths[i]);if(t>start+EPS&&t<end-EPS&&Number.isFinite(strength))events.push([t,Math.max(0,Math.min(1,strength))])}
  if(!events.length)fail('no measured attacks in range');
  if(events.length>6000)fail('too many attacks; shorten range');
  const points=[[start,1],...events,[end,1]],n=points.length,cost=new Float64Array(n).fill(Infinity),prev=new Int32Array(n).fill(-1);cost[0]=0;
  const eTrack=data.bands[3],energy=t=>Math.max(0,Math.min(1,Number(eTrack[Math.max(0,Math.min(eTrack.length-1,Math.floor((t-offset)/data.step)))])||0));
  for(let i=1;i<n;i++)for(let j=i-1;j>=0;j--){
   const len=points[i][0]-points[j][0];if(len>maxLen+EPS)break;if(len<min-EPS||!Number.isFinite(cost[j]))continue;
   const e=energy((points[i][0]+points[j][0])/2),goal=Math.max(min,Math.min(maxLen,target*(1.22-.65*e)));
   const score=cost[j]+Math.abs(Math.log(len/goal))+.28*(1-points[i][1])+.18;
   if(score<cost[i]){cost[i]=score;prev[i]=j}
  }
  if(prev[n-1]<0)fail('no attack-aligned path satisfies shot bounds; relax shot durations or choose longer media');
  const ix=[];for(let i=n-1;i>=0;i=prev[i]){ix.push(i);if(i===0)break}ix.reverse();if(ix.length>1001)fail('too many clips');
  const clips=[],effects=[],used=new Map(),motionNames=['Slow push','Pull back','Pan left','Pan right','Diagonal drift'];let cursor=0;
  const fx={techno:['punch',30],phonk:['rgb',27],gabber:['shake',32],cinematic:['glowBurst',18]};
  for(let k=0;k<ix.length-1;k++){
   const t=points[ix[k]][0],stop=points[ix[k+1]][0],len=stop-t;let a=null;
   for(let j=0;j<assets.length;j++){const v=assets[(cursor+j)%assets.length];if(v.duration>=len-EPS){a=v;cursor=(cursor+j+1)%assets.length;break}}
   if(!a)fail('source range unavailable');
   const room=Math.max(0,a.duration-len),usedSec=used.get(a.id)??0,sourceIn=a.kind==='image'?0:room>EPS?usedSec%(room+EPS):0;used.set(a.id,usedSec+len);
   const c={ref:'shot'+(k+1),assetId:a.id,start:t,in:sourceIn,out:Math.min(a.duration,sourceIn+len),speed:1,track:lane};
   if(args.motion&&a.kind==='image')c.motion=M.preset(motionNames[k%motionNames.length],c);
   clips.push(c);
   if(k&&fx[style]&&points[ix[k]][1]>=.55&&effects.length<100){
    const [key,value]=fx[style];effects.push({key,clipId:c.ref,start:t,end:Math.min(stop,t+.24),value,mode:'constant',band:'beat'})
   }
  }
  return {clips,effects,replaceExisting:args.replaceExisting===true,cutTimes:ix.slice(1,-1).map(i=>points[i][0]),shotCount:clips.length,style,note:'Non-mutating measured-attack plan. Inspect media and review proposed pacing. Energy is detector-relative; not genre recognition, bars or verified drops.'}
 }
 function schema(){return {motion:M.schema(),operations:['ripple_delete','ripple_trim','close_gaps','insert_gap','fill_gap','roll_cut','split_all','set_motion','motion_preset'],policy:'Ripple shifts only clips on the selected video lane and their source-anchored FX. Audio, lyrics, cues, global FX and other lanes do not shift.'}}
 return {edit,analysis,nearest,peaks,plan,schema}
})();
if(typeof module!=='undefined')module.exports=VideoEditorCore;
