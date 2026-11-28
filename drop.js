'use strict';
// A drop is a time-local, video-only region, not an audio trigger or global preset.
const DropCore=(()=>{
 const channels=[['zoom','Camera zoom'],['shake','Camera shake'],['rotation','Camera roll'],['rgb','RGB split'],['blocks','Digital glitch'],['radialBlur','Radial blur'],['glowBurst','Glow burst'],['flash','Impact flash'],['smear','Directional smear'],['wave','Wave distortion'],['vignettePulse','Vignette impact'],['pixel','Pixel break'],['sparkle','Spark burst']];
 const names=channels.map(c=>c[0]), profiles=['impact','elastic','sustain','double'];
 const presets=[
 ['Techno Impact',.65,'impact',{zoom:95,shake:65,radialBlur:85,glowBurst:60,rgb:45}],
 ['Phonk Overdrive',.95,'elastic',{zoom:100,shake:90,rotation:38,rgb:95,blocks:65,radialBlur:70,smear:48,vignettePulse:65}],
 ['Gabber Hammer',.48,'double',{zoom:100,shake:100,rotation:58,blocks:100,rgb:80,smear:80}],
 ['Neon Explosion',1.25,'impact',{zoom:75,radialBlur:90,glowBurst:100,sparkle:95,rgb:75}],
 ['Digital Meltdown',1.1,'sustain',{blocks:100,pixel:88,rgb:100,smear:100,wave:60,shake:50}],
 ['Blackout Crush',.7,'impact',{zoom:100,shake:68,vignettePulse:100,radialBlur:50,rotation:20}],
 ['Hyperdrive',1.05,'elastic',{zoom:100,radialBlur:100,smear:82,glowBurst:85,shake:55}],
 ['Acid Wave',1.4,'sustain',{wave:100,rotation:45,rgb:65,glowBurst:70,shake:45}],
 ['CRT Collision',.8,'double',{blocks:75,rgb:85,wave:80,shake:75,smear:65,pixel:45}],
 ['Dark Rave',1.2,'impact',{zoom:82,shake:70,vignettePulse:92,glowBurst:65,sparkle:45}],
 ['White Impact',.5,'impact',{zoom:100,shake:65,flash:85,glowBurst:100,radialBlur:90}],
 ['Chrome Shock',.9,'double',{zoom:85,shake:80,rgb:100,glowBurst:75,radialBlur:85,rotation:25}]
 ];
 function validate(raw){
  const obj=(x)=>x&&typeof x==='object'&&!Array.isArray(x),fail=m=>{throw Error(m)};
  if(!obj(raw)||Object.keys(raw).some(k=>!['version','name','duration','intensity','profile','effects'].includes(k)))fail('Invalid drop preset keys');
  if(raw.version!==1||typeof raw.name!=='string'||!raw.name.trim()||raw.name.length>80)fail('Drop version/name invalid');
  const number=(v,min,max,k)=>{if(typeof v!=='number'||!Number.isFinite(v)||v<min||v>max)fail('Invalid '+k);return v};
  if(!profiles.includes(raw.profile))fail('Unknown drop profile');if(!obj(raw.effects)||Object.keys(raw.effects).some(k=>!names.includes(k)))fail('Unknown drop effect');
  return {version:1,name:raw.name.trim(),duration:number(raw.duration,.04,30,'duration'),intensity:number(raw.intensity,0,100,'intensity'),profile:raw.profile,effects:Object.fromEntries(names.map(k=>[k,number(Object.hasOwn(raw.effects,k)?raw.effects[k]:0,0,100,k)]))};
 }
 const builtins=presets.map(([name,duration,profile,effects])=>validate({version:1,name,duration,profile,intensity:100,effects}));
 function envelope(u,profile){if(!(u>=0&&u<1))return 0;const tail=(1-u)**2;switch(profile){case 'elastic':return Math.min(1,tail*(.62+.38*Math.cos(u*24)));case 'sustain':return (1-u)**.65;case 'double':return Math.max(tail**3,u>=.24?(.8*Math.max(0,1-(u-.24)/.76)**3):0);default:return tail**2;}}
 function at(regions,t,visibleId){const output=Object.fromEntries(names.map(k=>[k,0]));let local=0, strongest=-1;for(const r of regions){if(r.key!=='drop'||!r.drop||t<r.start||t>=r.end||(r.clipId&&r.clipId!==visibleId))continue;const p=r.drop,u=(t-r.start)/(r.end-r.start),gain=envelope(u,p.profile)*p.intensity/100;if(gain>strongest){strongest=gain;local=t-r.start}for(const k of names)output[k]=Math.max(output[k],(p.effects[k]||0)/100*gain)}return {...output,local};}
 function region(p,start,limit,id){p=validate(p);if(!Number.isFinite(start)||start<0||!Number.isFinite(limit)||limit-start<.04-1e-8)throw Error('Place the drop inside the project');return {id,key:'drop',clipId:null,start,end:Math.min(limit,start+p.duration),drop:p};}
 // Camera/flash are implemented in a dedicated shader path. Other channels
 // combine with existing FX at the sampled instant, never alter base settings.
 function mix(levels,fx,drop){return levels.map((v,i)=>{const k=fx[i][0];return ['zoom','shake','rotation','flash'].includes(k)?v:Math.max(v,drop[k]||0)});}
 return {channels,profiles,builtins,validate,envelope,at,region,mix};
})();
if(typeof module!=='undefined')module.exports=DropCore;
