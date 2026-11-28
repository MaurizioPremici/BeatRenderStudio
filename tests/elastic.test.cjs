'use strict';
const assert=require('node:assert/strict');const {bassTransients}=require('../offline');const sr=48000;
const synth=f=>Float32Array.from({length:sr*2},(_,i)=>f(i/sr));
const tone=synth(t=>.8*Math.sin(2*Math.PI*45*t));const high=synth(t=>.8*Math.sin(2*Math.PI*3000*t));
const kick=synth(t=>[.2,.7,1.2].reduce((v,start)=>{const d=t-start;return v+(d>=0&&d<.16?.9*Math.sin(2*Math.PI*80*d)*Math.exp(-d/.035):0)},0));
let n=0;function check(x,label){assert.ok(x,label);n++}
const k=bassTransients([kick],sr),s=bassTransients([tone],sr),h=bassTransients([high],sr),q=bassTransients([new Float32Array(sr)],sr);
check(k.hits.length===3,'three synthetic kicks');check(k.hits.every((x,i)=>Math.abs(x.t-[.2,.7,1.2][i])<.025),'onset latency');check(s.hits.length===1,'sustained bass does not retrigger');check(s.at(1.2)<.01,'sustained bass has no ongoing kick');check(s.subAt(1.2)>.5,'sustained sub remains');check(h.hits.length===0,'high tone does not trigger kick');check(h.subAt(1.2)<.05,'high tone has minimal sub');check(q.at(.3)===0&&q.subAt(.3)===0,'silence');check(k.at(.209,.004,.1)>k.at(.209,.04,.1),'attack adjustment');check(k.at(.4,.006,.2)>k.at(.4,.006,.04),'decay adjustment');check(k.at(.23)===k.at(.23),'deterministic');const inv=Float32Array.from(kick,x=>-x),st=bassTransients([kick,inv],sr);check(st.hits.length===3,'out-of-phase stereo not cancelled in kick detector');console.log(`${n} elastic audio assertions passed`);
