'use strict';
const assert=require('node:assert/strict');const FFT=require('../offline');const {bassTransients,applySensitivity,reactiveEnergy}=FFT;const sr=48000;
let n=0;function check(x,label){assert.ok(x,label);n++}
const synth=(f,sec=2)=>Float32Array.from({length:sr*sec},(_,i)=>f(i/sr));const buffer=(...ch)=>({sampleRate:sr,numberOfChannels:ch.length,getChannelData:i=>ch[i]});
let seed=123;const rand=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/2**32*2-1};
// Dense hard-limited mixture: sustained bass, decaying kicks, noisy hats.
const mix=synth(t=>{const d=t%.5;return Math.tanh(3*(.8*Math.sin(2*Math.PI*72*d)*Math.exp(-d/.055)+.38*Math.sin(2*Math.PI*50*t)+rand()*(.13+.16*Math.exp(-((t+.25)%.5)/.045))))*.85},8);
const spec=new FFT(buffer(mix));const hits=spec.transients.hits;
check(hits.length===16,'16 kicks, no extra on this dense fixture');check(hits.every((h,i)=>Math.abs(h.t-i*.5)<.03),'kick timing');
const frames=Array.from({length:420},(_,i)=>({...spec.at(.5+i/60,60)}));
for(const key of ['bass','high','sub','beat']){const values=frames.map(x=>x[key]);check(values.every(x=>Number.isFinite(x)&&x>=0&&x<=1),key+' bounded');check(Math.max(...values)-Math.min(...values)>.10,key+' dynamics');check(values.filter(x=>x>.99).length<values.length*.05,key+' not pinned');}
check(spec.at(2.04,60).beat>spec.at(2.35,60).beat+.35,'kick attack and decay');
const louder=frames.map(e=>reactiveEnergy(e,2));check(louder.every(e=>e.bass<1&&e.high<1),'sensitivity does not clip normal frames');check(applySensitivity(.8,2)>applySensitivity(.6,2),'sensitivity preserves ordering');check(applySensitivity(0,2)===0,'silence stays zero');
const steady=synth(t=>.8*Math.sin(2*Math.PI*30*t));check(bassTransients([steady],sr).hits.length===1,'steady sub not false kicks');const high=synth(t=>.8*Math.sin(2*Math.PI*1000*t));check(bassTransients([high],sr).hits.length===0,'mid-only tone not kick');
const inv=Float32Array.from(mix,x=>-x),stereo=new FFT(buffer(mix,inv));check(Math.abs(stereo.at(2.1,30).bass-spec.at(2.1,60).bass)<1e-5,'stereo phase safe');check(Math.abs(stereo.at(2.1,30).high-spec.at(2.1,60).high)<1e-5,'stereo high phase safe');
const before={...spec.at(2.04,30),bands:[...spec.at(2.04,30).bands]};spec.at(7.5,60);const after=spec.at(2.04,60);check(before.beat===after.beat&&before.bass===after.bass&&before.bands.every((v,i)=>v===after.bands[i]),'seek/FPS deterministic');
const silence=new FFT(buffer(new Float32Array(sr)));check(Object.values(reactiveEnergy(silence.at(.5,60),2)).every(v=>v===0),'silence');
console.log(`${n} dynamic audio assertions passed; detected ${hits.length}/16 synthetic kicks`);
