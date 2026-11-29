import './dj-core.js';
class BeatRenderDJProcessor extends AudioWorkletProcessor{
 constructor(){super();this.dsp=new globalThis.BeatRenderDJCore.DSP(sampleRate);this.mon=false;this.revision=0;this.clearMeter();this.port.onmessage=e=>{try{
  if(e.data?.type==='settings'){this.dsp.set(e.data.settings);this.revision=e.data.revision;this.clearMeter();this.port.postMessage({type:'applied',revision:this.revision})}
  else if(e.data?.type==='reset'){this.dsp.reset();this.clearMeter()}
  else if(e.data?.type==='telemetry'){this.mon=!!e.data.enabled;this.clearMeter()}
 }catch(err){this.port.postMessage({type:'error',message:String(err.message||err)})}}}
 clearMeter(){this.n=0;this.inSum=0;this.outSum=0;this.inPeak=0;this.outPeak=0;this.delta=0;this.clippedStart=this.dsp?.clipped||0}
 process(inputs,outputs){
  const output=outputs[0];if(!output?.length)return true;const input=inputs[0]||[];this.dsp.process(input,output);
  if(this.mon&&input.length){
   const l=input[0],r=input[1]||l;
   for(let i=0;i<output[0].length;i++){const a=l[i]||0,b=r[i]||0,x=output[0][i],y=output[1]?.[i]??x;this.inSum+=a*a+b*b;this.outSum+=x*x+y*y;this.delta+=Math.abs(x-a)+Math.abs(y-b);this.inPeak=Math.max(this.inPeak,Math.abs(a),Math.abs(b));this.outPeak=Math.max(this.outPeak,Math.abs(x),Math.abs(y));this.n++}
   if(this.n>=sampleRate/8){this.port.postMessage({type:'telemetry',data:{revision:this.revision,samples:this.n,inputRms:Math.sqrt(this.inSum/(2*this.n)),outputRms:Math.sqrt(this.outSum/(2*this.n)),inputPeak:this.inPeak,outputPeak:this.outPeak,meanAbsDelta:this.delta/(2*this.n),clippedFrames:this.dsp.clipped-this.clippedStart,workletTime:currentTime,neutral:this.dsp.isNeutral}});this.clearMeter()}
  }
  return true;
 }
}
registerProcessor('beatrender-dj',BeatRenderDJProcessor);
