'use strict';
// Display only. The offline reactive motor and audio graph remain unchanged.
let spectrumData=null,spectrumClock=-Infinity,inspectedKey=null,previousSelection=null;
const SPECTRUM_GUIDES=[[20,60,'SUB'],[60,200,'BASS'],[200,500,'LOW MID'],[500,2000,'MID'],[2000,6000,'HIGH MID'],[6000,20000,'HIGH']];
// Match offline.js, including approximate passbands of its time-domain filters.
const TRIGGER_BANDS={sub:{lo:20,hi:65,label:'Sub-bass · approx. 20–65 Hz'},bass:{lo:35,hi:180,label:'Bass · 35–180 Hz'},mid:{lo:180,hi:1800,label:'Mid · 180–1,800 Hz'},high:{lo:1800,hi:8500,label:'High · 1,800–8,500 Hz'},beat:{lo:20,hi:180,label:'Kick · low-frequency attacks (approx. ≤180 Hz)'}};
function frequencyBins(data,sampleRate,fftSize,count=64){const result=[];for(let i=0;i<count;i++){const f0=20*Math.pow(1000,i/count),f1=20*Math.pow(1000,(i+1)/count);const lo=Math.max(1,Math.min(data.length-1,Math.floor(f0*fftSize/sampleRate))),hi=Math.min(data.length,Math.max(lo+1,Math.ceil(f1*fftSize/sampleRate)));let peak=-90;for(let k=lo;k<hi;k++)if(Number.isFinite(data[k]))peak=Math.max(peak,data[k]);result.push(Math.max(-90,Math.min(0,peak)))}return result}
function spectrumPoints(data,sampleRate,fftSize,count=240){
 const result=[];const step=sampleRate/fftSize,nyquist=(data.length-1)*step;
 for(let i=0;i<count;i++){
  const hz=20*Math.pow(1000,i/(count-1));if(hz>nyquist)break;
  // Interpolate at low frequencies; keep narrow spectral peaks when compressing bins higher up.
  const bin=hz/step,lo=Math.max(0,Math.floor(bin)),hi=Math.min(data.length-1,lo+1),clamp=v=>Number.isFinite(v)?Math.max(-90,Math.min(0,v)):-90;
  let db=clamp(data[lo])+(clamp(data[hi])-clamp(data[lo]))*(bin-lo);
  const ratio=Math.pow(1000,.5/(count-1)),a=Math.ceil(hz/ratio/step),b=Math.floor(hz*ratio/step);
  for(let k=Math.max(1,a);k<=Math.min(b,data.length-1);k++)db=Math.max(db,clamp(data[k]));
  result.push({hz,db});
 }return result;
}
// Two time/frequency resolutions, independent channel measurements. The
// display never feeds the calibrated offline triggers or the audible mix.
function createSpectrumBank(ctx,input){
 const splitter=ctx.createChannelSplitter(2);input.connect(splitter);
 const makeBand=(size,smoothing)=>Array.from({length:2},(_,i)=>{const a=ctx.createAnalyser();a.fftSize=size;a.smoothingTimeConstant=smoothing;splitter.connect(a,i,0);return {a,data:new Float32Array(a.frequencyBinCount)}});
 return {splitter,low:makeBand(16384,.12),fast:makeBand(4096,.10),sampleRate:ctx.sampleRate};
}
function strongestChannels(left,right){
 if(left.length!==right.length)throw Error('Spectrum channel mismatch');
 const out=new Float32Array(left.length);for(let i=0;i<out.length;i++){const a=Number.isFinite(left[i])?left[i]:-Infinity,b=Number.isFinite(right[i])?right[i]:-Infinity;out[i]=Math.max(a,b)}return out;
}
function multiresPoints(low,fast,sr,lowSize=16384,fastSize=4096,count=480){
 const a=spectrumPoints(low,sr,lowSize,count),b=spectrumPoints(fast,sr,fastSize,count),out=[];
 for(let i=0;i<Math.min(a.length,b.length);i++){const {hz,db}=a[i],t=Math.max(0,Math.min(1,Math.log(hz/180)/Math.log(320/180)));const power=(1-t)*Math.pow(10,db/10)+t*Math.pow(10,b[i].db/10);out.push({hz,db:Math.max(-90,Math.min(0,10*Math.log10(power)))})}return out;
}
function readSpectrumBank(bank){
 const read=group=>{for(const {a,data} of group)a.getFloatFrequencyData(data);return strongestChannels(group[0].data,group[1].data)};
 return multiresPoints(read(bank.low),read(bank.fast),bank.sampleRate);
}
// Peak trace is time-based, not frame-rate based; reset on pause/seek.
let peakTrace=[],peakClock=0;
function heldSpectrum(points,previous,seconds){
 const dt=Math.max(0,Math.min(1,seconds));return points.map((p,i)=>{const old=previous[i];if(!old||old.hz!==p.hz||p.db>=old.db)return {hz:p.hz,db:p.db,hold:.28};const hold=Math.max(0,old.hold-dt),fall=Math.max(0,dt-old.hold)*45;return {hz:p.hz,db:Math.max(p.db,old.db-fall),hold}});
}
function resetSpectrumPeaks(){peakTrace=[];peakClock=0;}
const PRISM_TRIGGER_BANDS={bass:{lo:28,hi:200,label:'PRISM Low · approx. 28–200 Hz'},mid:{lo:200,hi:2000,label:'PRISM Mid · approx. 200–2,000 Hz'},high:{lo:2000,hi:12000,label:'PRISM High · approx. 2–12 kHz'},beat:{lo:25,hi:350,label:'PRISM measured attacks · low spectral flux + envelope'}};
function triggerInfo(name,settings,energy={},visualizerHidden=false,beatMode='transient',driver='classic'){
 if(!settings)return {text:'Select an effect to inspect its audio trigger',range:null};
 if(visualizerHidden||!settings.on||!(settings.value>0))return {text:name+' · Off',range:null};
 if(settings.mode==='constant')return {text:name+' · Constant (no audio trigger)',range:null};
 const prism=driver==='prism'||(driver==='hybrid'&&settings.band==='beat'),table=prism?PRISM_TRIGGER_BANDS:TRIGGER_BANDS;
 const range=Object.prototype.hasOwnProperty.call(table,settings.band)?table[settings.band]:settings.band==='sub'?TRIGGER_BANDS.sub:null;
 if(driver==='classic'&&settings.band==='beat'&&beatMode==='grid')return {range:null,text:name+' · Manual beat grid (not a frequency band) · '+Math.round(Math.max(0,Math.min(1,Number(energy.beat)||0))*100)+'%'};
 if(!range)return {text:name+' · Unknown audio trigger',range:null};
 const v=Number(energy[settings.band]);return {range,text:name+' · '+(!prism&&settings.band==='beat'&&beatMode==='rhythm'?'Beat / Kick · rhythm-filtered attacks':range.label)+' · '+(settings.mode==='both'?'Mixed':'Reactive')+' · '+Math.round(Math.max(0,Math.min(1,Number.isFinite(v)?v:0))*100)+'%'};
}
function inspectSpectrumEffect(key){inspectedKey=key}
function spectrumFocus(timeline,values,fx,energy,visualizerVisible,beatMode,driver='classic'){
 const region=timeline.regions.find(r=>r.id===timeline.selectedFX);
 const id=region?.id??null;
 if(id!==previousSelection){previousSelection=id;inspectedKey=region?.key??null}
 const key=inspectedKey;const effect=fx.find(f=>f[0]===key);
 if(!effect)return triggerInfo('',null);
 const settings=region?.key===key?(region.settings||values[key]):values[key];
 return triggerInfo(effect[1],settings,energy,!visualizerVisible&&['ring','ringPulse','ringSparks'].includes(key),beatMode,driver);
}
function drawSpectrum(analyser,paused,focus){
 const el=document.getElementById('spectrumCanvas');if(!el)return;
 const now=performance.now();if(now-spectrumClock<32)return;spectrumClock=now;
 const label=document.getElementById('spectrumTrigger');if(label&&label.textContent!==focus.text)label.textContent=focus.text;
 const dpr=Math.min(2,window.devicePixelRatio||1),width=el.clientWidth,height=el.clientHeight;if(!width||!height)return;
 const w=Math.round(width*dpr),h=Math.round(height*dpr);if(el.width!==w||el.height!==h){el.width=w;el.height=h}
 const c=el.getContext('2d');if(!c)return;const x=37*dpr,y=22*dpr,ww=Math.max(1,w-x-12*dpr),hh=Math.max(1,h-y-24*dpr);
 const pos=f=>x+ww*Math.log(f/20)/Math.log(1000),level=db=>y+hh*(-db/90);
 c.fillStyle='#181818';c.fillRect(0,0,w,h);c.font=`${10*dpr}px system-ui`;c.textBaseline='middle';
 if(focus.range){const a=pos(focus.range.lo),b=pos(focus.range.hi);c.fillStyle='#4c9aff22';c.fillRect(a,y,b-a,hh);c.strokeStyle='#4c9aff55';c.strokeRect(a,y,b-a,hh)}
 for(let db=-90;db<=0;db+=15){const yy=level(db);c.strokeStyle='#ffffff18';c.beginPath();c.moveTo(x,yy);c.lineTo(x+ww,yy);c.stroke();c.fillStyle='#a5a5a5';c.textAlign='right';c.fillText(String(db),x-5*dpr,yy)}
 for(const f of [20,30,40,50,60,70,80,90,100,200,300,400,500,600,700,800,900,1000,2000,3000,4000,5000,6000,7000,8000,9000,10000,20000]){const xx=pos(f);c.strokeStyle=[20,100,1000,10000,20000].includes(f)?'#ffffff24':'#ffffff09';c.beginPath();c.moveTo(xx,y);c.lineTo(xx,y+hh);c.stroke()}
 const labels=width<260?[20,100,1000,20000]:width<500?[20,100,500,2000,20000]:[20,50,100,200,500,1000,2000,5000,10000,20000];
 for(const f of labels){c.textAlign=f===20000?'right':f===20?'left':'center';c.fillStyle='#a5a5a5';c.fillText(f>=1000?f/1000+'k':String(f),pos(f),y+hh+12*dpr)}
 for(const [lo,hi,name] of SPECTRUM_GUIDES){const a=pos(lo),b=pos(hi);c.textAlign='center';c.fillStyle='#858585';if(b-a>c.measureText(name).width+4*dpr)c.fillText(name,(a+b)/2,10*dpr)}
 let points=[];if(paused)resetSpectrumPeaks();if(analyser&&!paused&&analyser.low)points=readSpectrumBank(analyser);else if(analyser&&!paused){if(!spectrumData||spectrumData.length!==analyser.frequencyBinCount)spectrumData=new Float32Array(analyser.frequencyBinCount);analyser.getFloatFrequencyData(spectrumData);points=spectrumPoints(spectrumData,analyser.context.sampleRate,analyser.fftSize)}
 if(points.length){c.save();c.beginPath();c.rect(x,y,ww,hh);c.clip();const trace=()=>{points.forEach((p,i)=>{if(i)c.lineTo(pos(p.hz),level(p.db));else c.moveTo(pos(p.hz),level(p.db))})};c.beginPath();trace();c.lineTo(pos(points.at(-1).hz),y+hh);c.lineTo(pos(points[0].hz),y+hh);c.closePath();const gradient=c.createLinearGradient(0,y,0,y+hh);gradient.addColorStop(0,'#a8b7c8aa');gradient.addColorStop(1,'#727b8520');c.fillStyle=gradient;c.fill();c.beginPath();trace();c.strokeStyle='#c2cbd5';c.lineWidth=1.3*dpr;c.stroke();peakTrace=heldSpectrum(points,peakTrace,peakClock?(now-peakClock)/1000:0);peakClock=now;c.beginPath();peakTrace.forEach((p,i)=>{if(i)c.lineTo(pos(p.hz),level(p.db));else c.moveTo(pos(p.hz),level(p.db))});c.strokeStyle='#72a3cf88';c.lineWidth=.85*dpr;c.stroke();c.restore()}
 c.strokeStyle='#444';c.lineWidth=dpr;c.strokeRect(x,y,ww,hh);
}
if(typeof module!=='undefined')module.exports={frequencyBins,spectrumPoints,triggerInfo,spectrumFocus,inspectSpectrumEffect,TRIGGER_BANDS,createSpectrumBank,strongestChannels,multiresPoints,heldSpectrum};
