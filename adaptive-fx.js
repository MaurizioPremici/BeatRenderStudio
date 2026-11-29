'use strict';
// Adaptive FX Director: bounded data, deterministic source time, no playback history.
const adaptiveSpectrum=typeof module!=='undefined'?require('./spectrum-overlay'):SpectrumOverlayCore;
const adaptiveLab=typeof module!=='undefined'?require('./fx-lab'):FXLabCore;
const AdaptiveFX=(()=>{
 const classes=['bass','mid','high','balanced','quiet'], modes=['constant','react','both'],bands=['sub','bass','mid','high','beat'];
 const limits=Object.freeze({scenes:64,cues:2048,keysPerEffect:256,totalKeys:32768,seconds:86400});
 const own=(o,k)=>Object.hasOwn(o,k),clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
 const mix=(a,b,w)=>a+(b-a)*w,smooth=x=>{x=clamp(x);return x*x*(3-2*x)};
 const fail=m=>{throw Error('Adaptive FX: '+m)};
 function obj(x,keys,label){if(!x||typeof x!=='object'||Array.isArray(x)||Object.keys(x).some(k=>!keys.includes(k)))fail('invalid '+label);return x}
 function number(x,a,b,label){if(typeof x!=='number'||!Number.isFinite(x)||x<a||x>b)fail(label+' must be '+a+'..'+b);return x}
 function bool(x,label){if(typeof x!=='boolean')fail(label+' must be boolean');return x}
 function choice(x,opts,label){if(!opts.includes(x))fail('invalid '+label);return x}
 function name(x,label){if(typeof x!=='string'||!x.trim()||x.length>100)fail('invalid '+label);return x}
 function validate(input,fx,colors){
  if(input===null)return null;
  obj(input,['version','enabled','mode','intensity','auto','scenes','cues','accent','overrides'],'director');
  if(input.version!==1)fail('director version must be 1');
  const enabled=bool(input.enabled??true,'enabled'),mode=choice(input.mode??'hybrid',['manual','adaptive','hybrid'],'mode'),intensity=number(input.intensity??100,0,100,'intensity');
  const fxKeys=fx.map(x=>x[0]),colorKeys=colors.map(x=>x[0]);let keyCount=0;
  function settings(raw,duration=null,partial=false){
   obj(raw,fxKeys,'effects');const out={};
   for(const [k,s] of Object.entries(raw)){
    obj(s,['on','value','mode','band',...(duration!==null?['keyframes','interpolation']:[])],k);const e={};
    if(!partial||own(s,'on'))e.on=bool(own(s,'on')?s.on:true,k+'.on');
    if(!partial||own(s,'value'))e.value=number(own(s,'value')?s.value:100,0,100,k+'.value');
    if(!partial||own(s,'mode'))e.mode=choice(own(s,'mode')?s.mode:'react',modes,k+'.mode');
    if(!partial||own(s,'band'))e.band=choice(own(s,'band')?s.band:'beat',bands,k+'.band');
    if(own(s,'interpolation'))e.interpolation=choice(s.interpolation,['linear','smooth','step'],k+'.interpolation');
    if(own(s,'keyframes')){
     if(!Array.isArray(s.keyframes)||!s.keyframes.length||s.keyframes.length>limits.keysPerEffect)fail(k+' keyframe count');
     let last=-1;keyCount+=s.keyframes.length;if(keyCount>limits.totalKeys)fail('total keyframe limit');
     e.keyframes=s.keyframes.map(pair=>{
      if(!Array.isArray(pair)||pair.length!==2)fail(k+' keyframe must be [seconds,value]');
      const t=number(pair[0],0,duration,k+' keyframe time'),v=number(pair[1],0,100,k+' keyframe value');
      if(t<=last)fail(k+' keyframes must be strictly increasing');last=t;return [t,v];
     });
    }
    out[k]=e;
   }
   return out;
  }
  function grade(raw){obj(raw,colorKeys,'colors');return Object.fromEntries(Object.entries(raw).map(([k,v])=>{const [,,lo,hi]=colors.find(c=>c[0]===k);return [k,number(v,lo,hi,k)]}))}
  function labBlock(raw,duration=null,partial=false){const v=adaptiveLab.block(raw,{duration,partial});for(const s of Object.values(v)){keyCount+=(s.keyframes?.length??0)+Object.values(s.paramKeyframes??{}).reduce((n,k)=>n+k.length,0);if(keyCount>limits.totalKeys)fail('total keyframe limit')}return v}
  const source=input.scenes??{};
  if(!source||typeof source!=='object'||Array.isArray(source)||Object.keys(source).length>limits.scenes)fail('scene count');
  const scenes={};
  for(const [id,s] of Object.entries(source)){
   if(!/^[A-Za-z0-9][A-Za-z0-9_-]{0,47}$/.test(id)||['constructor','prototype','__proto__'].includes(id))fail('invalid scene ID');
   obj(s,['label','effects','colors','fxLab','spectrumOverlay'],'scene '+id);
   scenes[id]={label:name(s.label??id,'scene label'),effects:settings(s.effects??{}),colors:grade(s.colors??{}),...(own(s,'fxLab')?{fxLab:labBlock(s.fxLab)}:{}),...(own(s,'spectrumOverlay')?{spectrumOverlay:adaptiveSpectrum.validate(s.spectrumOverlay,{global:false,partial:true})}:{})};
  }
  const ref=(x,label)=>{if(typeof x!=='string'||!own(scenes,x))fail('unknown scene '+label);return x};
  let auto=null;
  if(input.auto!=null){
   const a=obj(input.auto,['window','minHold','confirm','margin','quiet','transition','mapping'],'auto');
   const window=number(a.window??.7,.1,4,'window'),minHold=number(a.minHold??1.8,.2,30,'minHold'),confirm=number(a.confirm??.35,.1,5,'confirm'),margin=number(a.margin??.12,0,.8,'margin'),quiet=number(a.quiet??.12,0,.9,'quiet'),transition=number(a.transition??Math.min(.35,minHold),0,Math.min(5,minHold),'transition');
   obj(a.mapping,classes,'auto mapping');auto={window,minHold,confirm,margin,quiet,transition,mapping:Object.fromEntries(classes.map(k=>[k,ref(a.mapping[k],k)]))};
  }
  if(mode!=='manual'&&!auto)fail('adaptive/hybrid needs auto mapping');
  const cues=input.cues??[];if(!Array.isArray(cues)||cues.length>limits.cues)fail('cue count');
  const normalized=cues.map((s,i)=>{
   obj(s,['label','start','end','scene','effects','colors','fxLab','spectrumOverlay','fadeIn','fadeOut','composition'],'cue '+i);
   const start=number(s.start,0,limits.seconds,'cue start'),end=number(s.end,0,limits.seconds,'cue end'),d=end-start;
   if(d<.02)fail('cue must last at least 0.02 seconds');
   const fadeIn=number(s.fadeIn??0,0,d,'fadeIn'),fadeOut=number(s.fadeOut??0,0,d,'fadeOut');
   if(fadeIn+fadeOut>d+1e-8)fail('cue fades exceed duration');
   return {label:name(s.label??'Cue '+(i+1),'cue label'),start,end,scene:s.scene==null?null:ref(s.scene,'cue'),composition:choice(s.composition??'replace',['replace','overlay'],'composition'),fadeIn,fadeOut,effects:settings(s.effects??{},d,true),colors:grade(s.colors??{}),...(own(s,'fxLab')?{fxLab:labBlock(s.fxLab,d,true)}:{}),...(own(s,'spectrumOverlay')?{spectrumOverlay:adaptiveSpectrum.validate(s.spectrumOverlay,{global:false,partial:true})}:{})};
  }).sort((a,b)=>a.start-b.start);
  for(let i=1;i<normalized.length;i++)if(normalized[i].start<normalized[i-1].end)fail('overlapping cues; use one cue with independent FX keyframes');
  let overrides=null;if(input.overrides!=null){
   obj(input.overrides,['effects','colors','fxLab'],'manual overrides');
   overrides={effects:settings(input.overrides.effects??{}),colors:grade(input.overrides.colors??{}),...(own(input.overrides,'fxLab')?{fxLab:labBlock(input.overrides.fxLab)}:{})};
   if(!Object.keys(overrides.effects).length&&!Object.keys(overrides.colors).length&&!Object.keys(overrides.fxLab??{}).length)overrides=null;
  }
  return {version:1,enabled,mode,intensity,auto,scenes,cues:normalized,accent:settings(input.accent??{}),...(overrides?{overrides}:{})};
 }
 // OfflineSpectrum.tracks are independently calibrated BEFORE sensitivity.
 // Dominance means relative band activity, not absolute acoustic power or source separation.
 function classify(v,a){
  const ranked=v.map((x,i)=>[clamp(x),i]).sort((x,y)=>y[0]-x[0]||x[1]-y[1]);
  const top=ranked[0][0],gap=top-ranked[1][0];
  return {kind:top<=a.quiet?'quiet':gap<=a.margin?'balanced':classes[ranked[0][1]],scores:v,confidence:top<=a.quiet?clamp((a.quiet-top)/Math.max(.001,a.quiet)):clamp(gap)};
 }
 function compile(spectrum,a){
  if(!spectrum||!a)return null;
  const {tracks,count,sr,hop,duration}=spectrum;
  if(!Array.isArray(tracks)||tracks.length<3||!Number.isInteger(count)||count<1||!Number.isFinite(sr)||sr<=0||!Number.isFinite(hop)||hop<=0||!Number.isFinite(duration)||duration<0||duration>limits.seconds||tracks.slice(0,3).some(x=>x.length<count))fail('invalid analysis cache');
  const step=Math.max(1,Math.round(.1*sr/hop)),window=Math.max(1,Math.round(a.window*sr/hop)),rows=[],events=[];
  const sums=[0,0,0];let left=0,right=0,active=null,last=0,candidate=null,since=0;
  for(let i=0;i<count;i+=step){
   while(right<=i){for(let k=0;k<3;k++)sums[k]+=clamp(Number(tracks[k][right])||0);right++}
   while(left<Math.max(0,i-window+1)){for(let k=0;k<3;k++)sums[k]-=clamp(Number(tracks[k][left])||0);left++}
   const t=Math.min(duration,i*hop/sr),v=sums.map(s=>clamp(s/(right-left))),c=classify(v,a);
   rows.push({t,...c});
   if(active===null){active=c.kind;events.push({t:0,kind:active});last=0;continue}
   if(c.kind===active){candidate=null;continue}
   if(candidate!==c.kind){candidate=c.kind;since=t}
   if(t-last+1e-9>=a.minHold&&t-since+1e-9>=a.confirm){active=candidate;last=t;events.push({t,kind:active});candidate=null}
  }
  return {rows,events};
 }
 const cache=new WeakMap();
 function compiled(spectrum,a){
  if(!spectrum||!a)return null;
  let m=cache.get(spectrum);if(!m){m=new Map();cache.set(spectrum,m)}
  const key=JSON.stringify(a);if(!m.has(key)){if(m.size>=4)m.delete(m.keys().next().value);m.set(key,compile(spectrum,a))}
  return m.get(key);
 }
 function before(rows,t,key='t'){let lo=0,hi=rows.length;while(lo<hi){const m=(lo+hi)>>1;if(rows[m][key]<=t)lo=m+1;else hi=m}return lo-1}
 function valueAt(s,t){
  const keys=s.keyframes;if(!keys?.length)return s.value;
  const i=before(keys,t,0);if(i<0)return keys[0][1];if(i===keys.length-1)return keys[i][1];
  const [a,x]=keys[i],[b,y]=keys[i+1],w=clamp((t-a)/(b-a));return s.interpolation==='step'?x:mix(x,y,s.interpolation==='smooth'?smooth(w):w);
 }
 function level(s,e,t){if(!s?.on)return 0;const g=clamp(Number(e[s.band])||0),v=valueAt(s,t)/100;return v*(s.mode==='constant'?1:s.mode==='react'?g:.35+.65*g)}
 function materialize(scene,fx,colors,energy,base,local=0,overlay=false){
  return {effects:fx.map(([k],i)=>own(scene.effects,k)?level(scene.effects[k],energy,local):overlay?base.effects[i]:0),
   colors:colors.map(([k],i)=>own(scene.colors,k)?scene.colors[k]/(k==='hue'?1:100):base.colors[i]),...(own(scene,'fxLab')||own(base,'lab')?{lab:own(scene,'fxLab')?adaptiveLab.resolve(scene.fxLab,energy,local,base.lab??{},overlay):base.lab??{}}:{}),...(own(scene,'spectrumOverlay')||own(base,'spectrumLayers')?{spectrumLayers:own(scene,'spectrumOverlay')?adaptiveSpectrum.scene(scene.spectrumOverlay):base.spectrumLayers??[]}: {})};
 }
 function blend(a,b,w){return {effects:a.effects.map((v,i)=>mix(v,b.effects[i],w)),colors:a.colors.map((v,i)=>mix(v,b.colors[i],w)),...(own(a,'lab')||own(b,'lab')?{lab:adaptiveLab.blend(a.lab??{},b.lab??{},w)}:{}),...(own(a,'spectrumLayers')||own(b,'spectrumLayers')?{spectrumLayers:adaptiveSpectrum.blend(a.spectrumLayers??[],b.spectrumLayers??[],w)}:{})}}
 const effectDefaults={on:true,value:100,mode:'react',band:'beat'};
 function evaluate(config,spectrum,t,energy,base,fx,colors){
  if(!config?.enabled||!Number.isFinite(t))return {...base,info:null};
  let out=base,info={mode:config.mode,scene:'base',previous:null,weight:1,cue:null,classification:null,scores:null,confidence:null,analysisReady:false};
  const auto=config.mode!=='manual'?compiled(spectrum,config.auto):null;
  if(auto?.events.length){
   const i=Math.max(0,before(auto.events,t)),event=auto.events[i],id=config.auto.mapping[event.kind],previous=i?config.auto.mapping[auto.events[i-1].kind]:id;
   const target=materialize(config.scenes[id],fx,colors,energy,base);
   const w=i&&config.auto.transition>0?smooth((t-event.t)/config.auto.transition):1;
   out=w<1?blend(materialize(config.scenes[previous],fx,colors,energy,base),target,w):target;
   out.effects=out.effects.map((v,j)=>Math.max(v,level(config.accent[fx[j][0]],energy,0)));
   const row=auto.rows[Math.max(0,before(auto.rows,t))];
   info={...info,scene:id,previous:w<1?previous:null,weight:w,classification:event.kind,candidate:row.kind,scores:row.scores,confidence:row.confidence,analysisReady:true};
  }
  if(config.mode!=='adaptive'){
   const i=before(config.cues,t,'start'),cue=config.cues[i];
   if(cue&&t<cue.end){
    const from=cue.scene?config.scenes[cue.scene]:{effects:{},colors:{}},effects={...from.effects};
    for(const [k,v] of Object.entries(cue.effects))effects[k]={...effectDefaults,...effects[k],...v};
    const lab=own(from,'fxLab')||own(cue,'fxLab')?{fxLab:adaptiveLab.merge(from.fxLab,cue.fxLab)}:{};
    const spectrumOverlay=own(from,'spectrumOverlay')||own(cue,'spectrumOverlay')?{spectrumOverlay:{...from.spectrumOverlay,...cue.spectrumOverlay}}:{};
    const target=materialize({effects,colors:{...from.colors,...cue.colors},...lab,...spectrumOverlay},fx,colors,energy,out,t-cue.start,cue.composition==='overlay');
    const w=smooth(Math.min(cue.fadeIn?(t-cue.start)/cue.fadeIn:1,cue.fadeOut?(cue.end-t)/cue.fadeOut:1));
    out=blend(out,target,w);info={...info,cue:cue.label,cueWeight:w,cueStart:cue.start,cueEnd:cue.end,scene:cue.scene??'inline'};
   }
  }
  const result=blend(base,out,config.intensity/100),manual=config.overrides;
  // Explicit manual overrides survive scene changes without mutating scene data.
  if(manual){
   for(let i=0;i<fx.length;i++){const k=fx[i][0];if(own(manual.effects,k))result.effects[i]=level(manual.effects[k],energy,0)}
   for(let i=0;i<colors.length;i++){const k=colors[i][0];if(own(manual.colors,k))result.colors[i]=manual.colors[k]/(k==='hue'?1:100)}
   if(manual.fxLab)result.lab=adaptiveLab.resolve(manual.fxLab,energy,0,result.lab??{},true);
   info={...info,manualEffects:Object.keys(manual.effects),manualColors:Object.keys(manual.colors),...(manual.fxLab?{manualLab:Object.keys(manual.fxLab)}:{})};
  }
  return {...result,info:{...info,intensity:config.intensity}};
 }
 function starter(){
  const E=(value,mode='react',band='beat')=>({on:true,value,mode,band});
  return {version:1,enabled:true,mode:'hybrid',intensity:100,auto:{window:.7,minHold:1.8,confirm:.35,margin:.12,quiet:.12,transition:.35,mapping:{bass:'bass',mid:'mid',high:'high',balanced:'balanced',quiet:'quiet'}},scenes:{
   bass:{label:'Liquid pressure',effects:{wave:E(65,'both','sub'),punch:E(58),radialBlur:E(25),vignette:E(30,'constant'),bloom:E(20,'both','bass')},colors:{contrast:115,temperature:-12,blue:112}},
   mid:{label:'Soft motion',effects:{burn:E(24,'both','mid'),smear:E(36,'both','mid'),wave:E(32,'both','mid'),lightLeaks:E(28,'both','mid'),vignette:E(20,'constant')},colors:{contrast:98,temperature:12,red:109}},
   high:{label:'Crystal',effects:{rgb:E(28,'react','high'),particles:E(58,'both','high'),sparkle:E(48,'both','high'),bloom:E(35,'both','high'),glowBurst:E(18)},colors:{saturation:115,blue:115}},
   balanced:{label:'Flow',effects:{wave:E(20,'both','sub'),zoom:E(20),bloom:E(18,'both','mid'),vignette:E(20,'constant')}},
   quiet:{label:'Atmosphere',effects:{vignette:E(24,'constant'),ambient:E(6,'constant'),lightLeaks:E(8,'both','mid')},colors:{saturation:85,contrast:98}}
  },cues:[],accent:{glowBurst:E(10,'react','beat')}};
 }
 function schema(){return {version:1,modes:['manual','adaptive','hybrid'],classes,limits,scene:{label:'string',effects:{'<fx-id>':{on:true,value:50,mode:'react',band:'beat'}},colors:{contrast:110}},cue:{label:'string',start:10,end:20,scene:'optional scene ID',composition:'replace or overlay',fadeIn:.25,fadeOut:.25,effects:{wave:{value:60,mode:'both',band:'sub',interpolation:'smooth',keyframes:[[0,10],[5,80],[10,20]]}},colors:{temperature:-15}},auto:starter().auto,fxLabSchema:adaptiveLab.schema(),spectrumOverlaySchema:adaptiveSpectrum.schema(),overrides:{effects:{wave:{on:true,value:55,mode:'both',band:'sub'}},colors:{contrast:120}},note:'Times in seconds. Cues override automatic scenes in hybrid mode. Effects omitted by replace are off; overlay preserves unspecified levels. Manual keyframes use seconds relative to cue start. Interpolation linear (default), smooth or step.'}}
 return {validate,compile,evaluate,starter,schema,classify,valueAt,limits};
})();
if(typeof module!=='undefined')module.exports=AdaptiveFX;
