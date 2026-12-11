'use strict';
// Simulated renderer integration: actual adapter + actual validators,
// deliberately injected UI errors to exercise readback and rollback.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {FX,COLORS}=require('../core.js'),{validatePreset,PRESET_CONTROLS}=require('../preset.js');
const FXLabCore=require('../fx-lab.js'),AdaptiveFX=require('../adaptive-fx.js'),SpectrumOverlayCore=require('../spectrum-overlay.js'),MCPVisualCore=require('../mcp-visual-core.js');
const copy=x=>JSON.parse(JSON.stringify(x));
const els=Object.fromEntries(Object.entries(PRESET_CONTROLS).map(([k,s])=>[k,s==='boolean'?{checked:false}:{value:String(s==='hex'?'#123456':s[0]),dispatchEvent(){}}]));
els.end.value='0';els.softVignette.value='40';els.showVisualizer.checked=true;
const fxValues=Object.fromEntries(FX.map(([id])=>[id,{on:true,value:55,mode:'both',band:'beat'}]));
const colorValues=Object.fromEntries(COLORS.map(([id,,,,v])=>[id,v]));
let director=AdaptiveFX.starter(),fxLab={version:1,enabled:true,effects:{[FXLabCore.ids[0]]:FXLabCore.defaults(FXLabCore.ids[0],true)}},overlay=SpectrumOverlayCore.validate({enabled:true}),solo=false,failOnce=false;
const snapshot=()=>copy({version:1,name:'Test',controls:Object.fromEntries(Object.entries(PRESET_CONTROLS).map(([k,s])=>[k,s==='boolean'?els[k].checked:s==='hex'||typeof s[0]!=='number'?els[k].value:Number(els[k].value)])),colors:colorValues,effects:fxValues,...(director?{director}:{}),fxLab,spectrumOverlay:overlay});
const no=()=>{};
const env={FX,COLORS,validatePreset,PRESET_CONTROLS,FXLabCore,AdaptiveFX,SpectrumOverlayCore,MCPVisualCore,fxValues,colorValues,snapshot,$:k=>els[k]??{},AdaptiveUI:{snapshot:()=>copy(director),set:v=>{director=copy(v)},assertAvailable:no,isEnabled:()=>!!director?.enabled},FXLabUI:{snapshot:()=>copy(fxLab),set:v=>{fxLab=copy(v)},assertAvailable:no,soloActive:()=>solo},SpectrumOverlayUI:{snapshot:()=>copy(overlay),set:v=>{overlay=copy(v)},assertAvailable:no},controls:()=>{if(failOnce){failOnce=false;throw Error('injected UI failure')}},enabled:no,readJSON:no,updateSensitivityLabel:no,updateVignetteLabel:no,updateBeatSync:no,syncAudioMix:no,previewSize:no,spec:no,Event:class{}};
const code=fs.readFileSync(path.resolve(__dirname,'../mcp-full-control-ui.js'),'utf8');
const adapter=new Function(...Object.keys(env),code+'\nreturn MCPFullControl;')(...Object.values(env));
const revision=()=>JSON.stringify(snapshot()),api={revision,idle:no,requireRevision:a=>{if(a.revision!==revision())throw Error('stale revision')}};
const call=(name,args)=>adapter.call(name,{revision:revision(),...args},api);
(async()=>{
 const baseline=snapshot(),oldRev=revision();
 await call('set_global_effects',{effects:{bloom:{on:false}}});
 assert.equal(snapshot().effects.bloom.on,false);assert.deepEqual(snapshot().director,baseline.director);assert.deepEqual(snapshot().fxLab,baseline.fxLab);assert.deepEqual(snapshot().colors,baseline.colors);
 await assert.rejects(adapter.call('set_color_grading',{revision:oldRev,colors:{brightness:123}},api),/stale/);
 await call('set_color_grading',{colors:{brightness:123}});assert.equal(snapshot().colors.brightness,123);assert.deepEqual(snapshot().fxLab,baseline.fxLab);
 const state=JSON.stringify(snapshot());failOnce=true;
 await assert.rejects(call('set_color_grading',{colors:{brightness:155}}),/rolled back/);assert.equal(JSON.stringify(snapshot()),state);
 solo=true;await assert.rejects(call('set_fx_lab',{settingsJson:'{"enabled":false}'}),/Solo/);assert.equal(JSON.stringify(snapshot()),state);solo=false;
 await call('reset_visual_effects',{scopes:['all_global']});const p=snapshot();assert.ok(Object.values(p.effects).every(v=>!v.on));assert.equal(p.controls.softVignette,0);assert.equal(p.director.enabled,false);assert.equal(p.fxLab.enabled,false);assert.equal(p.spectrumOverlay.enabled,false);assert.equal(p.controls.showVisualizer,false);
 await call('set_editor_controls',{controls:{sensitivity:321}});assert.equal(snapshot().controls.sensitivity,321);assert.deepEqual(snapshot().effects,p.effects);
 await call('set_director',{directorJson:'null',replaceExisting:true});assert.equal(snapshot().director,undefined);assert.deepEqual(snapshot().fxLab,p.fxLab);
 console.log('PASS actual MCP visual adapter, stale revisions, scope preservation and injected UI rollback (simulated renderer)');
})().catch(e=>{console.error(e);process.exitCode=1});
