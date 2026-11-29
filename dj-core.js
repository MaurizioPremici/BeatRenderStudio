'use strict';
// BeatRender DJ: original, data-only, single-channel DSP. No visual or transport mutations.
const BeatRenderDJCore=(()=>{
 const COLOR=['off','space','dubEcho','sweep','noise','crush','filter'];
 const BEAT=['delay','echo','pingPong','spiral','helix','reverb','flanger','phaser','filter','tripletFilter','trans','roll','tripletRoll','mobius'];
 const DIV=[1/16,1/8,1/4,1/3,1/2,2/3,3/4,1,2,4,8,16];
 const SPEC=Object.freeze({
  enabled:false,trim:[-24,12,1,0],hi:[-26,12,1,0],mid:[-26,12,1,0],low:[-26,12,1,0],fader:[0,100,1,100],
  colorFx:COLOR,color:[-100,100,1,0],colorParam:[0,100,1,50],
  beatFx:BEAT,beatOn:false,bpm:[40,300,.1,120],division:[0,DIV.length-1,1,7],timeMs:[0,4000,1,0],depth:[0,100,1,40],
  fxLow:true,fxMid:true,fxHigh:true,mobiusDown:false
 });
 const isNum=s=>Array.isArray(s)&&typeof s[0]==='number';
 const defaults=()=>Object.fromEntries(Object.entries(SPEC).map(([k,s])=>[k,isNum(s)?s[3]:Array.isArray(s)?(k==='beatFx'?'echo':s[0]):s]));
 function validate(raw={},base=defaults()){
  if(!raw||typeof raw!=='object'||Array.isArray(raw))throw Error('DJ settings must be an object');
  const out={...defaults(),...base};
  for(const [k,v] of Object.entries(raw)){
   if(!Object.hasOwn(SPEC,k))throw Error('Unknown DJ parameter '+k);
   const s=SPEC[k];
   if(typeof s==='boolean'){if(typeof v!=='boolean')throw Error('Expected boolean '+k)}
   else if(isNum(s)){if(typeof v!=='number'||!Number.isFinite(v)||v<s[0]||v>s[1]||Math.abs((v-s[0])/s[2]-Math.round((v-s[0])/s[2]))>1e-6)throw Error('Invalid DJ value '+k)}
   else if(!s.includes(v))throw Error('Invalid DJ option '+k);
   out[k]=v;
  }
  return out;
 }
 const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
 const db=x=>10**(x/20), TAU=2*Math.PI;
 function time(s){
  const t=s.timeMs||60000/s.bpm*DIV[s.division];
  return clamp(t*(s.beatFx==='tripletFilter'||s.beatFx==='tripletRoll'?2/3:1),10,4000);
 }
 function neutral(s){return !s.enabled||(s.trim===0&&s.hi===0&&s.mid===0&&s.low===0&&s.fader===100&&(s.colorFx==='off'||s.color===0)&&(!s.beatOn||s.depth===0||!(s.fxLow||s.fxMid||s.fxHigh)))}
 function coeff(type,f,q,g,sr){
  f=clamp(f,15,sr*.45);q=Math.max(.15,q);const w=TAU*f/sr,c=Math.cos(w),sn=Math.sin(w),a=sn/(2*q),A=10**(g/40),r=2*Math.sqrt(A)*a;
  let b0,b1,b2,a0,a1,a2;
  if(type==='lowpass'){b0=(1-c)/2;b1=1-c;b2=b0;a0=1+a;a1=-2*c;a2=1-a}
  else if(type==='highpass'){b0=(1+c)/2;b1=-(1+c);b2=b0;a0=1+a;a1=-2*c;a2=1-a}
  else if(type==='notch'){b0=1;b1=-2*c;b2=1;a0=1+a;a1=-2*c;a2=1-a}
  else if(type==='bandpass'){b0=a;b1=0;b2=-a;a0=1+a;a1=-2*c;a2=1-a}
  else if(type==='peak'){b0=1+a*A;b1=-2*c;b2=1-a*A;a0=1+a/A;a1=-2*c;a2=1-a/A}
  else if(type==='lowShelf'){b0=A*((A+1)-(A-1)*c+r);b1=2*A*((A-1)-(A+1)*c);b2=A*((A+1)-(A-1)*c-r);a0=(A+1)+(A-1)*c+r;a1=-2*((A-1)+(A+1)*c);a2=(A+1)+(A-1)*c-r}
  else {b0=A*((A+1)+(A-1)*c+r);b1=-2*A*((A-1)+(A+1)*c);b2=A*((A+1)+(A-1)*c-r);a0=(A+1)-(A-1)*c+r;a1=2*((A-1)-(A+1)*c);a2=(A+1)-(A-1)*c-r}
  return [b0/a0,b1/a0,b2/a0,a1/a0,a2/a0];
 }
 class Biquad{
  constructor(){this.c=[1,0,0,0,0];this.z1=0;this.z2=0}
  set(c){this.c=c}
  next(x){const c=this.c,y=c[0]*x+this.z1;this.z1=c[1]*x-c[3]*y+this.z2;this.z2=c[2]*x-c[4]*y;return Number.isFinite(y)?y:0}
  reset(){this.z1=this.z2=0}
 }
 class Ring{
  constructor(n){this.buf=new Float32Array(n);this.n=n;this.i=0}
  read(delay){let x=this.i-clamp(delay,1,this.n-2);if(x<0)x+=this.n;const j=Math.floor(x),u=x-j;return this.buf[j]*(1-u)+this.buf[(j+1)%this.n]*u}
  write(v){this.buf[this.i]=v;this.i=(this.i+1)%this.n}
  clear(){this.buf.fill(0);this.i=0}
 }
 class Channel{
  constructor(sr){
   this.eq=[new Biquad(),new Biquad(),new Biquad()];this.colorFilter=new Biquad();
   this.colorDelay=new Ring(Math.ceil(sr*1.5)+4);this.beatDelay=new Ring(Math.ceil(sr*4)+4);
   this.loop=new Float32Array(Math.ceil(sr*4)+4);this.lo=0;this.lm=0;this.beatLP=0;this.noiseLP=0;this.hold=0;this.holdN=0;this.allpass=new Float64Array(4);this.last=0;this.rng=0x9e3779b9;this.phase=0;
  }
  clearFX(){this.colorDelay.clear();this.beatDelay.clear();this.colorFilter.reset();this.allpass.fill(0);this.lo=this.lm=this.beatLP=this.noiseLP=this.hold=this.holdN=this.last=this.phase=0}
 }
 class DSP{
  constructor(sr=48000){if(!Number.isFinite(sr)||sr<8000||sr>192000)throw Error('Invalid DJ sample rate');this.sr=sr;this.ch=[new Channel(sr),new Channel(sr)];this.ch[1].rng=0x12345678;this.s=defaults();this.count=0;this.loopPos=0;this.loopLength=1;this.captured=0;this.level=0;this.peak=0;this.clipped=0;this._wet=0;this.set({})}
  reset(){for(const c of this.ch){c.clearFX();for(const f of c.eq)f.reset()}this.count=0;this.loopPos=0;this.captured=0;this.level=0;this.peak=0;this.clipped=0}
  set(raw){
   const prev=this.s,s=validate(raw);this.s=s;this.period=Math.max(1,Math.round(time(s)*this.sr/1000));
   this.loopLength=Math.min(this.ch[0].loop.length-1,this.period);
   if(prev.beatFx!==s.beatFx||prev.beatOn!==s.beatOn||prev.enabled!==s.enabled||time(prev)!==time(s)){
    this.loopPos=0;this.captured=0;this.count=0;
    for(const c of this.ch){c.beatDelay.clear();c.allpass.fill(0);c.beatLP=0;c.phase=0}
   }
   if(prev.colorFx!==s.colorFx||prev.enabled!==s.enabled)for(const c of this.ch){c.colorDelay.clear();c.colorFilter.reset();c.holdN=0;c.noiseLP=0}
   const q=.55+2.7*s.colorParam/100,m=Math.abs(s.color)/100;
   for(const c of this.ch){
    c.eq[0].set(coeff('lowShelf',250,.707,s.low,this.sr));c.eq[1].set(coeff('peak',1000,.8,s.mid,this.sr));c.eq[2].set(coeff('highShelf',4000,.707,s.hi,this.sr));
    if(s.colorFx==='filter')c.colorFilter.set(coeff(s.color<0?'lowpass':'highpass',s.color<0?18000*Math.pow(50/18000,m):25*Math.pow(18000/25,m),q,0,this.sr));
    else if(s.colorFx==='sweep')c.colorFilter.set(coeff(s.color<0?'notch':'bandpass',150*Math.pow(8000/150,s.colorParam/100),s.color<0?Math.max(.15,8*(1-m)):.5+8*m,0,this.sr));
    else if(s.colorFx==='crush')c.colorFilter.set(coeff('highpass',80*Math.pow(5000/80,m),.707,0,this.sr));
   }
   this.trim=db(s.trim);this.fader=s.fader/100;this.aLo=1-Math.exp(-TAU*250/this.sr);this.aHi=1-Math.exp(-TAU*4000/this.sr);
   this.isNeutral=neutral(s);this.m=m;this.depth=s.depth/100;this.param=s.colorParam/100;
  }
  color(c,x){
   const s=this.s,m=this.m,p=this.param;
   if(s.colorFx==='off'||m===0)return x;
   if(s.colorFx==='filter'||s.colorFx==='sweep'){const y=c.colorFilter.next(x);return x+(y-x)*m}
   if(s.colorFx==='crush'){
    const n=Math.max(1,Math.round(1+30*m*p)),levels=2**Math.max(3,Math.round(15-12*m*(.25+.75*p)));
    if(c.holdN<=0){c.hold=Math.round(x*levels)/levels;c.holdN=n}c.holdN--;
    const y=s.color>0?c.colorFilter.next(c.hold):c.hold;return x+(y-x)*m;
   }
   if(s.colorFx==='noise'){
    c.rng^=c.rng<<13;c.rng^=c.rng>>>17;c.rng^=c.rng<<5;
    const r=(c.rng>>>0)/2147483648-1,f=200*Math.pow(14000/200,(s.color+100)/200),a=1-Math.exp(-TAU*f/this.sr);
    c.noiseLP+=a*(r-c.noiseLP);return x+.18*m*p*c.noiseLP;
   }
   const d=c.colorDelay,sr=this.sr;let y;
   // Color FX use a separate short feedback network, not the Beat FX delay.
   if(s.colorFx==='space'){
    y=(d.read(.031*sr)+d.read(.047*sr)+d.read(.071*sr)+d.read(.113*sr))*.25;
    d.write(x+y*(.25+.48*p));return x+.8*m*y;
   }
   const delay=(.085+.28*p)*sr,y0=d.read(delay);
   d.write(x+y0*(.18+.65*p));return x+.85*m*y0;
  }
  selected(c,x){
   c.lo+=this.aLo*(x-c.lo);c.lm+=this.aHi*(x-c.lm);const s=this.s;
   return (s.fxLow?c.lo:0)+(s.fxMid?c.lm-c.lo:0)+(s.fxHigh?x-c.lm:0);
  }
  beat(c,x,other,phase,ch){
   const s=this.s,d=c.beatDelay,n=this.period,m=this.depth,sr=this.sr,lfo=.5-.5*Math.cos(TAU*phase);let y=x,fb=0,write=true;
   switch(s.beatFx){
    case 'delay':y=d.read(n);break;
    case 'echo':y=d.read(n);fb=.2+.55*m;break;
    case 'pingPong':y=other;fb=.18+.5*m;break;
    case 'spiral':y=d.read(n*(.82+.16*Math.sin(TAU*phase)));fb=.25+.52*m;break;
    case 'reverb':y=(d.read(.029*sr)+d.read(.043*sr)+d.read(.071*sr)+d.read(.109*sr))*.25;fb=.3+.46*m;break;
    case 'flanger':y=.5*(x+d.read(sr*(.001+.009*lfo)));break;
    case 'phaser':{
     let z=x,a=.15+.7*lfo;for(let j=0;j<c.allpass.length;j++){const v=-a*z+c.allpass[j];c.allpass[j]=z+a*v;z=v}y=.5*(x+z);break;
    }
    case 'filter':case 'tripletFilter':{
     const f=120*Math.pow(12000/120,lfo),a=1-Math.exp(-TAU*Math.min(f,sr*.45)/sr);c.beatLP+=a*(x-c.beatLP);y=c.beatLP;break;
    }
    case 'trans':{
     const u=phase,edge=Math.min(.09,.004*sr/n),gate=u<.5?Math.min(1,u/edge,(.5-u)/edge):0;y=x*clamp(gate,0,1);break;
    }
    case 'roll':case 'tripletRoll':case 'helix':{
     write=false;
     if(this.captured<this.loopLength){c.loop[this.captured]=x;y=x}
     else {
      const i=this.loopPos,L=this.loopLength,edge=Math.min(Math.round(sr*.003),Math.floor(L/4));
      y=c.loop[i];
      if(edge>0&&i>=L-edge){const a=(i-(L-edge))/edge;y=y*(1-a)+c.loop[i-(L-edge)]*a}
      if(s.beatFx==='helix')y=x+.72*y;
     }
     break;
    }
    case 'mobius':{
     write=false;const p=s.mobiusDown?1-phase:phase;let z=0;
     for(let j=0;j<4;j++){const k=j+p,f=55*Math.pow(2,k),a=Math.sin(Math.PI*k/4)**2;const cycles=55*Math.pow(2,j)*n/sr*(Math.pow(2,p)-1)/Math.LN2;z+=a*Math.sin(TAU*(cycles+(ch===1?.125:0)))}
     y=x+.075*z;break;
    }
   }
   if(write)d.write(clamp(x+fb*y,-2,2));return y;
  }
  process(input,output){
   const L=input[0],R=input[1]||L,A=output[0],B=output[1],s=this.s,N=A.length;
   if(!L||!R){A.fill(0);if(B)B.fill(0);return}
   if(this.isNeutral){A.set(L.subarray(0,N));if(B)B.set(R.subarray(0,N));return}
   let peak=0,sum=0;
   const beatOn=s.beatOn&&this.depth>0&&(s.fxLow||s.fxMid||s.fxHigh),n=this.period;
   for(let i=0;i<N;i++){
    const c0=this.ch[0],c1=this.ch[1];
    let x=L[i]*this.trim,y=R[i]*this.trim;
    for(let j=0;j<3;j++){x=c0.eq[j].next(x);y=c1.eq[j].next(y)}
    x=this.color(c0,x);y=this.color(c1,y);
    if(beatOn){
     const u=this.selected(c0,x),v=this.selected(c1,y),p=this.count/n%1;
     const other0=c1.beatDelay.read(n),other1=c0.beatDelay.read(n);
     const f0=this.beat(c0,u,other0,p,0),f1=this.beat(c1,v,other1,p,1);
     x+=this.depth*(f0-u);y+=this.depth*(f1-v);
     if(['roll','tripletRoll','helix'].includes(s.beatFx)){if(this.captured<this.loopLength)this.captured++;else this.loopPos=(this.loopPos+1)%this.loopLength}
    }
    this.count++;
    x*=this.fader;y*=this.fader;if(Math.abs(x)>.98||Math.abs(y)>.98)this.clipped++;
    x=clamp(Number.isFinite(x)?x:0,-.98,.98);y=clamp(Number.isFinite(y)?y:0,-.98,.98);
    A[i]=x;if(B)B[i]=y;sum+=x*x+y*y;peak=Math.max(peak,Math.abs(x),Math.abs(y));
   }
   this.peak=peak;this.level=Math.sqrt(sum/(2*N));
  }
 }
 // Device-independent, allowlisted CC adapter. No access to hardware until a host connects it.
 function fromCC(key,value){
  if(!Object.hasOwn(SPEC,key)||!Number.isInteger(value)||value<0||value>127)throw Error('Invalid MIDI mapping');
  const s=SPEC[key];if(typeof s==='boolean')return value>=64;
  if(isNum(s))return Math.round((s[0]+Math.round((s[1]-s[0])*value/127/s[2])*s[2])*1e6)/1e6;
  return s[Math.round((s.length-1)*value/127)];
 }
 return {COLOR,BEAT,DIV,SPEC,defaults,validate,neutral,time,DSP,fromCC};
})();
if(typeof module!=='undefined')module.exports=BeatRenderDJCore;
if(typeof globalThis!=='undefined')globalThis.BeatRenderDJCore=BeatRenderDJCore;
