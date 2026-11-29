'use strict';
// FX LAB data contract. The original 36 FX remain unchanged.
const FXLabCore=(()=>{
 const version=1,own=(o,k)=>Object.hasOwn(o,k),clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v)),mix=(a,b,w)=>a+(b-a)*w;
 const modes=['constant','react','both'],bands=['sub','bass','mid','high','beat'],interpolations=['linear','smooth','step'];
 const GROUPS=[
 ['liquids','Liquids & Organic',[
  ['liquidDistortion','Liquid Distortion','sub','speed scale turbulence refraction softness'],
  ['liquidMetal','Liquid Metal','mid','flow reflection smoothness contrast chromeTint'],
  ['waterRipples','Water Ripples','beat','radius frequency speed damping centerDrift'],
  ['melting','Melting','bass','dripLength viscosity speed stretch edgeBlur'],
  ['inkDiffusion','Ink Diffusion','mid','spread density turbulence softness inkColor'],
  ['heatDistortion','Heat Distortion','mid','frequency speed warp blur verticalDrift'],
  ['organicMorphing','Organic Morphing','sub','morphSpeed elasticity flow detail randomness'],
  ['fluidVortex','Fluid Vortex','bass','rotation pull radius turbulence centerOffset']]],
 ['atmosphere','Smoke & Atmosphere',[
  ['volumetricSmoke','Volumetric Smoke','mid','density speed swirl softness depth'],
  ['coloredSmoke','Colored Smoke','mid','density speed colorA colorB blend'],
  ['groundFog','Ground Fog','sub','height density drift softness falloff'],
  ['fire','Fire','bass','flameHeight turbulence flicker heat colorBias'],
  ['embers','Embers','high','count speed glow spread lifetime'],
  ['dustStorm','Dust Storm','high','density wind grain motionBlur opacity'],
  ['cloudFlow','Cloud Flow','mid','coverage speed scale softness depth'],
  ['rainOnGlass','Rain on Glass','high','dropSize flowSpeed distortion blur streakLength']]],
 ['optics','Optics & Cinema',[
  ['anamorphicLensFlare','Anamorphic Lens Flare','high','length brightness streakCount colorShift threshold'],
  ['bokeh','Bokeh','high','radius count glow softness drift'],
  ['depthOfField','Depth of Field','mid','focusDistance blurRadius focusSoftness depthStrength highlightBoost'],
  ['motionTrails','Motion Trails','beat','persistence blur echoCount directionality fade',true],
  ['doubleExposure','Double Exposure','mid','offsetX offsetY ghostOpacity blur blendMode'],
  ['prismaticRefraction','Prismatic Refraction','high','dispersion warp sharpness glow chromaShift'],
  ['godRays','God Rays','bass','length density exposure decay direction'],
  ['lightPainting','Light Painting','high','trailLength glow speed saturation persistence',true],
  ['infrared','Infrared','mid','contrast heatBias grain glow range'],
  ['thermalVision','Thermal Vision','mid','heatMapStrength edgeBoost contrast noise paletteShift']]],
 ['psychedelic','Psychedelic',[
  ['fractalZoom','Fractal Zoom','bass','zoomRate iterationFeel rotation detail warp'],
  ['infiniteTunnel','Infinite Tunnel','sub','speed depth rotation glow distortion'],
  ['hypnoticSpiral','Hypnotic Spiral','mid','rotationSpeed density warp contrast centerPulse'],
  ['mirrorTunnel','Mirror Tunnel','mid','segments depth motion reflectionStrength rotation'],
  ['chromaticWaves','Chromatic Waves','mid','waveSize speed phase chromaSpread softness'],
  ['holographicSurface','Holographic Surface','high','iridescence scanDensity reflection warp rainbowShift'],
  ['feedbackLoop','Feedback Loop','beat','persistence scaleDrift rotationDrift blur echoCount',true],
  ['acidColors','Acid Colors','bass','saturation hueDrift contrast glow pulse']]],
 ['digital','Digital & Futuristic',[
  ['datamosh','Datamosh','beat','blockSize drift smear compressionFeel breakup',true],
  ['digitalDissolve','Digital Dissolve','high','cellSize spread edgeGlow noise fade'],
  ['cyberGrid','Cyber Grid','bass','gridDensity perspective glow scrollSpeed opacity'],
  ['glitchTrails','Glitch Trails','beat','persistence rgbSplit blockShift echoCount fade',true],
  ['pixelExplosion','Pixel Explosion','beat','particleCount spread speed size fade'],
  ['wireframeOverlay','Wireframe Overlay','mid','density lineWidth perspective glow opacity'],
  ['neonEdge','Neon Edge','high','edgeStrength glow lineWidth color threshold'],
  ['electricDischarge','Electric Discharge','beat','branching flicker glow thickness energy'],
  ['plasmaField','Plasma Field','mid','turbulence flow brightness colorShift softness']]],
 ['depth','Depth & Motion',[
  ['parallax25d','2.5D Parallax','sub','depthStrength layerSeparation motionRange smoothness perspective'],
  ['dollyZoom','Dolly Zoom','beat','speed perspectiveStrength focusCompensation edgeStretch smoothness'],
  ['cameraOrbit','Camera Orbit','mid','orbitRadius speed perspective tilt drift'],
  ['depthPulse','Depth Pulse','beat','pulseStrength frequency focusShift blur depthSpread'],
  ['shockwave','Shockwave','beat','radius width speed refraction glow'],
  ['gravityDistortion','Gravity Distortion','sub','pullStrength radius warp curvature centerDrift'],
  ['timeEcho','Time Echo','beat','echoCount delay fade blur offsetDrift',true]]]
 ];
 const hexDefaults={chromeTint:'#aac7e8',inkColor:'#172846',colorA:'#374ec7',colorB:'#c64994',color:'#69dfff'};
 const entries=GROUPS.flatMap(([group,groupLabel,rows])=>rows.map(([id,label,band,keys,temporal])=>({id,label,group,groupLabel,band,temporal:!!temporal,params:keys.split(' ').map(key=>({key,label:key.replace(/([A-Z])/g,' $1').replace(/^./,s=>s.toUpperCase()),type:own(hexDefaults,key)?'color':key==='blendMode'?'choice':'number',default:hexDefaults[key]??(key==='blendMode'?'screen':50),...(key==='blendMode'?{choices:['mix','screen','add']}:{})}))})));
 const registry=Object.fromEntries(entries.map(e=>[e.id,e])),ids=entries.map(e=>e.id);
 const fail=m=>{throw Error('FX LAB: '+m)};
 function obj(x,keys,label){if(!x||typeof x!=='object'||Array.isArray(x)||Object.keys(x).some(k=>!keys.includes(k)))fail('invalid '+label);return x}
 function number(x,a,b,label){if(typeof x!=='number'||!Number.isFinite(x)||x<a||x>b)fail(label+' must be '+a+'..'+b);return x}
 function bool(x,label){if(typeof x!=='boolean')fail('invalid '+label);return x}
 function choice(x,opts,label){if(!opts.includes(x))fail('invalid '+label);return x}
 function defaults(id,on=false){const e=registry[id];if(!own(registry,id))fail('unknown effect '+id);return {on,amount:50,mode:'both',band:e.band,params:Object.fromEntries(e.params.map(p=>[p.key,p.default]))}}
 function parameter(spec,v){
  if(spec.type==='number')return number(v,0,100,spec.key);
  if(spec.type==='choice')return choice(v,spec.choices,spec.key);
  if(typeof v!=='string'||!/^#[0-9a-f]{6}$/i.test(v))fail(spec.key+' must be a HEX color');return v.toLowerCase();
 }
 function keys(v,duration,label){
  if(!Array.isArray(v)||!v.length||v.length>256)fail('invalid '+label+' keyframes');
  let last=-1;return v.map(pair=>{if(!Array.isArray(pair)||pair.length!==2)fail('keyframe pair required');const t=number(pair[0],0,duration,label+' time'),a=number(pair[1],0,100,label+' value');if(t<=last)fail('keyframes must increase');last=t;return [t,a]});
 }
 function block(raw,{partial=false,duration=null}={}){
  obj(raw,ids,'effect block');const result={};let totalKeys=0;
  for(const [id,s] of Object.entries(raw)){
   const e=registry[id],paramNames=e.params.map(p=>p.key),allowed=['on','amount','mode','band','params',...paramNames,...(duration!=null?['keyframes','paramKeyframes','interpolation']:[])];obj(s,allowed,id);
   const v=partial?{}:defaults(id,true);
   if(own(s,'on'))v.on=bool(s.on,id+'.on');if(own(s,'amount'))v.amount=number(s.amount,0,100,id+'.amount');
   if(own(s,'mode'))v.mode=choice(s.mode,modes,id+'.mode');if(own(s,'band'))v.band=choice(s.band,bands,id+'.band');
   const p={};if(own(s,'params'))obj(s.params,paramNames,id+'.params');
   for(const spec of e.params){const k=spec.key;if(own(s,k)&&own(s.params??{},k))fail('duplicate '+k);if(own(s,k)||own(s.params??{},k))p[k]=parameter(spec,own(s,k)?s[k]:s.params[k])}
   if(Object.keys(p).length)v.params={...v.params,...p};
   if(own(s,'interpolation'))v.interpolation=choice(s.interpolation,interpolations,id+'.interpolation');
   if(own(s,'keyframes')){v.keyframes=keys(s.keyframes,duration,id);totalKeys+=v.keyframes.length}
   if(own(s,'paramKeyframes')){
    const valid=e.params.filter(p=>p.type==='number').map(p=>p.key);obj(s.paramKeyframes,valid,id+'.paramKeyframes');v.paramKeyframes={};
    for(const [k,ks] of Object.entries(s.paramKeyframes)){v.paramKeyframes[k]=keys(ks,duration,id+'.'+k);totalKeys+=ks.length}
   }
   if(totalKeys>4096)fail('too many keyframes in effect block');result[id]=v;
  }
  return result;
 }
 function validate(raw){
  if(raw==null)return null;
  if(!raw||typeof raw!=='object'||Array.isArray(raw))fail('invalid preset');
  // Flat syntax accepted for convenient AI presets; canonical snapshot is versioned.
  if(Object.keys(raw).every(k=>ids.includes(k)))return {version,enabled:true,effects:block(raw)};
  obj(raw,['version','enabled','effects'],'preset');if((raw.version??1)!==version)fail('unsupported version');
  return {version,enabled:bool(raw.enabled??true,'enabled'),effects:block(raw.effects??{})};
 }
 function merge(a={},b={}){const out={...a};for(const [id,s] of Object.entries(b))out[id]={...defaults(id,true),...a[id],...s,params:{...defaults(id).params,...a[id]?.params,...s.params},...(s.paramKeyframes?{paramKeyframes:{...a[id]?.paramKeyframes,...s.paramKeyframes}}:{})};return out}
 function at(ks,t,fallback,interpolation){
  if(!ks?.length)return fallback;if(t<=ks[0][0])return ks[0][1];if(t>=ks.at(-1)[0])return ks.at(-1)[1];
  let lo=0,hi=ks.length-1;while(hi-lo>1){const m=(lo+hi)>>1;if(ks[m][0]<=t)lo=m;else hi=m}
  const [a,x]=ks[lo],[b,y]=ks[hi],w=(t-a)/(b-a);return interpolation==='step'?x:mix(x,y,interpolation==='smooth'?w*w*(3-2*w):w);
 }
 const rgb=v=>[parseInt(v.slice(1,3),16)/255,parseInt(v.slice(3,5),16)/255,parseInt(v.slice(5,7),16)/255];
 function resolve(settings,energy,t=0,under={},overlay=false){
  const out=overlay?{...under}:{};
  for(const [id,s0] of Object.entries(settings??{})){
   const s={...defaults(id,true),...s0},e=registry[id],level=clamp(Number(energy[s.band])||0);
   const amount=s.on?at(s.keyframes,t,s.amount,s.interpolation)/100*(s.mode==='constant'?1:s.mode==='react'?level:.35+.65*level):0;
   if(amount<=.00001){delete out[id];continue}
   const params=[],tints=[];
   for(const p of e.params){const v=s.params?.[p.key]??p.default;if(p.type==='color'){tints.push(rgb(v));params.push(.5)}
    else if(p.type==='choice')params.push(p.choices.indexOf(v)/Math.max(1,p.choices.length-1));
    else params.push(at(s.paramKeyframes?.[p.key],t,v,s.interpolation)/100)}
   out[id]={amount,params,tintA:tints[0]??[.6,.8,1],tintB:tints[1]??[.9,.35,.7]};
  }
  return out;
 }
 function blend(a={},b={},w){if(w<=0)return a;if(w>=1)return b;const out={};for(const id of new Set([...Object.keys(a),...Object.keys(b)])){
   const x=a[id]??{...b[id],amount:0},y=b[id]??{...a[id],amount:0},amount=mix(x.amount,y.amount,w);
   if(amount>.00001)out[id]={amount,params:x.params.map((v,i)=>mix(v,y.params[i],w)),tintA:x.tintA.map((v,i)=>mix(v,y.tintA[i],w)),tintB:x.tintB.map((v,i)=>mix(v,y.tintB[i],w))};
  }return out}
 function schema(){return {version,enabled:true,effects:entries.map(e=>({id:e.id,label:e.label,category:e.group,temporal:e.temporal,defaults:defaults(e.id,true),parameters:e.params})),modes,bands,amount:[0,100],cueAutomation:{amountKeyframes:[[0,20],[5,80]],paramKeyframes:{speed:[[0,20],[5,90]]},interpolation:interpolations},note:'FX LAB scene blocks use effect IDs as keys. Amount and numeric parameters use 0–100 units. Keyframe times are local cue seconds. Temporal history is frame-dependent; clear on seek. Depth/fog/thermal are stylized proxies, not physical measurements.'}}
 return {version,entries,ids,registry,groups:GROUPS.map(([id,label])=>({id,label})),defaults,validate,block,merge,resolve,blend,schema};
})();
if(typeof module!=='undefined')module.exports=FXLabCore;
