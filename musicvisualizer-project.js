'use strict';
// On-demand project-time adaptation of original MusicVisualizer spectrum.
const MusicVisualizerProject=(()=>{
 const api=typeof module==='object'&&module.exports?require('./musicvisualizer/spectrum-live.js'):globalThis.BeatSpectrumLive;
 const hz=20,HISTORY=64,MAX_CACHE=128,clamp=x=>Math.max(0,Math.min(1,Number.isFinite(x)?x:0));
 const caches=new WeakMap(),key=s=>[s.neuralAttack??20,s.neuralRelease??110].join(':');
 class Analysis {
  constructor(buffer){
   this.sr=buffer.sampleRate;this.channels=Array.from({length:Math.min(8,buffer.numberOfChannels)},(_,i)=>buffer.getChannelData(i));
   if(!this.channels.length)throw Error('MusicVisualizer: missing project PCM');
   this.length=this.channels[0].length;this.fft=new api.SpectrumLive(this.sr);this.grid=Array.from(this.fft.grid);this.maxHz=Math.min(20000,this.sr*.45);
   this.cells=this.grid.map(f=>f<=this.maxHz?Math.max(0,Math.min(127,Math.floor(128*Math.log(f/20)/Math.log(this.maxHz/20)))):-1);
   this.cache=new Map();this.frames=new Map();this.measures=0;
  }
  measure(k){
   if(this.cache.has(k))return this.cache.get(k);
   const end=Math.min(this.length,Math.max(0,Math.round(k*this.sr/hz))),start=Math.max(0,end-this.fft.ringSize);
   this.fft.reset();if(end>start)this.fft.push(this.channels.map(c=>c.subarray(start,end)));
   const db=Float32Array.from(this.fft.read(),p=>p.db);
   const r0=Math.max(0,end-Math.round(this.sr/hz));let sum=0,n=0;
   for(const c of this.channels)for(let i=r0;i<end;i++){const v=c[i];if(Number.isFinite(v)){sum+=v*v;n++}}
   const rms=Math.sqrt(sum/Math.max(1,n)),ref=Math.max(.0001,rms*Math.SQRT2),target=new Float32Array(128);
   if(rms>1e-5)for(let i=0;i<db.length;i++){
    const j=this.cells[i];if(j<0||db[i]<=-90)continue;const amp=Math.pow(10,db[i]/20);
    if(amp>=Math.max(1e-5,ref*.003))target[j]=Math.max(target[j],clamp(Math.pow(amp/ref,.72)));
   }
   const v={db,rms,target};this.cache.set(k,v);this.measures++;
   while(this.cache.size>MAX_CACHE)this.cache.delete(this.cache.keys().next().value);
   return v;
  }
  at(k,s){
   const id=k+':'+key(s);if(this.frames.has(id))return this.frames.get(id);
   const current=this.measure(k),smooth=new Float32Array(128),peak=new Float32Array(current.db);
   const attack=(s.neuralAttack??20)/1000,release=(s.neuralRelease??110)/1000;
   const a=-Math.expm1(-1/(hz*attack)),r=-Math.expm1(-1/(hz*release));let lastActive=0;
   for(let j=Math.max(0,k-HISTORY);j<=k;j++){
    const m=this.measure(j);if(m.rms>1e-5)lastActive=j/hz;
    for(let i=0;i<128;i++){const v=m.target[i];smooth[i]+=(v-smooth[i])*(v>smooth[i]?a:r)}
    const fall=Math.max(0,(k-j)/hz-.28)*45;
    if(fall<90)for(let i=0;i<peak.length;i++)peak[i]=Math.max(peak[i],m.db[i]-fall);
   }
   const groups=[0,0,0];for(let i=0;i<128;i++){const f=20*Math.pow(this.maxHz/20,(i+.5)/128),g=f<200?0:f<2000?1:2;groups[g]=Math.max(groups[g],smooth[i])}
   const value={points:this.grid.map((f,i)=>({hz:f,db:current.db[i]})),peaks:this.grid.map((f,i)=>({hz:f,db:peak[i]})),spectrum:Array.from(smooth),low:groups[0],mid:groups[1],high:groups[2],energy:Math.max(...groups),maxHz:this.maxHz,poseTime:lastActive,active:current.rms>1e-5};
   this.frames.set(id,value);while(this.frames.size>8)this.frames.delete(this.frames.keys().next().value);
   return value;
  }
 }
 function layers(buffer,time,settings,energy={}){
  if(!buffer||!settings?.some(s=>s.style==='neuralSpectrum'))return null;
  let a=caches.get(buffer);if(!a){a=new Analysis(buffer);caches.set(buffer,a)}
  const t=Math.max(0,Math.min(a.length/a.sr,Number.isFinite(time)?time:0)),k=Math.floor(t*hz+1e-7),out={};
  for(const s of settings)if(s.style==='neuralSpectrum'){
   const v=a.at(k,s);out[key(s)]={...v,beat:v.active?clamp(energy.beat):0,time:t,poseTime:v.active?t:v.poseTime};
  }
  return out;
 }
 return {layers,key,Analysis};
})();
if(typeof module==='object'&&module.exports)module.exports=MusicVisualizerProject;
