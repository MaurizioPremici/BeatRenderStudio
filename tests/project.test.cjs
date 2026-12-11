'use strict';
const assert=require('node:assert/strict');
const P=require('../project-core'),T=require('../timeline'),D=require('../drop'),C=require('../cue-core'),DJ=require('../dj-core'),Theme=require('../theme-core'),A=require('../adaptive-fx'),O=require('../spectrum-overlay');
const {COLORS,FX}=require('../core'),{PRESET_CONTROLS,validatePreset}=require('../preset');
const copy=x=>JSON.parse(JSON.stringify(x));
const base={version:1,name:'Portable project',controls:Object.fromEntries(Object.entries(PRESET_CONTROLS).map(([k,s])=>[k,s==='boolean'?false:s==='hex'?'#398cff':s[0]])),colors:Object.fromEntries(COLORS.map(([k,,,,v])=>[k,v])),effects:Object.fromEntries(FX.map(([k])=>[k,{on:false,value:0,mode:'constant',band:'beat'}]))};
Object.assign(base.controls,{start:.123456,end:9.876543,fps:'30',codec:'mp4',audioDriver:'hybrid'});
base.effects.zoom={on:true,value:72,mode:'react',band:'beat'};
const deps={timeline:T,drop:D,cue:C,fx:FX,colors:COLORS,controls:PRESET_CONTROLS,validatePreset:p=>validatePreset(p,base,COLORS,FX,true),validateDJ:p=>DJ.validate(p,DJ.defaults()),validateTheme:p=>{assert.deepStrictEqual(Theme.normalize(p),p)}};
const settings={on:true,value:77,mode:'react',band:'bass'};
const model={clips:[{id:'still',assetId:'photo-a',start:0,track:1,in:0,out:12,speed:1,fadeIn:.25,fadeOut:.4,fadeOutType:'black'},{id:'video',assetId:'video-b',start:2,track:2,in:1,out:7,speed:1.5,fadeInType:'wipe-left'}],regions:[{id:'fx',key:'zoom',clipId:'still',start:1,end:3,settings},{id:'drop',key:'drop',clipId:null,start:4,end:5,drop:D.builtins[0]},{id:'pad',key:'pad',clipId:null,start:7,end:7.4,pad:{key:'zoom',name:'Zoom',intensity:85}}],hiddenTracks:[2],selected:'still',selectedFX:'fx',selectedFXIds:['fx']};
const cue={id:'cue-1',time:4.25,name:'Drop',color:'#e55757'};
const state={assets:[{id:'photo-a',name:'Still.png',kind:'image',duration:7200,width:1920,height:1080},{id:'video-b',name:'Video.mov',kind:'video',duration:12,width:1280,height:720}],hasMusic:true,hasLogo:true,musicDuration:15,preset:base,presetPicker:'Custom',presetText:'User draft',timeline:model,undo:[JSON.stringify({...model,regions:[],selectedFX:null,selectedFXIds:[]})],redo:[],razor:false,cues:{current:{cues:[cue],selected:'cue-1',serial:1},undo:[{cues:[],selected:null,serial:0}],redo:[],collapsed:false},drop:{preset:D.builtins[0],picker:'0',saved:'',text:'drop draft'},dj:DJ.defaults(),transport:{in:2,out:11,loop:true,monitorMuted:false},cursor:4.25,ui:{performanceEffect:'zoom',performanceDuration:.4,performanceIntensity:100,cueSnap:true,cueTolerance:80,audioVolume:.65,timelineZoom:4,transitionDuration:1},take:null,replay:false,collapsedTracks:[2],panels:{mediaPanel:true,exportPanel:false},workspace:{left:280,right:260,preview:480},theme:Theme.normalize(null),fxTab:true,djOpen:false};
let n=0;
function check(v,label){assert.ok(v,label);n++}
function reject(p,label){assert.throws(()=>P.validate(p,deps),undefined,label);n++}
for(const version of ['0.9.7','1.0.0','99.0.0','build-unknown']){
 const p=P.envelope(state,version),round=P.validate(JSON.parse(JSON.stringify(p)),deps);assert.deepStrictEqual(round,p);n++;check(round.state.timeline.clips[1].speed===1.5,'clip speed');check(round.state.preset.controls.start===.123456,'exact export range');
}
const advanced=P.envelope(state,'0.9.7');advanced.state.preset.director=A.starter();advanced.state.preset.fxLab={version:1,enabled:true,effects:{}};advanced.state.preset.spectrumOverlay={...O.defaults};assert.deepStrictEqual(P.validate(advanced,deps),advanced);n++;
const p=P.envelope(state,'0.9.7');check(p.state!==state,'independent snapshot');p.state.timeline.clips[0].in=4;check(state.timeline.clips[0].in===0,'no original mutation');
for(const [label,edit] of [
 ['future schema',q=>q.schemaVersion=2],['unknown field',q=>q.state.futureFeature={enabled:true}],['missing control',q=>delete q.state.preset.controls.zoom],['missing source',q=>q.state.timeline.clips[0].assetId='missing'],['duplicate asset',q=>q.state.assets.push(copy(q.state.assets[0]))],['duplicate clip',q=>q.state.timeline.clips.push(copy(q.state.timeline.clips[0]))],['orphan FX',q=>q.state.timeline.regions[0].clipId='missing'],['unknown FX',q=>q.state.timeline.regions[0].key='futureFX'],['invalid range',q=>q.state.timeline.clips[1].out=100],['invalid history',q=>q.state.undo=['{}']],['invalid cue',q=>q.state.cues.current.cues[0].time=20],['invalid DJ',q=>q.state.dj.unknown=42],['replay without take',q=>q.state.replay=true],['invalid transport',q=>q.state.transport.loop='true'],['unsupported UI',q=>q.state.ui.performanceEffect='future'],['invalid skin',q=>q.state.theme.themeId='unknown'],['unsafe object key',q=>q.state.panels=JSON.parse('{"__proto__":{}}')]]){
 const q=P.envelope(state,'1.2.3');edit(q);reject(q,label);
}
const take=P.envelope(state,'0.9.7');take.state.take={version:1,start:1,end:9,keys:[{t:1,state:{colors:[1,1,1,1,1,1,1,0,0],fx:copy(base.effects),scoped:{fx:settings},showVisualizer:false,fit:'cover',zoom:1,panX:0,panY:0,vignette:0,ring:{elastic:1,elasticAmount:1,kickImpact:1,subGain:1,shapeDistortion:1,coreOpacity:1,orbitSpeed:1,x:.5,y:.5,size:.2,width:.005,tint:[1,.5,0],response:1,glow:1,logoScale:.5,logoOpacity:1},response:{attack:.005,decay:.085,mode:'rhythm',bpm:120,phase:0,offset:0,gain:6,driver:'hybrid',hold:.018}}}],pads:[copy(model.regions[2])]};take.state.replay=true;
assert.deepStrictEqual(P.validate(take,deps),take);n++;
const invalid=copy(take);invalid.state.take.keys[0].state.ring.tint[0]=10;reject(invalid,'invalid recorded parameters');
assert.throws(()=>validatePreset({version:1,name:'strict',controls:{zoom:1.123}},base,COLORS,FX));n++;
const legacy=P.envelope(state,'0.9.7');legacy.state.workspace.mediaOpen=true;delete legacy.state.panels.mediaPanel;
const migrated=P.validate(legacy,deps);check(migrated.state.panels.mediaPanel===true,'legacy panel migrated');check(!Object.hasOwn(migrated.state.workspace,'mediaOpen'),'retired preference removed');check(legacy.state.workspace.mediaOpen===true,'source file unchanged');assert.deepStrictEqual(migrated.state.timeline,state.timeline);n++;
legacy.state.panels.mediaPanel=false;check(P.validate(legacy,deps).state.panels.mediaPanel===false,'explicit panel state wins');
const future=copy(legacy);future.state.workspace.futureFeature=true;reject(future,'unknown workspace field');legacy.state.workspace.mediaOpen='false';reject(legacy,'malformed legacy field');
console.log(n+' portable project model assertions passed');

// Optional schema-1 lyrics extension is validated and round-trips; old
// projects still return byte-equivalent state without a synthetic extension.
const Lyrics=require('../lyrics-core');
const withText=P.envelope({...state,lyrics:Lyrics.edit(Lyrics.empty(),[{type:'add',start:1,end:3,text:'Test title'}],15,()=> 'caption-1')},'0.9.10');
assert.deepStrictEqual(P.validate(withText,deps),withText);
const invalidText=copy(withText);invalidText.state.lyrics.cues[0].end=16;reject(invalidText,'text outside source music duration');
const invalidStyle=copy(withText);invalidStyle.state.lyrics.style.font='unknown';reject(invalidStyle,'invalid typography');
assert.ok(!Object.hasOwn(P.validate(P.envelope(state,'0.9.8'),deps).state,'lyrics'));
console.log('PASS schema-1 optional lyrics extension and legacy compatibility');

const Motion=require('../clip-motion');
const withMotion=copy(withText);withMotion.state.timeline.clips[0].motion=Motion.preset('Slow push',withMotion.state.timeline.clips[0]);assert.deepStrictEqual(P.validate(withMotion,deps),withMotion);
const badMotion=copy(withMotion);badMotion.state.timeline.clips[0].motion.keys[0].zoom=99;reject(badMotion,'invalid clip framing');
console.log('PASS source-anchored clip camera keys survive portable project validation');
