'use strict';
// Spectra: native offline music information retrieval, independent of the FX renderer.
// All time coordinates are decoded source PCM seconds. No DJ, sensitivity, or offset.
function createSpectraCore(rhythmFit){
 const VERSION='0.1.2',TYPE='beatrender-spectra';
 const LIMITS=Object.freeze({samples:120000000,duration:1800,channels:8,frames:90001,page:256});
 const EDGES=[20,40,60,90,130,180,250,350,500,700,1000,1400,2000,2800,4000,5600,8000,11200,16000,20000];
 const GROUPS=['sub','bass','lowMid','mid','highMid','high'];
 const SPANS=[[0,2],[2,5],[5,8],[8,12],[12,15],[15,19]];
 const NOTES=['C','C#','D','D#','E','F','F#','G','G#','A','A#','B'];
 const FIELDS=['start','end','rmsDbFS','peakDbFS','crestDb','energy','subDb','bassDb','lowMidDb','midDb','highMidDb','highDb','centroidHz','bandwidthHz','rolloff85Hz','flatness','fluxDb','lowFluxDb','midFluxDb','highFluxDb','stereoCorrelation','sideFraction',...EDGES.slice(0,-1).map((lo,i)=>'band_'+lo+'_'+EDGES[i+1]+'_dBFS'),...NOTES.map(n=>'chroma_'+n)];
 const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
 const round=(x,p=4)=>Number.isFinite(x)?Math.round(x*10**p)/10**p:null;
 const db=p=>10*Math.log10(Math.max(1e-12,p));
 const power=x=>x==null?0:10**(x/10);
 const sum=(xs)=>xs.reduce((a,b)=>a+b,0);
 const mean=xs=>xs.length?sum(xs)/xs.length:0;
 const quantile=(xs,q)=>{if(!xs.length)return 0;const a=Array.from(xs).sort((a,b)=>a-b);return a[Math.floor(clamp(q)*(a.length-1))]};
 const fail=m=>{throw Error('Spectra: '+m)};
 function finite(x,a,b,label){if(typeof x!=='number'||!Number.isFinite(x)||x<a||x>b)fail('invalid '+label);return x}
 function integer(x,a,b,label){finite(x,a,b,label);if(!Number.isInteger(x))fail('invalid '+label);return x}
 function lower(rows,t,key=0){let a=0,b=rows.length;while(a<b){const m=(a+b)>>1;if(rows[m][key]<t)a=m+1;else b=m}return a}
 function copyEvents(events,duration,label){
  if(events==null)return [];
  if(!Array.isArray(events)||events.length>30000)fail('invalid '+label+' events');
  return events.map((e,i)=>{
   if(!Array.isArray(e)||e.length!==2)fail('invalid '+label+' event');
   return [finite(e[0],0,duration+.001,label+' timestamp'),finite(e[1],0,1,label+' strength')];
  }).filter(e=>e[0]<duration).sort((a,b)=>a[0]-b[0]).map(e=>[round(e[0],6),round(e[1])]);
 }
 class FFT {
  constructor(n,sr){
   this.n=n;this.sr=sr;this.re=new Float64Array(n);this.im=new Float64Array(n);this.p=new Float64Array(n/2+1);
   this.rev=new Uint32Array(n);this.win=new Float64Array(n);this.cos=new Float64Array(n/2);this.sin=new Float64Array(n/2);
   let w2=0;for(let i=0;i<n;i++){let x=i,r=0;for(let k=n;k>1;k>>=1){r=(r<<1)|(x&1);x>>=1}this.rev[i]=r;const w=.5-.5*Math.cos(2*Math.PI*i/(n-1));this.win[i]=w;w2+=w*w}
   this.norm=1/(n*w2);
   for(let i=0;i<n/2;i++){const a=-2*Math.PI*i/n;this.cos[i]=Math.cos(a);this.sin[i]=Math.sin(a)}
   this.binBand=new Int16Array(n/2+1).fill(-1);this.support=Array(EDGES.length-1).fill(false);
   for(let k=1,b=0;k<this.p.length;k++){const f=k*sr/n;while(b<EDGES.length-2&&f>=EDGES[b+1])b++;if(f>=EDGES[0]&&f<EDGES.at(-1)){this.binBand[k]=b;this.support[b]=true}}
  }
  run(channels,center){
   const {n,re,im,p,rev,win,cos,sin}=this,base=center-(n>>1);
   p.fill(0);
   // Two real channels packed into one complex FFT. Conjugate partners
   // recover summed channel power exactly; no L/R cancellation.
   for(let c=0;c<channels.length;c+=2){
    const l=channels[c],r=channels[c+1];
    if(r){for(let i=0;i<n;i++){const j=rev[i],k=base+i,w=win[i],inside=k>=0&&k<l.length;re[j]=(inside?l[k]:0)*w;im[j]=(inside?r[k]:0)*w}}
    else{for(let i=0;i<n;i++){const j=rev[i],k=base+i;re[j]=(k>=0&&k<l.length?l[k]:0)*win[i];im[j]=0}}
    for(let len=2;len<=n;len<<=1){const half=len>>1,step=n/len;for(let k=0;k<n;k+=len)for(let j=0;j<half;j++){
     const a=k+j,b=a+half,w=j*step,x=cos[w]*re[b]-sin[w]*im[b],y=cos[w]*im[b]+sin[w]*re[b];re[b]=re[a]-x;im[b]=im[a]-y;re[a]+=x;im[a]+=y;
    }}
    if(r){for(let i=1;i<p.length;i++){const j=n-i;p[i]+=.5*(re[i]*re[i]+im[i]*im[i]+re[j]*re[j]+im[j]*im[j])}}
    else{for(let i=1;i<p.length;i++)p[i]+=re[i]*re[i]+im[i]*im[i]}
   }
   const norm=this.norm/channels.length;for(let i=1;i<p.length;i++)p[i]*=norm*(i===p.length-1?1:2);
   return p;
  }
  bands(){
   const out=new Float64Array(EDGES.length-1);for(let k=1;k<this.p.length;k++){const b=this.binBand[k];if(b>=0)out[b]+=this.p[k]}
   return Array.from(out,(p,i)=>this.support[i]?p:null);
  }
  shape(){
   let s=0,m1=0,m2=0,logs=0,n=0;
   for(let k=1;k<this.p.length;k++){if(this.binBand[k]<0)continue;const p=this.p[k],hz=k*this.sr/this.n;s+=p;m1+=p*hz;m2+=p*hz*hz;logs+=Math.log(Math.max(1e-24,p));n++}
   if(s<1e-12||!n)return [null,null,null,null];
   const center=m1/s;let accum=0,roll=null;for(let k=1;k<this.p.length;k++){if(this.binBand[k]<0)continue;accum+=this.p[k];if(accum>=s*.85){roll=k*this.sr/this.n;break}}
   return [center,Math.sqrt(Math.max(0,m2/s-center*center)),roll,clamp(Math.exp(logs/n)/(s/n))];
  }
  chroma(){
   // Peak-based pitch-class evidence, not a polyphonic pitch/chord transcription.
   const out=new Float64Array(12),p=this.p,step=this.sr/this.n;let maximum=0;
   const lo=Math.max(2,Math.ceil(80/step)),hi=Math.min(p.length-2,Math.floor(Math.min(5000,this.sr*.39)/step));
   for(let k=lo;k<=hi;k++)maximum=Math.max(maximum,p[k]);
   if(maximum<1e-11)return Array(12).fill(0);
   for(let k=lo;k<=hi;k++){const y=p[k];if(y<maximum*.005||y<=p[k-1]||y<p[k+1])continue;
    const a=Math.log(Math.max(1e-24,p[k-1])),b=Math.log(y),c=Math.log(Math.max(1e-24,p[k+1])),d=a-2*b+c;
    const delta=Math.abs(d)>1e-10?clamp(.5*(a-c)/d,-.5,.5):0,hz=(k+delta)*step,note=69+12*Math.log2(hz/440),near=Math.round(note);
    if(Math.abs(note-near)>.45)continue;out[((near%12)+12)%12]+=Math.sqrt(y)*(1-Math.abs(note-near));
   }
   const total=sum(Array.from(out));return total?Array.from(out,v=>v/total):Array(12).fill(0);
  }
 }
 function decimate(channels,factor){
  if(factor===1)return channels;
  // Offline centered Blackman-windowed sinc: preserve sample-time origin,
  // suppress aliases before the long FFT. Pitch classes use <=39% of new sr.
  // Kernel cutoff 0.42*new sample rate; scale taps with decimation ratio.
  const half=8*factor,n=2*half+1,cutoff=.42/factor,kernel=new Float64Array(n);let weight=0;
  for(let j=-half;j<=half;j++){const sinc=j===0?2*cutoff:Math.sin(2*Math.PI*cutoff*j)/(Math.PI*j),w=.42+.5*Math.cos(Math.PI*j/half)+.08*Math.cos(2*Math.PI*j/half);kernel[j+half]=sinc*w;weight+=sinc*w}
  for(let i=0;i<n;i++)kernel[i]/=weight;
  return channels.map(c=>{
   const out=new Float32Array(Math.ceil(c.length/factor));
   for(let i=0;i<out.length;i++){const center=i*factor,a=center-half;let v=0;
    if(a>=0&&a+n<=c.length){for(let j=0;j<n;j++)v+=c[a+j]*kernel[j]}
    else{const lo=Math.max(0,-a),hi=Math.min(n,c.length-a);for(let j=lo;j<hi;j++)v+=c[a+j]*kernel[j]}
    out[i]=v;
   }return out;
  });
 }
 function pcmFrame(channels,a,b){
  let s=0,peak=0,clip=0,l2=0,r2=0,lr=0;const stereo=channels.length===2;
  for(let j=0;j<channels.length;j++){const c=channels[j];for(let i=a;i<b;i++){const v=c[i];if(!Number.isFinite(v))fail('nonfinite PCM');s+=v*v;const av=Math.abs(v);if(av>peak)peak=av;if(av>=1)clip++}}
  if(stereo)for(let i=a;i<b;i++){const l=channels[0][i],r=channels[1][i];l2+=l*l;r2+=r*r;lr+=l*r}
  const rms=s/((b-a)*channels.length),den=l2+r2;
  return {s,peak,clip,rms,correlation:stereo&&l2*r2>1e-20?clamp(lr/Math.sqrt(l2*r2),-1,1):null,side:stereo&&den>1e-12?clamp((den-2*lr)/(2*den)):null};
 }
 function groupPowers(bands){return SPANS.map(([lo,hi])=>{let s=0,n=0;for(let i=lo;i<hi;i++)if(bands[i]!=null){s+=bands[i];n++}return n?s:null})}
 function onsetPeaks(rows,col,kind,step){
  // Adaptive local threshold on positive log-band spectral flux; no fabricated beat grid.
  const values=rows.map(r=>r[col]),positive=values.filter(v=>v>0),p90=quantile(positive,.9),p50=quantile(positive,.5);
  const minimum=Math.max(.65,p50*.65,p90*.12),events=[];let last=-Infinity;
  for(let i=1;i<values.length-1;i++){
   const v=values[i];if(v<minimum||v<values[i-1]||v<=values[i+1])continue;
   // Centered FFTs can see an onset before the nonoverlapping PCM block.
   let activity=0,anchor=i,bestRise=3;const end=Math.min(values.length-1,i+Math.max(1,Math.ceil(.04/step)));
   for(let j=Math.max(1,i-1);j<=end;j++){activity=Math.max(activity,rows[j][5]);const rise=rows[j][2]-rows[j-1][2];if(rows[j][5]>=.1&&rise>bestRise){bestRise=rise;anchor=j}}
   if(activity<.10)continue;const t=rows[anchor][0];
   const r=Math.max(2,Math.round(.3/step)),local=[];for(let j=Math.max(0,i-r);j<=Math.min(values.length-1,i+r);j++)if(j!==i)local.push(values[j]);
   const med=quantile(local,.5),mad=quantile(local.map(x=>Math.abs(x-med)),.5);
   if(v<med+Math.max(.35,2.5*mad)||t-last<.075)continue;
   events.push([round(t,6),round(clamp(v/Math.max(1,p90))),kind]);last=t;
  }
  return events;
 }
 const WINDOW_FIELDS=['start','end','rmsDbFS','peakDbFS','energy','subDb','bassDb','lowMidDb','midDb','highMidDb','highDb','centroidHz','fluxDb','attacks','dominantBand',...GROUPS.map(k=>k+'RelativeActivity'),'relativeDominance'];
 function aggregate(rows,start,end,attacks=[]){
  let i=Math.max(0,lower(rows,start)-1),w=0,rms=0,peak=-120,energy=0,cent=0,centW=0,flux=0;const gp=Array(6).fill(0),supported=Array(6).fill(false),chroma=Array(12).fill(0);
  for(;i<rows.length&&rows[i][0]<end;i++){const r=rows[i],dt=Math.max(0,Math.min(end,r[1])-Math.max(start,r[0]));if(!dt)continue;w+=dt;rms+=power(r[2])*dt;peak=Math.max(peak,r[3]);energy+=r[5]*dt;flux+=r[16]*dt;
   for(let k=0;k<6;k++)if(r[6+k]!=null){gp[k]+=power(r[6+k])*dt;supported[k]=true}
   if(r[12]!=null){const p=power(r[2])*dt;cent+=r[12]*p;centW+=p}
   for(let k=0;k<12;k++)chroma[k]+=(r[22+EDGES.length-1+k]??0)*dt;
  }
  const total=sum(gp),fractions=gp.map(v=>total>1e-12?v/total:0),dominant=total>1e-12?GROUPS[fractions.indexOf(Math.max(...fractions))]:null;
  const count=lower(attacks,end)-lower(attacks,start),d=Math.max(1e-9,w),ct=sum(chroma);
  return {row:[round(start,6),round(end,6),round(db(rms/d),3),round(peak,3),round(energy/d),...gp.map((v,k)=>supported[k]?round(db(v/d),3):null),centW?round(cent/centW,1):null,round(flux/d),count,dominant],shares:fractions,chroma:chroma.map(v=>ct?v/ct:0)};
 }
 function activities(row,refs){
  const values=refs.map((ref,i)=>ref==null||ref<-110||row[5+i]==null?0:round(clamp((row[5+i]-(ref-42))/42)));
  const ranked=values.map((v,i)=>[v,i]).sort((a,b)=>b[0]-a[0]||a[1]-b[1]);
  return {values,dominant:ranked[0][0]<.12?'quiet':ranked[0][0]-ranked[1][0]<.12?'balanced':GROUPS[ranked[0][1]]};
 }
 function windowRow(map,start,end){
  const row=aggregate(map.frames.rows,start,end,map.events.preferredAttacks).row,a=activities(row,map.summary.bandReferenceP95DbFS);return [...row,...a.values,a.dominant];
 }
 function windows(map,step){
  const out=[];for(let t=0;t<map.source.duration-1e-8;t+=step)out.push(windowRow(map,t,Math.min(map.source.duration,t+step)));return out;
 }
 function tempo(attacks,duration){
  const rows=[];for(let start=0;start<duration;start+=8){const end=Math.min(duration,start+8),lo=Math.max(0,start-2),hi=Math.min(duration,end+2),local=attacks.slice(lower(attacks,lo),lower(attacks,hi)).map(e=>({t:e[0],strength:e[1]}));
   // Existing robust phase/coverage fit on measured attacks; can abstain.
   const fit=typeof rhythmFit==='function'?rhythmFit(local,lo,hi):null;
   rows.push({start:round(start,6),end:round(end,6),bpm:fit?round(60/fit.period,2):null,phaseSeconds:fit?round(fit.phase,6):null,support:fit?fit.rows.length:0,coverage:fit?round(fit.coverage):null,precision:fit?round(fit.precision):null,score:fit?round(fit.score):null});
  }
  const good=rows.filter(x=>x.bpm!=null);return {bpm:good.length?round(quantile(good.map(x=>x.bpm),.5),2):null,lockedWindows:good.length,totalWindows:rows.length,windows:rows,note:'Tempo from observed attack periodicity; scores are support metrics, not probabilities. Half/double-tempo ambiguity remains. No downbeat or meter asserted.'};
 }
 function structure(map){
  const duration=map.source.duration,rows=map.frames.rows,attacks=map.events.preferredAttacks,step=.25,blocks=[];
  for(let t=0;t<duration-1e-8;t+=step)blocks.push(aggregate(rows,t,Math.min(duration,t+step),attacks));
  const p95=map.summary.rmsP95DbFS,features=blocks.map(b=>{
   const r=b.row,share=b.shares;return [r[4],...share,clamp(Math.log2(Math.max(20,r[11]??20)/20)/10),clamp(r[12]/12),clamp(r[13]/Math.max(.025,r[1]-r[0])/8),...b.chroma.map(x=>x*.5)];
  });
  const dims=features[0]?.length??0,prefix=Array.from({length:dims},()=>new Float64Array(blocks.length+1));
  for(let i=0;i<features.length;i++)for(let k=0;k<dims;k++)prefix[k][i+1]=prefix[k][i]+features[i][k];
  const W=6,proposals=[],novelty=[];
  for(let i=W;i+W<=blocks.length;i++){
   const t=i*step,left=aggregate(rows,t-W*step,t,attacks),right=aggregate(rows,t,t+W*step,attacks),a=left.row,b=right.row;
   let change=0;for(let k=0;k<dims;k++){const diff=(prefix[k][i+W]-2*prefix[k][i]+prefix[k][i-W])/W;change+=Math.abs(diff)*(k===0?2:1)}
   change/=Math.max(1,dims);novelty.push(change);
   const delta=b[2]-a[2],lowBefore=db(power(a[5])+power(a[6])),lowAfter=db(power(b[5])+power(b[6])),lowDelta=lowAfter-lowBefore,densityBefore=a[13]/(W*step),densityAfter=b[13]/(W*step),lowShareDelta=(right.shares[0]+right.shares[1])-(left.shares[0]+left.shares[1]);
   let kind='section_change_candidate',score=clamp(change*5);
   if(delta>=6&&b[2]>=p95-12&&(lowDelta>=6||lowShareDelta>=.10)&&b[2]>-70){kind='drop_candidate';score=clamp(.35+delta/36+Math.max(0,lowDelta)/80+Math.max(0,densityAfter-densityBefore)/20)}
   else if(delta<=-6&&a[2]>=p95-12&&a[2]>-70){kind='break_candidate';score=clamp(.35-delta/36+Math.max(0,densityBefore-densityAfter)/20)}
   proposals.push({i,t,kind,score,change,delta,lowDelta,densityBefore,densityAfter,lowShareDelta});
  }
  const med=quantile(novelty,.5),mad=quantile(novelty.map(v=>Math.abs(v-med)),.5),threshold=Math.max(.025,med+2.7*mad,quantile(novelty,.8)*.9);
  const ranked=proposals.filter(p=>p.kind!=='section_change_candidate'||p.change>=threshold).sort((a,b)=>b.score-a.score||b.change-a.change||a.t-b.t);
  const chosen=[];for(const p of ranked){if(p.t<1||duration-p.t<1||chosen.some(x=>Math.abs(x.t-p.t)<2.5))continue;chosen.push(p);if(chosen.length>=Math.min(256,Math.ceil(duration/2.5)))break}
  chosen.sort((a,b)=>a.t-b.t);
  const candidates=chosen.map(p=>{
   let anchor=null,dist=.35;for(let j=lower(attacks,p.t-.35);j<attacks.length&&attacks[j][0]<=p.t+.35;j++){const d=Math.abs(attacks[j][0]-p.t);if(d<dist){anchor=attacks[j][0];dist=d}}
   return {type:p.kind,time:round(p.t,6),nearbyAttackSeconds:anchor,score:round(p.score),evidence:{rmsChangeDb:round(p.delta,3),lowChangeDb:round(p.lowDelta,3),lowShareChange:round(p.lowShareDelta),attacksPerSecondBefore:round(p.densityBefore),attacksPerSecondAfter:round(p.densityAfter),novelty:round(p.change)}};
  });
  // Independent gradual build proposals (4 s ramps), never semantic genre/drop claims.
  const builds=[];for(let i=16;i<blocks.length;i+=4){
   const a=blocks[i-16].row,b=blocks[i].row,delta=b[2]-a[2];if(delta<5||b[2]<p95-12||a[2]<Math.max(-80,p95-40))continue;
   let rises=0,positive=0,maxJump=0,sx=0,sy=0,sxx=0,syy=0,sxy=0;
   for(let j=0;j<=16;j++){const y=blocks[i-16+j].row[2];sx+=j;sy+=y;sxx+=j*j;syy+=y*y;sxy+=j*y;
    if(j){const d=y-blocks[i-17+j].row[2];if(d>=-.5)rises++;if(d>.15)positive++;maxJump=Math.max(maxJump,d)}}
   const den=(17*sxx-sx*sx)*(17*syy-sy*sy),corr=den>0?(17*sxy-sx*sy)/Math.sqrt(den):0;
   if(rises<11||positive<6||corr<.8||maxJump>delta*.45)continue;const end=i*step;
   if(builds.some(x=>Math.abs(x.end-end)<4))continue;
   builds.push({type:'build_candidate',start:round(end-4,6),end:round(end,6),score:round(clamp(delta/20*.5+corr*.5)),evidence:{rmsRiseDb:round(delta,3),nonDecreasingFraction:round(rises/16),increasingFraction:round(positive/16),linearTrendCorrelation:round(corr),largestStepFraction:round(maxJump/delta)}});
  }
  const cuts=[0,...candidates.map(x=>x.time),duration],sections=[];
  for(let i=0;i<cuts.length-1;i++){
   const a=cuts[i],b=cuts[i+1],v=aggregate(rows,a,b,attacks),r=v.row,kind=r[2]<Math.max(-80,p95-35)?'quiet':r[2]>=p95-6?'high_energy':r[2]<p95-18?'low_energy':'moderate_energy';
   const activity=activities(r,map.summary.bandReferenceP95DbFS);sections.push({relativeBandActivity:activity.values,relativeDominance:activity.dominant,id:'S'+String(i+1).padStart(3,'0'),start:round(a,6),end:round(b,6),activity:kind,rmsDbFS:r[2],peakDbFS:r[3],energy:r[4],dominantBand:r[14],bandPowerShares:v.shares.map(x=>round(x)),pitchClassProfile:v.chroma.map(x=>round(x)),centroidHz:r[11],meanFluxDb:r[12],attacks:r[13],boundary:i?candidates[i-1].type:'start'});
  }
  const similarity=[];for(let i=0;i<sections.length;i++){
   let best=null;const a=sections[i];if(a.activity==='quiet'||a.end-a.start<2)continue;
   for(let j=0;j<i-1;j++){const b=sections[j];if(b.activity==='quiet'||Math.min(a.end-a.start,b.end-b.start)/Math.max(a.end-a.start,b.end-b.start)<.45)continue;
    const spectral=1-.5*sum(a.bandPowerShares.map((v,k)=>Math.abs(v-b.bandPowerShares[k]))),tonal=1-.5*sum(a.pitchClassProfile.map((v,k)=>Math.abs(v-b.pitchClassProfile[k]))),energy=1-clamp(Math.abs(a.rmsDbFS-b.rmsDbFS)/24),score=.5*spectral+.25*tonal+.25*energy;
    if(score>.86&&(!best||score>best.score))best={a:a.id,b:b.id,score,method:'section mean spectral/tonal/energy similarity; not proof of repetition'};
   }if(best)similarity.push({...best,score:round(best.score)});
  }
  return {sections,candidates:[...candidates,...builds].sort((a,b)=>(a.time??a.start)-(b.time??b.start)),similarity};
 }
 function analyze(input,progress=()=>{}){
  const startTime=Date.now(),channels=input?.channels,sr=integer(input?.sampleRate,8000,192000,'sample rate');
  if(!Array.isArray(channels)||channels.length<1||channels.length>LIMITS.channels||channels.some(c=>!(c instanceof Float32Array)||!c.length||c.length!==channels[0].length))fail('PCM channels');
  const length=channels[0].length,duration=length/sr;
  if(length*channels.length>LIMITS.samples||duration>LIMITS.duration)fail('PCM exceeds bounded analysis size');
  const hop=Math.max(1,Math.round(sr*.02)),step=hop/sr,count=Math.ceil(length/hop);
  if(count>LIMITS.frames)fail('frame limit');
  const shortN=2**Math.round(Math.log2(sr*.046)),longSourceN=Math.min(32768,shortN*4),longEvery=5;
  let factor=1;while(sr/(factor*2)>=10000&&factor<16)factor*=2;
  const longN=longSourceN/factor,longSr=sr/factor,short=new FFT(shortN,sr),long=new FFT(longN,longSr);
  progress({phase:'resampling',fraction:0});const longChannels=decimate(channels,factor);
  const rows=[];let low=null,chroma=null,total=0,peak=0,clip=0;
  progress({phase:'spectral',fraction:.04});
  for(let i=0;i<count;i++){
   const a=i*hop,b=Math.min(length,a+hop),center=Math.floor((a+b)/2),pcm=pcmFrame(channels,a,b);
   total+=pcm.s;peak=Math.max(peak,pcm.peak);clip+=pcm.clip;
   short.run(channels,center);const band=short.bands(),shape=short.shape();
   if(i%longEvery===0){long.run(longChannels,Math.round(center/factor));low=long.bands();chroma=long.chroma()}
   for(let k=0;k<5;k++)band[k]=low[k];
   const groups=groupPowers(band),rms=db(pcm.rms),peakDb=db(pcm.peak**2);
   rows.push([round(a/sr,6),round(b/sr,6),round(rms,5),round(peakDb,5),round(Math.max(0,peakDb-rms),4),0,...groups.map(v=>v==null?null:round(db(v),5)),...shape.map((v,k)=>v==null?null:round(v,k===3?6:3)),0,0,0,0,round(pcm.correlation),round(pcm.side),...band.map(v=>v==null?null:round(db(v),5)),...chroma.map(v=>round(v,5))]);
   // Throttled progress messages, no DOM work per frame.
   if(i%Math.max(1,Math.floor(count/100))===0)progress({phase:'spectral',fraction:.04+.78*i/count});
  }
  progress({phase:'events',fraction:.83});
  const rmsValues=rows.map(r=>r[2]),p95=quantile(rmsValues,.95),p50=quantile(rmsValues,.5),p10=quantile(rmsValues,.1),floor=Math.max(-120,p95-75);
  for(let i=0;i<rows.length;i++){
   const r=rows[i];r[5]=p95<-110?0:round(clamp((r[2]-(p95-48))/48));
   if(!i)continue;const old=rows[i-1],sums=[0,0,0],counts=[0,0,0];
   for(let k=0;k<EDGES.length-1;k++){const a=old[22+k],b=r[22+k];if(a==null||b==null)continue;const g=k<5?0:k<12?1:2;sums[g]+=Math.max(0,Math.max(floor,b)-Math.max(floor,a));counts[g]++}
   const per=sums.map((v,k)=>v/Math.max(1,counts[k]));r[16]=round(sum(sums)/Math.max(1,sum(counts)));for(let k=0;k<3;k++)r[17+k]=round(per[k]);
  }
  const bandReferenceP95DbFS=GROUPS.map((_,k)=>{const a=rows.map(r=>r[6+k]).filter(v=>v!=null);return a.length?round(quantile(a,.95),3):null});
  const spectral=[...onsetPeaks(rows,16,'broad',step),...onsetPeaks(rows,17,'low',step),...onsetPeaks(rows,18,'mid',step),...onsetPeaks(rows,19,'high',step)].sort((a,b)=>a[0]-b[0]||a[2].localeCompare(b[2]));
  const classic=copyEvents(input.classicEvents,duration,'Classic'),prism=copyEvents(input.prismEvents,duration,'PRISM'),preferred=prism.length?prism:classic.length?classic:spectral.filter(e=>e[2]==='broad').map(e=>e.slice(0,2));
  const map={type:TYPE,schemaVersion:1,analysisVersion:VERSION,source:{duration:round(duration,6),sampleRate:sr,channels:channels.length,samplesPerChannel:length},resolution:{pcmHopSamples:hop,frameSeconds:step,shortFFT:shortN,longFFT:longN,longSampleRate:longSr,longDecimation:factor,longSourceEquivalentFFT:longSourceN,longChromaMaxHz:Math.min(5000,longSr*.39),longEveryFrames:longEvery,longUpdateSeconds:longEvery*step,bandEdgesHz:EDGES,frequencyBandSupport:short.support.map((v,i)=>i<5?long.support[i]:v),pitchClasses:NOTES},summary:{rmsDbFS:round(db(total/(length*channels.length)),3),samplePeakDbFS:round(db(peak**2),3),samplesAtOrAboveFullScale:clip,rmsP10DbFS:round(p10,3),rmsP50DbFS:round(p50,3),rmsP95DbFS:round(p95,3),rmsSpreadP95P10Db:round(p95-p10,3),bandReferenceP95DbFS,bandGroups:GROUPS,preferredAttackSource:prism.length?'PRISM low-frequency detector':classic.length?'Classic low-frequency detector':'Spectra broad flux'},frames:{columns:FIELDS,rows},events:{spectral,classic,prism,preferredAttacks:preferred},tempo:tempo(preferred,duration),limitations:[
   'PCM sample RMS/peak, not LUFS or oversampled true peak. Counts at full scale are not proof of clipping.',
   '20 ms PCM blocks; short centered FFT and anti-aliased, centered decimated long FFT every fifth block. Long low bands and chroma held until next update. FFT band powers are approximate and limited by Nyquist. Stereo FFT uses exact two-real-channel packing.',
   'Pitch-class evidence from spectral peaks; no verified key, chords, lyrics, vocals or separated instruments.',
   'Attacks are detector events, not verified beats/downbeats. Candidate drops, breaks, builds and section changes are heuristic interpretations, not confirmed semantic labels.',
   'Physical dominantBand uses band-power share. Relative activity uses each band’s track P95 reference over a 42 dB range; relativeDominance is separate and can be balanced/quiet. Scores describe evidence, not calibrated probabilities. No original audio is exported.'
  ]};
  progress({phase:'structure',fraction:.91});Object.assign(map,structure(map));
  const global=aggregate(rows,0,duration,preferred);map.summary.bandPowerShares=global.shares.map(x=>round(x));map.summary.pitchClassProfile=global.chroma.map(x=>round(x));map.summary.meanCentroidHz=global.row[11];
  const broad=spectral.filter(e=>e[2]==='broad').map(e=>e.slice(0,2));
  map.tempo.detectorComparison=[['Classic',classic],['PRISM',prism],['Spectra broad flux',broad]].map(([source,events])=>{
   const t=events===preferred?map.tempo:events.length?tempo(events,duration):null;return {source,events:events.length,bpm:t?.bpm??null,lockedWindows:t?.lockedWindows??0,totalWindows:t?.totalWindows??0};
  });
  const primary=map.tempo.bpm;map.tempo.agreement=primary==null?'unresolved':map.tempo.detectorComparison.filter(x=>x.bpm!=null).length<2?'single_detector':map.tempo.detectorComparison.filter(x=>x.bpm!=null).every(x=>Math.abs(x.bpm-primary)/primary<=.03)?'consistent':'disagreement_or_half_double';
  map.summary.frameCount=rows.length;map.summary.spectralEventCount=spectral.length;map.summary.attackCount=preferred.length;map.summary.analysisWallMs=Date.now()-startTime;
  progress({phase:'ready',fraction:1});return map;
 }
 function compact(map){
  const step=Math.max(2,Math.ceil(map.source.duration/120)),all=map.events.preferredAttacks,limit=240;
  // Strongest measured attack per equal time bucket; keeps whole-song coverage.
  let major=all;if(all.length>limit){major=[];const width=map.source.duration/limit;for(let i=0;i<limit;i++){let best=null;for(let j=lower(all,i*width);j<all.length&&all[j][0]<(i+1)*width;j++)if(!best||all[j][1]>best[1])best=all[j];if(best)major.push(best)}}
  return {type:map.type,schemaVersion:map.schemaVersion,analysisVersion:map.analysisVersion,detail:'director',analysisId:map.analysisId??null,source:map.source,resolution:map.resolution,summary:map.summary,tempo:map.tempo,sections:map.sections,candidates:map.candidates,similarity:map.similarity,windows:{columns:WINDOW_FIELDS,rows:windows(map,step)},attackFields:['time','strength'],majorAttacks:major,majorAttacksSelection:all.length>limit?'strongest per equal time bucket':'all preferred attacks',limitations:map.limitations};
 }
 function page(map,args={}){
  if(!map)fail('Extract first');const view=args.view??'summary';
  if(!['summary','windows','frames','sections','candidates','tempo','events','similarity'].includes(view))fail('invalid view');
  const duration=map.source.duration,start=finite(args.start??0,0,duration,'start'),end=finite(args.end??duration,start,duration,'end'),limit=integer(args.limit??100,1,LIMITS.page,'limit'),cursor=integer(args.cursor??0,0,10000000,'cursor'),stride=integer(args.stride??1,1,100,'stride');
  if(end<=start)fail('empty range');
  const common={type:TYPE,schemaVersion:1,analysisId:map.analysisId??null,source:map.source,view,range:[start,end]};
  if(view==='summary')return {...common,summary:map.summary,resolution:map.resolution,tempo:{...map.tempo,windows:undefined},counts:{sections:map.sections.length,candidates:map.candidates.length,frames:map.frames.rows.length,events:map.summary.attackCount},limitations:map.limitations};
  let rows,columns=null;
  if(view==='frames'||view==='windows'){
   const source=map.frames.rows,a=lower(source,start),b=lower(source,end),step=view==='windows'?finite(args.windowSeconds??2,.1,60,'windowSeconds'):null;
   const total=view==='frames'?Math.ceil((b-a)/stride):Math.ceil((end-start)/step-1e-9);
   if(cursor>total)fail('cursor outside selected view');rows=[];
   for(let j=cursor;j<Math.min(total,cursor+limit);j++){
    if(view==='frames')rows.push(source[a+j*stride]);
    else{const t=start+j*step;rows.push(windowRow(map,t,Math.min(end,t+step)))}
   }
   return {...common,columns:view==='frames'?map.frames.columns:WINDOW_FIELDS,total,cursor,nextCursor:cursor+limit<total?cursor+limit:null,rows};
  }
  else if(view==='events'){const kind=args.eventSource??'preferredAttacks';if(!['preferredAttacks','spectral','classic','prism'].includes(kind))fail('invalid event source');const a=map.events[kind];rows=a.slice(lower(a,start),lower(a,end));if(args.eventKind!=null){if(kind!=='spectral'||!['broad','low','mid','high'].includes(args.eventKind))fail('eventKind requires spectral eventSource');rows=rows.filter(e=>e[2]===args.eventKind)}columns=kind==='spectral'?['time','strength','kind']:['time','strength'];common.eventSource=kind}
  else if(view==='sections')rows=map.sections.filter(r=>r.end>start&&r.start<end);
  else if(view==='candidates')rows=map.candidates.filter(r=>(r.end??r.time)>=start&&(r.start??r.time)<end);
  else if(view==='tempo')rows=map.tempo.windows.filter(r=>r.end>start&&r.start<end);
  else {const ids=new Set(map.sections.filter(r=>r.end>start&&r.start<end).map(r=>r.id));rows=map.similarity.filter(r=>ids.has(r.a)||ids.has(r.b))}
  if(cursor>rows.length)fail('cursor outside selected view');return {...common,columns,total:rows.length,cursor,nextCursor:cursor+limit<rows.length?cursor+limit:null,rows:rows.slice(cursor,cursor+limit)};
 }
 return {analyze,compact,page,limits:LIMITS,fields:FIELDS,version:VERSION};
}
const SpectraCore=createSpectraCore(typeof module!=='undefined'?require('./rhythm').rhythmFit:rhythmFit);
if(typeof module!=='undefined')module.exports={SpectraCore,createSpectraCore};
