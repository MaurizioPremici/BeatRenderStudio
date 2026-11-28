'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs');
const O=require('../offline'),R=require('../rhythm');
const sr=16000;let n=0;const ok=(x,m)=>{assert.ok(x,m);n++};
for(const bpm of [92,120,168,190]){
 const period=60/bpm,sec=period*24,x=Float32Array.from({length:Math.round(sr*sec)},(_,i)=>{const t=i/sr,d=t%period,off=(d+period*.62)%period;return Math.tanh(2.5*(.9*Math.sin(2*Math.PI*75*d)*Math.exp(-d/.045)+.25*Math.sin(2*Math.PI*40*t)+.52*Math.sin(2*Math.PI*95*off)*Math.exp(-off/.025)+.1*Math.sin(2*Math.PI*3000*t)*Math.exp(-((d+period/2)%period)/.01)))});
 const raw=O.bassTransients([x],sr),auto=R.rhythmHits(raw.hits,sec),expected=Array.from({length:24},(_,i)=>i*period);
 const good=expected.filter(t=>auto.hits.some(h=>Math.abs(h.t-t)<.045)).length;
 ok(good===24,`all 24 hits at ${bpm}`);ok(auto.hits.length===24,`no extra hits at ${bpm}`);ok(Math.abs(auto.bpm-bpm)<.3,`tempo ${bpm}`);ok(auto.hits.every(h=>raw.hits.includes(h)),'no invented automatic attacks');
 console.log(`${bpm} BPM: raw ${raw.hits.length}, rhythm ${auto.hits.length}, expected 24`);
}
const sparse=[{t:.1,strength:.8},{t:.47,strength:.7},{t:1.22,strength:.9}];ok(R.rhythmHits(sparse,2).hits.length===3,'irregular/sparse fallback');ok(!R.rhythmHits(sparse,2).locked);ok(R.rhythmHits([],10).hits.length===0);
const hits=[{t:0,strength:.5}];for(const g of [.1,1,2,12]){const peak=R.pulseSample(hits,.006,.006,.075,g),tail=R.pulseSample(hits,.081,.006,.075,g);ok(Math.abs(tail/peak-Math.exp(-1))<1e-12,'gain does not stretch decay');}ok(R.pulseSample(hits,.08,.006,.075,0)===0);ok(R.pulseSample(hits,.006,.006,.075,12)>R.pulseSample(hits,.006,.006,.075,1));
const grid=t=>R.gridSample(t,10,120,.2,.006,.075,1);ok(grid(.206)>.89);ok(grid(.706)>.89);ok(grid(.199)===0);ok(grid(.45)<.05);ok(grid(10)===0);ok(R.gridSample(.5,10,0,0,.006,.075,1)===0);
const b={sampleRate:sr,numberOfChannels:1,getChannelData:()=>new Float32Array(sr*2)},s=new O(b);const response={mode:'grid',bpm:120,phase:.2,offset:.05,gain:12,attack:.006,decay:.075};const e=s.at(.256,30,response);ok(e.beat>.89&&e.beatBoost>.98);ok(s.at(.206,60,response).beat===0);ok(O.reactiveEnergy(e,12).beat===e.beatBoost);ok(O.reactiveEnergy(e,1).beat===e.beat);ok(O.reactiveEnergy(e,0).beat===0);ok(s.at(.256,60,response).beat===e.beat);ok(s.at(.256,60,{mode:'rhythm'}).beat===0);
const {triggerInfo}=require('../spectrum');const fx={on:true,value:40,band:'beat',mode:'react'};ok(triggerInfo('Zoom',fx,{beat:.5},false,'grid').range===null);ok(triggerInfo('Zoom',fx,{beat:.5},false,'grid').text.includes('not a frequency band'));ok(triggerInfo('Zoom',fx,{beat:.5},false,'rhythm').text.includes('rhythm-filtered'));
const html=fs.readFileSync(require.resolve('../index.html'),'utf8');ok(html.indexOf('src="rhythm.js"')<html.indexOf('src="offline.js"'));for(const key of ['beatMode','beatBpm','beatPhase','beatOffset','beatAnchor'])ok(html.includes('id="'+key+'"'));
console.log(`${n} rhythm assertions passed (synthetic audio, tempo, deterministic pulse sampling; no real-song ground truth)`);
