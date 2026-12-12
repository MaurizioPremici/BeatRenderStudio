'use strict';
// A separate overlay, not a new legacy FX index. All lengths are percentages
// of the output frame; X/Y are the center, with Y=0 at the top.
const SpectrumOverlayCore=(()=>{
 const styles=[
  ['bars','Classic Bars'],['mirror','Mirror Bars'],['led','Segmented LED'],
  ['line','Neon Spectrum Line'],['ribbon','Filled Spectrum Ribbon'],
  ['dots','Dot Matrix'],['ring','Radial Ring'],['spokes','Radial Spokes'],
  ['radialDots','Orbit Dots'],['twinLine','Dual Spectrum Lines']
 ];
 const ranges={opacity:[0,100],x:[0,100],y:[0,100],scale:[25,200],width:[5,100],height:[5,100],gain:[0,300],thickness:[1,100]};
 const defaults={enabled:false,style:'bars',opacity:80,x:50,y:86,scale:100,width:84,height:22,gain:100,thickness:38,colorA:'#f04f9f',colorB:'#58d8ff',followDirector:true};
 const own=(o,k)=>Object.hasOwn(o,k),clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
 const fail=m=>{throw Error('Spectrum Visualizer: '+m)};
 function validate(raw,{partial=false,global=true}={}){
  if(raw===null&&!partial)return {...defaults};
  if(!raw||typeof raw!=='object'||Array.isArray(raw))fail('object required');
  const out=partial?{}:{...defaults};
  for(const [k,v] of Object.entries(raw)){
   if(!own(defaults,k)||(!global&&k==='followDirector'))fail('unknown '+k);
   if(k==='enabled'||k==='followDirector'){if(typeof v!=='boolean')fail(k+' must be boolean');out[k]=v}
   else if(k==='style'){if(!styles.some(s=>s[0]===v))fail('unknown style');out[k]=v}
   else if(k==='colorA'||k==='colorB'){if(typeof v!=='string'||!/^#[0-9a-f]{6}$/i.test(v))fail(k+' requires HEX color');out[k]=v.toLowerCase()}
   else {const [lo,hi]=ranges[k];if(typeof v!=='number'||!Number.isFinite(v)||v<lo||v>hi)fail(k+' outside '+lo+'..'+hi);out[k]=v}
  }
  return out;
 }
 function layers(settings){const {followDirector,...s}=settings;return s.enabled&&s.opacity>0&&s.gain>0?[s]:[]}
 function scene(raw){return layers(validate({enabled:true,...raw},{global:false}))}
 function blend(a=[],b=[],w){
  if(w<=0)return a;if(w>=1)return b;
  const out=new Map();for(const [list,m] of [[a,1-w],[b,w]])for(const layer of list){
   const {opacity,...key}=layer,weight=opacity*m;if(weight<.0001)continue;
   const id=JSON.stringify(key),old=out.get(id);out.set(id,{...key,opacity:clamp((old?.opacity??0)+weight,0,100)});
  }return Array.from(out.values());
 }
 function rectangle(s){return [s.x/100,1-s.y/100,s.width*s.scale/10000,s.height*s.scale/10000]}
 function bands(values,gain){return Array.from({length:16},(_,i)=>clamp((Number.isFinite(values?.[i])?values[i]:0)*gain/100))}
 function schema(){return {styles:styles.map(([id,label])=>({id,label})),defaults:{...defaults},ranges,colors:'HEX #rrggbb',time:'overlay responds to 16 existing calibrated frequency bands; not PCM waveform',coordinates:'X/Y center in % of frame, Y top-down; width/height in % of frame before scale; opacity 0–100; width and height independently stretch all styles',scene:'Use spectrumOverlay inside a director scene/cue; enabled:false suppresses it; omission preserves underlying overlay. Follow Director is a global UI-only preference.'}}
 return {styles,ranges,defaults,validate,layers,scene,blend,rectangle,bands,schema};
})();
if(typeof module!=='undefined')module.exports=SpectrumOverlayCore;
