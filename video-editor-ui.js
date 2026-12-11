'use strict';
const VideoEditorUI=(()=>{
 const T=TimelineCore,E=VideoEditorCore,M=ClipMotionCore,by=id=>document.getElementById(id);
 let initialized=false,inspectorKey='',waveSource=null,waveCanvas=null,attackSource=null,attackOffset=null,attackList=[],rhythmKey='',assetKey='';
 const id=()=>crypto.randomUUID(),status=t=>{by('videoEditorStatus').textContent=t};
 const selected=()=>timeline.clips.find(c=>c.id===timeline.selected)??null;
 const model=()=>({assets:timeline.assets.map(({id,name,kind,duration})=>({id,name,kind,duration})),clips:timeline.clips,regions:timeline.regions,hiddenTracks:timeline.hiddenTracks,selected:timeline.selected,audioDuration:Number.isFinite(audio.duration)&&audio.duration>0?audio.duration:null});
 function blocked(){return exporting||timeline.importing||performanceIsRecording()||performanceReplay()||(typeof ProjectUI!=='undefined'&&ProjectUI.busy())||(typeof MCPOperations!=='undefined'&&!!MCPOperations.active())}
 function guard(){if(blocked())throw Error('Stop export, import, recording/replay or active job first')}
 const clone=x=>JSON.parse(JSON.stringify(x));
 function apply(ops){
  guard();const next=E.edit(model(),ops,tlId),before=tlSnapshot(),u=timeline.undo.slice(),r=timeline.redo.slice();
  try{tlEdit(()=>Object.assign(timeline,next),{},true)}catch(e){Object.assign(timeline,JSON.parse(before));timeline.undo=u;timeline.redo=r;try{tlRender();enabled()}catch{}throw Error('Edit rolled back: '+e.message)}
  if(timeline.clips.length)tlSeek(Math.min(timeline.cursor,tlSpan()));else tlRestorePhoto();
  renderInspector(true);return {clips:timeline.clips.length,regions:timeline.regions.length,undo:timeline.undo.length,selected:timeline.selected,policy:E.schema().policy}
 }
 function attacks(){
  const data=prismAnalysis.status==='ready'?prismAnalysis.data:null,offset=Number(by('beatOffset').value)/1000;
  if(data!==attackSource||offset!==attackOffset){attackSource=data;attackOffset=offset;attackList=data?DirectorCore.measuredEvents(data,offset):[]}
  return attackList
 }
 const lane=()=>Number(by('videoEditTrack').value)||1;
 const tolerance=()=>{const v=Number(by('videoSnapMs').value||80);return Math.max(.001,Math.min(.5,(Number.isFinite(v)?v:80)/1000))};
 function analysis(args={}){return {...E.analysis(model(),attacks(),args.tolerance??tolerance(),args.track??lane()),analysisStatus:prismAnalysis.status,analysisAvailable:prismAnalysis.status==='ready'}}
 function plan(args){return E.plan(model(),prismAnalysis.status==='ready'?prismAnalysis.data:null,args,Number(by('beatOffset').value)/1000)}
 function snapPlacement(t,clipId,track,alt=false){
  if(!initialized||alt||!by('videoMagnet').checked)return t;
  const tol=tolerance(),frame=1/(Number(by('fps').value)||30),c=timeline.clips.find(c=>c.id===clipId),len=c?T.duration(c):0;
  const targets=T.bounds(timeline.clips).filter(b=>b.c.id!==clipId&&T.track(b.c)===track).flatMap(b=>[b.start,b.end]);targets.push(timeline.cursor);
  const event=E.nearest(attacks(),t,tol);if(event)targets.push(event[0]);
  if(len){const end=E.nearest(attacks(),t+len,tol);if(end)targets.push(end[0]-len);for(const b of T.bounds(timeline.clips))if(b.c.id!==clipId&&T.track(b.c)===track)targets.push(b.start-len,b.end-len)}
  let best=Math.round(t/frame)*frame,delta=tol+1e-8;for(const x of targets){const d=Math.abs(x-t);if(x>=0&&d<=tol&&d<delta){best=x;delta=d}}
  return Math.max(0,Math.round(best*1e6)/1e6)
 }
 function waveform(){
  const audioClip=by('audioTrack')?.querySelector('.audioClip');if(!decodedAudio){waveCanvas?.remove();waveCanvas=null;waveSource=null;return}if(!audioClip||!by('videoWaveform').checked){waveCanvas?.remove();return}
  if(waveSource!==decodedAudio||!waveCanvas){
   waveSource=decodedAudio;const channels=Array.from({length:Math.min(2,decodedAudio.numberOfChannels)},(_,i)=>decodedAudio.getChannelData(i)),peaks=E.peaks(channels);
   const c=document.createElement('canvas');c.width=Math.max(1,peaks.length);c.height=48;c.className='videoWaveform';c.setAttribute('aria-label','Audio waveform overview');const ctx=c.getContext('2d');
   ctx.clearRect(0,0,c.width,c.height);ctx.fillStyle='#A2D8B9';for(let i=0;i<peaks.length;i++){const [lo,hi]=peaks[i],top=24-hi*22,bottom=24-lo*22;ctx.fillRect(i,top,1,Math.max(1,bottom-top))}waveCanvas=c
  }
  if(waveCanvas.parentNode!==audioClip){const title=document.createElement('span');title.className='audioWaveName';title.textContent=audioClip.textContent;audioClip.replaceChildren(waveCanvas,title)}
 }
 function rhythm(force=false){
  const c=by('rhythmCanvas'),events=attacks(),span=tlSpan(),on=by('videoRhythmTrack').checked,key=[songGeneration,prismAnalysis.generation,prismAnalysis.status,attackOffset,span,events.length,on].join(':');
  if(!force&&key===rhythmKey)return;rhythmKey=key;
  by('rhythmTrack').hidden=!on;by('rhythmTrackLabel').hidden=!on;if(!on)return;
  const w=c.width=2048,h=c.height=34,ctx=c.getContext('2d');ctx.clearRect(0,0,w,h);
  for(const [t,strength] of events){if(t<0||t>span)continue;const x=t/span*w,v=Math.max(0,Math.min(1,strength));ctx.fillStyle=v>.65?'#F0CB78':'#628BAF';ctx.fillRect(x,h-(5+v*(h-5)),Math.max(1,v>.8?2:1),5+v*(h-5))}
  by('rhythmCount').textContent=String(events.length);by('videoBeatStatus').textContent=prismAnalysis.status==='ready'?events.length+' measured attacks':prismAnalysis.status==='analyzing'?'Analyzing music…':'Run PRISM analysis to show attacks';
 }
 function refreshAudio(){if(!initialized)return;waveform();rhythm()}
 function addOption(el,value,text){const o=document.createElement('option');o.value=String(value);o.textContent=text;el.append(o)}
 function sourceTime(c){const b=T.bounds(timeline.clips).find(b=>b.c.id===c.id);return Math.max(c.in,Math.min(c.out,c.in+(timeline.cursor-b.start)*c.speed))}
 function renderInspector(force=false){
  if(!initialized)return;const c=selected(),sig=JSON.stringify([c?.id,c?.motion,c?.in,c?.out,c?.speed]);if(!force&&sig===inspectorKey)return;inspectorKey=sig;
  by('videoSelected').textContent=c?'Selected: '+(timeline.assets.find(a=>a.id===c.assetId)?.name??c.id)+' · V'+T.track(c):'Select a clip';
  by('videoMotionInspector').hidden=!c;
  if(!c)return;
  const d=c.motion??{version:1,fit:'inherit',keys:[]},t=sourceTime(c),s=M.sample(d,t,{fit:by('fit').value,zoom:Number(by('zoom').value),panX:Number(by('panX').value),panY:Number(by('panY').value)});
  by('videoMotionFit').value=d.fit;by('videoKeyTime').value=t.toFixed(5);by('videoKeyZoom').value=s.zoom.toFixed(3);by('videoKeyX').value=s.panX.toFixed(3);by('videoKeyY').value=s.panY.toFixed(3);by('videoKeyEase').value='smooth';
  const list=by('videoMotionKeys');list.replaceChildren();addOption(list,'','Select source keyframe');
  for(const [i,k] of d.keys.entries())addOption(list,i,k.time.toFixed(3)+'s · '+k.zoom.toFixed(2)+'× · '+k.ease);
 }
 function renderTimeline(){
  if(!initialized)return;const choices=timeline.assets.filter(a=>a.kind==='image'),sig=choices.map(a=>a.id+':'+a.name).join('|');
  if(sig!==assetKey){assetKey=sig;const select=by('videoFillAsset'),before=select.value;select.replaceChildren();addOption(select,'','Choose still');for(const a of choices)addOption(select,a.id,a.name);if(choices.some(a=>a.id===before))select.value=before}
  const lanes=[...new Set([1,2,...timeline.clips.map(T.track)])].sort((a,b)=>a-b),picker=by('videoEditTrack'),key=lanes.join(',');
  if(picker.dataset.key!==key){const old=picker.value;picker.replaceChildren();for(const n of lanes)addOption(picker,n,'V'+n);if(lanes.includes(Number(old)))picker.value=old;picker.dataset.key=key}
  refreshAudio();renderInspector();
 }
 function cutPair(){
  const c=selected(),n=c?T.track(c):lane(),bs=T.bounds(timeline.clips).filter(b=>T.track(b.c)===n).sort((a,b)=>a.start-b.start),pairs=[];
  for(let i=1;i<bs.length;i++)if(Math.abs(bs[i-1].end-bs[i].start)<1e-7)pairs.push({leftId:bs[i-1].c.id,rightId:bs[i].c.id,time:bs[i].start});
  if(!pairs.length)throw Error('No adjacent cut on selected lane');
  const preferred=c&&pairs.find(p=>p.rightId===c.id);return preferred||pairs.sort((a,b)=>Math.abs(a.time-timeline.cursor)-Math.abs(b.time-timeline.cursor))[0]
 }
 function roll(snap){
  const pair=cutPair();let time=timeline.cursor;
  if(snap){const event=E.nearest(attacks(),pair.time,tolerance());if(!event)throw Error('No measured attack inside snap window');time=event[0]}
  return apply([{type:'roll_cut',leftId:pair.leftId,rightId:pair.rightId,time}])
 }
 function fill(){
  const t=timeline.cursor,bs=T.bounds(timeline.clips).filter(b=>T.track(b.c)===lane()).sort((a,b)=>a.start-b.start);
  if(bs.some(b=>t>=b.start&&t<b.end))throw Error('Place playhead in an empty lane interval');
  const start=Math.max(0,...bs.filter(b=>b.end<=t).map(b=>b.end)),end=Math.min(Number.isFinite(audio.duration)&&audio.duration>0?audio.duration:tlSpan(),...bs.filter(b=>b.start>t).map(b=>b.start));
  return apply([{type:'fill_gap',assetId:by('videoFillAsset').value,track:lane(),start,end}])
 }
 const requireClip=()=>{const c=selected();if(!c)throw Error('Select a clip');return c};
 function setKey(){
  const c=requireClip(),d=clone(c.motion??{version:1,fit:'inherit',keys:[]}),time=Number(by('videoKeyTime').value);
  if(time<c.in-1e-7||time>c.out+1e-7)throw Error('Place a source key inside the selected clip');
  d.fit=by('videoMotionFit').value;const key={time,zoom:Number(by('videoKeyZoom').value),panX:Number(by('videoKeyX').value),panY:Number(by('videoKeyY').value),ease:by('videoKeyEase').value};
  d.keys=d.keys.filter(k=>Math.abs(k.time-time)>1e-6);d.keys.push(key);d.keys.sort((a,b)=>a.time-b.time);return apply([{type:'set_motion',clipId:c.id,motion:d}])
 }
 function init(){
  initialized=true;
  const act=(id,fn)=>by(id).onclick=()=>Promise.resolve().then(fn).then(r=>{if(r)status('Applied · '+r.clips+' clips · '+r.undo+' undo steps')}).catch(e=>status(e.message));
  act('videoRippleDelete',()=>apply([{type:'ripple_delete',clipId:requireClip().id}]));
  act('videoRippleTrim',()=>apply([{type:'ripple_trim',clipId:requireClip().id,in:Number(by('trimIn').value),out:Number(by('trimOut').value),speed:Number(by('clipSpeed').value)}]));
  act('videoCloseGaps',()=>apply([{type:'close_gaps',track:lane(),keepLeading:by('videoKeepLeading').checked}]));
  act('videoInsertGap',()=>apply([{type:'insert_gap',track:lane(),time:timeline.cursor,duration:Number(by('videoGapLength').value)}]));
  act('videoFillGap',fill);act('videoRollCut',()=>roll(false));act('videoSnapCut',()=>roll(true));
  act('videoSplitAll',()=>apply([{type:'split_all',time:timeline.cursor,...(by('videoAllLanes').checked?{}:{track:lane()})}]));
  act('videoAnalyzeCuts',()=>{const a=analysis();status(a.cutCount+' adjacent cuts · '+a.matchedCuts+' within '+a.toleranceMs+' ms of detected attacks · '+a.gapCount+' visible gaps');return null});
  act('videoAnalyzeBeats',()=>{guard();if(!decodedAudio)throw Error('Import music');prismAnalysis.start(decodedAudio);return null});
  by('videoWaveform').onchange=refreshAudio;by('videoRhythmTrack').onchange=()=>rhythm(true);by('beatOffset').addEventListener('change',()=>rhythm(true));
  by('rhythmTrack').onclick=e=>{const t=tlTrackTime(e,by('rhythmTrack')),event=E.nearest(attacks(),t,tolerance());tlSeek(event?.[0]??t)};
  for(const p of M.schema().presets)addOption(by('videoMotionPreset'),p,p);
  act('videoMotionApply',()=>apply([{type:'motion_preset',clipId:requireClip().id,name:by('videoMotionPreset').value}]));
  act('videoMotionClear',()=>apply([{type:'set_motion',clipId:requireClip().id,motion:null}]));
  act('videoSetFit',()=>{const c=requireClip(),motion=clone(c.motion??{version:1,fit:'inherit',keys:[]});motion.fit=by('videoMotionFit').value;return apply([{type:'set_motion',clipId:c.id,motion}])});
  act('videoCaptureKeyTime',()=>{by('videoKeyTime').value=sourceTime(requireClip()).toFixed(5);return null});
  act('videoSetMotionKey',setKey);
  by('videoMotionKeys').onchange=()=>{const c=selected(),i=by('videoMotionKeys').value;if(i===''||!c?.motion)return;const k=c.motion.keys[Number(i)];if(k){by('videoKeyTime').value=k.time.toFixed(5);by('videoKeyZoom').value=k.zoom;by('videoKeyX').value=k.panX;by('videoKeyY').value=k.panY;by('videoKeyEase').value=k.ease}};
  act('videoRemoveMotionKey',()=>{const c=requireClip(),i=by('videoMotionKeys').value;if(i===''||!c.motion)throw Error('Select a key');const motion=clone(c.motion);motion.keys.splice(Number(i),1);return apply([{type:'set_motion',clipId:c.id,motion}])});
  renderTimeline()
 }
 window.addEventListener('DOMContentLoaded',init);
 return {apply,analysis,plan,refreshAudio,renderTimeline,snapPlacement};
})();
