'use strict';
const rhythmTools=typeof module!=='undefined'?require('./rhythm'):{rhythmHits,pulseSample,gridSample};
// Compute calibrated envelopes once, independently of preview/export FPS.
// Integrate linear FFT power before converting to decibels, never average
// clipped dB bins. Per-band robust references retain dynamics of loud masters.
function dbAmplitude(x){return 20*Math.log10(Math.max(1e-10,x))}
function percentile(sorted,q){return sorted[Math.floor((sorted.length-1)*q)]}
function calibration(values,referenceDb){
 const floor=Math.max(-85,referenceDb-48),active=Array.from(values).filter(v=>v>floor).sort((a,b)=>a-b);
 if(!active.length)return {floor,low:floor,high:floor+6,empty:true};
 const p10=percentile(active,.10),p95=percentile(active,.95),center=(p10+p95)/2;
 const span=Math.max(6,p95-p10);
 return {floor,low:center-span/2,high:center+span/2,empty:false};
}
function normalized(db,c){
 if(c.empty||db<=c.floor)return 0;
 // A soft knee outside the central range keeps headroom for rare peaks.
 const x=(db-c.low)/(c.high-c.low);
 let y=x<0?.12*Math.exp(x*3):x>1?1-.12*Math.exp(-(x-1)*3):.12+.76*x;
 return y*Math.min(1,(db-c.floor)/9);
}
function applySensitivity(value,gain){const x=Math.max(0,Math.min(1,Number(value)||0)),raw=Number(gain),g=Number.isFinite(raw)?Math.max(0,raw):1;if(g===0)return 0;return g*x/(1+(g-1)*x)}
function reactiveEnergy(e,gain){return Object.fromEntries(['sub','bass','mid','high','beat'].map(k=>[k,k==='beat'&&Number.isFinite(e.beatBoost)&&e.beatGain===gain?e.beatBoost:applySensitivity(e[k],gain)]))}
class OfflineSpectrum {
 constructor(buffer,n=2048){
  this.sr=buffer.sampleRate;this.channels=Array.from({length:buffer.numberOfChannels},(_,i)=>buffer.getChannelData(i));this.n=n;
  if(n<2||(n&(n-1)))throw Error('FFT size must be a power of two');
  this.hop=Math.max(1,Math.round(this.sr/60));this.count=Math.ceil(this.channels[0].length/this.hop)+1;
  this.re=new Float64Array(n);this.im=new Float64Array(n);this.power=new Float64Array(n/2+1);this.prefix=new Float64Array(n/2+2);
  this.window=Float64Array.from({length:n},(_,i)=>.5-.5*Math.cos(2*Math.PI*i/(n-1)));
  this.reverse=new Uint32Array(n);for(let i=0;i<n;i++){let x=i,r=0;for(let j=1;j<n;j*=2){r=(r<<1)|(x&1);x>>=1}this.reverse[i]=r}
  this.cos=Float64Array.from({length:n/2},(_,i)=>Math.cos(-2*Math.PI*i/n));this.sin=Float64Array.from({length:n/2},(_,i)=>Math.sin(-2*Math.PI*i/n));
  const ranges=[[35,180],[180,1800],[1800,8500],...Array.from({length:16},(_,i)=>[40*Math.pow(250,i/16),40*Math.pow(250,(i+1)/16)])];
  this.ranges=ranges.map(([lo,hi])=>{let a=Math.max(1,Math.ceil(lo*n/this.sr)),b=Math.min(n/2,Math.ceil(hi*n/this.sr)-1);if(a>b){a=Math.min(n/2,Math.max(1,Math.round(Math.sqrt(lo*hi)*n/this.sr)));b=a}return [a,b]});
  this.transients=bassTransients(this.channels,this.sr);this.duration=this.channels[0].length/this.sr;this.rhythm=rhythmTools.rhythmHits(this.transients.hits,this.duration);this.bands=new Float32Array(16);
  this.tracks=Array.from({length:20},()=>new Float32Array(this.count));let reference=-200;
  for(let f=0;f<this.count;f++){
   this.spectrum(f*this.hop);
   for(let j=0;j<this.ranges.length;j++){const [a,b]=this.ranges[j];const db=dbAmplitude(Math.sqrt(Math.max(0,this.prefix[b+1]-this.prefix[a])));this.tracks[j][f]=db;if(j<3)reference=Math.max(reference,db)}
   this.tracks[19][f]=dbAmplitude(this.transients.subAt(f*this.hop/this.sr));
  }
  this.profiles=this.tracks.map((v,j)=>calibration(v,reference+(j===19?11:0)));
  for(let j=0;j<this.tracks.length;j++)for(let f=0;f<this.count;f++)this.tracks[j][f]=normalized(this.tracks[j][f],this.profiles[j]);
 }
 spectrum(center){
  const n=this.n,base=center-n/2,re=this.re,im=this.im,power=this.power;power.fill(0);
  for(const channel of this.channels){
   for(let i=0;i<n;i++){const j=this.reverse[i];re[j]=(channel[base+i]||0)*this.window[i];im[j]=0}
   for(let len=2;len<=n;len*=2){const half=len/2,step=n/len;for(let k=0;k<n;k+=len)for(let j=0;j<half;j++){const l=k+j+half,r=k+j,w=j*step,wr=this.cos[w],wi=this.sin[w],x=wr*re[l]-wi*im[l],y=wr*im[l]+wi*re[l];re[l]=re[r]-x;im[l]=im[r]-y;re[r]+=x;im[r]+=y}}
   for(let i=1;i<=n/2;i++)power[i]+=re[i]*re[i]+im[i]*im[i];
  }
  // Hann window RMS power correction. Average channel power, not samples.
  const scale=2/(n*n*.375*this.channels.length);this.prefix[0]=0;for(let i=0;i<power.length;i++)this.prefix[i+1]=this.prefix[i]+power[i]*scale;
 }
 at(t,fps,response={}){
  const x=Math.max(0,t*this.sr/this.hop),i=Math.min(this.count-1,Math.floor(x)),j=Math.min(this.count-1,i+1),f=Math.min(1,x-i),v=k=>this.tracks[k][i]*(1-f)+this.tracks[k][j]*f;
  for(let k=0;k<16;k++)this.bands[k]=v(k+3);
  const time=t-(Number(response.offset)||0),mode=response.mode,events=mode==='rhythm'?this.rhythm.hits:this.transients.hits;
  const sample=gain=>mode==='grid'?rhythmTools.gridSample(time,this.duration,Number(response.bpm),Number(response.phase),response.attack,response.decay,gain):rhythmTools.pulseSample(events,time,response.attack,response.decay,gain);
  return {bass:v(0),mid:v(1),high:v(2),sub:v(19),beat:sample(1),...(Number.isFinite(response.gain)?{beatBoost:sample(response.gain),beatGain:response.gain}:{}),bands:this.bands};
 }
}
// Causal low-frequency transient detector plus separate sub-bass envelope.
// Store onset impulses once; evaluate attack/decay at arbitrary media times.
function bassTransients(channels,sr){
 const hop=Math.max(1,Math.round(sr*.005)), length=Math.max(...channels.map(c=>c.length)), count=Math.ceil(length/hop), hits=[], sub=new Float32Array(count);
 const a=1-Math.exp(-2*Math.PI*180/sr), b=1-Math.exp(-2*Math.PI*65/sr), c=1-Math.exp(-2*Math.PI*20/sr);
 const low=new Float64Array(channels.length), low2=new Float64Array(channels.length), low65=new Float64Array(channels.length), low20=new Float64Array(channels.length);
 const envelope=new Float32Array(count), wide=new Float32Array(count), rises=new Float32Array(count);
 let subEnv=0,fastPower=0,widePower=0;
 for(let k=0;k<count;k++){
  let sum=0,subSum=0,rawSum=0,n=0;
  for(let i=k*hop;i<Math.min(length,(k+1)*hop);i++){
   for(let j=0;j<channels.length;j++){const v=channels[j][i]||0;low[j]+=a*(v-low[j]);low2[j]+=a*(low[j]-low2[j]);low65[j]+=b*(v-low65[j]);low20[j]+=c*(v-low20[j]);rawSum+=v*v;sum+=low2[j]*low2[j];subSum+=(low65[j]-low20[j])**2;n++}
  }
  const power=sum/Math.max(1,n),subRms=Math.sqrt(subSum/Math.max(1,n));
  // Smooth power, not amplitude: suppress the ripple of sustained bass.
  fastPower+=.22*(power-fastPower);envelope[k]=Math.sqrt(fastPower);widePower+=.22*(rawSum/Math.max(1,n)-widePower);wide[k]=Math.sqrt(widePower);
  subEnv+=(subRms>subEnv?.25:.065)*(subRms-subEnv);sub[k]=subEnv*3.5;
 }
 let max=0;for(const x of envelope)max=Math.max(max,x);
 const floor=Math.max(.0001,max*.025);
 // Compare against a recent envelope minimum: a modest kick on a loud
 // bassline must not need to exceed a long-term average by 32%.
 for(let k=0;k<count;k++){
  if(envelope[k]<floor||envelope[k]<wide[k]*.085)continue;
  const lag=Math.max(0,k-5),prior=k<5?0:Math.min(envelope[lag],envelope[Math.max(0,k-4)],envelope[Math.max(0,k-3)]);
  rises[k]=Math.max(0,(envelope[k]-prior)/Math.max(floor,envelope[k]));
 }
 const sorted=Array.from(rises).filter(x=>x>0).sort((a,b)=>a-b);
 const threshold=Math.max(.18,Math.min(.35,(sorted.length?percentile(sorted,.90):0)*.90));
 // Peak pick onset candidates in a 30 ms window, with a refractory period.
 let lastHit=-Infinity;
 for(let k=0;k<count;k++){
  if(rises[k]<threshold||k-lastHit<28)continue;
  let peak=k;for(let j=k+1;j<Math.min(count,k+6);j++)if(rises[j]>rises[peak])peak=j;
  const strength=Math.min(1,.40+.60*(rises[peak]-threshold)/Math.max(.15,(sorted.length?percentile(sorted,.98):1)-threshold));
  hits.push({t:(k+1)*hop/sr,strength});lastHit=peak;k=peak;
 }
 // Calibrate detected hit strengths separately from their timing.
 if(hits.length){const ordered=hits.map(h=>h.strength).sort((a,b)=>a-b),gain=Math.max(1,Math.min(2.5,.9/Math.max(.01,percentile(ordered,.90))));for(const hit of hits)hit.strength=Math.min(1,hit.strength*gain)}
 function at(t,attack=.008,decay=.075){
  attack=Math.max(.001,Math.min(.1,Number(attack)||.008));decay=Math.max(.02,Math.min(.6,Number(decay)||.075));
  let lo=0,hi=hits.length;while(lo<hi){const mid=(lo+hi)>>1;if(hits[mid].t<=t)lo=mid+1;else hi=mid}
  let value=0;for(let i=lo-1;i>=0;i--){const d=t-hits[i].t;if(d>attack+decay*7)break;const env=d<attack?d/attack:Math.exp(-(d-attack)/decay);value=Math.max(value,hits[i].strength*env)}return value;
 }
 function subAt(t){const x=Math.max(0,t*sr/hop-1),i=Math.floor(x);return (sub[i]||0)*(1-(x-i))+(sub[i+1]||0)*(x-i)}
 return {hits,hop,sr,at,subAt};
}
if(typeof module!=='undefined'){module.exports=OfflineSpectrum;module.exports.bassTransients=bassTransients;module.exports.applySensitivity=applySensitivity;module.exports.reactiveEnergy=reactiveEnergy;}
