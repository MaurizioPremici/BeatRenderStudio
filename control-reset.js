'use strict';
// Preserve the factory values declared in the HTML, before the startup preset is applied.
const ControlReset=(()=>{
 const staticDefaults=new Map();
 for(const el of document.querySelectorAll('input[id],select[id]')){
  if(el.tagName==='SELECT'){if(el.options.length)staticDefaults.set(el.id,el.value)}
  else if(['range','number','color','checkbox'].includes(el.type)&& (el.type==='checkbox'||el.hasAttribute('value')))staticDefaults.set(el.id,el.type==='checkbox'?el.defaultChecked:el.defaultValue);
 }
 const valueOf=el=>el.type==='checkbox'?el.checked:el.value;
 function set(el,value){
  if(!el||el.disabled)throw Error('Control unavailable');
  if(el.type==='checkbox')el.checked=Boolean(value);
  else{
   if(el.tagName==='SELECT'&&!Array.from(el.options).some(o=>o.value===String(value)))throw Error('Option unavailable');
   el.value=String(value);
  }
  el.dispatchEvent(new Event('input',{bubbles:true}));
  // An input handler may rebuild a row. Do not send events to detached controls.
  if(el.isConnected)el.dispatchEvent(new Event('change',{bubbles:true}));
 }
 function attach(el,def,param){
  if(!el||!el.parentNode||el.dataset.resetAttached==='true')return;
  el.dataset.resetAttached='true';el.dataset.param=param||el.dataset.param||el.id;
  const wrapper=document.createElement('span');wrapper.className='paramValue'+(el.type==='checkbox'?' paramCheck':'');
  if(el.type==='range'&&el.parentElement.classList.contains('fxControl'))wrapper.classList.add('fxRangeReset');
  const btn=document.createElement('button');btn.type='button';btn.className='paramReset';btn.textContent='↺';btn.dataset.diagId='reset:'+el.dataset.param;
  const defaultValue=()=>typeof def==='function'?def():def;
  const update=()=>{let v;try{v=defaultValue()}catch{}btn.setAttribute('aria-disabled',String(el.disabled||v===undefined||v===null));btn.title='Reset '+(el.getAttribute('aria-label')||el.id||param)+' to '+(v===undefined?'default':String(v));btn.setAttribute('aria-label',btn.title)};
  btn.onpointerdown=update;btn.onfocus=update;
  btn.onclick=e=>{e.preventDefault();e.stopPropagation();if(el.disabled||exporting)return;try{const v=defaultValue();if(v!==undefined&&v!==null)set(el,v)}catch(err){say('Reset: '+err.message)}};
  el.before(wrapper);wrapper.append(el,btn);update();
 }
 function effectDefault(k){const f=FX.find(x=>x[0]===k);return {on:false,value:f?.[2]||0,mode:['scan','curve','vignette','frame','letterbox','film','burn','ring'].includes(k)?'constant':['ringPulse','ringSparks'].includes(k)?'react':'both',band:['zoom','shake','pulse','flash','ringPulse','ringSparks','punch','radialBlur','glowBurst','vignettePulse','rotation','smear'].includes(k)?'beat':['noise','particles','rgb','blocks','sparkle'].includes(k)?'high':'bass'}}
 function init(){
  const initialDrop=DropCore.builtins[0];
  const extra={format:'0',performanceEffect:'drop',performanceDuration:0.4,performanceIntensity:100,dropDuration:initialDrop.duration,dropIntensity:initialDrop.intensity,dropProfile:initialDrop.profile,dropPreset:'0',clipSpeed:1,trimIn:0,trimOut:()=>{const c=timeline.clips.find(x=>x.id===timeline.selected),a=c&&timeline.assets.find(x=>x.id===c.assetId);return a?(a.kind==='image'?Math.min(5,a.duration):a.duration):undefined},fadeIn:0,fadeOut:0,fadeInType:'black',fadeOutType:'black',cueColor:'#e55757',timelineZoom:1,transitionDuration:1,audioVolume:1,cueSnap:false,cueTolerance:80};
  const ids=new Set([...Object.keys(PRESET_CONTROLS),...Object.keys(extra)]);
  for(const id of ids){const el=document.getElementById(id);if(!el)continue;const def=Object.prototype.hasOwnProperty.call(extra,id)?extra[id]:staticDefaults.get(id);if(def!==undefined)attach(el,def,Object.prototype.hasOwnProperty.call(PRESET_CONTROLS,id)?'controls.'+id:'ui.'+id)}
 }
 return {attach,set,effectDefault,init,valueOf};
})();
window.addEventListener('DOMContentLoaded',ControlReset.init);
