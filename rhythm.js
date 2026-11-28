'use strict';
// Rhythm inference uses observed attacks. It never manufactures kicks in Auto.
function rhythmFit(hits,start,end){
 const events=hits.filter(h=>h.t>=start&&h.t<end);if(events.length<5||end-start<1.6)return null;
 const weights=events.map(h=>.05+Math.pow(h.strength,3)),total=weights.reduce((a,b)=>a+b,0);
 const origin=events[0].t;
 function evaluate(period,phase){
  const tol=Math.min(.045,period*.10),slots=new Map();let support=0;
  for(let i=0;i<events.length;i++){const h=events[i],index=Math.round((h.t-phase)/period),error=Math.abs(h.t-(phase+index*period));if(error>tol)continue;const score=weights[i]*(1-.5*error/tol),old=slots.get(index);if(!old||score>old.score)slots.set(index,{h,index,score});}
  if(slots.size<5)return null;const rows=[...slots.values()].sort((a,b)=>a.index-b.index),span=rows.at(-1).index-rows[0].index+1;
  for(const row of rows)support+=row.score;
  const coverage=slots.size/span,precision=support/total;
  return {period,phase,coverage,precision,score:coverage*precision,rows};
 }
 let best=null;
 for(let period=.25;period<=1.00001;period+=.0025){let re=0,im=0;for(let i=0;i<events.length;i++){const a=2*Math.PI*(events[i].t-origin)/period;re+=weights[i]*Math.cos(a);im+=weights[i]*Math.sin(a)}if(Math.hypot(re,im)<total*.36)continue;const phase=origin+Math.atan2(im,re)*period/(2*Math.PI);const fit=evaluate(period,phase);if(fit&&(!best||fit.score>best.score))best=fit;}
 if(!best)return null;
 // Refine period and phase using supported attacks, avoiding a quantized BPM drift.
 const rows=best.rows,mi=rows.reduce((s,r)=>s+r.index,0)/rows.length,mt=rows.reduce((s,r)=>s+r.h.t,0)/rows.length;let xx=0,xy=0;for(const r of rows){xx+=(r.index-mi)**2;xy+=(r.index-mi)*(r.h.t-mt)}
 const p=xy/xx,phase=mt-p*mi;if(p>=.25&&p<=1){const refined=evaluate(p,phase);if(refined&&refined.score>=best.score*.98)best=refined;}
 if(best.coverage<.67||best.precision<.58||best.score<.47)return null;
 return best;
}
function rhythmHits(hits,duration){
 // Independent, overlapping windows handle breaks and tempo changes. Retain raw
 // attacks if a window is not rhythmic enough to justify filtering them.
 if(!hits.length)return {hits:[],bpm:null,locked:false,windows:0,lockedWindows:0,partialWindows:0};
 const window=12,step=6;let locked=0,unlocked=0,partialCount=0;const bpms=[],result=[];
 for(let start=0;start<duration;start+=step){const end=Math.min(duration,start+step),lo=Math.max(0,start-step/2),hi=Math.min(duration,end+step/2);const local=hits.filter(h=>h.t>=start&&h.t<end);if(!local.length)continue;
  let fit=rhythmFit(hits,lo,hi),partial=false;
  if(!fit){ // A transition can hide a locally regular section in the larger window.
   for(let a=lo;a+3.5<=hi+1e-8;a+=.5){const f=rhythmFit(hits,a,Math.min(hi,a+4));if(f&&(!fit||f.score>fit.score))fit=f;}partial=!!fit;
  }
  if(!fit){result.push(...local);unlocked++;continue;}
  locked++;if(partial)partialCount++;bpms.push(60/fit.period);const accepted=new Set(fit.rows.map(r=>r.h));
  const first=fit.rows[0].h.t,last=fit.rows.at(-1).h.t;
  result.push(...local.filter(h=>accepted.has(h)||(partial&&(h.t<first||h.t>last))));}
 bpms.sort((a,b)=>a-b);return {hits:result,bpm:bpms.length?bpms[Math.floor(bpms.length/2)]:null,locked:locked>0,windows:locked+unlocked,lockedWindows:locked,partialWindows:partialCount};
}
function pulseSample(hits,t,attack=.008,decay=.075,gain=1){
 attack=Math.max(.001,Math.min(.1,Number(attack)||.008));decay=Math.max(.02,Math.min(.6,Number(decay)||.075));gain=Number.isFinite(gain)?Math.max(0,gain):1;if(!gain)return 0;
 let lo=0,hi=hits.length;while(lo<hi){const mid=(lo+hi)>>1;if(hits[mid].t<=t)lo=mid+1;else hi=mid}
 let value=0;for(let i=lo-1;i>=0;i--){const d=t-hits[i].t;if(d>attack+decay*7)break;const env=d<attack?d/attack:Math.exp(-(d-attack)/decay);const s=Math.max(0,Math.min(1,hits[i].strength));value=Math.max(value,(gain*s/(1+(gain-1)*s))*env)}return value;
}
function gridSample(t,duration,bpm,anchor,attack,decay,gain){
 if(!Number.isFinite(t)||t<0||t>=duration||!Number.isFinite(bpm)||bpm<40||bpm>300||!Number.isFinite(anchor))return 0;
 const period=60/bpm,phase=((anchor%period)+period)%period,index=Math.floor((t-phase)/period+1e-9);if(index<0)return 0;
 return pulseSample([{t:phase+index*period,strength:.9}],t,attack,decay,gain);
}
if(typeof module!=='undefined')module.exports={rhythmFit,rhythmHits,pulseSample,gridSample};
