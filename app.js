'use strict';
const $=id=>document.getElementById(id), canvas=$('screen'), audio=$('audio');
let renderer, photoReady=false, audioReady=false, songURL, ctx, analyser, source, streamDest, freq, recording=null, exporting=false, resultURL, lastFrame=0;
let spectrumBank,kickBell,bassShelf,masterGain,masterCompressor,masterCeiling,dryGain,wetGain,monitorGain;
let decodedAudio=null, previewSpectrum=null, songGeneration=0, mediaMetadataReady=false;
// The PRISM analysis is an optional cache of the current decoded song only.
const prismAnalysis=new PrismDriver.Analysis(()=>{updateBeatSync();enabled()});
const colorValues=Object.fromEntries(COLORS.map(([k,, , ,v])=>[k,v]));
const fxValues=Object.fromEntries(FX.map(([k,,v])=>[k,{on:v>0,value:v,mode:'both',band:['zoom','shake','pulse','flash','ringPulse','ringSparks','punch','radialBlur','glowBurst','vignettePulse','rotation','smear'].includes(k)?'beat':['noise','particles','rgb'].includes(k)?'high':'bass'}]));
const say=t=>$('status').textContent=t;
function make(tag,attrs={},text=''){const e=document.createElement(tag);Object.assign(e,attrs);if(text)e.textContent=text;return e}
// Group expansion survives rebuilding the sidebar after timeline edits.
let lastGroupedFX=null;
function buildFXGroups(root,activeRegion,previous){
 const targets=new Map();const key=activeRegion?.key??null;
 for(const [id,title,keys] of FX_GROUPS){
  const group=make('details',{className:'fxGroup'});group.dataset.group=id;
  group.open=Boolean(previous.get(id)||(key!==lastGroupedFX&&keys.includes(key)));
  const summary=make('summary'),name=make('span',{},title),count=make('small',{},String(keys.length));
  summary.append(name,count);group.append(summary);const body=make('div',{className:'fxGroupBody'});group.append(body);root.append(group);
  for(const k of keys)targets.set(k,body);
 }
 lastGroupedFX=key;return targets;
}
function controls(){
 const scroll=transportScrollSnapshot();
 const previous=new Map(Array.from($('effects').querySelectorAll('.fxGroup'),g=>[g.dataset.group,g.open]));
 $('colors').replaceChildren();$('effects').replaceChildren();const activeRegion=timeline.regions.find(r=>r.id===timeline.selectedFX);if(activeRegion){const label=make('p',{className:'fxScope'},'Editing FX block: '+(FX.find(f=>f[0]===activeRegion.key)?.[1]||activeRegion.key));$('effects').append(label)}
 buildColorPanel($('colors'));const targets=buildFXGroups($('effects'),activeRegion,previous);
 for(const [k,name] of FX){const selected=timeline.regions.find(r=>r.id===timeline.selectedFX&&r.key===k),s=selected?.settings||(typeof AdaptiveUI!=='undefined'&&AdaptiveUI.isEnabled()?AdaptiveUI.effectControl(k,fxValues[k]):fxValues[k]),row=make('div',{className:'control'}), label=make('label'), check=make('input',{type:'checkbox',checked:s.on}),value=make('output',{},s.value+'%'),range=make('input',{type:'range',min:0,max:100,value:s.value}), modes=make('div',{className:'react'}), mode=make('select'), band=make('select');check.setAttribute('aria-label','Enable '+name);range.setAttribute('aria-label','Intensity '+name);mode.setAttribute('aria-label','Mode '+name);band.setAttribute('aria-label','Frequency '+name);label.append(check,document.createTextNode(name));const plus=make('button',{type:'button',className:'fxAdd',title:'Add '+name+' to timeline',draggable:true},'+');plus.setAttribute('aria-label','Add '+name+' to timeline');plus.onclick=tlError(()=>tlAddFX(k));plus.ondragstart=e=>{if(exporting||timeline.importing){e.preventDefault();return}e.dataTransfer.setData('application/x-beat-fx',k);e.dataTransfer.effectAllowed='copy'};for(const [v,t] of [['constant','Constant'],['react','Reactive'],['both','Mixed']])mode.append(make('option',{value:v},t));for(const [v,t] of [['bass','Bass'],['sub','Sub-bass'],['beat','Kick'],['mid','Mid'],['high','High']])band.append(make('option',{value:v},t));mode.value=s.mode;band.value=s.band;band.disabled=s.mode==='constant';const commitManual=()=>{if(!selected&&typeof AdaptiveUI!=='undefined'&&AdaptiveUI.updateOverride('effects',k,s))AdaptiveUI.updateRow(row)};check.onchange=()=>{s.on=check.checked;if(s.on&&s.value===0){s.value=35;range.value=35;value.textContent='35%'}commitManual()};range.oninput=()=>{s.value=Number(range.value);value.textContent=range.value+'%';if(s.value>0&&!s.on){s.on=true;check.checked=true}commitManual()};mode.onchange=()=>{s.mode=mode.value;band.disabled=s.mode==='constant';commitManual()};band.onchange=()=>{s.band=band.value;commitManual()};modes.append(mode,band);row.classList.add('fxControl');row.addEventListener('pointerdown',()=>inspectSpectrumEffect(k));row.addEventListener('focusin',()=>inspectSpectrumEffect(k));row.append(label,value,plus,range,modes);if(!selected&&typeof AdaptiveUI!=='undefined')AdaptiveUI.decorate(row,'effects',k);if(typeof ControlReset!=='undefined'){const def=ControlReset.effectDefault(k);for(const [el,field] of [[check,'on'],[range,'value'],[mode,'mode'],[band,'band']])ControlReset.attach(el,def[field],'effects.'+k+'.'+field)}plus.dataset.diagId='addEffect:'+k;(targets.get(k)||$('effects')).append(row)}
 transportScrollRestore(scroll);
}
const presets={'Elastic Phonk Extreme':{ring:90,ringPulse:100,ringSparks:85,zoom:0,punch:52,radialBlur:26,glowBurst:32,vignette:36,vignettePulse:28,sparkle:42,rotation:12,smear:16,lightLeaks:24,bloom:12},'Elastic Phonk':{ring:90,ringPulse:100,ringSparks:85,zoom:12,bloom:12,vignette:50},'Neon Phonk':{ring:90,ringPulse:90,ringSparks:85,zoom:25,bloom:12,vignette:45,particles:18},Phonk:{rgb:40,noise:24,zoom:35,shake:18,scan:25,vignette:35,blocks:22},Techno:{bloom:25,zoom:32,spectrum:55,pulse:25,line:12},Gabber:{zoom:60,shake:45,rgb:45,blocks:40,noise:30,scan:15},'CRT VHS':{curve:45,noise:40,scan:48,burn:25,sync:22,rgb:18,line:18,frame:22},Clean:{vignette:18,bloom:12}};
function reset(preset){if(typeof AdaptiveUI!=='undefined')AdaptiveUI.clear();if(typeof FXLabUI!=='undefined')FXLabUI.clear();if(typeof SpectrumOverlayUI!=='undefined')SpectrumOverlayUI.clear();for(const [k,,, ,v] of COLORS)colorValues[k]=v;for(const [k] of FX){const s=fxValues[k];s.value=presets[preset]?.[k]||0;s.on=s.value>0;s.mode=['scan','curve','vignette','frame','letterbox','film','burn','ring'].includes(k)?'constant':['ringPulse','ringSparks'].includes(k)?'react':'both';s.band=['zoom','shake','pulse','flash','ringPulse','ringSparks','punch','radialBlur','glowBurst','vignettePulse','rotation','smear'].includes(k)?'beat':['noise','particles','rgb','blocks','sparkle'].includes(k)?'high':'bass'}if(preset==='Elastic Phonk'||preset==='Elastic Phonk Extreme'){fxValues.ringPulse.mode='constant';fxValues.ringSparks.mode='constant';$('ringMode').value='elastic';$('ringColor').value='#e044eb';$('ringGlow').value='135';$('kickImpact').value='110';$('subGain').value='85';$('kickAttack').value='6';$('kickDecay').value='75';$('shapeDistortion').value='100';$('elasticAmount').value='100';$('coreOpacity').value='100';$('orbitSpeed').value='100';if(preset==='Elastic Phonk Extreme'){for(const k of ['punch','radialBlur','glowBurst','vignettePulse','rotation','smear']){fxValues[k].mode='react';fxValues[k].band='beat'}fxValues.sparkle.mode='both';fxValues.sparkle.band='high';fxValues.lightLeaks.mode='both';fxValues.lightLeaks.band='bass';$('kickImpact').value='135';$('ringColor').value='#398cff'}}else if(preset==='Neon Phonk'){$('ringMode').value='circle';$('ringColor').value='#398cff'}else if(preset!=='Custom'){$('ringMode').value='circle'}controls()}
$('showVisualizer').onchange=()=>{if($('showVisualizer').checked&&!fxValues.ring.on&&!timeline.regions.some(r=>r.key==='ring')){fxValues.ring.on=true;fxValues.ring.value=90;fxValues.ringPulse.on=true;fxValues.ringPulse.value=100;if(typeof AdaptiveUI!=='undefined'&&AdaptiveUI.isEnabled()){AdaptiveUI.updateOverride('effects','ring',fxValues.ring);AdaptiveUI.updateOverride('effects','ringPulse',fxValues.ringPulse)}controls()}};
$('preset').onchange=()=>{if($('preset').value!=='Custom'){reset($('preset').value);if(typeof AdaptiveUI!=='undefined')enabled()}};$('reset').onclick=()=>{$('preset').value='Custom';reset('Custom');if(typeof AdaptiveUI!=='undefined'){enabled();readJSON()}};
function updateSensitivityLabel(){$('sensitivityValue').textContent=$('sensitivity').value+'%'}
$('sensitivity').addEventListener('input',updateSensitivityLabel);updateSensitivityLabel();
function updateVignetteLabel(){$('softVignetteValue').textContent=$('softVignette').value+'%'}
$('softVignette').addEventListener('input',updateVignetteLabel);updateVignetteLabel();
$('colorTab').onclick=()=>switchTab(false);$('fxTab').onclick=()=>switchTab(true);function switchTab(fx){$('colors').hidden=fx;$('effects').hidden=!fx;$('colorTab').classList.toggle('active',!fx);$('fxTab').classList.toggle('active',fx)}
function format(){return FORMATS[Number($('format').value)||0]}
function previewSize(){if(exporting)return;const [,w,h]=format();const scale=Math.min(1,960/Math.max(w,h));canvas.width=Math.round(w*scale);canvas.height=Math.round(h*scale);canvas.style.setProperty("--preview-aspect",String(w/h));spec()}
for(let i=0;i<FORMATS.length;i++)$('format').append(make('option',{value:i},FORMATS[i][0]));$('format').onchange=previewSize;$('fps').onchange=spec;$('quality').onchange=()=>{$('customBitrate').hidden=$('quality').checked;spec()};$('bitrate').oninput=spec;$('codec').onchange=()=>{$('clean').disabled=!window.nativeRender&&$('codec').value!=='mp4';spec()};
function spec(){const [,w,h,b]=format(),fps=Number($('fps').value),mb=$('quality').checked?b*(fps===60?1.5:1):Number($('bitrate').value);$('spec').textContent=`${w} × ${h} · ${fps} fps · ${mb} Mbps`}
function enabled(){$('export').disabled=(!timeline.clips.length)||!audioReady||exporting||timeline.importing||!renderer||performanceIsRecording()||prismDriverBlocked()||(typeof SpectraUI!=='undefined'&&SpectraUI.running())||(typeof FXLabUI!=='undefined'&&FXLabUI.soloActive());performanceRefresh();if(typeof SpectraUI!=='undefined')SpectraUI.refresh();if(typeof FXLabUI!=='undefined')FXLabUI.refresh();if(typeof SpectrumOverlayUI!=='undefined')SpectrumOverlayUI.refresh();if(typeof VideoEditorUI!=='undefined')VideoEditorUI.refreshAudio()}
try{renderer=new Renderer(canvas)}catch(e){say('WebGL error: '+e.message);console.error(e)}
let logoFile=null,logoPending=false,logoGeneration=0;
async function decodeLogoSource(file){
 const image=await createImageBitmap(file);
 try{const c=document.createElement('canvas'),limit=renderer?.gl?.getParameter(renderer.gl.MAX_TEXTURE_SIZE)||4096,ratio=Math.min(1,limit/Math.max(image.width,image.height));c.width=Math.max(1,Math.round(image.width*ratio));c.height=Math.max(1,Math.round(image.height*ratio));c.getContext('2d').drawImage(image,0,0,c.width,c.height);return c}finally{image.close()}
}
$('logo').onchange=async()=>{const file=$('logo').files[0];if(!file||!renderer)return;const generation=++logoGeneration;logoPending=true;try{const image=await decodeLogoSource(file);if(generation!==logoGeneration)return;renderer.setLogo(image);logoFile=file;say('Logo loaded')}catch(e){if(generation===logoGeneration)say('Logo: '+e.message)}finally{if(generation===logoGeneration)logoPending=false}};
$('removeLogo').onclick=()=>{logoGeneration++;logoPending=false;logoFile=null;renderer?.clearLogo();$('logo').value=''};
function resolveVisualEffects(energy,t,state=performanceVisual(t),directorTime=t){
 const visible=TimelineCore.locate(tlVisibleClips(),t)?.clip.id??null;
 const regions=timeline.regions.map(r=>r.settings&&state.scoped[r.id]?{...r,settings:state.scoped[r.id]}:r),all=performanceRegions(t);
 const scoped=TimelineCore.scopedSettings(state.fx,regions,t,visible),scopedLevels=effectLevels(FX,scoped,energy);
 let spectrumLayers=typeof SpectrumOverlayUI!=='undefined'&&!performanceReplay()&&!performanceIsRecording()?SpectrumOverlayUI.base():[];
 let effects=scopedLevels,colors=state.colors,adaptive=null,lab=typeof FXLabUI!=='undefined'&&!performanceReplay()&&!performanceIsRecording()?FXLabUI.base(energy):{};
 if(typeof AdaptiveUI!=='undefined'&&AdaptiveUI.isEnabled()&&!performanceReplay()&&!performanceIsRecording()){
  const v=AdaptiveUI.resolve(directorTime,energy,{effects:effectLevels(FX,state.fx,energy),colors,lab,spectrumLayers});
  effects=v.effects;colors=v.colors;adaptive=v.info;lab=v.lab??lab;spectrumLayers=v.spectrumLayers??spectrumLayers;
  // Existing explicit timeline regions take priority over the director.
  for(let i=0;i<FX.length;i++)if(regions.some(r=>r.settings&&r.key===FX[i][0]))effects[i]=scopedLevels[i];
 }
 effects=TimelineCore.gate(effects,FX,regions,t,visible);
 effects=PerformanceCore.mixPads(effects,FX,all,t,visible);
 if(!state.showVisualizer)for(const k of ['ring','ringPulse','ringSparks'])effects[FX.findIndex(f=>f[0]===k)]=0;
 return {effects:DropCore.mix(effects,FX,DropCore.at(all,t,visible)),colors,adaptive,lab:typeof FXLabUI!=='undefined'?FXLabUI.filter(lab):lab,spectrumLayers:typeof SpectrumOverlayUI!=='undefined'?SpectrumOverlayUI.filter(spectrumLayers):spectrumLayers};
}
function activeEffects(energy,t,state=performanceVisual(t)){return resolveVisualEffects(energy,t,state).effects}
function prismDriverBlocked(){return $('audioDriver').value!=='classic'&&prismAnalysis.status!=='ready'}
function ensurePrismAnalysis(retry=false){if($('audioDriver').value!=='classic'&&decodedAudio&&(prismAnalysis.status==='idle'||(retry&&prismAnalysis.status==='failed')))prismAnalysis.start(decodedAudio)}
function responseSettings(){
 const classic={attack:Number($('kickAttack').value)/1000,decay:Number($('kickDecay').value)/1000,mode:$('beatMode').value,bpm:Number($('beatBpm').value),phase:Number($('beatPhase').value),offset:Number($('beatOffset').value)/1000,gain:Number($('sensitivity').value)/100};
 const driver=$('audioDriver').value;
 // While a new analysis is pending, the preview explicitly falls back to Classic.
 // REC/export cannot begin in that state; existing takes store the effective driver.
 if(driver==='classic'||prismAnalysis.status!=='ready')return classic;
 const seconds=(id,lo,hi,def)=>{const field=$(id),v=field.value===''?def:Number(field.value);return Math.max(lo,Math.min(hi,Number.isFinite(v)?v:def))/1000};
 return {...classic,driver,attack:seconds('prismAttack',1,100,5),hold:seconds('prismHold',0,100,18),decay:seconds('prismDecay',10,500,85)};
}
function sampleDrivenSpectrum(spectrum,t,fps,response){return PrismDriver.sample(spectrum,prismAnalysis.data,t,fps,response,applySensitivity)}
function beatMeterText(response){return PrismDriver.mode(response)!=='classic'?'KICK · PRISM':response.mode==='grid'?'BEAT GRID':response.mode==='transient'?'KICK':'BEAT / KICK'}
function updateBeatSync(){
 const driver=$('audioDriver').value,classic=driver==='classic',mode=$('beatMode').value,r=previewSpectrum?.rhythm;
 $('classicBeatModeField').hidden=!classic;$('beatGrid').hidden=!classic||mode!=='grid';$('prismEnvelope').hidden=classic;$('prismRetry').hidden=classic||prismAnalysis.status!=='failed';
 $('beatMeterLabel').textContent=beatMeterText(responseSettings());
 $('beatStatus').textContent=classic?(mode==='grid'?'Manual tempo · not detected kicks':mode==='transient'?'Low-frequency attacks':!r?'Load music to analyze rhythm':r.locked?'Rhythm estimate: '+r.bpm.toFixed(1)+' BPM · '+r.lockedWindows+'/'+r.windows+' sections with rhythm'+(r.partialWindows?' (partial: '+r.partialWindows+')':''):'No reliable tempo lock · raw attacks'):'PRISM measured attacks · manual grid disabled';
 $('audioDriverStatus').textContent=classic?'Classic · original audio analysis':prismAnalysis.status==='ready'?(driver==='hybrid'?'Hybrid · PRISM Kick':'PRISM · Kick + Low/Mid/High')+' · '+prismAnalysis.data.events.length+' attacks':prismAnalysis.status==='failed'?'PRISM unavailable: '+prismAnalysis.detail+' · Classic preview only; select Classic or retry':decodedAudio?'Analyzing PRISM · Classic preview only; REC/export wait':'Load music to analyze PRISM';
 ensurePrismAnalysis();
}
$('audioDriver').onchange=()=>{if($('audioDriver').value==='classic'&&prismAnalysis.status==='analyzing')prismAnalysis.reset();updateBeatSync();enabled()};$('prismRetry').onclick=()=>{if(!exporting&&!performanceIsRecording())ensurePrismAnalysis(true)};
$('beatMode').onchange=updateBeatSync;$('beatAnchor').onclick=()=>{if(exporting||!audio.src)return;$('beatPhase').value=String(Math.round(audio.currentTime*1000)/1000);updateBeatSync()};updateBeatSync();
function ringSettings(){const num=id=>Number($(id).value);const hex=$('ringColor').value;return {elastic:$('ringMode').value==='elastic'?1:0,elasticAmount:num('elasticAmount')/100,kickImpact:num('kickImpact')/100,subGain:num('subGain')/100,shapeDistortion:num('shapeDistortion')/100,coreOpacity:num('coreOpacity')/100,orbitSpeed:num('orbitSpeed')/100,x:num('ringX')/100,y:num('ringY')/100,size:num('ringSize')/100,width:num('ringWidth')/1000,tint:[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255),response:num('ringResponse')/100,glow:num('ringGlow')/100,logoScale:num('logoScale')/100,logoOpacity:num('logoOpacity')/100}}
let nativeSongId=null;
$('importMusic').onclick=async()=>{if(exporting||timeline.importing||performanceIsRecording())return;if(!window.nativeMedia?.music){$('song').click();return}timeline.importing=true;$('importMusic').disabled=true;enabled();try{const result=await window.nativeMedia.music();if(!result)return;const ext=result.name.split('.').at(-1).toLowerCase(),mime=({mp3:'audio/mpeg',wav:'audio/wav',m4a:'audio/mp4',aac:'audio/aac',flac:'audio/flac',ogg:'audio/ogg',opus:'audio/ogg',aiff:'audio/aiff',aif:'audio/aiff',webm:'audio/webm'})[ext]||'application/octet-stream';const f=new File([result.bytes],result.name,{type:mime});const transfer=new DataTransfer();transfer.items.add(f);$('song').files=transfer.files;nativeSongId=result.id;await loadSong(f)}catch(e){say('Music: '+e.message)}finally{timeline.importing=false;$('importMusic').disabled=false;enabled();tlRender()}};
$('song').onchange=()=>{nativeSongId=null;return loadSong($('song').files[0])};
async function loadSong(f){if(!f)return;transportSilentPause();$('songName').textContent=f.name;const generation=++songGeneration;if(typeof LyricsUI!=='undefined')LyricsUI.resetSong();if(typeof SpectraUI!=='undefined')SpectraUI.invalidate();audio.pause();if(typeof CueUI!=='undefined')CueUI.resetSong();audioReady=false;mediaMetadataReady=false;decodedAudio=null;previewSpectrum=null;prismAnalysis.reset();updateBeatSync();enabled();if(songURL)URL.revokeObjectURL(songURL);songURL=URL.createObjectURL(f);audio.src=songURL;audio.load();say('Analyzing audio and calibrating dynamics…');const decoder=new AudioContext();try{const decoded=await decoder.decodeAudioData(await f.arrayBuffer());if(generation!==songGeneration)return;await new Promise(r=>setTimeout(r,0));if(generation!==songGeneration)return;decodedAudio=decoded;previewSpectrum=new OfflineSpectrum(decoded);updateBeatSync();audioReady=mediaMetadataReady;enabled();say(audioReady?'':'Waiting for audio metadata')}catch(e){if(generation===songGeneration)say('Unable to read audio: '+e.message)}finally{await decoder.close()}}
 audio.addEventListener('loadedmetadata',()=>{mediaMetadataReady=Number.isFinite(audio.duration)&&audio.duration>0;audioReady=mediaMetadataReady&&!!decodedAudio;enabled();if(audioReady)say('')});audio.addEventListener('error',()=>{audioReady=false;mediaMetadataReady=false;enabled();say('Unable to read audio')});
function syncMonitorAudio(){if(monitorGain)monitorGain.gain.setTargetAtTime(transport.monitorMuted?0:Number($('audioVolume').value),ctx.currentTime,.015)}
function audioMixSettings(){return {bassBoost:Number($('bassBoost').value),kickBoost:Number($('kickBoost').value),masterVolume:Number($('masterVolume').value)}}
function syncAudioMix(){const {bassBoost:b,kickBoost:k,masterVolume:v}=audioMixSettings();$('bassBoostValue').textContent='+'+b+' dB';$('kickBoostValue').textContent='+'+k+' dB';$('masterVolumeValue').textContent=v+'%';if(!ctx||!masterGain)return;const t=ctx.currentTime,m=performanceAudioSettings(),neutral=m.bassBoost===0&&m.kickBoost===0&&m.masterVolume===100;for(const [param,value] of [[bassShelf.gain,m.bassBoost],[kickBell.gain,m.kickBoost],[masterGain.gain,m.masterVolume/100],[dryGain.gain,neutral?1:0],[wetGain.gain,neutral?0:1]])param.setTargetAtTime(value,t,.015);syncMonitorAudio();if(typeof DJMixer!=='undefined')DJMixer.sync()}
for(const id of ['bassBoost','kickBoost','masterVolume'])$(id).addEventListener('input',syncAudioMix);syncAudioMix();
async function audioGraph(){if(!ctx){ctx=new AudioContext();source=ctx.createMediaElementSource(audio);analyser=ctx.createAnalyser();analyser.fftSize=8192;analyser.smoothingTimeConstant=.5;freq=new Uint8Array(analyser.frequencyBinCount);streamDest=ctx.createMediaStreamDestination();
 // Inspect the unprocessed signal. Monitor controls are downstream of the export tap.
 source.connect(analyser);spectrumBank=createSpectrumBank(ctx,analyser);bassShelf=ctx.createBiquadFilter();bassShelf.type='peaking';bassShelf.frequency.value=45;bassShelf.Q.value=1.2;kickBell=ctx.createBiquadFilter();kickBell.type='peaking';kickBell.frequency.value=95;kickBell.Q.value=2.2;masterGain=ctx.createGain();masterCompressor=ctx.createDynamicsCompressor();masterCompressor.threshold.value=-3;masterCompressor.knee.value=0;masterCompressor.ratio.value=20;masterCompressor.attack.value=.003;masterCompressor.release.value=.05;masterCeiling=ctx.createWaveShaper();masterCeiling.curve=Float32Array.from({length:4097},(_,i)=>Math.max(-.95,Math.min(.95,i/2048-1)));dryGain=ctx.createGain();wetGain=ctx.createGain();monitorGain=ctx.createGain();
 const {bassBoost:b,kickBoost:k,masterVolume:v}=performanceAudioSettings(),neutral=b===0&&k===0&&v===100;bassShelf.gain.value=b;kickBell.gain.value=k;masterGain.gain.value=v/100;dryGain.gain.value=neutral?1:0;wetGain.gain.value=neutral?0:1;monitorGain.gain.value=transport.monitorMuted?0:Number($('audioVolume').value);
 analyser.connect(dryGain);analyser.connect(bassShelf);bassShelf.connect(kickBell);kickBell.connect(masterGain);masterGain.connect(masterCompressor);masterCompressor.connect(masterCeiling);masterCeiling.connect(wetGain);for(const node of [dryGain,wetGain]){node.connect(monitorGain);node.connect(streamDest)}monitorGain.connect(ctx.destination);audio.volume=1;audio.muted=false;
 }if(ctx.state==='suspended')await ctx.resume();if(typeof DJMixer!=='undefined')await DJMixer.connect(ctx,analyser,dryGain,bassShelf,wetGain)}
audio.addEventListener('seeking',resetSpectrumPeaks);audio.addEventListener('loadedmetadata',resetSpectrumPeaks);audio.addEventListener('play',()=>audioGraph().catch(e=>say('Audio: '+e.message)));
let nativeExporting=false,nativeCancelled=false,nativePreparing=false,nativeCancelTask=null,fastExportRejectedReason=null,pipelineTransportRejectedReason=null;
let average=0,beat=0,lastBeat=0;const bands=new Float32Array(16);
function frame(now){requestAnimationFrame(frame);const fps=exporting?Number($('fps').value):60;if(now-lastFrame<1000/fps-2)return;lastFrame=now;if(!renderer||nativeExporting||timeline.importing)return;tlFrame();performanceTick();const t=timeline.cursor,state=performanceVisual(t);
 const sampleTime=(timeline.clips.length||timeline.regions.length)?timeline.cursor:audio.currentTime;let bass=0,mid=0,high=0,sub=0,beatBoost,beatGain;if(previewSpectrum&&(!audio.paused||timeline.clips.length||timeline.regions.length)){const e=sampleDrivenSpectrum(previewSpectrum,sampleTime,fps,state.response);sub=e.sub;bass=e.bass;mid=e.mid;high=e.high;beat=e.beat;beatBoost=e.beatBoost;beatGain=e.beatGain;bands.set(e.bands.map(v=>applySensitivity(v,state.response.gain)))}else{beat=0;bands.fill(0)}
 const sens=state.response.gain,energy=reactiveEnergy({sub,bass,mid,high,beat,beatBoost,beatGain},sens);
 if($('spectrumPanel')?.open!==false)for(const key of ['bass','beat','mid','high']){const v=Math.round(energy[key]*100);$(key+'Value').textContent=v+'%';$(key+'Activity').value=v}
 const meter=beatMeterText(state.response);if($('beatMeterLabel').textContent!==meter)$('beatMeterLabel').textContent=meter;
 if($('spectrumPanel')?.open!==false)drawSpectrum(spectrumBank||analyser,audio.paused,spectrumFocus(timeline,fxValues,FX,energy,state.showVisualizer,state.response.mode,PrismDriver.mode(state.response)));const visual=resolveVisualEffects(energy,t,state,sampleTime),effects=visual.effects,colors=visual.colors;
 if(typeof AdaptiveUI!=='undefined')AdaptiveUI.show(visual.adaptive,visual);if(typeof FXLabUI!=='undefined')FXLabUI.show(visual.lab);if(typeof SpectrumOverlayUI!=='undefined')SpectrumOverlayUI.show(visual.spectrumLayers);
 const blank=!!(timeline.clips.length&&timeline.blank),visible=TimelineCore.locate(tlVisibleClips(),t),visibleId=visible?.clip.assetId??null;let args=null,drawn=false,drawError=null;
 try{const framing=visible?.clip.motion&&typeof ClipMotionCore!=='undefined'?ClipMotionCore.sample(visible.clip.motion,visible.source,state):state,lyrics=typeof LyricsUI!=='undefined'?LyricsUI.frame(sampleTime,energy):null;if(blank){renderer.clearBlack();renderer.drawLyrics(lyrics)}else{args=[(timeline.clips.length||timeline.regions.length)?timeline.cursor:audio.paused?now/1000:audio.currentTime,colors,effects,bands,framing.fit,framing.zoom,framing.panX,framing.panY,state.ring,energy,TimelineCore.fadeAt(tlVisibleClips(),timeline.cursor),state.vignette,DropCore.at(performanceRegions(t),t,visible?.clip.id),{effects:visual.lab,spectrumLayers:visual.spectrumLayers,musicFrames:typeof MusicVisualizerProject==='undefined'?null:MusicVisualizerProject.layers(decodedAudio,sampleTime,visual.spectrumLayers,energy),sourceTime:sampleTime,sourceKey:songGeneration+':'+(visible?.clip.id??'still'),lyrics}];renderer.draw(...args)}drawn=true;if(renderer.labError||renderer.overlayError||renderer.lyricsError){drawError=renderer.labError||renderer.overlayError||renderer.lyricsError;const msg='Rendering: '+drawError+' · source preserved';if($('status').textContent!==msg)say(msg)}}catch(e){drawError=e.message;const msg='Rendering: '+e.message;if($('status').textContent!==msg)say(msg)}
 if(typeof DiagnosticUI!=='undefined'&&DiagnosticUI.live())DiagnosticUI.frame({args,drawn,error:drawError,blank,visibleId,sampleTime,response:state.response,raw:{sub,bass,mid,high,beat,beatBoost:beatBoost??null,beatGain:beatGain??null},energy,bands,effects,adaptive:visual.adaptive,colors,lab:visual.lab,spectrumLayers:visual.spectrumLayers});
 const sec=(timeline.clips.length||timeline.regions.length)?timeline.cursor:audio.currentTime||0;$('time').textContent=`${Math.floor(sec/60).toString().padStart(2,'0')}:${Math.floor(sec%60).toString().padStart(2,'0')}`;
 $('progress').value=transportDuration()?clamp(sec/transportDuration()):0;
}
function lock(on){exporting=on;if(on)$('exportPanel').open=true;for(const el of document.querySelectorAll('input,select,button,textarea'))if(!['cancel','exportProgressCancel','exportProgressDismiss'].includes(el.id))el.disabled=on;$('cancel').disabled=!on;$('export').disabled=on;audio.controls=!on;if(!on){$('clean').disabled=!window.nativeRender&&$('codec').value!=='mp4';enabled();controls();previewSize();tlRender()}}
function seek(t){return new Promise((resolve,reject)=>{if(Math.abs(audio.currentTime-t)<.01)return resolve();const timer=setTimeout(()=>{audio.removeEventListener('seeked',done);reject(Error('Seek timeout'))},5000);function done(){clearTimeout(timer);resolve()}audio.addEventListener('seeked',done,{once:true});audio.currentTime=t})}
$('export').onclick=async()=>{if(exporting||performanceIsRecording()||prismDriverBlocked()||(typeof SpectraUI!=='undefined'&&SpectraUI.running())||(typeof FXLabUI!=='undefined'&&FXLabUI.soloActive()))return;if(!window.nativeRender){say('MP4 export requires BeatRender desktop');return}return nativeExport()};
function cancelNativeJob(){return nativeCancelTask??=Promise.resolve().then(()=>window.nativeRender.cancel()).catch(e=>{console.warn('Export cleanup:',e)})}
$('cancel').onclick=()=>{if(nativeExporting){if(nativeCancelled)return;nativeCancelled=true;ExportUI.phase('canceling');say('Canceling…');cancelNativeJob()}};
$('preset').value='Elastic Phonk Extreme';reset('Elastic Phonk Extreme');previewSize();enabled();requestAnimationFrame(frame);

async function nativeExport(){
 let started=false,decoderStarted=false,writer=null,accelerator=null,sourceTransfers=0,renderedFrames=0,progressStarted=false,outcome='failed',detail='',stageName='preparing',failedFrameTransport=null;
 const timings={modelMs:0,sourceMs:0,drawSubmitMs:0,readbackMs:0,readbackSubmitMs:0,gpuWaitMs:0,transportWaitMs:0,nativePipeMs:0,transportRoundTripMs:0,transportReceiveMs:0,drainMs:0,finalizeMs:0,probeMs:0};
 const phase=(name,message='')=>{stageName=name;ExportUI.phase(name,message)};
 try{
  const [start,end]=segment($('start').value,$('end').value,audio.duration),[,w,h,b]=format(),fps=Number($('fps').value),mb=$('quality').checked?b*(fps===60?1.5:1):Number($('bitrate').value),codec='mp4';
  if(!Number.isFinite(mb)||mb<2||mb>80)throw Error('Invalid bitrate');
  const file=$('song').files[0];if(!file)throw Error('Audio file missing');if(!decodedAudio||!previewSpectrum||prismDriverBlocked())throw Error('Audio analysis unavailable');
  const total=ExportCore.frameCount(start,end,fps),exportId=crypto.randomUUID(),spectrum=previewSpectrum,renderClips=tlVisibleClips(),spanAPI=typeof window.nativeMedia?.nextSpan==='function';
  const lyricsExport=typeof LyricsUI!=='undefined'?LyricsUI.snapshot():null;
  lock(true);nativeExporting=true;nativeCancelled=false;nativeCancelTask=null;audio.pause();ExportUI.begin({id:exportId,total,fps,w,h,codec,mb,requestedMode:'auto'});progressStarted=true;say('Preparing export…');
  // The actual project settings are sampled without modifying its state. The
  // hardware probe uses a synthetic texture, not the user's source media.
  function frameModel(t){
   const state=performanceVisual(t),sens=state.response.gain,e=sampleDrivenSpectrum(spectrum,t,fps,state.response),energy=reactiveEnergy(e,sens);
   const visual=resolveVisualEffects(energy,t,state),hit=TimelineCore.locate(renderClips,t),framing=hit?.clip.motion&&typeof ClipMotionCore!=='undefined'?ClipMotionCore.sample(hit.clip.motion,hit.source,state):state;
   return {hit,args:[t,visual.colors,visual.effects,e.bands.map(v=>applySensitivity(v,sens)),framing.fit,framing.zoom,framing.panX,framing.panY,state.ring,energy,TimelineCore.fadeAt(renderClips,t),state.vignette,DropCore.at(performanceRegions(t),t,hit?.clip.id),{effects:visual.lab,spectrumLayers:visual.spectrumLayers,musicFrames:typeof MusicVisualizerProject==='undefined'?null:MusicVisualizerProject.layers(decodedAudio,t,visual.spectrumLayers,energy),sourceTime:t,sourceKey:songGeneration+':'+(hit?.clip.id??'still'),lyrics:typeof lyricsExport!=='undefined'&&lyricsExport?LyricsCore.frame(lyricsExport,t,energy):null,strict:true,deferErrorCheck:true}]};
  }
  let probe={path:'sync-rgba',pixelFormat:'rgba',reason:fastExportRejectedReason??'Compatibility path',probeMs:0,measurements:{},parity:{}};
  if(!fastExportRejectedReason&&window.nativeRender.fastExportVersion===1&&typeof window.nativeRender.frames==='function'&&typeof ExportAccelerator!=='undefined'&&timeline.clips.length&&total>=60&&(!renderer.hasLogo||renderer.logoSource)){
   phase('gpu-check','Selecting the fastest verified GPU readback');const indices=[0,Math.floor((total-1)/3),Math.floor((total-1)*2/3),total-1];
   // Include a representative active text frame in the existing parity gate.
   // The caption is never encoded in a separate pass.
   if(lyricsExport?.enabled){const cue=lyricsExport.cues.find(c=>c.start<end&&c.end>start);if(cue){const i=Math.max(0,Math.min(total-1,Math.floor(((Math.max(start,cue.start)+Math.min(end,cue.end))/2-start)*fps)));if(!indices.includes(i))indices.push(i)}}
   const samples=indices.map(i=>frameModel(start+i/fps).args);
   const pipeline=!pipelineTransportRejectedReason&&typeof ExportPipeline!=='undefined'?ExportPipeline.create({api:window.nativeRender,w,h,fps,mb,total,signature:JSON.stringify(samples),canceled:()=>nativeCancelled}):null;
   accelerator=await ExportAccelerator.prepare({w,h,samples,logo:renderer.logoSource??null,canceled:()=>nativeCancelled,pipeline});probe=accelerator.report;
  }
  timings.probeMs=probe.probeMs??0;ExportUI.acceleration?.(probe);
  if(nativeCancelled){outcome='canceled';detail='No output file saved';return}
  const pixelFormat=probe.pixelFormat,bytesPerPixel=pixelFormat==='rgb24'?3:4,size=w*h*bytesPerPixel;let result;
  nativePreparing=true;phase('destination');try{result=await window.nativeRender.start({w,h,fps,mb,codec,start,end,exportId,encoderMode:'auto',transport:'raw',pixelFormat,...(probe.frameTransport?{frameTransport:probe.frameTransport}:{}),clean:$('clean').checked,...performanceAudioSettings()},file,nativeSongId);started=!!result;ExportUI.selection(result)}finally{nativePreparing=false}
  if(!started||nativeCancelled){outcome='canceled';detail='No output file saved';return}
  if((result?.pixelFormat??'rgba')!==pixelFormat)throw Error('Native encoder pixel format mismatch');
  if(probe.pipelineEncoder&&result?.encoder&&probe.pipelineEncoder!==result.encoder){probe.encoderChanged=true;probe.reason+=' · production encoder differs from calibration';ExportUI.acceleration?.(probe)}
  const activeRenderer=accelerator?.renderer??renderer,reader=accelerator?.reader??null,pack=accelerator?.pack??null;
  activeRenderer.resetLabHistory();if(!accelerator?.renderer){canvas.width=w;canvas.height=h}
  const gl=activeRenderer.gl,batch=typeof window.nativeRender.frames==='function'?ExportCore.batchLimit(w,h,bytesPerPixel):1;
  const ipcSend=(bytes,count)=>typeof window.nativeRender.frames==='function'?window.nativeRender.frames(bytes,count):window.nativeRender.frame(bytes);
  const send=window.nativeRender.pipelineVersion&&typeof ExportPipeline!=='undefined'?ExportPipeline.sender(result,ipcSend,{canceled:()=>nativeCancelled,onBatch:x=>{timings.nativePipeMs+=x.pipeWriteMs;timings.transportRoundTripMs+=x.roundTripMs;timings.transportReceiveMs+=x.receiveMs}}):ipcSend;
  writer=ExportCore.createBatchWriter(size,batch,async(bytes,count)=>{try{return await send(bytes,count)}catch(e){failedFrameTransport=result?.frameTransport??'ipc';throw e}});
  let spanRemaining=0;
  phase('decoding');
  if(timeline.clips.length&&!renderClips.length)activeRenderer.rawImage(1,1,new Uint8Array([0,0,0,255]));
  if(renderClips.length){if(!window.nativeMedia)throw Error('Video decoder missing');const plan=TimelineCore.videoPlan(renderClips,start,fps,total);await window.nativeMedia.start(renderClips,{w,h,fps,start:plan.start,count:plan.count});decoderStarted=true;}
  if(nativeCancelled){outcome='canceled';return}
  function update(){ExportUI.update({...writer.stats(),rendered:renderedFrames},sourceTransfers,timings)}
  async function commit(){const stamp=performance.now(),pending=writer.commit();if(pending)await pending;timings.transportWaitMs+=performance.now()-stamp}
  async function takeOne(){const stamp=performance.now();await reader.wait();timings.gpuWaitMs+=performance.now()-stamp;const copy=performance.now(),index=reader.take(writer.pixels());timings.readbackMs+=performance.now()-copy;if(index!==writer.stats().rendered)throw Error('Export readback frame order mismatch');await commit()}
  phase('rendering');say('Rendering and encoding…');let lastYield=performance.now();
  for(let i=0;i<total;i++){
   if(nativeCancelled)break;let stamp=performance.now();const t=start+i/fps,{hit,args}=frameModel(t);timings.modelMs+=performance.now()-stamp;stamp=performance.now();
   if(decoderStarted){
    if(spanRemaining===0){
     const v=spanAPI?await window.nativeMedia.nextSpan():await window.nativeMedia.next();if(nativeCancelled)break;const count=spanAPI?v.count:1;
     if(!Number.isInteger(count)||count<1||count>total-i||!Number.isInteger(v.w)||!Number.isInteger(v.h)||v.w<1||v.h<1||v.bytes?.byteLength!==v.w*v.h*4)throw Error('Invalid source frame span');
     activeRenderer.rawImage(v.w,v.h,v.bytes);spanRemaining=count;sourceTransfers++;
    }
    spanRemaining--;
   }
   timings.sourceMs+=performance.now()-stamp;stamp=performance.now();
   if(timeline.clips.length&&!hit){activeRenderer.clearBlack();if(args.at(-1)?.lyrics)activeRenderer.drawLyrics(args.at(-1).lyrics,true,true)}else activeRenderer.draw(...args);
   timings.drawSubmitMs+=performance.now()-stamp;stamp=performance.now();
   if(reader){
    pack?.draw();reader.submit(i);renderedFrames=i+1;timings.readbackSubmitMs+=performance.now()-stamp;
    if(reader.pending===reader.capacity)await takeOne();
   }else{
    if(pack)pack.draw();else activeRenderer.bindOutput?.();gl.readPixels(0,0,pack?pack.width:w,h,gl.RGBA,gl.UNSIGNED_BYTE,writer.pixels());const error=gl.getError();if(error!==gl.NO_ERROR)throw Error('Export readback: WebGL error 0x'+error.toString(16));timings.readbackMs+=performance.now()-stamp;renderedFrames=i+1;await commit();
   }
   update();$('progress').value=(i+1)/total;
   if(performance.now()-lastYield>=50||i===total-1){await new Promise(r=>setTimeout(r,0));lastYield=performance.now()}
  }
  if(nativeCancelled){outcome='canceled';return}
  phase('draining');if(reader)while(reader.pending){if(nativeCancelled)throw Error('Export canceled');await takeOne();update()}
  if(decoderStarted){await window.nativeMedia.close();decoderStarted=false}
  const drainStart=performance.now();try{if(await writer.finish()!==total)throw Error('Incomplete frame transfer')}finally{timings.drainMs+=performance.now()-drainStart}update();
  if(nativeCancelled){outcome='canceled';return}
  phase('finalizing');say('Finalizing file…');const finalizeStart=performance.now();let saved;try{const final=await window.nativeRender.finish();if(final&&typeof final==='object'){saved=final.path;ExportUI.verified?.(final.verification)}else saved=final}finally{timings.finalizeMs+=performance.now()-finalizeStart}update();started=false;$('result').textContent=saved;outcome='done';detail=saved;say('Video exported');
 }catch(e){outcome=nativeCancelled?'canceled':'failed';detail=String(e.message||e);if(outcome==='failed'&&failedFrameTransport==='stream'){pipelineTransportRejectedReason='Binary transport failed in this session';detail+=' · Next export uses existing GPU path with IPC'}else if(outcome==='failed'&&(accelerator?.renderer||accelerator?.report?.frameTransport==='stream')){fastExportRejectedReason='Accelerated path failed in this session';detail+=' · Next export uses compatibility readback'}say(nativeCancelled?'Export canceled':'Export: '+detail)}
 finally{
  if(started||nativeCancelTask)await cancelNativeJob();await writer?.wait();if(writer)ExportUI.update({...writer.stats(),rendered:renderedFrames},sourceTransfers,timings);
  if(decoderStarted)try{await window.nativeMedia.close()}catch{}
  try{accelerator?.dispose?.()}catch(e){console.warn('Export GPU cleanup:',e)}
  nativeExporting=false;nativePreparing=false;nativeCancelTask=null;renderer?.resetLabHistory();timeline.lastStill=null;timeline.lastSourceId=null;timeline.blank=false;
  if(exporting)lock(false);
  if(progressStarted){if(outcome==='canceled')say('Export canceled');ExportUI.end(outcome,detail,stageName)}
 }
}

// JSON editor: only explicit registered controls are writable. No eval or remote calls.
const presetKey='BeatRenderStudio.presets.v1';
function snapshot(name=$('presetName').value){const controls={};for(const [k,s] of Object.entries(PRESET_CONTROLS)){const el=$(k);controls[k]=s==='boolean'?el.checked:Array.isArray(s)&&typeof s[0]==='number'?Number(el.value):el.value}const director=typeof AdaptiveUI!=='undefined'?AdaptiveUI.snapshot():null;return {version:1,name:name||'Custom',controls,colors:{...colorValues},effects:JSON.parse(JSON.stringify(fxValues)),...(director?{director}:{}),...(typeof FXLabUI!=='undefined'?{fxLab:FXLabUI.snapshot()}:{}),...(typeof SpectrumOverlayUI!=='undefined'?{spectrumOverlay:SpectrumOverlayUI.snapshot()}:{})}}
function presetMessage(t){$('presetStatus').textContent=t}
function readJSON(){ $('presetJSON').value=JSON.stringify(snapshot(),null,2);presetMessage('Current settings copied into the editor') }
function applyPreset(raw,project=false){const next=validatePreset(raw,snapshot(),COLORS,FX,project);if(typeof AdaptiveUI!=='undefined')AdaptiveUI.assertAvailable(next.director??null);if(typeof FXLabUI!=='undefined')FXLabUI.assertAvailable(next.fxLab??null);if(typeof SpectrumOverlayUI!=='undefined')SpectrumOverlayUI.assertAvailable(next.spectrumOverlay);for(const [k,v] of Object.entries(next.controls)){const el=$(k);if(typeof v==='boolean')el.checked=v;else el.value=String(v)}updateSensitivityLabel();if(typeof syncAudioMix==='function')syncAudioMix();if(typeof updateVignetteLabel==='function')updateVignetteLabel();if(typeof updateBeatSync==='function')updateBeatSync();Object.assign(colorValues,next.colors);Object.assign(fxValues,next.effects);if(typeof AdaptiveUI!=='undefined')AdaptiveUI.set(next.director??null);if(typeof FXLabUI!=='undefined')FXLabUI.set(next.fxLab??null);if(typeof SpectrumOverlayUI!=='undefined')SpectrumOverlayUI.set(next.spectrumOverlay??null);$('preset').value='Custom';$('presetName').value=next.name;$('customBitrate').hidden=$('quality').checked;$('clean').disabled=!window.nativeRender&&$('codec').value!=='mp4';controls();previewSize();if(typeof AdaptiveUI!=='undefined')enabled();readJSON();presetMessage('Preset applied: '+next.name+(typeof AdaptiveUI!=='undefined'?AdaptiveUI.rangeWarning():'')+(raw.curves&&!curveIsIdentity(next.curves)?' · Legacy curves ignored (sliders restored)':''))}
function getLibrary(){const s=localStorage.getItem(presetKey);if(!s)return [];const list=JSON.parse(s);if(!Array.isArray(list))throw Error('Invalid library');return list}
function refreshLibrary(){const el=$('savedPresets');el.replaceChildren(make('option',{value:''},'Select preset'));for(const [i,p] of getLibrary().entries())el.append(make('option',{value:String(i)},p.name))}
function guard(fn){return async()=>{try{if(!exporting)await fn()}catch(e){presetMessage('Error: '+e.message)}}}
$('applyJSON').onclick=guard(()=>{const p=JSON.parse($('presetJSON').value);if(p?.type==='beatrender-diagnostic'&&typeof DiagnosticUI!=='undefined'){const plan=DiagnosticUI.armPlan(p);presetMessage('Diagnostic plan armed: '+plan.name+' · press Play')}else{if(typeof DiagnosticUI!=='undefined')DiagnosticUI.disarm();applyPreset(p)}});
$('readJSON').onclick=guard(readJSON);
async function copyPresetText(text){try{await navigator.clipboard.writeText(text)}catch(e){const tmp=make('textarea',{value:text});document.body.append(tmp);tmp.select();let ok=false;try{ok=document.execCommand('copy')}finally{tmp.remove()}if(!ok)throw e}}
$('copyJSON').onclick=guard(async()=>{await copyPresetText($('presetJSON').value);presetMessage('JSON copied to clipboard')});
$('copySchema').onclick=guard(async()=>{await copyPresetText(JSON.stringify({version:1,instructions:'Generate a JSON preset with version:1 and name. Use only keys in current. Values use slider units; omitted keys retain their values. For timed/adaptive scenes use optional director object; omit director to clear the active director. Do not include instructions, limits or current in the final preset.',limits:{controls:PRESET_CONTROLS,colors:Object.fromEntries(COLORS.map(([k,,min,max])=>[k,[min,max,1]])),effects:{on:'boolean',value:[0,100,1],mode:['constant','react','both'],band:['bass','sub','beat','mid','high']}},...(typeof AdaptiveFX!=='undefined'?{directorSchema:AdaptiveFX.schema()}:{}),fxLabSchema:FXLabCore.schema(),spectrumOverlaySchema:SpectrumOverlayCore.schema(),current:snapshot()},null,2));presetMessage('Schema and settings copied for AI')});
$('saveJSON').onclick=guard(()=>{const p=validatePreset(snapshot(),snapshot(),COLORS,FX),list=getLibrary(),i=list.findIndex(x=>x.name===p.name);if(i>=0){if(!confirm('Overwrite '+p.name+'?'))return;list[i]=p}else list.push(p);localStorage.setItem(presetKey,JSON.stringify(list));refreshLibrary();$('savedPresets').value=String(i>=0?i:list.length-1);readJSON();presetMessage('Preset saved: '+p.name)});
$('loadJSON').onclick=guard(()=>{const i=$('savedPresets').value;if(i==='')return;applyPreset(getLibrary()[Number(i)])});
$('deleteJSON').onclick=guard(()=>{const i=$('savedPresets').value;if(i===''||!confirm('Delete this preset?'))return;const list=getLibrary();list.splice(Number(i),1);localStorage.setItem(presetKey,JSON.stringify(list));refreshLibrary();presetMessage('Preset deleted')});
$('preset').addEventListener('change',()=>{if($('preset').value!=='Custom'){$('presetName').value=$('preset').value;readJSON()}});
readJSON();try{refreshLibrary()}catch(e){presetMessage('Library error: '+e.message)}
