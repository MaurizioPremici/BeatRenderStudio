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
function triggerInfo(name,settings,energy={},visualizerHidden=false,beatMode='transient'){
 if(!settings)return {text:'Select an effect to inspect its audio trigger',range:null};
 if(visualizerHidden||!settings.on||!(settings.value>0))return {text:name+' · Off',range:null};
 if(settings.mode==='constant')return {text:name+' · Constant (no audio trigger)',range:null};
 const range=Object.prototype.hasOwnProperty.call(TRIGGER_BANDS,settings.band)?TRIGGER_BANDS[settings.band]:null;
 if(settings.band==='beat'&&beatMode==='grid')return {range:null,text:name+' · Manual beat grid (not a frequency band) · '+Math.round(Math.max(0,Math.min(1,Number(energy.beat)||0))*100)+'%'};
 if(!range)return {text:name+' · Unknown audio trigger',range:null};
 const v=Number(energy[settings.band]);return {range,text:name+' · '+(settings.band==='beat'&&beatMode==='rhythm'?'Beat / Kick · rhythm-filtered attacks':range.label)+' · '+(settings.mode==='both'?'Mixed':'Reactive')+' · '+Math.round(Math.max(0,Math.min(1,Number.isFinite(v)?v:0))*100)+'%'};
}
function inspectSpectrumEffect(key){inspectedKey=key}
function spectrumFocus(timeline,values,fx,energy,visualizerVisible,beatMode){
 const region=timeline.regions.find(r=>r.id===timeline.selectedFX);
 const id=region?.id??null;
 if(id!==previousSelection){previousSelection=id;inspectedKey=region?.key??null}
 const key=inspectedKey;const effect=fx.find(f=>f[0]===key);
 if(!effect)return triggerInfo('',null);
 const settings=region?.key===key?(region.settings||values[key]):values[key];
 return triggerInfo(effect[1],settings,energy,!visualizerVisible&&['ring','ringPulse','ringSparks'].includes(key),beatMode);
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
 const labels=width<500?[20,100,500,2000,10000,20000]:[20,50,100,200,500,1000,2000,5000,10000,20000];
 for(const f of labels){c.textAlign=f===20000?'right':f===20?'left':'center';c.fillStyle='#a5a5a5';c.fillText(f>=1000?f/1000+'k':String(f),pos(f),y+hh+12*dpr)}
 for(const [lo,hi,name] of SPECTRUM_GUIDES){const a=pos(lo),b=pos(hi);c.textAlign='center';c.fillStyle='#858585';if(b-a>c.measureText(name).width+4*dpr)c.fillText(name,(a+b)/2,10*dpr)}
 let points=[];if(analyser&&!paused){if(!spectrumData||spectrumData.length!==analyser.frequencyBinCount)spectrumData=new Float32Array(analyser.frequencyBinCount);analyser.getFloatFrequencyData(spectrumData);points=spectrumPoints(spectrumData,analyser.context.sampleRate,analyser.fftSize)}
 if(points.length){c.save();c.beginPath();c.rect(x,y,ww,hh);c.clip();const trace=()=>{points.forEach((p,i)=>{if(i)c.lineTo(pos(p.hz),level(p.db));else c.moveTo(pos(p.hz),level(p.db))})};c.beginPath();trace();c.lineTo(pos(points.at(-1).hz),y+hh);c.lineTo(pos(points[0].hz),y+hh);c.closePath();const gradient=c.createLinearGradient(0,y,0,y+hh);gradient.addColorStop(0,'#a8b7c8aa');gradient.addColorStop(1,'#727b8520');c.fillStyle=gradient;c.fill();c.beginPath();trace();c.strokeStyle='#c2cbd5';c.lineWidth=1.3*dpr;c.stroke();c.restore()}
 c.strokeStyle='#444';c.lineWidth=dpr;c.strokeRect(x,y,ww,hh);
}
if(typeof module!=='undefined')module.exports={frequencyBins,spectrumPoints,triggerInfo,spectrumFocus,inspectSpectrumEffect,TRIGGER_BANDS};
