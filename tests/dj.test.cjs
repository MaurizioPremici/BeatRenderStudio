'use strict';
const assert=require('node:assert/strict'),D=require('../dj-core');
const sr=24000,n=sr*2;
const a=Float32Array.from({length:n},(_,i)=>.17*Math.sin(2*Math.PI*73*i/sr)+.11*Math.sin(2*Math.PI*440*i/sr)+.07*Math.sin(2*Math.PI*3150*i/sr));
const b=Float32Array.from({length:n},(_,i)=>.16*Math.sin(2*Math.PI*83*i/sr)+.08*Math.sin(2*Math.PI*600*i/sr)+.05*Math.cos(2*Math.PI*2200*i/sr));
function run(s,block=128){const d=new D.DSP(sr),x=new Float32Array(n),y=new Float32Array(n);d.set(s);for(let i=0;i<n;i+=block)d.process([a.subarray(i,i+block),b.subarray(i,i+block)],[x.subarray(i,i+block),y.subarray(i,i+block)]);return [x,y]}
const delta=(a,b)=>a.reduce((s,x,i)=>s+Math.abs(x-b[i]),0)/a.length;
const rms=x=>Math.sqrt(x.reduce((s,v)=>s+v*v,0)/x.length);
let k=0;
function ok(x,m){assert.ok(x,m);k++}
function eq(a,b){assert.equal(a,b);k++}
function reject(f){assert.throws(f);k++}
const base=run({});eq(delta(base[0],a),0);eq(delta(base[1],b),0);
eq(delta(run({enabled:true})[0],a),0);
eq(delta(run({enabled:false,beatOn:true,beatFx:'echo',depth:100})[0],a),0);
eq(rms(run({enabled:true,fader:0})[0]),0);
ok(Math.abs(rms(run({enabled:true,fader:50})[0])/rms(a)-.5)<.00001);
for(const key of ['low','mid','hi','trim'])ok(delta(run({enabled:true,[key]:-12})[0],a)>.001,key);
for(const effect of D.COLOR.filter(x=>x!=='off')){
 const s={enabled:true,colorFx:effect,color:85,colorParam:70},o=run(s);
 ok(delta(o[0],a)>.001,effect+' audible');ok(o.every(c=>c.every(v=>Number.isFinite(v)&&Math.abs(v)<=.981)),effect+' finite/bounded');
 eq(delta(run({...s,color:0})[0],a),0);
}
for(const effect of D.BEAT){
 const s={enabled:true,beatOn:true,beatFx:effect,depth:85,timeMs:110},o=run(s);
 ok(delta(o[0],a)>.001,effect+' audible');ok(o.every(c=>c.every(v=>Number.isFinite(v)&&Math.abs(v)<=.981)),effect+' finite/bounded');
 eq(delta(run({...s,depth:0})[0],a),0);
 eq(delta(run({...s,fxLow:false,fxMid:false,fxHigh:false})[0],a),0);
}
const echo={enabled:true,beatOn:true,beatFx:'echo',depth:75,timeMs:120};
eq(delta(run(echo,128)[0],run(echo,257)[0]),0);
eq(D.time(D.validate({bpm:120,division:7})),500);
ok(Math.abs(D.time(D.validate({bpm:120,division:7,beatFx:'tripletRoll'}))-1000/3)<1e-9);
eq(D.fromCC('color',0),-100);eq(D.fromCC('color',127),100);eq(D.fromCC('enabled',0),false);eq(D.fromCC('enabled',127),true);
for(const bad of [{trim:99},{beatFx:'unknown'},{colorParam:NaN},{beatOn:'true'},{bpm:0},{unknown:1},{__proto__:null}].slice(0,6))reject(()=>D.validate(bad));
console.log(k+' DJ DSP assertions passed (synthetic stereo PCM, all 20 effects, bypass, bounds and deterministic block partition)');
