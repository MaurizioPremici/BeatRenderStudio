'use strict';
const AdaptiveUI=(()=>{
 let config=null,lastStatus='',lastRefresh=0;
 const by=id=>document.getElementById(id);
 const isEnabled=()=>!!config?.enabled;
 const snapshot=()=>config?JSON.parse(JSON.stringify(config)):null;
 function assertAvailable(next){
  if(next?.enabled&&(performanceIsRecording()||performanceReplay()))throw Error('Stop Performance REC / replay before enabling Adaptive FX Director');
 }
 function refresh(){
  if(!by('adaptiveEnabled'))return;
  const busy=exporting||performanceIsRecording()||performanceReplay()||timeline.importing;
  by('adaptiveEnabled').checked=isEnabled();by('adaptiveEnabled').disabled=busy;
  by('adaptiveMode').value=config?.mode??'hybrid';by('adaptiveIntensity').value=String(config?.intensity??100);
  by('adaptiveHold').value=String(config?.auto?.minHold??1.8);by('adaptiveTransition').value=String(config?.auto?.transition??.35);
  for(const id of ['adaptiveMode','adaptiveIntensity'])by(id).disabled=busy||!config;
  for(const id of ['adaptiveHold','adaptiveTransition'])by(id).disabled=busy||!config?.auto||config.mode==='manual';
  by('adaptiveStarter').disabled=busy;by('adaptiveEdit').disabled=busy||!config;
  by('adaptiveIntensityValue').textContent=String(config?.intensity??100)+'%';
  by('adaptiveConfigInfo').textContent=config?Object.keys(config.scenes).length+' scenes · '+config.cues.length+' timed cues'+rangeWarning():'Load a starter or paste a director preset';
  if(!isEnabled()){lastStatus='';by('adaptiveStatus').textContent=config?'OFF · static preset':'OFF · no director preset'}
 }
 function set(next){assertAvailable(next);config=next;lastStatus='';refresh()}
 function clear(){set(null)}
 function resolve(t,energy,base){return AdaptiveFX.evaluate(config,previewSpectrum,t,energy,base,FX,COLORS)}
 function show(info){
  if(!isEnabled()||!info)return;
  const now=performance.now();if(now-lastRefresh<100)return;lastRefresh=now;
  const scene=info.scene==='inline'?'Manual':config.scenes[info.scene]?.label??info.scene;
  const scores=info.scores?' · B '+Math.round(info.scores[0]*100)+' M '+Math.round(info.scores[1]*100)+' H '+Math.round(info.scores[2]*100):'';
  const text=(info.cue?'CUE · '+info.cue:info.classification?'AUTO · '+info.classification.toUpperCase():config.mode==='manual'?'MANUAL · outside cue':'Waiting for audio analysis')+' · '+scene+scores;
  if(text!==lastStatus){by('adaptiveStatus').textContent=text;lastStatus=text}
 }
 function rangeWarning(){
  if(!config||!audioReady||!Number.isFinite(audio.duration))return '';
  const count=config.cues.filter(c=>c.end>audio.duration+.001).length;
  return count?' · '+count+' cue(s) extend beyond music':'';
 }
 function change(mutator){
  try{
   if(exporting||timeline.importing||performanceIsRecording()||performanceReplay())throw Error('Stop REC/replay/import/export first');
   const raw=snapshot()||AdaptiveFX.starter();mutator(raw);
   const next=AdaptiveFX.validate(raw,FX,COLORS);set(next);$('preset').value='Custom';enabled();readJSON();
   presetMessage('Adaptive FX settings applied'+rangeWarning());
  }catch(e){refresh();presetMessage(e.message);say(e.message)}
 }
 function init(){
  by('adaptiveEnabled').onchange=()=>{const v=by('adaptiveEnabled').checked;change(p=>{p.enabled=v})};
  by('adaptiveMode').onchange=()=>{const v=by('adaptiveMode').value;change(p=>{if(v!=='manual'&&!p.auto){const a=AdaptiveFX.starter();p.scenes={...a.scenes,...p.scenes};p.auto=a.auto}p.mode=v})};
  by('adaptiveIntensity').oninput=()=>{const v=Number(by('adaptiveIntensity').value);by('adaptiveIntensityValue').textContent=v+'%'};
  by('adaptiveIntensity').onchange=()=>{const v=Number(by('adaptiveIntensity').value);change(p=>{p.intensity=v})};
  by('adaptiveHold').onchange=()=>{const v=Number(by('adaptiveHold').value);change(p=>{if(p.auto){p.auto.minHold=v;p.auto.transition=Math.min(p.auto.transition,v)}})};
  by('adaptiveTransition').onchange=()=>{const v=Number(by('adaptiveTransition').value);change(p=>{if(p.auto)p.auto.transition=v})};
  by('adaptiveStarter').onclick=()=>{if(config&&!confirm('Replace the Adaptive FX scenes and timed cues?'))return;change(p=>{Object.assign(p,AdaptiveFX.starter())})};
  by('adaptiveEdit').onclick=()=>{readJSON();by('presetPanel').open=true;by('presetJSON').focus()};
  refresh();
 }
 window.addEventListener('DOMContentLoaded',init);
 return {isEnabled,snapshot,assertAvailable,refresh,set,clear,resolve,show,rangeWarning};
})();
