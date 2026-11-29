import './dj-core.js';
class BeatRenderDJProcessor extends AudioWorkletProcessor{
 constructor(){super();this.dsp=new globalThis.BeatRenderDJCore.DSP(sampleRate);this.port.onmessage=e=>{try{if(e.data?.type==='settings'){this.dsp.set(e.data.settings);this.port.postMessage({type:'applied',revision:e.data.revision})}else if(e.data?.type==='reset')this.dsp.reset()}catch(err){this.port.postMessage({type:'error',message:String(err.message||err)})}}}
 process(inputs,outputs){const output=outputs[0];if(!output?.length)return true;this.dsp.process(inputs[0]||[],output);return true}
}
registerProcessor('beatrender-dj',BeatRenderDJProcessor);
