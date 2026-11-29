'use strict';
// A single real audio channel. Rotaries, buttons and fader share a validated state
// interface that a future MIDI host can call. No hardware permissions are requested.
const DJMixer=(()=>{
 const D=BeatRenderDJCore, by=id=>document.getElementById(id);
 let settings=D.defaults(), graph=null, connecting=null, revision=0, applied=0, effective=D.defaults(), error=null, taps=[], pad=null, monitoring=false, telemetryData=null;
 const listeners=new Set(), knobs=new Map(), buttons=new Map();
 const labels={off:'OFF',space:'SPACE',dubEcho:'DUB ECHO',sweep:'SWEEP',noise:'NOISE',crush:'CRUSH',filter:'FILTER',delay:'DELAY',echo:'ECHO',pingPong:'PING PONG',spiral:'SPIRAL',helix:'HELIX',reverb:'REVERB',flanger:'FLANGER',phaser:'PHASER',tripletFilter:'TRIPLET FILTER',trans:'TRANS',roll:'ROLL',tripletRoll:'TRIPLET ROLL',mobius:'MOBIUS'};
 const blocked=()=>exporting||performanceIsRecording()||performanceReplay();
 const snap=()=>({...settings});
 const read=()=>({requested:snap(),effective:{...effective},ready:!!graph,error,revision,applied,telemetry:telemetryData,hardware:'adapter only; no device connected'});
 const audioSettings=()=>snap();
 const dry=()=>D.defaults();
 function status(){
  const el=by('djStatus');if(!el)return;
  el.textContent=error?'AUDIO FX UNAVAILABLE · '+error:blocked()?'AUDIO FX BYPASSED DURING VISUAL REC/REPLAY OR LOCKED DURING EXPORT':graph?(settings.enabled?'LIVE · SOURCE ANALYSIS UNCHANGED':'BYPASS · ORIGINAL AUDIO'):'ENGINE INITIALIZES ON PLAY';
  by('djEngineLed').classList.toggle('on',!!graph&&!error);
 }
 function route(wet){
  if(!graph)return;const t=graph.ctx.currentTime;
  graph.dry.gain.setTargetAtTime(wet?0:1,t,.008);
  graph.wet.gain.setTargetAtTime(wet?1:0,t,.008);
 }
 function sync(){
  if(!graph)return;
  const target=performanceIsRecording()||performanceReplay()?dry():snap(),rev=++revision;
  if(D.neutral(target)||error){route(false);effective=dry()}
  graph.pending={rev,target};graph.node.port.postMessage({type:'settings',settings:target,revision:rev});status();
 }
 async function connect(ctx,analyser,dryGain,bassShelf,wetGain){
  if(graph||connecting||error)return connecting;
  connecting=(async()=>{
   let node,dryPath,wetPath,meter,removedDry=false,removedWet=false;
   try{
    if(!ctx.audioWorklet||typeof AudioWorkletNode==='undefined')throw Error('AudioWorklet unavailable');
    await ctx.audioWorklet.addModule(new URL('dj-worklet.js',location.href));
    node=new AudioWorkletNode(ctx,'beatrender-dj',{numberOfInputs:1,numberOfOutputs:1,outputChannelCount:[2],channelCount:2,channelCountMode:'explicit'});
    dryPath=ctx.createGain();wetPath=ctx.createGain();meter=ctx.createAnalyser();
    meter.fftSize=1024;dryPath.gain.value=0;wetPath.gain.value=0;
    node.port.onmessage=e=>{
     if(!graph||graph.node!==node)return;
     if(e.data?.type==='error'){error=String(e.data.message||'Audio DSP error');route(false);effective=dry();status();return}
     if(e.data?.type==='telemetry'){telemetryData=e.data.data;return}
     if(e.data?.type==='applied'&&e.data.revision===graph.pending?.rev){applied=e.data.revision;effective=error?dry():{...graph.pending.target};route(!D.neutral(effective)&&!error);status()}
    };
    node.onprocessorerror=()=>{error='Audio processor stopped';route(false);effective=dry();status()};
    // The existing analyser is upstream of the DJ. This graph only changes sound.
    analyser.connect(dryPath);analyser.connect(node);node.connect(wetPath);
    for(const n of [dryPath,wetPath]){n.connect(dryGain);n.connect(bassShelf)}
    analyser.disconnect(dryGain);removedDry=true;analyser.disconnect(bassShelf);removedWet=true;
    dryGain.connect(meter);wetGain.connect(meter);dryPath.gain.value=1;
    graph={ctx,node,dry:dryPath,wet:wetPath,meter,data:new Float32Array(meter.fftSize),pending:null};
    node.port.postMessage({type:'telemetry',enabled:monitoring});sync();
   }catch(e){
    if(graph)route(false);else{for(const n of [node,dryPath,wetPath])if(n){try{analyser.disconnect(n)}catch{}try{n.disconnect()}catch{}}if(meter){try{dryGain.disconnect(meter)}catch{}try{wetGain.disconnect(meter)}catch{}}if(removedDry)analyser.connect(dryGain);if(removedWet)analyser.connect(bassShelf)}
    error=String(e.message||e);effective=dry();status()}
   finally{connecting=null}
  })();return connecting;
 }
 function notify(action,before,after,origin){
  const detail={id:'dj.'+action,before,after,origin:origin||'ui'};
  for(const fn of listeners)try{fn(detail)}catch{}
  document.dispatchEvent(new CustomEvent('beatrender-dj-action',{detail}));
 }
 function set(patch,origin='ui',force=false){
  if(!force&&blocked())throw Error('Stop visual REC/replay or export first');
  const before=snap(),next=D.validate(patch,settings);settings=next;render();sync();
  for(const k of Object.keys(patch))if(before[k]!==next[k])notify(k,before[k],next[k],origin);
  return snap();
 }
 function command(id,origin='ui'){
  if(id==='reset')return set(D.defaults(),origin);
  if(id==='tap'){
   const t=performance.now();if(taps.length&&t-taps.at(-1)>2000)taps=[];
   taps.push(t);taps=taps.slice(-5);if(taps.length>=3){const avg=(taps.at(-1)-taps[0])/(taps.length-1);set({bpm:Math.max(40,Math.min(300,Math.round(600000/avg)/10)),timeMs:0},origin)}
   notify('tap',null,taps.length,origin);return snap();
  }
  if(id==='beatPrev'||id==='beatNext')return set({division:Math.max(0,Math.min(D.DIV.length-1,settings.division+(id==='beatPrev'?-1:1))),timeMs:0},origin);
  if(id==='beatSync')return set({timeMs:0},origin);
  throw Error('Unknown DJ action');
 }
 const perform=fn=>{try{fn()}catch(e){by('djStatus').textContent=String(e.message||e)}};
 function displayValue(k,v){
  if(k==='beatFx'||k==='colorFx')return labels[v]||v;
  if(k==='division'){const a=['1/16','1/8','1/4','1/3','1/2','2/3','3/4','1','2','4','8','16'];return a[v]}
  if(k==='timeMs')return v===0?'SYNC':v+' ms';
  if(k==='bpm')return Number(v).toFixed(1);
  if(['trim','hi','mid','low'].includes(k))return (v>0?'+':'')+v+' dB';
  return String(v)+(k==='color'?'':'%');
 }
 function el(tag,cls,text){const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n}
 function knob(k,label,root){
  const spec=D.SPEC[k],numeric=typeof spec[0]==='number',min=numeric?spec[0]:0,max=numeric?spec[1]:spec.length-1,step=numeric?spec[2]:1,def=D.defaults()[k];
  const value=()=>numeric?settings[k]:spec.indexOf(settings[k]);
  const apply=n=>{const x=Math.max(min,Math.min(max,min+Math.round((n-min)/step)*step));set({[k]:numeric?Math.round(x*1e6)/1e6:spec[Math.round(x)]})};
  const item=el('div','djKnobControl'),title=el('label','djKnobLabel',label),dial=el('button','djKnob'),out=el('output','djKnobValue'),reset=el('button','djReset','↺');
  dial.type='button';dial.setAttribute('role','slider');dial.setAttribute('aria-label',label);dial.setAttribute('aria-valuemin',min);dial.setAttribute('aria-valuemax',max);dial.dataset.diagId='dj.'+k;
  const pointer=el('span','djKnobPointer');dial.append(pointer);reset.type='button';reset.title='Reset '+label+' to '+displayValue(k,def);reset.setAttribute('aria-label',reset.title);reset.dataset.diagId='reset:dj.'+k;
  let drag=null;
  dial.addEventListener('pointerdown',e=>{if(e.button!==0||blocked())return;e.preventDefault();dial.focus();drag={id:e.pointerId,x:e.clientX,y:e.clientY,v:value()};dial.setPointerCapture(e.pointerId)});
  dial.addEventListener('pointermove',e=>{if(!drag||drag.id!==e.pointerId)return;const diff=drag.y-e.clientY+(e.clientX-drag.x)*.5;perform(()=>apply(drag.v+diff*(max-min)/(e.shiftKey?600:150)))});
  const end=e=>{if(drag?.id===e.pointerId)drag=null};for(const ev of ['pointerup','pointercancel','lostpointercapture'])dial.addEventListener(ev,end);
  dial.addEventListener('keydown',e=>{let v=value();if(['ArrowUp','ArrowRight'].includes(e.key))v+=step*(e.shiftKey?10:1);else if(['ArrowDown','ArrowLeft'].includes(e.key))v-=step*(e.shiftKey?10:1);else if(e.key==='Home')v=min;else if(e.key==='End')v=max;else return;e.preventDefault();e.stopPropagation();perform(()=>apply(v))});
  dial.addEventListener('wheel',e=>{if(document.activeElement!==dial)return;e.preventDefault();perform(()=>apply(value()+(e.deltaY<0?1:-1)*step))},{passive:false});
  reset.onclick=()=>perform(()=>set({[k]:def}));
  item.append(title,dial,out,reset);root.append(item);knobs.set(k,{dial,out,min,max,numeric,spec});
 }
 function toggle(root,id,text,action){
  const b=el('button','djSwitch',text);b.type='button';b.dataset.diagId='dj.'+id;b.onclick=()=>perform(action);root.append(b);buttons.set(id,b);return b;
 }
 function fader(){
  const f=by('djFader');f.dataset.diagId='dj.fader';f.oninput=()=>perform(()=>set({fader:Number(f.value)}));
  by('djFaderReset').onclick=()=>perform(()=>set({fader:100}));
 }
 function render(){
  if(!by('djConsole'))return;
  for(const [k,v] of knobs){
   const n=v.numeric?settings[k]:v.spec.indexOf(settings[k]);v.dial.style.setProperty('--dj-rotation',(-135+270*(n-v.min)/(v.max-v.min))+'deg');
   v.dial.setAttribute('aria-valuenow',String(n));v.dial.setAttribute('aria-valuetext',displayValue(k,settings[k]));v.out.textContent=displayValue(k,settings[k]);
  }
  for(const [id,b] of buttons){
   let on=id.startsWith('color:')?settings.colorFx===id.slice(6):typeof settings[id]==='boolean'?settings[id]:false;
   b.setAttribute('aria-pressed',String(on));b.classList.toggle('lit',on);
  }
  by('djPower').textContent=settings.enabled?'ON':'BYPASS';by('djPower').setAttribute('aria-pressed',String(settings.enabled));
  by('djFader').value=String(settings.fader);by('djFaderValue').textContent=settings.fader+'%';by('djBpmRead').textContent=settings.bpm.toFixed(1);
  by('djBeatRead').textContent=displayValue('division',settings.division)+' BEAT';by('djTimeRead').textContent=Math.round(D.time(settings))+' ms';
  by('djFxRead').textContent=labels[settings.beatFx];by('djDirection').hidden=settings.beatFx!=='mobius';
  by('djColorRead').textContent=labels[settings.colorFx];status();
 }
 function meter(){
  requestAnimationFrame(meter);
  const panel=by('djConsole');if(!panel||panel.hidden)return;
  let p=0,rms=0;
  if(graph&&!audio.paused){graph.meter.getFloatTimeDomainData(graph.data);for(const v of graph.data){p=Math.max(p,Math.abs(v));rms+=v*v}rms=Math.sqrt(rms/graph.data.length)}
  const db=v=>v>0?20*Math.log10(v):-100;
  const bars=by('djMeter').children,lev=db(rms),peak=db(p);
  for(const b of bars)b.classList.toggle('lit',lev>=Number(b.dataset.db));
  by('djLevelRead').textContent=(lev<=-80?'−∞':lev.toFixed(1))+' dBFS';by('djPeak').classList.toggle('on',peak>=-.2);
 }
 function init(){
  const panel=by('djConsole');
  panel.addEventListener('keydown',e=>{if(e.code==='Space'||e.code==='Enter'||e.code==='NumpadEnter')e.stopPropagation()});
  by('openDJMixer').onclick=()=>{panel.hidden=false;render()};
  by('closeDJMixer').onclick=()=>{panel.hidden=true};
  by('djPower').onclick=()=>perform(()=>set({enabled:!settings.enabled}));
  by('djResetAll').onclick=()=>perform(()=>command('reset'));
  for(const [k,name] of [['trim','TRIM'],['hi','HI'],['mid','MID'],['low','LOW']])knob(k,name,by('djEQ'));
  knob('color','COLOR',by('djColorKnobs'));knob('colorParam','PARAMETER',by('djColorKnobs'));
  for(const k of D.COLOR.filter(x=>x!=='off'))toggle(by('djColorButtons'),'color:'+k,labels[k],()=>set({colorFx:settings.colorFx===k?'off':k}));
  for(const [k,name] of [['beatFx','FX SELECT'],['bpm','BPM'],['timeMs','TIME'],['depth','LEVEL / DEPTH']])knob(k,name,by('djBeatKnobs'));
  for(const [k,name] of [['fxLow','LOW'],['fxMid','MID'],['fxHigh','HI']])toggle(by('djFreqButtons'),k,name,()=>set({[k]:!settings[k]}));
  const on=toggle(by('djBeatOnHost'),'beatOn','ON / OFF',()=>set({beatOn:!settings.beatOn}));on.classList.add('djBeatOn');
  by('djBeatPrev').onclick=()=>perform(()=>command('beatPrev'));by('djBeatNext').onclick=()=>perform(()=>command('beatNext'));by('djTap').onclick=()=>perform(()=>command('tap'));by('djSync').onclick=()=>perform(()=>command('beatSync'));
  by('djDirection').onclick=()=>perform(()=>set({mobiusDown:!settings.mobiusDown}));buttons.set('mobiusDown',by('djDirection'));
  fader();
  for(const n of [-3,-6,-9,-12,-15,-18,-24,-30,-40,-50]){const bar=el('span','djMeterBar');bar.dataset.db=n;by('djMeter').append(bar)}
  const xp=by('djXPad');
  function padMove(e){if(!pad||pad.id!==e.pointerId)return;const r=xp.getBoundingClientRect(),frac=Math.max(0,Math.min(1,(e.clientX-r.left)/r.width));xp.style.setProperty('--pad-position',(100*frac)+'%');perform(()=>set({division:Math.round(frac*(D.DIV.length-1)),timeMs:0,beatOn:true}))}
  xp.addEventListener('pointerdown',e=>{if(e.button!==0||blocked())return;e.preventDefault();pad={id:e.pointerId,beatOn:settings.beatOn,division:settings.division,timeMs:settings.timeMs};xp.setPointerCapture(e.pointerId);xp.classList.add('held');padMove(e)});
  xp.addEventListener('pointermove',padMove);
  const release=e=>{if(!pad||pad.id!==e.pointerId)return;const old=pad;pad=null;xp.classList.remove('held');perform(()=>set({beatOn:old.beatOn,division:old.division,timeMs:old.timeMs},'xpad',true))};
  for(const e of ['pointerup','pointercancel','lostpointercapture'])xp.addEventListener(e,release);
  for(const e of ['seeking','loadedmetadata'])audio.addEventListener(e,()=>{graph?.node.port.postMessage({type:'reset'});taps=[]});
  render();meter();
 }
 window.addEventListener('DOMContentLoaded',init);
 function telemetry(on){monitoring=!!on;if(!monitoring)telemetryData=null;graph?.node.port.postMessage({type:'telemetry',enabled:monitoring})}
 return {snapshot:snap,audioSettings,read,set,command,sync,connect,telemetry,validate:patch=>D.validate(patch,settings),applyCC:(key,value)=>set({[key]:D.fromCC(key,value)},'hardware'),schema:()=>D.SPEC,subscribe:fn=>{listeners.add(fn);return()=>listeners.delete(fn)}};
})();
