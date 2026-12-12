/* MusicVisualizer Precision Spectrum 0.2.0
 * Calibrated one-sided peak-amplitude spectrum, no AGC or decorative data.
 * Periodic four-term Blackman-Harris, coherent-gain normalization, packed
 * stereo FFT, sub-bin log-parabolic peak interpolation, three resolutions.
 * Independent of PRISM/figure response; original capture and renderer ABI.
 * This is a tone-amplitude spectrum (dBFS peak), NOT PSD or dB SPL.
 */
(function(root, factory) {
  'use strict';
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.BeatSpectrumLive = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function() {
  'use strict';
  const VERSION = '0.2.0';
  const POINT_COUNT = 960, FLOOR = -90, MIN_HZ = 20, MAX_HZ = 20000;
  const LOG_RANGE = Math.log(MAX_HZ / MIN_HZ);
  const TINY_POWER = 1e-30;
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const toDb = x => 10 * Math.log10(Math.max(TINY_POWER, x));
  const fromDb = x => Number.isFinite(x) ? Math.pow(10, x / 10) : 0;
  // The actual sample rate is reported by ScreenCaptureKit, not assumed.
  // Keep the window duration roughly constant even when sample rate changes.
  function fftSize(sr, reference) {
    return Math.max(1024, Math.min(131072, 2 ** Math.round(Math.log2(reference * sr / 48000))));
  }
  function frequencyGrid(sr, count = POINT_COUNT, nyquist = sr / 2) {
    const grid = [];
    for (let i = 0; i < count; i++) {
      const hz = i === count - 1 ? MAX_HZ : MIN_HZ * Math.exp(LOG_RANGE * i / (count - 1));
      if (hz > nyquist) break;
      grid.push(hz);
    }
    return grid;
  }
  function strongestChannels(left, right) {
    if (left.length !== right.length) throw Error('Spectrum channel mismatch');
    const out = new Float32Array(left.length);
    for (let i = 0; i < out.length; i++) {
      out[i] = Math.max(Number.isFinite(left[i]) ? left[i] : -Infinity,
                        Number.isFinite(right[i]) ? right[i] : -Infinity);
    }
    return out;
  }
  // Refine a LOCAL maximum using the logarithm of calibrated power, not a
  // globally interpolated curve. A non-resolved cluster is not a measured tone.
  function refinePeak(powers, k) {
    const p = powers[k];
    if (k < 1 || k >= powers.length - 1 || p <= TINY_POWER ||
        p < powers[k-1] || p < powers[k+1]) return {bin:k, power:p};
    const a = Math.log(Math.max(TINY_POWER,powers[k-1]));
    const b = Math.log(Math.max(TINY_POWER,p));
    const c = Math.log(Math.max(TINY_POWER,powers[k+1]));
    const curvature = a - 2*b + c;
    if (!(curvature < -1e-12)) return {bin:k,power:p};
    const delta = clamp(0.5 * (a-c) / curvature, -0.5, 0.5);
    const correction = -0.25 * (a-c) * delta;
    // Limit correction to the known window's narrow scalloping range; a
    // broad plateau or noise spike cannot create unbounded artificial gain.
    return {bin:k+delta,power:p*Math.exp(clamp(correction,0,Math.log(1.5)))};
  }
  class FFTPlan {
    constructor(size) {
      if (!Number.isInteger(size) || size < 2 || (size & (size-1))) throw RangeError('FFT size');
      this.size = size;
      this.reversal = new Uint32Array(size);
      this.window = new Float64Array(size);
      this.cos = new Float64Array(size/2);
      this.sin = new Float64Array(size/2);
      this.real = new Float64Array(size);
      this.imag = new Float64Array(size);
      this.sumWindow = 0; this.sumWindowSquared = 0;
      for (let i=0;i<size;i++) {
        let x=i, rev=0;
        for (let j=1;j<size;j*=2) {rev=(rev<<1)|(x&1); x>>=1;}
        this.reversal[i]=rev;
        const a=2*Math.PI*i/size;
        const w=0.35875-0.48829*Math.cos(a)+0.14128*Math.cos(2*a)-0.01168*Math.cos(3*a);
        this.window[i]=w; this.sumWindow+=w; this.sumWindowSquared+=w*w;
        if(i<size/2) {this.cos[i]=Math.cos(-a); this.sin[i]=Math.sin(-a);}
      }
      this.coherentGain=this.sumWindow/size;
      this.enbwBins=size*this.sumWindowSquared/(this.sumWindow*this.sumWindow);
    }
    // Pack two *real* channels into a single complex transform, then recover
    // their positive-frequency spectra separately. Never sum stereo PCM.
    analyzePair(left,right,cursor,outL,outR) {
      const n=this.size, half=n/2, mask=left.length-1, start=cursor-n;
      const re=this.real, im=this.imag, rev=this.reversal, w=this.window;
      for(let i=0;i<n;i++) {
        const r=rev[i], idx=(start+i)&mask;
        re[r]=left[idx]*w[i]; im[r]=right?right[idx]*w[i]:0;
      }
      for(let len=2;len<=n;len*=2) {
        const m=len/2,stride=n/len;
        for(let i=0;i<n;i+=len) for(let j=0;j<m;j++) {
          const a=i+j,b=a+m,t=j*stride;
          const x=this.cos[t]*re[b]-this.sin[t]*im[b];
          const y=this.cos[t]*im[b]+this.sin[t]*re[b];
          re[b]=re[a]-x;im[b]=im[a]-y;re[a]+=x;im[a]+=y;
        }
      }
      const norm=1/(this.sumWindow*this.sumWindow);
      for(let k=0;k<=half;k++) {
        const edge=k===0||k===half;
        if (edge) {
          outL[k]=re[k]*re[k]*norm;
          if(outR) outR[k]=im[k]*im[k]*norm;
        } else {
          const j=n-k;
          // Factor 2 for the one-sided amplitude cancels the 1/2 unpacking.
          const lr=re[k]+re[j], li=im[k]-im[j];
          outL[k]=(lr*lr+li*li)*norm;
          if(outR) {
            const rr=im[k]+im[j], ri=re[j]-re[k];
            outR[k]=(rr*rr+ri*ri)*norm;
          }
        }
      }
    }
    get bytes() {return this.reversal.byteLength+this.window.byteLength+this.cos.byteLength+this.sin.byteLength+this.real.byteLength+this.imag.byteLength;}
  }
  // Fixed log-grid geometry ensures the original peak-hold renderer never
  // sees a shifting array of frequency coordinates. Each cell represents its
  // exact half-log-width interval; narrow peaks cannot vanish between pixels.
  class GridMap {
    constructor(grid,sr,size) {
      this.grid=grid;this.step=sr/size;
      this.ratio=Math.exp(LOG_RANGE/(2*(POINT_COUNT-1)));
      this.positions=Float64Array.from(grid,hz=>hz/this.step);
      this.starts=Int32Array.from(grid,hz=>Math.ceil(hz/this.ratio/this.step));
      this.ends=Int32Array.from(grid,hz=>Math.floor(hz*this.ratio/this.step));
    }
    map(powers,out) {
      const max=powers.length-1;
      for(let i=0;i<this.grid.length;i++) {
        const x=clamp(this.positions[i],0,max),a=Math.floor(x),b=Math.min(max,a+1);
        let p=a===b?powers[a]:Math.exp(Math.log(Math.max(TINY_POWER,powers[a]))*(1-(x-a))+
          Math.log(Math.max(TINY_POWER,powers[b]))*(x-a));
        const lo=Math.max(0,this.starts[i]),hi=Math.min(max,this.ends[i]);
        for(let k=lo;k<=hi;k++) p=Math.max(p,powers[k]);
        out[i]=p;
      }
      // Refined peak positions are assigned to their containing grid cell,
      // independently of the raw bin's center. This retains off-bin tones.
      const minBin=Math.max(1,Math.floor(MIN_HZ/this.step)-1);
      const maxBin=Math.min(max-1,Math.ceil(this.grid.at(-1)/this.step)+1);
      for(let k=minBin;k<=maxBin;k++) {
        if(powers[k]<=TINY_POWER || powers[k]<powers[k-1] || powers[k]<powers[k+1]) continue;
        const q=refinePeak(powers,k),hz=q.bin*this.step;
        if(hz<MIN_HZ/this.ratio || hz>this.grid.at(-1)*this.ratio) continue;
        const i=clamp(Math.round(Math.log(hz/MIN_HZ)/LOG_RANGE*(POINT_COUNT-1)),0,out.length-1);
        out[i]=Math.max(out[i],q.power);
      }
    }
    get bytes(){return this.positions.byteLength+this.starts.byteLength+this.ends.byteLength;}
  }
  function blendWeight(hz,lo,hi) {
    const t=clamp(Math.log(hz/lo)/Math.log(hi/lo),0,1);
    return t*t*(3-2*t);
  }
  // Public historical helpers retained for development callers; they do not
  // perform audio calibration. The live path uses GridMap's power values.
  function spectrumPoints(data,sr,size,count=240) {
    const grid=frequencyGrid(sr,count,(data.length-1)*sr/size),step=sr/size;
    const ratio=Math.exp(LOG_RANGE/(2*(count-1)));
    const bounded=x=>Number.isFinite(x)?clamp(x,FLOOR,0):FLOOR;
    return grid.map(hz=>{
      const x=hz/step,a=Math.floor(x),b=Math.min(data.length-1,a+1);
      let db=bounded(data[a])+(bounded(data[b])-bounded(data[a]))*(x-a);
      for(let k=Math.max(1,Math.ceil(hz/ratio/step));k<=Math.min(data.length-1,Math.floor(hz*ratio/step));k++) db=Math.max(db,bounded(data[k]));
      return {hz,db};
    });
  }
  function multiresPoints(low,fast,sr,lowSize=16384,fastSize=4096,count=480) {
    const a=spectrumPoints(low,sr,lowSize,count),b=spectrumPoints(fast,sr,fastSize,count);
    return a.slice(0,b.length).map((p,i)=>{
      const t=clamp(Math.log(p.hz/180)/Math.log(320/180),0,1);
      return {hz:p.hz,db:clamp(toDb((1-t)*fromDb(p.db)+t*fromDb(b[i].db)),FLOOR,0)};
    });
  }
  class SpectrumLive {
    constructor(sampleRate) {
      if(!Number.isFinite(sampleRate)||sampleRate<8000||sampleRate>192000) throw RangeError('SpectrumLive: sampleRate must be 8000..192000 Hz');
      this.sampleRate=sampleRate;
      this.grid=frequencyGrid(sampleRate);
      // High first, then mid, then low. The high tier provides a prompt,
      // honest coarse spectrum until longer windows have filled with real PCM.
      this.tiers=[['high',8192,30],['mid',16384,30],['low',32768,15]].map(([name,n,fps])=>{
        const plan=new FFTPlan(fftSize(sampleRate,n));
        return {name,plan,fps,map:new GridMap(this.grid,sampleRate,plan.size),
          bins:[],mapped:new Float64Array(this.grid.length),scratch:new Float64Array(this.grid.length),last:-1};
      });
      this.ringSize=this.tiers[2].plan.size;
      this.weights=Float64Array.from(this.grid,hz=>blendWeight(hz,180,320));
      this.weightsHigh=Float64Array.from(this.grid,hz=>blendWeight(hz,1500,3000));
      this.reset();
    }
    reset() {
      this.channelCount=0;this.totalSamples=0;this.sanitizedSamples=0;
      this._cursor=0;this._lastReadSamples=-1;this._computedReads=0;this._fftCount=0;
      this._channels=[];
      for(const t of this.tiers){t.bins=[];t.mapped.fill(0);t.scratch.fill(0);t.last=-1;}
      this._points=this.grid.map(hz=>({hz,db:FLOOR}));
      return this;
    }
    _initializeChannels(count) {
      this.channelCount=count;
      this._channels=Array.from({length:count},()=>new Float32Array(this.ringSize));
      for(const t of this.tiers) t.bins=Array.from({length:count},()=>new Float64Array(t.plan.size/2+1));
    }
    push(channels) {
      if(!Array.isArray(channels)||channels.length<1||channels.length>8||!channels.every(c=>c instanceof Float32Array&&c.length===channels[0].length))
        throw TypeError('SpectrumLive: expected 1..8 equal-length Float32Array channels');
      if(this.channelCount&&channels.length!==this.channelCount) throw RangeError('SpectrumLive: channel count changed; call reset() first');
      const length=channels[0].length;
      if(!length)return this;
      if(!this.channelCount)this._initializeChannels(channels.length);
      const mask=this.ringSize-1;
      for(let ch=0;ch<this.channelCount;ch++){
        const ring=this._channels[ch],input=channels[ch];
        for(let i=0;i<length;i++){
          let v=input[i];if(!Number.isFinite(v)){v=0;this.sanitizedSamples++;}
          ring[(this._cursor+i)&mask]=v;
        }
      }
      this._cursor=(this._cursor+length)&mask;this.totalSamples+=length;
      return this;
    }
    read() {
      if(this.channelCount&&this.totalSamples!==this._lastReadSamples){
        for(const t of this.tiers){
          if(this.totalSamples<t.plan.size)continue;
          // High/mid follow caller's <=30 Hz display. Low tier only repeats
          // when enough new PCM has arrived, saving CPU without pretending
          // that its long-window estimate has high temporal resolution.
          if(t.name==='low'&&t.last>=0&&this.totalSamples-t.last<Math.floor(this.sampleRate/t.fps))continue;
          t.mapped.fill(0);
          for(let ch=0;ch<this.channelCount;ch+=2){
            t.plan.analyzePair(this._channels[ch],this._channels[ch+1],this._cursor,t.bins[ch],t.bins[ch+1]);
            this._fftCount++;
          }
          for(const powers of t.bins){
            t.map.map(powers,t.scratch);
            for(let i=0;i<t.mapped.length;i++) t.mapped[i]=Math.max(t.mapped[i],t.scratch[i]);
          }
          t.last=this.totalSamples;
        }
        const [h,m,l]=this.tiers;
        if(h.last>=0){
          const mid=m.last>=0?m.mapped:h.mapped,low=l.last>=0?l.mapped:mid;
          this._points=this.grid.map((hz,i)=>{
            const w=this.weights[i],v=this.weightsHigh[i];
            const p=(1-v)*((1-w)*low[i]+w*mid[i])+v*h.mapped[i];
            return {hz,db:clamp(toDb(p),FLOOR,0)};
          });
        }
        this._lastReadSamples=this.totalSamples;this._computedReads++;
      }
      return this._points.map(p=>({hz:p.hz,db:p.db}));
    }
    // Diagnostic snapshots, no change to rendering contract. Raw bins retain
    // levels below the screen floor and above 0 dBFS. No synthetic data.
    getSpectrumBins(name,channel=0){
      const t=this.tiers.find(t=>t.name===name);
      if(!t||t.last<0||!t.bins[channel])return null;
      return {fftSize:t.plan.size,sampleRate:this.sampleRate,endSample:t.last,
        power:t.bins[channel].slice()};
    }
    getDiagnostics(){
      const [h,m,l]=this.tiers,sr=this.sampleRate;
      return {version:VERSION,sampleRate:sr,channelCount:this.channelCount,
        units:'dBFS peak amplitude',window:'periodic 4-term Blackman-Harris',
        lowFFTSize:l.plan.size,midFFTSize:m.plan.size,fastFFTSize:h.plan.size,
        pointCount:this._points.length,lowWindowMs:l.plan.size/sr*1000,
        midWindowMs:m.plan.size/sr*1000,fastWindowMs:h.plan.size/sr*1000,
        lowCenterDelayMs:l.plan.size/sr*500,midCenterDelayMs:m.plan.size/sr*500,fastCenterDelayMs:h.plan.size/sr*500,
        tiers:this.tiers.map(t=>({name:t.name,size:t.plan.size,binHz:sr/t.plan.size,
          enbwHz:t.plan.enbwBins*sr/t.plan.size,lastSample:t.last,ready:t.last>=0,maxUpdatesHz:t.fps})),
        samplesReceived:this.totalSamples,samplesBufferedPerChannel:Math.min(this.totalSamples,this.ringSize),
        sanitizedSamples:this.sanitizedSamples,computedReads:this._computedReads,fftCount:this._fftCount,lastReadSample:Math.max(0,this._lastReadSamples),
        typedArrayBytes:this._channels.reduce((sum,c)=>sum+c.byteLength,0)+this.weights.byteLength+this.weightsHigh.byteLength+
          this.tiers.reduce((sum,t)=>sum+t.plan.bytes+t.map.bytes+t.mapped.byteLength+t.scratch.byteLength+t.bins.reduce((n,b)=>n+b.byteLength,0),0)};
    }
  }
  return Object.freeze({SpectrumLive,FFTPlan,refinePeak,spectrumPoints,strongestChannels,multiresPoints,VERSION,POINT_COUNT});
});
