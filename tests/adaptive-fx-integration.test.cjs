'use strict';
const fs=require('node:fs'),path=require('node:path');
const A=require('../adaptive-fx'),{FX,COLORS}=require('../core'),P=require('../preset'),T=require('../timeline'),PF=require('../performance'),D=require('../drop'),O=require('../offline');
let n=0;const ok=(x,m)=>{if(!x)throw Error(m);n++},eq=(x,y,m)=>ok(JSON.stringify(x)===JSON.stringify(y),m),reject=f=>{try{f()}catch{n++;return}throw Error("expected rejection")};
const base={version:1,name:"Base",controls:Object.fromEntries(Object.entries(P.PRESET_CONTROLS).map(([k,s])=>[k,s==="boolean"?false:s==="hex"?"#398cff":s[0]])),colors:Object.fromEntries(COLORS.map(([k,,,,v])=>[k,v])),effects:Object.fromEntries(FX.map(([k])=>[k,{on:true,value:10,mode:"constant",band:"bass"}]))};base.controls.end=0;
const config=A.validate({...A.starter(),mode:"hybrid",cues:[{start:10,end:20,label:"Ten distinct FX",effects:Object.fromEntries(FX.slice(0,10).map(([k],i)=>[k,{value:(i+1)*10,mode:"constant",band:"beat"}])),colors:{contrast:140}}]},FX,COLORS);
const p=P.validatePreset({version:1,name:"Director",director:config},base,COLORS,FX);eq(p.director,config,"preset roundtrip");ok(!Object.hasOwn(P.validatePreset({version:1,name:"Legacy"},p,COLORS,FX),"director"),"legacy resets");eq(P.validatePreset(p,base,COLORS,FX),p,"saved preset roundtrip");reject(()=>P.validatePreset({version:1,name:"Bad",director:{...config,mode:"unknown"}},base,COLORS,FX));eq(base.effects,p.effects,"base untouched");
const energy={bass:.8,mid:.4,high:.7,sub:.6,beat:.5},colors=COLORS.map(([k,,,,v])=>k==="hue"?v:v/100),st={fx:base.effects,colors,scoped:{},showVisualizer:true};
let conf=config,regions=[],rec=false,replay=false;
const spectrum={tracks:[Float32Array.from({length:501},()=>.9),Float32Array.from({length:501},()=>.2),Float32Array.from({length:501},()=>.1)],count:501,sr:100,hop:10,duration:50};
const app=fs.readFileSync(path.join(__dirname,'../app.js'),'utf8'),extract=app.slice(app.indexOf("function resolveVisualEffects("),app.indexOf("function prismDriverBlocked()"));
const timeline={get regions(){return regions}};
const UI={isEnabled:()=>!!conf?.enabled,resolve:(t,e,b)=>A.evaluate(conf,spectrum,t,e,b,FX,COLORS)};
const render=new Function("FX","TimelineCore","tlVisibleClips","timeline","performanceRegions","PerformanceCore","DropCore","effectLevels","AdaptiveUI","performanceReplay","performanceIsRecording",extract+"\nreturn resolveVisualEffects;")(FX,T,()=>[],timeline,()=>regions,PF,D,P.effectLevels,UI,()=>replay,()=>rec);
let q=render(energy,15,st);
ok(q.effects.every((v,i)=>Math.abs(v-(i<10?(i+1)/10:0))<1e-8),"ten cues in actual render path");ok(q.colors[1]===1.4,"grade in actual render path");ok(q.adaptive.cue==="Ten distinct FX","diagnostics cue");eq(render(energy,15,st),q,"same source time");ok(render(energy,5,st).adaptive.classification==="bass","auto scene before cue");
regions=[{id:"r",key:"bloom",start:14,end:16,settings:{on:true,value:30,mode:"constant",band:"bass"}}];
ok(Math.abs(render(energy,15,st).effects[0]-.3)<1e-8,"timeline region priority");ok(render(energy,17,st).effects[0]===0,"timeline region gate");
regions=[];conf=null;eq(render(energy,15,st).effects,P.effectLevels(FX,st.fx,energy),"legacy exact");eq(render(energy,15,st).colors,colors,"legacy color");
conf=config;rec=true;ok(render(energy,15,st).adaptive===null,"REC exclusion");rec=false;replay=true;ok(render(energy,15,st).adaptive===null,"replay exclusion");replay=false;
const i=FX.findIndex(x=>x[0]==="ring");conf=A.validate({version:1,mode:"manual",cues:[{start:0,end:20,effects:{ring:{value:90,mode:"constant"}}}]},FX,COLORS);
ok(render(energy,15,{...st,showVisualizer:false}).effects[i]===0,"ring master switch");ok(Math.abs(render(energy,15,st).effects[i]-.9)<1e-10,"ring on");
ok(app.includes("resolveVisualEffects(energy,t,state,sampleTime)"),"preview wiring");
// Execute the current native frame model itself, not an obsolete string literal.
// Both the GPU probe and production export consume frameModel, including actual Director output.
const modelAt=app.indexOf("  function frameModel(t){"),modelEnd=app.indexOf("\n  let probe=",modelAt);
ok(modelAt>=0&&modelEnd>modelAt,"native frame model exists");
const modelSource=app.slice(modelAt,modelEnd),frameState={...st,response:{gain:1},fit:'cover',zoom:1,panX:0,panY:0,ring:{},vignette:0};
const renderClips=[{id:'clip',assetId:'fixture',start:0,track:1,in:0,out:30,speed:1}];
const model=new Function("performanceVisual","sampleDrivenSpectrum","spectrum","fps","reactiveEnergy","resolveVisualEffects","TimelineCore","renderClips","applySensitivity","DropCore","performanceRegions","songGeneration",modelSource+"\nreturn frameModel;")(()=>frameState,()=>({...energy,bands:[.1,.2,.3,.4]}),spectrum,30,O.reactiveEnergy,render,T,renderClips,O.applySensitivity,D,()=>regions,1);
conf=config;regions=[];
const expected=render(energy,15,frameState),native=model(15);
eq(native.args[1],expected.colors,"native export receives actual Director grade");
eq(native.args[2],expected.effects,"native export receives actual Director effects");
eq(native.args[0],15,"native export samples requested source time");
ok(native.hit?.clip.id==="clip","native export selects actual timeline clip");
conf=null;eq(model(15).args[2],P.effectLevels(FX,st.fx,energy),"native export preserves legacy effect path");
ok(app.includes("samples=indices.map(i=>frameModel(start+i/fps).args)"),"GPU parity probe uses native frame model");
ok(app.includes("{hit,args}=frameModel(t)")&&app.includes("activeRenderer.draw(...args)"),"production native export consumes frame model");

// Independent keyframe easing.
const keys=[[0,0],[4,100]];eq(A.valueAt({keyframes:keys,interpolation:'step'},3),0,'step');eq(A.valueAt({keyframes:keys,interpolation:'step'},4),100,'step boundary');eq(A.valueAt({keyframes:keys,interpolation:'linear'},1),25,'linear');eq(A.valueAt({keyframes:keys,interpolation:'smooth'},1),15.625,'smooth');reject(()=>A.validate({version:1,mode:'manual',cues:[{start:0,end:4,effects:{wave:{interpolation:'bad'}}}]},FX,COLORS));
// Actual OfflineSpectrum on synthetic PCM. Not a recording or a perceptual test.
const sr=44100,duration=15,x=new Float32Array(sr*duration);
for(let i=0;i<x.length;i++){const t=i/sr,f=t<3?0:t<7?90:t<11?600:4000;x[i]=f?(.25+.07*Math.sin(t*7))*Math.sin(2*Math.PI*f*t):0}
const o=new O({sampleRate:sr,numberOfChannels:1,getChannelData:()=>x});
const comp=A.compile(o,config.auto);eq(comp.events.map(e=>e.kind),['quiet','bass','mid','high'],'real calibrated PCM');
for(const [t,expected] of [[1,'quiet'],[5,'bass'],[9,'mid'],[13,'high']]){const event=comp.events.filter(e=>e.t<=t).at(-1);eq(event.kind,expected,'PCM section '+t)}
const example=JSON.parse(fs.readFileSync(path.join(__dirname,'../docs/presets/09_Adaptive_Cinema.json'),'utf8'));
const v=P.validatePreset(example,base,COLORS,FX);eq(Object.keys(v.director.cues[1].effects).length,10,'ten effects in demo');
const plan=JSON.parse(fs.readFileSync(path.join(__dirname,'../docs/diagnostics/test-adaptive-director-04.json'),'utf8'));for(const s of plan.steps)if(s.op==='preset')P.validatePreset(s.preset,base,COLORS,FX);
ok(plan.steps.filter(s=>s.op==='segment').length===7,'diagnostic coverage');
console.log(n+' adaptive integration assertions passed');
