'use strict';
// Session-local automation, sampled against the source music clock, not wall time.
const PerformanceCore=(()=>{
 const copy=x=>JSON.parse(JSON.stringify(x));
 const EPS=1e-7;
 function start(t,state){if(!Number.isFinite(t)||t<0)throw Error('Invalid recording time');return {version:1,start:t,end:t,keys:[{t,state:copy(state)}],pads:[]};}
 function capture(take,t,state){if(!Number.isFinite(t)||t<take.end-EPS)return false;t=Math.max(t,take.end);take.end=t;const last=take.keys.at(-1),encoded=JSON.stringify(state);if(JSON.stringify(last.state)===encoded)return true;const k={t,state:copy(state)};if(Math.abs(last.t-t)<EPS)take.keys[take.keys.length-1]=k;else{if(take.keys.length>=450000)throw Error('Performance keyframe limit reached');take.keys.push(k)}return true;}
 function sample(take,t){if(!take||!Number.isFinite(t)||t<take.start-EPS||t>take.end+EPS)return null;let lo=0,hi=take.keys.length;while(lo<hi){const m=(lo+hi)>>1;if(take.keys[m].t<=t+EPS)lo=m+1;else hi=m}return take.keys[Math.max(0,lo-1)].state;}
 function pad(take,event){if(take.pads.length>=10000)throw Error('Maximum 10,000 performance pad hits');if(!Number.isFinite(event.start)||event.start<take.start-EPS||event.end<=event.start)throw Error('Invalid pad event');if(take.pads.length&&event.start<take.pads.at(-1).start-EPS)throw Error('Pad time moved backwards');take.pads.push(copy(event));}
 function activePads(take,t){if(!take||t<take.start-EPS||t>take.end+EPS)return [];const p=take.pads;let lo=0,hi=p.length;while(lo<hi){const m=(lo+hi)>>1;if(p[m].start<=t+EPS)lo=m+1;else hi=m}const active=[];for(let i=lo-1;i>=0&&p[i].start>=t-30-EPS;i--)if(t<p[i].end)active.push(p[i]);return active.reverse();}
 function padRegion(key,name,intensity,duration,start,limit,id){if(!Number.isFinite(start)||start<0||!Number.isFinite(limit)||limit-start<.04||!Number.isFinite(duration)||duration<.04||duration>30||!Number.isFinite(intensity)||intensity<0||intensity>100)throw Error('Invalid pad timing or intensity');return {id,key:'pad',clipId:null,start,end:Math.min(limit,start+duration),pad:{key,name,intensity}};}
 function mixPads(levels,fx,regions,t,visible){return levels.map((v,i)=>{const key=fx[i][0];for(const r of regions){if(r.key!=='pad'||r.pad?.key!==key||t<r.start||t>=r.end||(r.clipId&&r.clipId!==visible))continue;v=Math.max(v,r.pad.intensity/100*(1-(t-r.start)/(r.end-r.start))**2)}return v});}
 return {start,capture,sample,pad,activePads,padRegion,mixPads};
})();
if(typeof module!=='undefined')module.exports=PerformanceCore;
