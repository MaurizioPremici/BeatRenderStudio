'use strict';
const SpectrumOverlayUI=(()=>{
 const S=SpectrumOverlayCore,by=id=>document.getElementById(id);
 let config={...S.defaults},lastLayers=[],lastText='',lastUpdate=0;
 const fields={enabled:'overlayEnabled',style:'overlayStyle',opacity:'overlayOpacity',x:'overlayX',y:'overlayY',scale:'overlayScale',width:'overlayWidth',height:'overlayHeight',gain:'overlayGain',thickness:'overlayThickness',colorA:'overlayColorA',colorB:'overlayColorB',followDirector:'overlayFollow'};
 const extraFields=Object.fromEntries(Object.keys(S.neuralDefaults).map(k=>[k,'mv_'+k]));Object.assign(fields,extraFields);
 const ranges={...S.ranges,...S.neuralRanges},value=k=>config[k]??S.neuralDefaults[k],isColor=k=>k==='colorA'||k==='colorB'||S.neuralColors.includes(k);
 const busy=()=>exporting||timeline.importing||performanceIsRecording()||performanceReplay();
 const snapshot=()=>({...config});
 const inUse=()=>S.layers(config).length>0;
 function assertAvailable(next){if(next&&S.layers(next).length&&(performanceIsRecording()||performanceReplay()))throw Error('Stop Performance REC / replay before enabling Spectrum Visualizer')}
 function labels(){for(const k of Object.keys(ranges)){const out=by(fields[k]+'Value');if(out)out.textContent=Math.round(value(k))+(['neuralAttack','neuralRelease'].includes(k)?' ms':'%')}}
 function sync(){for(const [k,id] of Object.entries(fields)){const el=by(id);if(!el)continue;if(typeof value(k)==='boolean')el.checked=value(k);else if(k!=='style'||el.options.length)el.value=String(value(k))}const panel=by('musicVisualizerControls');if(panel)panel.hidden=config.style!=='neuralSpectrum';labels()}
 function refresh(){if(!by('overlayEnabled'))return;for(const id of Object.values(fields)){const el=by(id);if(el)el.disabled=busy();}by('overlayReset').disabled=busy();by('overlayCopy').disabled=busy()}
 function set(raw){const next=S.validate(raw??null);assertAvailable(next);config=next;sync();refresh()}
 function clear(){set(null)}
 function base(){return S.layers(config)}
 function filter(layers){if(performanceIsRecording()||performanceReplay())return [];return config.followDirector?layers??[]:base()}
 function show(layers){lastLayers=layers??[];if(!by('spectrumOverlayPanel')?.open)return;const now=performance.now();if(now-lastUpdate<100)return;lastUpdate=now;
  const mode=config.followDirector&&typeof AdaptiveUI!=='undefined'&&AdaptiveUI.isEnabled()?'Director':'Manual';
  const s=mode+' · '+(lastLayers.length?lastLayers.map(s=>S.styles.find(k=>k[0]===s.style)[1]+' '+Math.round(s.opacity)+'%').join(' / '):'Off');
  if(s!==lastText){by('overlayStatus').textContent=s;lastText=s}
 }
 function change(k,v){
  if(busy()){sync();return}
  const before=inUse(),auto=config.followDirector&&typeof AdaptiveUI!=='undefined'&&AdaptiveUI.isEnabled(),takeover=k!=='followDirector'&&auto;
  const visible=takeover?[...lastLayers].sort((a,b)=>b.opacity-a.opacity)[0]:null;
  const next={...config,...(visible??{}),[k]:v};if(takeover)next.followDirector=false;
  try{set(next);if(before!==inUse()||k==='followDirector'||k==='enabled')enabled()}catch(e){sync();by('overlayStatus').textContent=e.message}
 }
 function init(){
  const select=by('overlayStyle');for(const [id,label] of S.styles){const o=document.createElement('option');o.value=id;o.textContent=label;select.append(o)}
  sync();refresh();
  for(const [k,id] of Object.entries(fields)){const el=by(id);if(!el)continue;const read=()=>typeof value(k)==='boolean'?el.checked:k in ranges?Number(el.value):el.value;
   if(k in ranges||isColor(k))el.oninput=()=>change(k,read());
   el.onchange=()=>{change(k,read());readJSON()};
  }
  by('overlayReset').onclick=()=>{if(busy())return;clear();enabled();readJSON()};
  by('overlayCopy').onclick=async()=>{try{readJSON();await copyPresetText(by('presetJSON').value);by('overlayStatus').textContent='Complete preset copied'}catch(e){by('overlayStatus').textContent=e.message}};
  by('spectrumOverlayPanel').addEventListener('toggle',()=>show(lastLayers));
 }
 window.addEventListener('DOMContentLoaded',init);
 return {snapshot,inUse,assertAvailable,refresh,set,clear,base,filter,show};
})();
