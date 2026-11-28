import {lowFlux} from './flux.mjs';
// BeatRender PRISM Lab — independent PCM analysis. No audio processing/output.
const KEYS=['low','mid','high','energy'];
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
function quantile(values,q){const a=Array.from(values).sort((a,b)=>a-b);return a.length?a[Math.floor((a.length-1)*q)]:0}
function upperBound(a,x){let l=0,r=a.length;while(l<r){const m=(l+r)>>>1;if(a[m]<=x)l=m+1;else r=m}return l}
// Butterworth low/high pass, independent per channel, transposed direct form II.
function filter(sr,hz,high=false){const w=2*Math.PI*Math.min(hz,sr*.45)/sr,c=Math.cos(w),a=Math.sin(w)/Math.SQRT2,d=1+a,b=(high?(1+c):(1-c))/2/d,b1=(high?-2:2)*b,a1=-2*c/d,a2=(1-a)/d;let z1=0,z2=0;return x=>{const y=b*x+z1;z1=b1*x-a1*y+z2;z2=b*x-a2*y;return y}}
export function analyzePrecision(channels,sr){
 if(!Number.isFinite(sr)||sr<8000||sr>192000||!Array.isArray(channels)||channels.length<1||channels.length>8||!channels.every(c=>c instanceof Float32Array&&c.length===channels[0].length)||!channels[0].length)throw Error('Invalid PCM');
 const length=channels[0].length,hop=Math.round(sr*.005),step=hop/sr,count=Math.ceil(length/hop),duration=length/sr;
 const traces=KEYS.map(()=>new Float32Array(count)),power=new Float64Array(4);
 const banks=channels.map(()=>({hp:filter(sr,28,true),lp:filter(sr,200),mh:filter(sr,200,true),ml:filter(sr,2000),hh:filter(sr,2000,true),hl:filter(sr,12000)}));
 for(let k=0;k<count;k++){
  const end=Math.min(length,(k+1)*hop),sums=new Float64Array(4);let n=0;
  for(let i=k*hop;i<end;i++)for(let ch=0;ch<channels.length;ch++){
   const x=channels[ch][i],b=banks[ch],lo=b.lp(b.hp(x)),mi=b.ml(b.mh(x)),hi=b.hl(b.hh(x));
   sums[0]+=lo*lo;sums[1]+=mi*mi;sums[2]+=hi*hi;sums[3]+=x*x;n++;
  }
  for(let j=0;j<4;j++){const v=sums[j]/Math.max(1,n),tau=v>power[j]?.012:.055;power[j]+=(v-power[j])*(1-Math.exp(-step/tau));traces[j][k]=Math.sqrt(Math.max(0,power[j]))}
 }
 const low=traces[0],reference=quantile(low,.95),peak=low.reduce((a,b)=>Math.max(a,b),0),floor=Math.max(1e-5,reference*.035,peak*.012),novelty=new Float32Array(count);
 // Compare low-band attack with a local preceding floor (20–45 ms ago).
 // Relative AND absolute rise suppress tiny ripple and weak filter leakage from hats.
 for(let k=0;k<count;k++){
  const v=low[k];if(v<floor||v<.10*traces[3][k])continue;
  let prior=Infinity;for(let j=k-9;j<=k-4;j++)prior=Math.min(prior,j<0?0:low[j]);
  const rise=Math.max(0,v-prior),rel=rise/Math.max(v,floor);
  if(rel<.20||rise<floor*.7)continue;
  novelty[k]=rel*Math.min(1,rise/Math.max(floor,reference*.20));
 }
 const {flux,abs}=lowFlux(channels,sr,hop,count);
 const refFlux=quantile(flux,.95),gateFlux=Math.max(.018,refFlux*.35),score=new Float32Array(count);
 for(let k=0;k<count;k++){
  if(abs[k]<floor||low[k]<.08*traces[3][k])continue;
  score[k]=flux[k]>=gateFlux?flux[k]/Math.max(gateFlux,refFlux)+.30*novelty[k]:.5*novelty[k];
 }
 const events=[],strengths=[],strong=Math.max(.1,quantile(score,.98));let last=-Infinity;
 const radius=Math.round(.60/step),blockSize=Math.max(1,radius),blockPeaks=[];for(let i=0;i<count;i+=blockSize){let m=0;for(let j=i;j<Math.min(count,i+blockSize);j++)m=Math.max(m,score[j]);blockPeaks.push(m)}
 const thresholdAt=k=>{const b=Math.floor(k/blockSize);return Math.max(.5,.53*Math.max(blockPeaks[b-1]||0,blockPeaks[b]||0,blockPeaks[b+1]||0))};
 for(let k=0;k<count;k++){
  if(score[k]<thresholdAt(k)||k*step-last<.105||k*step>duration-.023)continue;
  let p=k;for(let j=k+1;j<Math.min(count,k+8);j++)if(score[j]>score[p])p=j;
  const time=Math.max(0,p*step);if(time>duration-.023)break;events.push(time);strengths.push(clamp(score[p]/strong,.35,1));last=time;k=p;
 }
 const peaks=traces.map(a=>Math.max(1e-5,quantile(a,.96)));
 // Normalize continuous bands independently; keep true silence zero and headroom.
 for(let j=0;j<4;j++)for(let k=0;k<count;k++){const x=traces[j][k];traces[j][k]=x<Math.max(1e-5,peaks[j]*.012)?0:clamp(Math.pow(x/peaks[j],.85)*.88)}
 return {step,duration,events:Float64Array.from(events),strengths:Float32Array.from(strengths),bands:traces};
}
export function samplePrecision(data,time,attack=.005,hold=.018,decay=.085){
 if(time<0)return {bands:{low:0,mid:0,high:0,energy:0,beat:0},index:-1,since:Infinity};
 const t=clamp(Number.isFinite(time)?time:0,0,data.duration),i=Math.min(data.bands[0].length-1,Math.floor(t/data.step)),j=Math.min(i+1,data.bands[0].length-1),f=clamp(t/data.step-i),out={low:0,mid:0,high:0,energy:0,beat:0};
 for(let k=0;k<4;k++)out[KEYS[k]]=data.bands[k][i]*(1-f)+data.bands[k][j]*f;
 const next=upperBound(data.events,t+1e-9),index=next-1,since=index<0?Infinity:Math.max(0,t-data.events[index]);
 if(index>=0){attack=clamp(attack,.001,.1);hold=clamp(hold,0,.1);decay=clamp(decay,.01,.5);const v=since<attack?since/attack:since<attack+hold?1:Math.exp(-(since-attack-hold)/decay);out.beat=v<.015?0:v*data.strengths[index]}
 return {bands:out,index,since};
}
export function eventClock(data,t){
 const i=upperBound(data.events,t+1e-9)-1;
 if(i<0)return {position:0,bpm:null};
 const intervals=[];for(let k=Math.max(1,i-5);k<=Math.min(data.events.length-1,i+5);k++){const d=data.events[k]-data.events[k-1];if(d>=.12&&d<=1.5)intervals.push(d)}
 const period=quantile(intervals,.5),consistent=intervals.filter(d=>Math.abs(d-period)<period*.10).length;
 const bpm=intervals.length>=4&&consistent/intervals.length>=.75?60/period:null;
 const next=data.events[i+1],fraction=Number.isFinite(next)&&next>data.events[i]?clamp((t-data.events[i])/(next-data.events[i])):period?clamp((t-data.events[i])/period):0;
 return {position:i+fraction,bpm};
}
