'use strict';
// Clip-local framing is anchored to source media time: splitting, moving or
// trimming a clip does not restart its camera motion. Legacy clips inherit.
const ClipMotionCore=(()=>{
 const ease=['linear','smooth','in','out','hold'],fits=['inherit','cover','contain'];
 const copy=x=>JSON.parse(JSON.stringify(x)),fail=m=>{throw Error('Clip motion: '+m)};
 const num=(v,a,b,k)=>{if(!Number.isFinite(v)||v<a-1e-8||v>b+1e-8)fail('invalid '+k);return v};
 function validate(raw,limit=86400){
  if(!raw||typeof raw!=='object'||Array.isArray(raw)||Object.keys(raw).some(k=>!['version','fit','keys'].includes(k))||raw.version!==1||!fits.includes(raw.fit)||!Array.isArray(raw.keys)||raw.keys.length>100)fail('invalid framing');
  let last=-Infinity;const keys=raw.keys.map(k=>{
   if(!k||typeof k!=='object'||Object.keys(k).some(x=>!['time','zoom','panX','panY','ease'].includes(x)))fail('invalid key');
   const time=num(k.time,0,limit,'source time');if(time<=last+1e-7)fail('key times must strictly increase');last=time;
   if(!ease.includes(k.ease))fail('unknown easing');
   return {time,zoom:num(k.zoom,1,2,'zoom'),panX:num(k.panX,-1,1,'pan X'),panY:num(k.panY,-1,1,'pan Y'),ease:k.ease}
  });return {version:1,fit:raw.fit,keys}
 }
 function sample(raw,source,inherited){
  if(!raw)return inherited;
  const fit=raw.fit==='inherit'?inherited.fit:raw.fit,ks=raw.keys;
  if(!ks.length)return {...inherited,fit};
  if(!Number.isFinite(source))return {...inherited,fit};
  let lo=0,hi=ks.length;while(lo<hi){const m=(lo+hi)>>1;if(ks[m].time<=source)lo=m+1;else hi=m}
  const a=ks[Math.max(0,lo-1)],b=ks[Math.min(ks.length-1,lo)];
  let u=a===b?0:Math.max(0,Math.min(1,(source-a.time)/(b.time-a.time)));
  if(a.ease==='smooth')u=u*u*(3-2*u);else if(a.ease==='in')u*=u;else if(a.ease==='out')u=1-(1-u)*(1-u);else if(a.ease==='hold')u=0;
  return {fit,zoom:a.zoom+(b.zoom-a.zoom)*u,panX:a.panX+(b.panX-a.panX)*u,panY:a.panY+(b.panY-a.panY)*u}
 }
 const presets={
  'Slow push':[[1.04,0,0],[1.20,0,0]],'Pull back':[[1.22,0,0],[1.04,0,0]],
  'Pan left':[[1.20,-.35,0],[1.20,.35,0]],'Pan right':[[1.20,.35,0],[1.20,-.35,0]],
  'Rise':[[1.18,0,.35],[1.18,0,-.35]],'Diagonal drift':[[1.08,-.2,.2],[1.22,.25,-.2]],
  'Center hold':[[1,0,0],[1,0,0]]
 };
 function preset(name,clip,fit='cover'){
  if(!Object.hasOwn(presets,name))fail('unknown motion preset');
  const p=presets[name];return validate({version:1,fit,keys:[clip.in,clip.out].map((time,i)=>({time,zoom:p[i][0],panX:p[i][1],panY:p[i][2],ease:'smooth'}))})
 }
 function schema(){return {version:1,fits,easing:ease,presets:Object.keys(presets),sourceTime:[0,86400],zoom:[1,2],pan:[-1,1],maxKeys:100,note:'Key times are seconds in the imported source, not timeline time. Missing motion inherits global framing.'}}
 return {validate,sample,preset,schema}
})();
if(typeof module!=='undefined')module.exports=ClipMotionCore;
