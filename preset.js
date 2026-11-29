'use strict';
const presetAdaptive=typeof module!=='undefined'?require('./adaptive-fx'):AdaptiveFX;
const presetSpectrum=typeof module!=='undefined'?require('./spectrum-overlay'):SpectrumOverlayCore;
const presetLab=typeof module!=='undefined'?require('./fx-lab'):FXLabCore;
const presetCurves=typeof module!=='undefined'?require('./curves').validateCurves:validateCurves;
// Versioned, data-only presets. Unknown keys and invalid types fail atomically.
const PRESET_CONTROLS={showVisualizer:'boolean',ringMode:['circle','elastic'],elasticAmount:[0,150,1],kickImpact:[0,200,1],subGain:[0,200,1],kickAttack:[1,60,1],kickDecay:[25,400,1],shapeDistortion:[0,200,1],coreOpacity:[0,100,1],orbitSpeed:[-200,200,1],ringColor:'hex',ringSize:[10,43,1],ringWidth:[1,10,1],ringResponse:[0,300,1],ringGlow:[0,200,1],ringX:[0,100,1],ringY:[0,100,1],logoScale:[10,90,1],logoOpacity:[0,100,1],bassBoost:[0,24,1],kickBoost:[0,24,1],masterVolume:[0,200,1],sensitivity:[0,1200,1],softVignette:[0,100,1],audioDriver:['classic','hybrid','prism'],prismAttack:[1,100,1],prismHold:[0,100,1],prismDecay:[10,500,1],beatMode:['rhythm','transient','grid'],beatBpm:[40,300,.01],beatPhase:[0,86400,.001],beatOffset:[-250,250,1],format:['0','1','2','3','4','5','6','7'],fps:['30','60'],fit:['cover','contain'],zoom:[1,2,.01],panX:[-1,1,.01],panY:[-1,1,.01],start:[0,86400,.1],end:[0,86400,.1],codec:['mp4'],clean:'boolean',quality:'boolean',bitrate:[2,80,1]};
function validatePreset(input,current,colors,fx,project=false){
 const fail=m=>{throw Error(m)};
 const obj=(v,p)=>{if(!v||typeof v!=='object'||Array.isArray(v))fail(p+': object required');return v};
 const own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
 const keys=(o,allowed,p)=>{for(const k of Object.keys(obj(o,p)))if(!allowed.includes(k))fail(p+'.'+k+': unknown parameter')};
 const numeric=(v,min,max,step,p)=>{if(typeof v!=='number'||!Number.isFinite(v)||v<min||v>max||(!project&&Math.abs((v-min)/step-Math.round((v-min)/step))>1e-6))fail(p+': value outside range or invalid step');return v};
 keys(input,['version','name','controls','colors','curves','effects','director','fxLab','spectrumOverlay'],'preset');
 if(input.version!==1)fail('version must be 1');
 if(typeof input.name!=='string'||!input.name.trim()||input.name.length>100)fail('Invalid name');
 const next=JSON.parse(JSON.stringify(current));next.name=input.name.trim();next.version=1;
 if(own(input,'controls')){keys(input.controls,Object.keys(PRESET_CONTROLS),'controls');for(const [k,v] of Object.entries(input.controls)){if(k==='codec'&&v==='webm'){next.controls.codec='mp4';continue}const s=PRESET_CONTROLS[k];if(s==='hex'){if(typeof v!=='string'||!/^#[0-9a-f]{6}$/i.test(v))fail(k+': HEX color required')}else if(s==='boolean'){if(typeof v!=='boolean')fail(k+': boolean required')}else if(typeof s[0]==='number')numeric(v,...s,k);else if(!s.includes(v))fail(k+': invalid choice');next.controls[k]=v}}
 if(own(input,'colors')){keys(input.colors,colors.map(x=>x[0]),'colors');for(const [k,v] of Object.entries(input.colors)){const [, ,min,max]=colors.find(x=>x[0]===k);next.colors[k]=numeric(v,min,max,1,k)}}
 if(own(input,'curves'))next.curves=presetCurves(input.curves,next.curves);
 if(own(input,'effects')){keys(input.effects,fx.map(x=>x[0]),'effects');for(const [k,v] of Object.entries(input.effects)){keys(v,['on','value','mode','band'],'effects.'+k);for(const [p,a] of Object.entries(v)){if(p==='on'&&typeof a!=='boolean')fail(k+'.on: boolean required');if(p==='value')numeric(a,0,100,1,k+'.value');if(p==='mode'&&!['constant','react','both'].includes(a))fail(k+'.mode invalid');if(p==='band'&&!['bass','sub','beat','mid','high'].includes(a))fail(k+'.band invalid');next.effects[k][p]=a}}}
 if(own(input,'director')){const director=presetAdaptive.validate(input.director,fx,colors);if(director)next.director=director;else delete next.director}else delete next.director;
 if(own(input,'fxLab')){const v=presetLab.validate(input.fxLab);if(v)next.fxLab=v;else delete next.fxLab}
 if(own(input,'spectrumOverlay'))next.spectrumOverlay=presetSpectrum.validate(input.spectrumOverlay);
 next.controls.codec='mp4';
 if(next.controls.end!==0&&next.controls.end-next.controls.start<.1-1e-8)fail('Invalid export range');return next;
}
function effectLevels(fx,values,energy){return fx.map(([k])=>{const s=values[k],e=energy[s.band]||0;return s.on?s.value/100*(s.mode==='constant'?1:s.mode==='react'?e:.35+.65*e):0})}
if(typeof module!=='undefined')module.exports={PRESET_CONTROLS,validatePreset,effectLevels};
