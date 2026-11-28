'use strict';
// Optional, read-only audio driver for Classic's existing effects.
const PrismDriver=(()=>{
 const {prismPrecisionKernel:factory,PrismPrecisionKernel:kernel}=typeof module!=='undefined'?require('./prism-driver-kernel'):{prismPrecisionKernel,PrismPrecisionKernel};
 const drivers=['classic','prism','hybrid'];
 const mode=r=>drivers.includes(r?.driver)?r.driver:'classic';
 // This is a fixed, trusted worker program generated from the same pure PCM code.
 // Blob worker avoids file:// module import restrictions in Electron; no user code.
 function workerSource(){return "'use strict';\nconst {analyzePrecision}=("+factory.toString()+")();\nself.onmessage=e=>{try{const result=analyzePrecision(e.data.channels,e.data.sr);self.postMessage({result},[result.events.buffer,result.strengths.buffer,...result.bands.map(b=>b.buffer)])}catch(err){self.postMessage({error:err instanceof Error?err.message:String(err)})}};\n";}
 function browserWorker(){
  const url=URL.createObjectURL(new Blob([workerSource()],{type:'text/javascript'}));
  let worker;try{worker=new Worker(url)}catch(e){URL.revokeObjectURL(url);throw e}
  return {worker,dispose:()=>{worker.terminate();URL.revokeObjectURL(url)}};
 }
 class Analysis{
  constructor(notify=()=>{},workerFactory=browserWorker){this.notify=notify;this.workerFactory=workerFactory;this.generation=0;this.status='idle';this.detail='';this.data=null;this.stop=null;}
  reset(){this.generation++;this.stop?.();this.stop=null;this.data=null;this.status='idle';this.detail='';}
  start(buffer){
   if(!buffer||this.status==='analyzing'||this.status==='ready')return;
   const generation=++this.generation;this.status='analyzing';this.detail='';this.notify();
   let dispose=()=>{},timer,settled=false;
   const finish=(result,error)=>{
    if(settled)return;settled=true;clearTimeout(timer);dispose();
    if(generation!==this.generation)return;
    this.stop=null;this.data=result||null;this.status=result?'ready':'failed';this.detail=error||'';this.notify();
   };
   try{
    if(!Number.isInteger(buffer.numberOfChannels)||buffer.numberOfChannels<1||buffer.numberOfChannels>8||!Number.isInteger(buffer.length)||buffer.length<1||buffer.length*buffer.numberOfChannels>120_000_000)throw Error('PCM exceeds the PRISM analysis limit');
    const channels=Array.from({length:buffer.numberOfChannels},(_,i)=>buffer.getChannelData(i).slice());
    const handle=this.workerFactory();dispose=handle.dispose;const worker=handle.worker;
    this.stop=()=>{if(!settled){settled=true;clearTimeout(timer);dispose()}};
    timer=setTimeout(()=>finish(null,'Analysis timed out'),180000);
    worker.onerror=e=>{e.preventDefault?.();finish(null,e.message||'Analysis worker failed')};
    worker.onmessageerror=()=>finish(null,'Invalid analysis result');
    worker.onmessage=e=>{const r=e.data?.result;if(!r||!valid(r))finish(null,e.data?.error||'Invalid analysis result');else finish(r)};
    worker.postMessage({channels,sr:buffer.sampleRate},channels.map(c=>c.buffer));
   }catch(e){finish(null,e.message||String(e))}
  }
 }
 function valid(d){return Number.isFinite(d.step)&&d.step>0&&Number.isFinite(d.duration)&&d.duration>0&&d.events instanceof Float64Array&&d.strengths instanceof Float32Array&&d.events.length===d.strengths.length&&Array.isArray(d.bands)&&d.bands.length===4&&d.bands.every(x=>x instanceof Float32Array&&x.length>0&&x.length===d.bands[0].length)}
 function sample(classic,data,t,fps,response={},sensitivity){
  // The Classic path returns the exact existing object and never touches PRISM.
  const e=classic.at(t,fps,response),driver=mode(response);
  if(driver==='classic')return e;
  if(!data)throw Error('PRISM analysis is not ready');
  const offset=Number(response.offset)||0,attack=response.attack,hold=response.hold,decay=response.decay;
  const hit=kernel.samplePrecision(data,t-offset,attack,hold,decay);
  const out={...e,beat:hit.bands.beat};
  if(driver==='prism'){
   const band=offset?kernel.samplePrecision(data,t,attack,hold,decay).bands:hit.bands;
   out.bass=band.low;out.mid=band.mid;out.high=band.high;
  }
  // Gain scales the strength of the attack, not the tail length.
  // Keep the original sub-bass and 16-bin ring texture in both new drivers.
  const gain=response.gain;
  if(Number.isFinite(gain)){
   const strength=hit.index>=0?data.strengths[hit.index]:0;
   out.beatBoost=strength>0?hit.bands.beat/strength*sensitivity(strength,gain):0;out.beatGain=gain;
  }else{delete out.beatBoost;delete out.beatGain}
  return out;
 }
 return {Analysis,mode,sample,workerSource,valid};
})();
if(typeof module!=='undefined')module.exports=PrismDriver;
