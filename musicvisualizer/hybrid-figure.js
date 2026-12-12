/* HybridFigure: display-only frequency detail + low-latency measured transients.
 * Uses the unchanged calibrated SpectrumLive and the existing PRISM frames.
 * Does not modify SpectrumLive measurements or events delivered to BluePet.
 */
(function(root,factory){
  'use strict';
  const api=factory(typeof module==='object'&&module.exports ? require('./spectrum-live.js') : root.BeatSpectrumLive);
  if(typeof module==='object'&&module.exports)module.exports=api;
  if(root)root.HybridFigure=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(spectrumAPI){
  'use strict';
  const BANDS=128, MIN=20, MAX=20000;
  const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,Number.isFinite(v)?v:a));
  const coeff=(dt,t)=>-Math.expm1(-dt/Math.max(.001,t));
  function sampleBand(values,position){
    if(!values?.length)return 0;
    const x=clamp(position)*(values.length-1),i=Math.floor(x);
    return clamp(values[i])+(clamp(values[Math.min(values.length-1,i+1)])-clamp(values[i]))*(x-i);
  }
  // Retain original bar counts/geometry; aggregate rather than discard detail.
  function groupBand(values,index,count){
    if(!values?.length)return 0;
    if(values.length<count)return sampleBand(values,(index+.5)/count);
    const a=Math.floor(index*values.length/count),b=Math.max(a+1,Math.floor((index+1)*values.length/count));
    let peak=0;for(let i=a;i<b;i++)peak=Math.max(peak,clamp(values[i]));return peak;
  }
  function binForHz(hz,max=MAX){return Math.max(0,Math.min(BANDS-1,Math.floor(BANDS*Math.log(hz/MIN)/Math.log(max/MIN))));}
  class Analyzer {
    constructor(sampleRate){
      this.sampleRate=sampleRate;
      this.minHz=MIN; this.maxHz=Math.min(MAX,sampleRate*.45);
      this.spectrum=new spectrumAPI.SpectrumLive(sampleRate);
      this.reset();
    }
    reset(){
      this.spectrum.reset(); this.raw=new Float32Array(BANDS);this.output=new Float32Array(BANDS);
      this.fast=new Float32Array(16);this.previous=new Float32Array(16);
      this.reference=0;this.baseline=0;this.rms=0;this.groupRms=[0,0,0];this.fastFrame=null;
      this.transient=0;this.transientMix=[1,0,0];this.lastTransient=-Infinity;this.transientCount=0;this.armed=true;
      this.lastFastTime=null;this.lastRead=-1;this.lastRender=null;this.detailReady=false;
      this.envelopes={low:0,mid:0,high:0,energy:0,beat:0,kickBeat:0,transient:0};this.reads=0;
    }
    push(channels,frames){
      this.spectrum.push(channels);
      for(const f of frames){
        const dt=this.lastFastTime===null ? .005 : clamp(f.time-this.lastFastTime,.001,.1);
        this.lastFastTime=f.time;this.fastFrame=f;
        const rms=Number.isFinite(f.energyRms)?Math.max(0,f.energyRms):0;
        this.rms=rms; this.groupRms=[f.lowRms,f.midRms,f.highRms].map(v=>Math.max(0,Number.isFinite(v)?v:0));
        this.reference+=(rms-this.reference)*coeff(dt,rms>this.reference?.08:2.5);
        // PRISM's 5 ms hop gives a fast causal path independently of long FFTs.
        // RMS novelty plus positive spectral flux covers mid/high attacks, too.
        let flux=0;
        for(let i=0;i<16;i++){
          const v=clamp(f.spectrum?.[i]);flux+=Math.max(0,v-this.previous[i]);this.previous[i]=v;this.fast[i]=v;
        }
        const aboveFloor=rms>Math.max(1e-5,this.reference*.012);
        const rise=Math.max(0,rms-this.baseline)/Math.max(rms,1e-5);
        this.baseline+=(rms-this.baseline)*coeff(dt,rms>this.baseline?.055:.035);
        const novelty=aboveFloor ? clamp(.68*rise+.32*Math.min(1,flux/1.5)) : 0;
        if(novelty<.22)this.armed=true;
        if(this.armed&&novelty>.49&&f.time-this.lastTransient>.085){
          this.transient=Math.max(this.transient,novelty);
          const power=this.groupRms.map(v=>v*v),total=power.reduce((a,b)=>a+b,0);
          this.transientMix=total>0?power.map(v=>v/total):[1,0,0];
          this.lastTransient=f.time;this.transientCount++;this.armed=false;
        }else this.transient*=Math.exp(-dt/.075);
      }
    }
    _measure(){
      const samples=this.spectrum.totalSamples;
      if(samples===this.lastRead || (this.lastRead>=0&&samples-this.lastRead<this.sampleRate/20))return;
      const points=this.spectrum.read();this.lastRead=samples;this.reads++;
      this.detailReady=this.spectrum.tiers.some(t=>t.name==='high'&&t.last>=0);
      if(!this.detailReady)return;
      this.raw.fill(0);
      for(const p of points){
        if(p.hz>this.maxHz || p.hz<MIN || !Number.isFinite(p.db) || p.db<=-90)continue;
        const i=binForHz(p.hz,this.maxHz);
        this.raw[i]=Math.max(this.raw[i],Math.pow(10,p.db/20));
      }
    }
    render(frame,dt,settings={},live=true){
      if(!live){this.output.fill(0);for(const k of Object.keys(this.envelopes))this.envelopes[k]=0;return {...frame,...this.envelopes,transient:0,spectrum:this.output.slice()};}
      this._measure();
      const attack=clamp(settings.figureAttackMs??20,5,250)/1000;
      const release=clamp(settings.figureReleaseMs??110,20,800)/1000;
      const delta=clamp(dt,0,.1)||1/60;
      const smooth=(old,target)=>old+(target-old)*coeff(delta,target>old?attack:release);
      const rms=Math.max(0,Number.isFinite(frame.energyRms)?frame.energyRms:0);
      const ref=Math.max(1e-4,this.reference*Math.SQRT2,rms*.7);
      const activity=clamp(rms/Math.max(1e-5,this.reference*.15));
      const gate=rms>1e-5?activity:0;
      const fastValues=frame.spectrum||this.fast;
      for(let i=0;i<BANDS;i++){
        const fast=sampleBand(fastValues,(i+.5)/BANDS);
        const hz=MIN*Math.pow(this.maxHz/MIN,(i+.5)/BANDS);
        const tier=this.spectrum.tiers[hz<180?2:hz<1500?1:0];
        // Until that FFT is filled, use the measured coarse spectrum, not
        // zero-padding masquerading as high resolution. Fast band energy
        // also gates older long-window estimates after an audio change.
        const precise=tier.last>=0&&this.detailReady;
        const amp=this.raw[i];
        const detail=amp<Math.max(1e-5,ref*.003)?0:clamp(Math.pow(amp/ref,.72));
        const group = hz<200?0:hz<2000?1:2;
        const broad = clamp(this.groupRms[group]/ref*2);
        const shortGate=Math.min(1,Math.sqrt(Math.max(broad,fast)*4));
        const target=gate*(precise?detail*shortGate:fast);
        this.output[i]=smooth(this.output[i],target);
      }
      const pulse=clamp(this.transient*(frame.energy>0?clamp(frame.transientFreshness??1):0));
      for(const k of ['low','mid','high','energy'])this.envelopes[k]=smooth(this.envelopes[k],clamp(frame[k]));
      this.envelopes.kickBeat=smooth(this.envelopes.kickBeat,clamp(frame.beat));
      this.envelopes.transient=smooth(this.envelopes.transient,pulse);
      this.envelopes.beat=Math.max(this.envelopes.kickBeat,this.envelopes.transient);
      return {...frame,...this.envelopes,transientMix:this.transientMix.slice(),spectrum:this.output.slice()};
    }
    getDiagnostics(){return {bands:BANDS,minHz:this.minHz,maxHz:this.maxHz,reads:this.reads,transients:this.transientCount,reference:this.reference,detailReady:this.detailReady,fft:this.spectrum.getDiagnostics()};}
  }
  return Object.freeze({Analyzer,BANDS,sampleBand,groupBand,binForHz});
});
