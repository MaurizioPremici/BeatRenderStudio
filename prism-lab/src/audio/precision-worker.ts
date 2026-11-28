import { analyzePrecision } from './precision.mjs';
// Transfer channel copies in, transfer compact precomputed envelopes/events out.
// This worker has no access to the audio graph or media element.
const worker = self as unknown as {onmessage: ((ev: MessageEvent<{channels:Float32Array[];sr:number}>)=>void)|null; postMessage(value:unknown, transfers?:Transferable[]):void};
worker.onmessage = (ev) => {
  try {
    const result = analyzePrecision(ev.data.channels, ev.data.sr);
    worker.postMessage({result}, [result.events.buffer, result.strengths.buffer, ...result.bands.map(b=>b.buffer)] as ArrayBuffer[]);
  } catch (e) {
    worker.postMessage({error: e instanceof Error ? e.message : String(e)});
  }
};
