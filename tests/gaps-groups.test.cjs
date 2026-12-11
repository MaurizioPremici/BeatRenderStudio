'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const T=require('../timeline'),{FX,FX_GROUPS}=require('../core');
let n=0;const eq=(a,b)=>{assert.deepEqual(a,b);n++};
const keys=FX_GROUPS.flatMap(g=>g[2]);eq(keys.length,36);eq(new Set(keys).size,36);eq([...keys].sort(),FX.map(f=>f[0]).sort());
const clips=[{id:'p',assetId:'p',start:1,track:1,in:0,out:2,speed:1},{id:'v',assetId:'v',start:4,track:1,in:0,out:1,speed:1}];
for(const fps of [30,60]){const runs=T.rangesFor(clips,0,fps,6*fps);eq(runs.map(r=>[r.blank||false,r.count]),[[true,fps],[false,2*fps],[true,fps],[false,fps],[true,fps]]);eq(T.videoPlan(clips,5,fps,fps),{start:5,count:fps,preload:false});eq(T.rangesFor(clips,5,fps,fps),[{index:-1,blank:true,count:fps}])}
for(const t of [0,.99,3,3.5,5,6])eq(T.locate(clips,t),null);
const ui=fs.readFileSync(require.resolve('../timeline-ui.js'),'utf8'),src=ui.slice(ui.indexOf('function tlPreview('),ui.indexOf('function tlFrame('));
const calls=[],timeline={clips,assets:[{id:'p',kind:'image',image:{complete:true,naturalWidth:10}},{id:'v',kind:'image',image:{complete:true,naturalWidth:10}}]};let visible=clips;
const ctx=vm.createContext({performance:require('node:perf_hooks').performance,TimelineCore:T,tlVisibleClips:()=>visible,timeline,exporting:false,renderer:{rawImage:(w,h,b)=>calls.push(['black',...b]),image:()=>calls.push(['image'])},audio:{paused:false}});vm.runInContext(src,ctx);
ctx.tlPreview(2);eq(calls.at(-1),['image']);eq(Number.isFinite(timeline.assets[0].textureUploadMs),true);ctx.tlPreview(3);eq(calls.at(-1),['black',0,0,0,255]);eq(timeline.blank,true);ctx.tlPreview(4);eq(calls.at(-1),['image']);ctx.tlPreview(5);eq(timeline.blank,true);ctx.tlPreview(2);eq(timeline.blank,false);visible=[];ctx.tlPreview(2);eq(timeline.blank,true);
const app=fs.readFileSync(require.resolve('../app.js'),'utf8');const make=(tag,attrs={},text='')=>({tag,...attrs,textContent:text,children:[],dataset:{},append(...a){this.children.push(...a)}});const groupCtx=vm.createContext({FX_GROUPS,make});vm.runInContext(app.slice(app.indexOf('let lastGroupedFX'),app.indexOf('function controls()')),groupCtx);const root=()=>make('section');let r=root(),targets=groupCtx.buildFXGroups(r,null,new Map());eq(targets.size,36);eq(r.children.every(x=>!x.open),true);r=root();groupCtx.buildFXGroups(r,{key:'noise'},new Map([['motion',true]]));eq(r.children.filter(x=>x.open).map(x=>x.dataset.group),['crt','motion']);r=root();groupCtx.buildFXGroups(r,{key:'noise'},new Map([['motion',true]]));eq(r.children.filter(x=>x.open).map(x=>x.dataset.group),['motion']);
eq(app.includes('const blank=!!(timeline.clips.length&&timeline.blank)'),true);eq(app.includes('if(blank)renderer.clearBlack();else{'),true);eq(app.includes('timeline.clips.length&&!hit)activeRenderer.clearBlack()'),true);eq(app.includes('plan.preload'),false);
console.log(n+' gap and effect group assertions passed (model and simulated UI)');
