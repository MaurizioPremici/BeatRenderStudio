'use strict';
// Pure, non-destructive edit model shared by the GUI bridge and tests.
const DirectorCore=(()=>{
 const T=typeof module!=='undefined'?require('./timeline'):TimelineCore;
 const FX=typeof module!=='undefined'?require('./core').FX:[]; // browser catalog supplied explicitly
 const EPS=1e-7, MIN=.04, MAX_CLIPS=1000, MAX_FX=100;
 const fail=m=>{throw Error(m)};
 const obj=(v,label)=>{if(!v||typeof v!=='object'||Array.isArray(v))fail(label+' must be an object');return v};
 const number=(v,min,max,label)=>{if(typeof v!=='number'||!Number.isFinite(v)||v<min-EPS||v>max+EPS)fail('Invalid '+label);return v};
 const integer=(v,min,max,label)=>{number(v,min,max,label);if(!Number.isInteger(v))fail('Invalid '+label);return v};
 const text=(v,label)=>{if(typeof v!=='string'||!v.length||v.length>150)fail('Invalid '+label);return v};
 const list=(v,max,label)=>{if(!Array.isArray(v)||v.length>max)fail('Invalid '+label+' (limit '+max+')');return v};
 const keys=(v,allowed,label)=>{obj(v,label);for(const k of Object.keys(v))if(!allowed.includes(k))fail('Unknown '+label+' field: '+k);return v};
 const clone=v=>JSON.parse(JSON.stringify(v));
 const transitions=['black','white','wipe-left','wipe-right','wipe-up'];
 const bands=['bass','sub','beat','mid','high'];
 const round=v=>Math.round(v*1e6)/1e6;
 function limits(s){return Number.isFinite(s.audioDuration)&&s.audioDuration>0?s.audioDuration:86400}
 function validateClip(c,assets,limit){T.validateClip(c,assets);const d=T.duration(c);if(d<MIN-EPS||c.start+d>limit+EPS)fail('Clip exceeds montage range');return c}
 function checkOverlap(clips){const by=new Map();for(const b of T.bounds(clips)){const lane=T.track(b.c),a=by.get(lane)||[];a.push(b);by.set(lane,a)}for(const a of by.values()){a.sort((x,y)=>x.start-y.start);for(let i=1;i<a.length;i++)if(a[i].start<a[i-1].end-EPS)fail('Overlapping clips on V'+T.track(a[i].c)+'; use a different track or trim the clip')}}
 function clipFrom(raw,s,id){keys(raw,['ref','assetId','start','in','out','speed','track','fadeIn','fadeOut','fadeInType','fadeOutType','motion'],'clip');const assetId=text(raw.assetId,'asset ID'),asset=s.assets.find(a=>a.id===assetId);if(!asset)fail('Asset not imported: '+assetId);const start=number(raw.start,0,limits(s),'clip start'),speed=number(raw.speed??1,.25,4,'speed'),sourceIn=number(raw.in??0,0,asset.duration,'source in'),sourceOut=number(raw.out,sourceIn+MIN,asset.duration,'source out'),track=integer(raw.track??1,1,1000,'track');const c={id,assetId,start,in:sourceIn,out:sourceOut,speed,track};if(raw.motion!==undefined){const M=typeof module!=='undefined'?require('./clip-motion'):ClipMotionCore;c.motion=M.validate(raw.motion,asset.duration)}validateClip(c,s.assets,limits(s));for(const edge of ['In','Out']){const f='fade'+edge,typ=f+'Type';if(raw[f]!==undefined)c[f]=number(raw[f],0,Math.min(60,T.duration(c)),'fade duration');if(raw[typ]!==undefined){if(!transitions.includes(raw[typ]))fail('Invalid transition');c[typ]=raw[typ]}}return c}
 function effectFrom(raw,clips,s,catalog,id,refs=new Map()){
  keys(raw,['key','clipId','start','end','value','mode','band'],'effect');const key=text(raw.key,'effect key');if(!catalog.some(x=>x[0]===key))fail('Unknown effect: '+key);
  const clipId=raw.clipId==null?null:refs.get(raw.clipId)||text(raw.clipId,'clip ID');const b=clipId&&T.bounds(clips).find(x=>x.c.id===clipId);if(clipId&&!b)fail('Unknown effect clip');
  const lo=b?b.start:0,hi=b?b.end:(Number.isFinite(s.audioDuration)&&s.audioDuration>0?s.audioDuration:T.total(clips));
  const start=number(raw.start,lo,hi,'effect start'),end=number(raw.end,start+MIN,hi,'effect end'),mode=raw.mode??'react',band=raw.band??'beat';
  if(!['constant','react','both'].includes(mode)||!bands.includes(band))fail('Invalid effect mode or band');
  return {id,key,clipId,start,end,settings:{on:true,value:integer(raw.value??50,0,100,'effect intensity'),mode,band}};
 }
 function result(s,clips,regions,hiddenTracks){if(clips.length>MAX_CLIPS||regions.length>MAX_FX)fail('Timeline limit exceeded');checkOverlap(clips);return {clips,regions,hiddenTracks:hiddenTracks.filter(n=>clips.some(c=>T.track(c)===n)),selected:null,selectedFX:null,selectedFXIds:[]}}
 function montage(s,args,id,catalog=FX){keys(args,['revision','replaceExisting','clips','effects'],'montage');if(typeof args.replaceExisting!=='boolean')fail('replaceExisting must be explicit true or false');const clips=args.replaceExisting?[]:T.explicit(clone(s.clips)),regions=args.replaceExisting?[]:clone(s.regions),refs=new Map();
  for(const raw of list(args.clips,MAX_CLIPS,'clips')){const ref=raw.ref===undefined?null:text(raw.ref,'clip reference');if(ref&&refs.has(ref))fail('Duplicate clip reference');const c=clipFrom(raw,s,id());clips.push(c);if(ref)refs.set(ref,c.id)}
  for(const raw of list(args.effects??[],MAX_FX,'effects'))regions.push(effectFrom(raw,clips,s,catalog,id(),refs));
  return result(s,clips,regions,args.replaceExisting?[]:clone(s.hiddenTracks||[]));
 }
 function edits(s,args,id,catalog=FX){keys(args,['revision','operations'],'edit');let clips=T.explicit(clone(s.clips)),regions=clone(s.regions),hiddenTracks=clone(s.hiddenTracks||[]);const refs=new Map();const getId=v=>refs.get(v)||text(v,'clip ID');
  const find=v=>{const c=clips.find(x=>x.id===getId(v));if(!c)fail('Unknown clip: '+v);return c};
  for(const op of list(args.operations,250,'operations')){obj(op,'operation');const old=clone(clips);let splitMap;
   switch(op.type){
    case 'insert':{keys(op,['type','clip'],'insert');const raw=op.clip,c=clipFrom(raw,s,id());if(raw.ref!==undefined){const ref=text(raw.ref,'clip reference');if(refs.has(ref))fail('Duplicate clip reference');refs.set(ref,c.id)}clips.push(c);break}
    case 'remove':keys(op,['type','clipId'],'remove');{const c=find(op.clipId);clips=clips.filter(x=>x.id!==c.id)}break;
    case 'split':keys(op,['type','clipId','time','ref'],'split');{const c=find(op.clipId),newId=id(),time=number(op.time,0,limits(s),'split time');clips=T.split(clips,time,newId,c.id);splitMap={[c.id]:newId};if(op.ref!==undefined){const ref=text(op.ref,'clip reference');if(refs.has(ref))fail('Duplicate clip reference');refs.set(ref,newId)}}break;
    case 'move':keys(op,['type','clipId','start','track'],'move');{const c=find(op.clipId);c.start=number(op.start,0,limits(s),'clip start');c.track=integer(op.track??c.track,1,1000,'track')}break;
    case 'trim':keys(op,['type','clipId','in','out','speed'],'trim');{const c=find(op.clipId);if(op.in!==undefined)c.in=number(op.in,0,86400,'source in');if(op.out!==undefined)c.out=number(op.out,0,86400,'source out');if(op.speed!==undefined)c.speed=number(op.speed,.25,4,'speed')}break;
    case 'fade':{
     keys(op,['type','clipId','fadeIn','fadeOut','fadeInType','fadeOutType'],'fade');const c=find(op.clipId);
     if(!['fadeIn','fadeOut','fadeInType','fadeOutType'].some(k=>Object.hasOwn(op,k)))fail('Empty fade edit');
     for(const edge of ['In','Out']){const k='fade'+edge,t=k+'Type';if(op[k]!==undefined)c[k]=number(op[k],0,Math.min(60,T.duration(c)),'fade duration');if(op[t]!==undefined){if(!transitions.includes(op[t]))fail('Invalid transition');c[t]=op[t]}}break
    }
    case 'resize_still':{
     keys(op,['type','clipId','edge','delta'],'resize still');const c=find(op.clipId),next=T.resizeStill(clips,c.id,op.edge,number(op.delta,-86400,86400,'resize delta'),s.assets);
     validateClip(next,s.assets,limits(s));clips=clips.map(x=>x.id===c.id?next:x);regions=T.resizeStillRegions(regions,next);break
    }
    case 'duplicate_clip':{
     keys(op,['type','clipId','start','track','ref'],'duplicate clip');const c=find(op.clipId),b=T.bounds(clips).find(x=>x.c.id===c.id),newId=id(),start=number(op.start,0,limits(s),'clip start'),lane=integer(op.track??c.track,1,1000,'track'),next={...c,id:newId,start,track:lane};
     validateClip(next,s.assets,limits(s));if(op.ref!==undefined){const ref=text(op.ref,'clip reference');if(refs.has(ref))fail('Duplicate clip reference');refs.set(ref,newId)}
     regions.push(...regions.filter(r=>r.clipId===c.id).map(r=>({...clone(r),id:id(),clipId:newId,start:start+r.start-b.start,end:start+r.end-b.start})));clips.push(next);break
    }
    case 'edit_effect':{
     keys(op,['type','effectId','start','end','clipId','on','value','mode','band'],'edit effect');const r=regions.find(x=>x.id===op.effectId);if(!r)fail('Unknown effect region');
     if(!['start','end','clipId','on','value','mode','band'].some(k=>Object.hasOwn(op,k)))fail('Empty effect edit');
     const clipId=Object.hasOwn(op,'clipId')?op.clipId===null?null:getId(op.clipId):r.clipId??null,b=clipId&&T.bounds(clips).find(x=>x.c.id===clipId);
     if(clipId&&!b)fail('Unknown effect clip');const lo=b?b.start:0,hi=b?b.end:(s.audioDuration>0?s.audioDuration:T.total(clips));
     const start=number(op.start??r.start,lo,hi,'effect start'),end=number(op.end??r.end,start+MIN,hi,'effect end');
     const settings=['on','value','mode','band'].filter(k=>Object.hasOwn(op,k));
     if(settings.length&&!r.settings)fail('Use the native Drop/Pad operation for payload changes');
     const next={...r,start,end,clipId};
     if(r.settings){const v={...r.settings};for(const k of settings)v[k]=op[k];if(typeof v.on!=='boolean'||!['constant','react','both'].includes(v.mode)||!bands.includes(v.band))fail('Invalid effect setting');integer(v.value,0,100,'effect intensity');next.settings=v}
     regions=regions.map(x=>x.id===r.id?next:x);break
    }
    case 'duplicate_effect':{
     keys(op,['type','effectId','start','clipId'],'duplicate effect');const r=regions.find(x=>x.id===op.effectId);if(!r)fail('Unknown effect region');
     const clipId=Object.hasOwn(op,'clipId')?op.clipId===null?null:getId(op.clipId):r.clipId??null,b=clipId&&T.bounds(clips).find(x=>x.c.id===clipId);
     if(clipId&&!b)fail('Unknown effect clip');const lo=b?b.start:0,hi=b?b.end:(s.audioDuration>0?s.audioDuration:T.total(clips));
     const start=number(op.start,lo,hi,'effect start'),end=number(start+r.end-r.start,start+MIN,hi,'effect end');
     regions.push({...clone(r),id:id(),clipId,start,end});break
    }
    case 'split_effect':keys(op,['type','effectId','time'],'split effect');regions=T.splitRegion(regions,op.effectId,number(op.time,0,limits(s),'split time'),id());break;
    case 'transition':keys(op,['type','track','time','style','duration'],'transition');{const lane=integer(op.track,1,1000,'track');clips=T.transitionAtCut(clips,lane,number(op.time,0,limits(s),'cut time'),op.style,number(op.duration,.04,60,'transition duration'),.001)}break;
    case 'effect':keys(op,['type','effect'],'effect operation');regions.push(effectFrom(op.effect,clips,s,catalog,id(),refs));break;
    case 'remove_effect':keys(op,['type','effectId'],'remove effect');if(!regions.some(r=>r.id===op.effectId))fail('Unknown effect region');regions=regions.filter(r=>r.id!==op.effectId);break;
    case 'visibility':keys(op,['type','track','visible'],'visibility');{const lane=integer(op.track,1,1000,'track');if(typeof op.visible!=='boolean')fail('visible must be boolean');const h=new Set(hiddenTracks);if(op.visible)h.delete(lane);else h.add(lane);hiddenTracks=[...h]}break;
    default:fail('Unknown edit operation');
   }
   if(['insert','remove','split','move','trim','transition'].includes(op.type)){
    // Keep source-time anchored scoped effects. Splitting uses the native model.
    for(const c of clips){validateClip(c,s.assets,limits(s));for(const k of ['fadeIn','fadeOut'])if(c[k]!==undefined)c[k]=Math.min(c[k],T.duration(c))}
    regions=T.rebaseRegions(regions,old,clips,splitMap||{});
   }
   if(clips.length>MAX_CLIPS||regions.length>MAX_FX)fail('Timeline limit exceeded');
  }
  return result(s,clips,regions,hiddenTracks);
 }
 function measuredEvents(data,offset=0){if(!data||!data.events||!data.strengths)fail('PRISM analysis not ready');return Array.from(data.events,(t,i)=>[round(t+offset),round(data.strengths[i])]).filter(([t])=>t>=0&&t<data.duration)}
 function musicMap(data,args={},offset=0){keys(args,['start','end','maxEvents','windowSeconds','retry'],'music map');const start=number(args.start??0,0,data.duration,'start'),end=number(args.end??Math.min(data.duration,start+60),start,data.duration,'end'),max=integer(args.maxEvents??256,1,512,'maxEvents'),win=number(args.windowSeconds??4,1,30,'windowSeconds');if(end<=start)fail('Empty music range');if((end-start)/win>512)fail('Request a shorter music range or larger windows');const all=measuredEvents(data,offset).filter(e=>e[0]>=start&&e[0]<end),events=all.slice(0,max),windows=[];
  for(let t=start;t<end-EPS;t+=win){const to=Math.min(end,t+win),sums=[0,0,0,0];let n=0;for(let i=Math.floor(t/data.step);i<Math.ceil(to/data.step);i+=Math.max(1,Math.round(.025/data.step))){if(i>=data.bands[0].length)break;for(let j=0;j<4;j++)sums[j]+=data.bands[j][i];n++}windows.push([round(t),round(to),...sums.map(v=>Math.round(1000*v/Math.max(1,n))/1000),all.filter(e=>e[0]>=t&&e[0]<to).length])}
  const ints=all.slice(1).map((e,i)=>e[0]-all[i][0]).filter(v=>v>=.12&&v<=1.5).sort((a,b)=>a-b),med=ints[Math.floor(ints.length/2)],tempo=ints.length>=4&&ints.filter(v=>Math.abs(v-med)<med*.1).length/ints.length>=.75?round(60/med):null;
  return {status:'ready',duration:data.duration,range:[start,end],offsetSeconds:offset,eventFields:['time','strength'],events,totalInRange:all.length,nextStart:all.length>max?all[max][0]:null,windowFields:['start','end','low','mid','high','energy','attacks'],windows,intervalTempoEstimate:tempo,note:'Measured low-frequency attacks, not certified beats/downbeats. Windows are relative energy, not labeled song sections.'};
 }
 function planMontage(s,data,args={},offset=0){keys(args,['assetIds','start','end','attacksPerCut','style','replaceExisting'],'plan');const duration=number(s.audioDuration,.1,86400,'audio duration'),start=number(args.start??0,0,duration-.1,'start'),end=number(args.end??duration,start+.1,duration,'end'),n=integer(args.attacksPerCut??4,1,32,'attacks per cut'),style=args.style??'clean';if(!['clean','techno','phonk','gabber'].includes(style))fail('Unknown style');const ids=args.assetIds??s.assets.map(a=>a.id);list(ids,64,'assetIds');if(!ids.length||new Set(ids).size!==ids.length)fail('Select unique imported media');const assets=ids.map(id=>{const a=s.assets.find(x=>x.id===id);if(!a)fail('Unknown asset '+id);return a});const events=measuredEvents(data,offset).filter(([t])=>t>start+.12&&t<end-.12);if(!events.length)fail('No measured attacks in this range; choose a different range or edit manually');
  const boundaries=[start];for(let i=n-1;i<events.length;i+=n){const t=events[i][0];if(t-boundaries.at(-1)>=.12)boundaries.push(t)}boundaries.push(end);if(boundaries.length-1>MAX_CLIPS)fail('Too many clips; increase attacksPerCut');const clips=[],uses=new Map();let cursor=0;
  for(let i=0;i<boundaries.length-1;i++){const t=boundaries[i],len=boundaries[i+1]-t;let a;for(let k=0;k<assets.length;k++){const next=assets[(cursor+k)%assets.length];if(next.duration+EPS>=len){a=next;cursor=(cursor+k+1)%assets.length;break}}if(!a)fail('No imported source is long enough for interval '+t.toFixed(3)+'–'+boundaries[i+1].toFixed(3)+'; use shorter cuts or a still image');const max=Math.max(0,a.duration-len),used=uses.get(a.id)||0,from=a.kind==='image'?0:Math.min(max,max>EPS?used%(max+EPS):0);uses.set(a.id,used+len);clips.push({ref:'c'+(i+1),assetId:a.id,start:t,in:from,out:Math.min(a.duration,from+len),track:1,speed:1})}
  const effects=[];if(style!=='clean'){const cfg={techno:[['punch',38,'beat'],['glowBurst',28,'beat']],phonk:[['punch',48,'beat'],['rgb',30,'high'],['blocks',18,'beat']],gabber:[['shake',42,'beat'],['punch',55,'beat'],['smear',28,'beat']]}[style];for(const [key,value,band] of cfg)effects.push({key,start,end,value,band,mode:'react'})}
  return {clips,effects,replaceExisting:args.replaceExisting===true,cutTimes:boundaries.slice(1,-1),style,note:'Proposal only. Cut times use detected attacks. Media is cycled deterministically; inspect content and refine source ranges before applying. Existing global FX are unchanged.'};
 }
 return {montage,edits,musicMap,planMontage,measuredEvents,checkOverlap,MAX_CLIPS,MAX_FX};
})();
if(typeof module!=='undefined')module.exports=DirectorCore;
