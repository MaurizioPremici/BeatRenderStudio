'use strict';
// No audio controls are part of the recorded visual state.
let liveTake=null,recordingTake=null;
function performanceIsRecording(){return !!recordingTake}
function performanceReplay(){return !!liveTake&&document.getElementById('performanceReplay').checked&&!recordingTake}
function performanceVisualState(){return {colors:COLORS.map(([k],i)=>i===8?colorValues[k]:colorValues[k]/100),fx:JSON.parse(JSON.stringify(fxValues)),scoped:Object.fromEntries(timeline.regions.filter(r=>r.settings).map(r=>[r.id,{...r.settings}])),showVisualizer:$('showVisualizer').checked,fit:$('fit').value,zoom:Number($('zoom').value),panX:Number($('panX').value),panY:Number($('panY').value),ring:ringSettings(),vignette:Number($('softVignette').value)/100,response:responseSettings()};}
function performanceVisual(t){return performanceReplay()?PerformanceCore.sample(liveTake,t)||performanceVisualState():performanceVisualState()}
function performancePads(t){return PerformanceCore.activePads(recordingTake|| (performanceReplay()?liveTake:null),t)}
function performanceRegions(t){return [...timeline.regions,...performancePads(t)]}
function performanceStatus(message){$('performanceStatus').textContent=message}
function performanceRefresh(){const rec=performanceIsRecording(),available=!!liveTake,adaptive=typeof AdaptiveUI!=='undefined'&&AdaptiveUI.isEnabled()||typeof FXLabUI!=='undefined'&&FXLabUI.inUse()||typeof SpectrumOverlayUI!=='undefined'&&SpectrumOverlayUI.inUse(),spectra=typeof SpectraUI!=='undefined'&&SpectraUI.running();$('performanceRec').textContent=rec?'■ STOP REC':'● REC';$('performanceRec').setAttribute('aria-pressed',String(rec));$('performanceReplay').disabled=rec||!available||exporting||adaptive;$('performanceExport').disabled=rec||!available||!audioReady||exporting||prismDriverBlocked()||adaptive;$('performanceClear').disabled=rec||!available||exporting;$('performanceSave').disabled=rec||!available||exporting;$('performanceRec').disabled=exporting||adaptive||spectra||(!rec&&(!audioReady||!timeline.clips.length||prismDriverBlocked()));$('audioDriver').disabled=rec||exporting;$('performancePad').disabled=exporting||!audioReady;if(rec)performanceStatus('REC · '+tlTime(recordingTake.start)+' → '+tlTime(recordingTake.end)+' · '+recordingTake.keys.length+' keys · '+recordingTake.pads.length+' hits');else if(available)performanceStatus('Take '+tlTime(liveTake.start)+' → '+tlTime(liveTake.end)+' · '+liveTake.keys.length+' keys · '+liveTake.pads.length+' hits');else performanceStatus('No take recorded');if(typeof AdaptiveUI!=='undefined')AdaptiveUI.refresh();}
function performanceTick(){if(!recordingTake)return;try{if(!PerformanceCore.capture(recordingTake,audio.currentTime,performanceVisualState()))performanceStop('Seek ended the take');else performanceRefresh()}catch(e){performanceStop(e.message)}}
function performanceStop(reason){if(!recordingTake)return;const take=recordingTake;recordingTake=null;if(take.end-take.start>=.1){liveTake=take;$('performanceReplay').checked=true}else $('performanceReplay').checked=!!liveTake;syncAudioMix();performanceRefresh();enabled();if(reason)performanceStatus($('performanceStatus').textContent+' · '+reason)}
function performanceAudioSettings(){return performanceReplay()||performanceIsRecording()?{bassBoost:0,kickBoost:0,masterVolume:100}:{...audioMixSettings(),...(typeof DJMixer!=='undefined'?{dj:DJMixer.audioSettings()}:{})}}
async function performanceToggle({mcp=false,confirmed=false}={}){
 const fail=message=>{if(mcp)throw Error(message);performanceStatus(message)};
 if(exporting||timeline.importing||typeof AdaptiveUI!=='undefined'&&AdaptiveUI.isEnabled()||typeof SpectraUI!=='undefined'&&SpectraUI.running()||typeof FXLabUI!=='undefined'&&FXLabUI.inUse()||typeof SpectrumOverlayUI!=='undefined'&&SpectrumOverlayUI.inUse())return fail('Stop incompatible visual modules, import or export first');
 if(recordingTake){performanceTick();performanceStop();audio.pause();return}
 if(!audioReady||!timeline.clips.length||prismDriverBlocked())return fail('REC requires ready music, analysis and clips');
 if(audio.duration-audio.currentTime<.1)return fail('Move playhead earlier');
 if(liveTake&&!(mcp?confirmed:confirm('Replace the recorded take?'))){if(mcp)throw Error('Explicit confirmation required to replace recorded take');return}
 transport.loop=false;$('performanceReplay').checked=false;recordingTake=PerformanceCore.start(audio.currentTime,performanceVisualState());syncAudioMix();performanceRefresh();enabled();
 try{await audio.play()}catch(e){performanceStop(e.message);if(mcp)throw e}
}
function performanceHit(mcp=false){
 if(exporting||timeline.importing||!audioReady){if(mcp)throw Error('Pad unavailable');return}
 try{
  const pressedAt=audio.currentTime,snap=typeof CueUI!=='undefined'?CueUI.snap(pressedAt,recordingTake):{time:pressedAt,id:null},t=snap.time,limit=audio.duration,key=$('performanceEffect').value;
  let r;if(key==='drop'){const p=DropCore.validate(JSON.parse($('dropJSON').value));r=DropCore.region(p,t,limit,tlId())}
  else{const name=FX.find(f=>f[0]===key)?.[1];if(!name)throw Error('Unknown pad effect');r=PerformanceCore.padRegion(key,name,Number($('performanceIntensity').value),Number($('performanceDuration').value),t,limit,tlId())}
  if(recordingTake){performanceTick();if(!recordingTake)throw Error('REC ended before pad capture');PerformanceCore.pad(recordingTake,r);if(typeof CueUI!=='undefined')CueUI.consume(recordingTake,snap.id);performanceRefresh()}
  else{if(timeline.regions.length>=100)throw Error('Maximum 100 FX regions');tlEdit(()=>{timeline.regions.push(r);timeline.selected=null;timeline.selectedFX=r.id})}
  return r;
 }catch(e){performanceStatus(e.message);if(mcp)throw e}
}
function initPerformance(){
 const picker=$('performanceEffect');picker.append(make('option',{value:'drop'},'Current Drop preset'));for(const [key,name] of FX)picker.append(make('option',{value:key},name));
 $('performanceRec').onclick=()=>performanceToggle();
 $('performancePad').onclick=()=>performanceHit();
 $('performanceReplay').onchange=()=>{if(typeof AdaptiveUI!=='undefined'&&AdaptiveUI.isEnabled()||typeof FXLabUI!=='undefined'&&FXLabUI.inUse()||typeof SpectrumOverlayUI!=='undefined'&&SpectrumOverlayUI.inUse())$('performanceReplay').checked=false;syncAudioMix();performanceRefresh()};$('performanceClear').onclick=()=>{liveTake=null;$('performanceReplay').checked=false;syncAudioMix();performanceRefresh()};
 $('performanceExport').onclick=()=>{if(!liveTake||recordingTake||exporting||prismDriverBlocked()||typeof AdaptiveUI!=='undefined'&&AdaptiveUI.isEnabled()||typeof FXLabUI!=='undefined'&&FXLabUI.inUse()||typeof SpectrumOverlayUI!=='undefined'&&SpectrumOverlayUI.inUse())return;$('performanceReplay').checked=true;syncAudioMix();$('start').value=String(liveTake.start);$('end').value=String(liveTake.end);$('export').click()};
 $('performanceSave').onclick=()=>{if(!liveTake)return;const url=URL.createObjectURL(new Blob([JSON.stringify(liveTake,null,2)],{type:'application/json'}));const a=make('a',{href:url,download:'BeatRender-performance.json'});a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)};
 for(const event of ['input','change'])document.addEventListener(event,()=>{if(recordingTake&&!audio.seeking)performanceTick()});
 audio.addEventListener('pause',()=>{if(recordingTake&&!audio.seeking){performanceTick();performanceStop()}});audio.addEventListener('seeking',()=>{if(recordingTake)performanceStop('Seek ended the take')});audio.addEventListener('ended',()=>{if(recordingTake){performanceTick();performanceStop()}});
 audio.addEventListener('loadedmetadata',()=>{if(typeof ProjectUI!=='undefined'&&ProjectUI.restoring())return;recordingTake=null;liveTake=null;$('performanceReplay').checked=false;performanceRefresh();syncAudioMix()});
 // Keep media edits and seek/loop separate from a live take. Visual sliders and FX toggles remain live.
 document.addEventListener('click',e=>{if(!recordingTake)return;if(e.target.closest('#timelineTools,#timelinePanel .trackEye,#importMusic,#importImages,#importVideos,#importURL,#mediaBin button,#export,#dropInsert,#dropUpdate,#undoTimeline,#redoTimeline,#splitClip,#removeClip,#deleteFXRegion,#applyTrim,#applyFade,#loopSelection,#markIn,#markOut,.fxAdd')){e.preventDefault();e.stopImmediatePropagation();performanceStatus('Stop REC before editing the timeline')}},true);
 performanceRefresh();
}
window.addEventListener('DOMContentLoaded',initPerformance);
