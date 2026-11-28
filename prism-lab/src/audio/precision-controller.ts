import { samplePrecision, eventClock, type PrecisionData, type PrecisionSample } from './precision.mjs';

export type PrecisionStatus = 'idle' | 'analyzing' | 'ready' | 'fallback';
export interface MeasuredClock { position:number; bpm:number|null; pulse:number; }

/** Analysis state is independent of audio output, effect state and the Classic editor. */
export class PrecisionController {
  enabled = true;
  status: PrecisionStatus = 'idle';
  detail = '';
  offsetMs = 0;
  revision = 0;
  private generation = 0;
  private data: PrecisionData | null = null;
  private cancel: (()=>void) | null = null;
  private previous: {index:number;time:number;playing:boolean} | null = null;

  get active(): boolean { return this.enabled && this.data !== null; }
  get eventCount(): number { return this.data?.events.length ?? 0; }

  begin(): number {
    const generation = ++this.generation;
    this.cancel?.();
    this.data = null;
    this.status = 'analyzing';
    this.detail = '';
    this.resetCursor();
    return generation;
  }
  resetCursor(): void { this.previous = null; this.revision++; }
  setEnabled(on: boolean): void {
    if(this.enabled === on) return;
    this.enabled = on;
    this.resetCursor();
  }
  setOffset(value: number): void {
    if(!Number.isFinite(value)) return;
    const v=Math.max(-250,Math.min(250,Math.round(value)));
    if(v!==this.offsetMs){this.offsetMs=v;this.resetCursor();}
  }

  async prepare(file: File, ctx: AudioContext, generation: number): Promise<void> {
    if(generation!==this.generation) return;
    try {
      const decoded=await ctx.decodeAudioData(await file.arrayBuffer());
      if(generation!==this.generation) return;
      if(decoded.length*decoded.numberOfChannels>120_000_000) throw Error('PCM exceeds the Precision memory limit');
      const channels=Array.from({length:decoded.numberOfChannels},(_,i)=>decoded.getChannelData(i).slice());
      await new Promise<void>((resolve,reject)=>{
        const worker=new Worker(new URL('./precision-worker.ts',import.meta.url),{type:'module'});
        let settled=false;
        let timer: ReturnType<typeof setTimeout>;
        const cleanup=()=>{if(settled)return false;settled=true;clearTimeout(timer);worker.terminate();this.cancel=null;return true;};
        this.cancel=()=>{if(cleanup())resolve();};
        const fail=(message:string)=>{if(cleanup())reject(Error(message));};
        timer=setTimeout(()=>fail('Precision analysis timed out'),180000);
        worker.onerror=e=>{e.preventDefault();fail(e.message||'Precision worker failed');};
        worker.onmessageerror=()=>fail('Invalid worker result');
        worker.onmessage=(ev:MessageEvent<{result?:PrecisionData;error?:string}>)=>{
          if(generation!==this.generation){if(cleanup())resolve();return;}
          const result=ev.data.result;
          if(!result){fail(ev.data.error||'No analysis result');return;}
          if(!cleanup())return;
          this.data=result;
          this.status='ready';
          this.resetCursor();
          resolve();
        };
        try{worker.postMessage({channels,sr:decoded.sampleRate},channels.map(ch=>ch.buffer) as ArrayBuffer[]);}catch(e){fail(e instanceof Error?e.message:String(e));}
      });
    } catch(e) {
      if(generation!==this.generation)return;
      this.data=null;
      this.status='fallback';
      this.detail=e instanceof Error?e.message:String(e);
      this.resetCursor();
    }
  }

  tick(time:number,playing:boolean): (PrecisionSample & {crossed:number;discontinuity:boolean}) | null {
    if(!this.active||!this.data)return null;
    const t=time-this.offsetMs/1000;
    const sample=samplePrecision(this.data,t);
    const prior=this.previous;
    const jumped=!!prior&&time<prior.time-0.001;
    const crossed=prior&&prior.playing&&playing&&!jumped?Math.max(0,sample.index-prior.index):0;
    if(jumped)this.revision++;
    this.previous={index:sample.index,time,playing};
    return {...sample,crossed,discontinuity:jumped};
  }
  measured(time:number): MeasuredClock | null {
    if(!this.active||!this.data)return null;
    const t=time-this.offsetMs/1000;
    return {...eventClock(this.data,t),pulse:samplePrecision(this.data,t).bands.beat};
  }
}
