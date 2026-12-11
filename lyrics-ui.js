'use strict';
const LyricsUI=(()=>{
 const L=LyricsCore,by=id=>document.getElementById(id),copy=v=>JSON.parse(JSON.stringify(v));
 let doc=L.empty(),undo=[],redo=[],selected=null,wordIndex=0,serial=0,busy=false,stopRequested=false,trackKey='',report=null;
 const id=()=>crypto.randomUUID(),limit=()=>Number.isFinite(audio.duration)&&audio.duration>0?Math.min(L.MAX_TIME,audio.duration):Math.min(L.MAX_TIME,tlDuration());
 const status=t=>{by('lyricsStatus').textContent=t},current=()=>doc.cues.find(c=>c.id===selected)??null;
 const blocked=(internal=false)=>exporting||timeline.importing||performanceIsRecording()||performanceReplay()||busy||(!internal&&typeof MCPOperations!=='undefined'&&!!MCPOperations.active())||(typeof ProjectUI!=='undefined'&&ProjectUI.busy());
 const guard=internal=>{if(blocked(internal))throw Error('Stop export, import, recording/replay or active job first')};
 function push(history,value){history.push(value);let bytes=history.reduce((a,b)=>a+JSON.stringify(b).length,0);while(history.length>35||bytes>8*1024*1024&&history.length>1)bytes-=JSON.stringify(history.shift()).length}
 function normalizeSelection(){if(!current())selected=null;wordIndex=Math.max(0,Math.min(wordIndex,(current()?.words.length??1)-1))}
 function update(){normalizeSelection();serial++;renderTrack(true);renderEditor();tlPosition()}
 function commit(next){const d=L.validate(next,limit());if(JSON.stringify(d)===JSON.stringify(doc))return false;push(undo,doc);redo=[];doc=d;update();return true}
 function edit(operations,internal=false){guard(internal);commit(L.edit(doc,operations,limit(),id));return summary()}
 function replace(next,replaceExisting,internal=false){guard(internal);if(doc.cues.length&&replaceExisting!==true)throw Error('Existing text track; explicit replacement required');commit(next);return summary()}
 function history(action){guard(false);const from=action==='undo'?undo:action==='redo'?redo:null,to=action==='undo'?redo:undo;if(!from?.length)throw Error('Nothing to '+action);const next=L.validate(from.at(-1),limit());push(to,doc);from.pop();doc=next;update();return summary()}
 function summary(){return {enabled:doc.enabled,language:doc.language,blocks:doc.cues.length,words:doc.cues.reduce((n,c)=>n+c.words.length,0),verifiedBlocks:doc.cues.filter(c=>c.verified).length,estimatedWords:doc.cues.reduce((n,c)=>n+c.words.filter(w=>w.timing==='estimated').length,0),style:copy(doc.style),selected,undo:undo.length,redo:redo.length,recognizing:busy,lastRecognition:report?copy(report):null}}
 function page({cursor=0,limit:count=20}={}){if(!Number.isInteger(cursor)||cursor<0||cursor>doc.cues.length||!Number.isInteger(count)||count<1||count>100)throw Error('Invalid lyrics page');const rows=[];let bytes=0,i=cursor;for(;i<doc.cues.length&&i<cursor+count;i++){const c=doc.cues[i],row={...copy(c),text:L.cueText(c)},n=JSON.stringify(row).length;if(bytes+n>160000&&rows.length)break;rows.push(row);bytes+=n}return {...summary(),cursor,nextCursor:i<doc.cues.length?i:null,cues:rows}}
 function select(value,seek=false){if(value!==null&&!doc.cues.some(c=>c.id===value))throw Error('Unknown text block');selected=value;wordIndex=0;if(value!==null){timeline.selected=null;timeline.selectedFX=null;timeline.selectedFXIds=[];if(typeof tlSelected==='function')tlSelected()}if(seek&&current())tlSeek(current().start);renderTrack(true);renderEditor()}
 const create=(tag,attrs={},text='')=>{const el=document.createElement(tag);for(const [k,v] of Object.entries(attrs)){if(k==='className')el.className=v;else if(k==='type')el.type=v;else el.setAttribute(k,String(v))}el.textContent=text;return el};
 const clock=t=>Number(t).toFixed(3);
 function snapTime(t,frameSnap=true){
  if(!frameSnap)return t;const fps=Number(by('fps').value)||30;let best=Math.round(t*fps)/fps,dist=Infinity;
  if(by('lyricsSnap').checked&&typeof CueUI!=='undefined')for(const c of CueUI.get()){const delta=Math.abs(c.time-t);if(delta<=.08&&delta<dist){best=c.time;dist=delta}}
  return Math.round(best*1e6)/1e6
 }
 function bounds(c){const i=doc.cues.indexOf(c);return {lo:doc.cues[i-1]?.end??0,hi:doc.cues[i+1]?.start??limit()}}
 function bindDrag(el,c,mode){
  el.addEventListener('pointerdown',e=>{
   if(e.button!==0||blocked())return;e.preventDefault();e.stopPropagation();
   selected=c.id;wordIndex=0;timeline.selected=null;timeline.selectedFX=null;timeline.selectedFXIds=[];if(typeof tlSelected==='function')tlSelected();el.closest('.lyricsClip').focus({preventScroll:true});renderEditor();for(const x of by('lyricsTrack').querySelectorAll('.lyricsClip'))x.classList.toggle('selected',x.dataset.id===selected);
   const target=el.closest('.lyricsClip'),track=by('lyricsTrack'),width=Math.max(1,track.getBoundingClientRect().width),span=tlSpan(),range=bounds(c),startX=e.clientX,sc=by('timelineScroll'),scroll=sc.scrollLeft;
   let a=c.start,b=c.end,moved=false,finished=false;el.setPointerCapture(e.pointerId);target.classList.add('dragging');
   function clean(){if(finished)return;finished=true;el.removeEventListener('pointermove',move);el.removeEventListener('pointerup',up);el.removeEventListener('pointercancel',cancel);el.removeEventListener('lostpointercapture',cancel);target.classList.remove('dragging')}
   function move(v){if(v.pointerId!==e.pointerId||finished)return;const delta=(v.clientX-startX+sc.scrollLeft-scroll)/width*span;if(Math.abs(v.clientX-startX)>2)moved=true;
    if(mode==='move'){a=Math.max(range.lo,Math.min(range.hi-(c.end-c.start),snapTime(c.start+delta,!v.altKey)));b=a+c.end-c.start}
    else if(mode==='left'){a=Math.max(range.lo,Math.min(c.end-L.MIN,snapTime(c.start+delta,!v.altKey)));b=c.end}
    else{a=c.start;b=Math.max(c.start+L.MIN,Math.min(range.hi,snapTime(c.end+delta,!v.altKey)))}
    target.style.left=a/span*100+'%';target.style.width=(b-a)/span*100+'%';status('Text '+clock(a)+' → '+clock(b)+' s');
   }
   function cancel(){clean();renderTrack(true)}
   function up(v){if(v.pointerId!==e.pointerId)return;clean();try{if(moved)edit([mode==='move'?{type:'move',id:c.id,start:a}:{type:'retime',id:c.id,start:a,end:b}]);else{tlSeek(c.start);renderTrack(true)}status('Text block selected')}catch(err){status(err.message);renderTrack(true)}}
   el.addEventListener('pointermove',move);el.addEventListener('pointerup',up);el.addEventListener('pointercancel',cancel);el.addEventListener('lostpointercapture',cancel)
  })
 }
 function renderTrack(force=false){
  const track=by('lyricsTrack');if(!track)return;const span=tlSpan(),key=[serial,span,selected,doc.enabled,blocked(true)].join(':');if(!force&&trackKey===key)return;trackKey=key;
  track.replaceChildren();track.classList.toggle('muted',!doc.enabled);
  for(const c of doc.cues){
   const el=create('div',{className:'lyricsClip'+(selected===c.id?' selected':'')+(c.verified?' verified':''),tabindex:0,role:'button','aria-label':L.cueText(c)+' '+clock(c.start)+' seconds'});el.dataset.id=c.id;
   el.style.left=c.start/span*100+'%';el.style.width=(c.end-c.start)/span*100+'%';el.title=L.cueText(c)+' | '+clock(c.start)+'–'+clock(c.end)+' s'+(c.verified?' | reviewed':' | review');
   const label=create('span',{className:'lyricsClipText'},L.cueText(c)),left=create('span',{className:'lyricsHandle left',title:'Retime start'}),right=create('span',{className:'lyricsHandle right',title:'Retime end'});
   el.append(label,left,right);bindDrag(el,c,'move');bindDrag(left,c,'left');bindDrag(right,c,'right');
   el.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();e.stopPropagation();select(c.id,true)}});
   track.append(el)
  }
  by('lyricsTrackCount').textContent=String(doc.cues.length);by('lyricsTrackToggle').setAttribute('aria-pressed',String(doc.enabled));by('lyricsTrackToggle').textContent=doc.enabled?'ON':'OFF'
 }
 const controls=[
  ['font','Typeface','select',Object.keys(L.fonts)],['weight','Weight','select',[400,500,600,700,800,900]],['size','Size (% short edge)','number',[2,30,.1]],['x','X position (%)','number',[0,100,.1]],['y','Y position (%)','number',[0,100,.1]],['maxWidth','Max width (%)','number',[20,98,1]],
  ['align','Alignment','select',['left','center','right']],['letterSpacing','Tracking (% em)','number',[-5,25,.5]],['lineHeight','Line spacing','number',[.9,1.8,.05]],['case','Case','select',['original','upper','lower']],
  ['fill','Text','color'],['activeFill','Active word','color'],['stroke','Outline','color'],['strokeWidth','Outline (% em)','number',[0,20,.5]],['shadow','Shadow / glow','color'],['shadowBlur','Blur (% em)','number',[0,30,1]],['shadowOffset','Shadow offset','number',[0,20,1]],
  ['background','Background','color'],['backgroundOpacity','Background opacity','number',[0,100,1]],['opacity','Opacity','number',[0,100,1]],['animation','Animation','select',L.animations],['intensity','Motion intensity','number',[0,100,1]],['enter','Entrance (s)','number',[0,2,.05]],['exit','Exit (s)','number',[0,2,.05]]
 ];
 function styleScope(){return by('lyricsStyleScope').value==='block'&&current()?current().id:null}
 function renderStyle(){const c=styleScope()?current():null,s={...doc.style,...c?.style};for(const [k] of controls){const el=by('lyricsStyle-'+k);if(el)el.value=String(s[k])}by('lyricsStyleScope').querySelector('option[value="block"]').disabled=!current()}
 function renderEditor(){
  const c=current(),chooser=by('lyricsBlocks');if(!chooser)return;
  chooser.replaceChildren(create('option',{value:''},'Select a text block'));
  for(const x of doc.cues){const opt=create('option',{value:x.id},clock(x.start)+'  '+L.cueText(x));chooser.append(opt)}chooser.value=selected??'';
  by('lyricsEnabled').checked=doc.enabled;by('lyricsText').value=c?L.cueText(c):'';by('lyricsStart').value=c?clock(c.start):clock(Math.min(timeline.cursor,limit()));by('lyricsEnd').value=c?clock(c.end):clock(Math.min(limit(),timeline.cursor+2));by('lyricsVerified').checked=!!c?.verified;
  by('lyricsUndo').disabled=!undo.length;by('lyricsRedo').disabled=!redo.length;
  const list=by('lyricsWords');list.replaceChildren();
  if(c){for(const [i,w] of c.words.entries()){
   const row=create('div',{className:'lyricsWordRow'+(i===wordIndex?' active':'')});
   const choose=create('button',{type:'button',title:'Seek to word'},String(i+1));
   choose.onclick=()=>{wordIndex=i;tlSeek(w.start);renderEditor()};
   const text=create('input',{type:'text',maxlength:160,'aria-label':'Word '+(i+1)}),start=create('input',{type:'number',step:.001,min:0,'aria-label':'Word start'}),end=create('input',{type:'number',step:.001,min:0,'aria-label':'Word end'});text.value=w.text;start.value=clock(w.start);end.value=clock(w.end);
   const apply=create('button',{type:'button',title:'Apply word correction'},'Set');apply.onclick=()=>run(()=>edit([{type:'word',id:c.id,index:i,text:text.value,start:Number(start.value),end:Number(end.value)}]));
   row.append(choose,text,start,end,create('small',{},w.timing),apply);list.append(row)
  }}
  renderStyle();by('lyricsSummary').textContent=doc.cues.length+' blocks · '+summary().estimatedWords+' estimated words · '+summary().verifiedBlocks+' reviewed';
 }
 function tapWord(){
  const c=current();if(!c)throw Error('Select a text block');const i=wordIndex,w=c.words[i],t=Number(audio.currentTime);
  const a=i?c.words[i-1].start:c.start,b=i+1<c.words.length?c.words[i+1].start:c.end;
  if(!Number.isFinite(t)||t<a||t>=b)throw Error('Playhead must be inside the selected word neighbourhood');
  const ops=[];if(i&&c.words[i-1].end>t)ops.push({type:'word',id:c.id,index:i-1,end:t});ops.push({type:'word',id:c.id,index:i,start:t,end:Math.min(b,Math.max(w.end,t+.001))});
  edit(ops);wordIndex=Math.min(c.words.length-1,i+1);renderEditor();status('Word start set from song clock')
 }
 function importText(format,text,replaceExisting=false){
  let next;if(format==='srt')next=L.parseSRT(text,limit(),id);else if(format==='lrc')next=L.parseLRC(text,limit(),id);else if(format==='json')next=L.validate(JSON.parse(text),limit());else throw Error('Unsupported text file');
  if(!next.cues.length)throw Error('No timed text found; existing track unchanged');return replace(next,replaceExisting)
 }
 async function transcribe(args,ctx=null){
  guard(!!ctx);if(!audioReady||!nativeSongId||!window.nativeMedia?.lyricsTranscribe)throw Error('Import native music before recognition');
  const rangeStart=args.start??0,rangeEnd=args.end??limit(),language=args.language??'auto',maxWords=args.maxWords??7;
  if(!Number.isFinite(rangeStart)||!Number.isFinite(rangeEnd)||rangeStart<0||rangeEnd>limit()+1e-8||rangeEnd-rangeStart<.1||rangeEnd-rangeStart>1200)throw Error('Select a valid song interval up to 20 minutes');
  const overlap=c=>c.start<rangeEnd-1e-8&&c.end>rangeStart+1e-8;
  if(doc.cues.some(overlap)&&args.replaceExisting!==true)throw Error('Recognition overlaps existing text; explicit replacement required');
  const generation=songGeneration,sourceId=nativeSongId;busy=true;stopRequested=false;audio.pause();transportSilentPause();timeline.importing=true;by('lyricsCancel').disabled=false;enabled();status('Recognizing vocals locally…');
  const poll=async()=>{try{const p=await window.nativeMedia.lyricsStatus();if(busy){ctx?.progress({phase:p.phase,percent:p.progress});status('Whisper · '+p.phase+(Number.isFinite(p.progress)?' '+p.progress+'%':''));if(stopRequested)await window.nativeMedia.lyricsCancel()}}catch{}};
  const timer=setInterval(poll,900);
  try{
   const r=await window.nativeMedia.lyricsTranscribe({start:rangeStart,end:rangeEnd,language,maxWords});if(r.status==='canceled'||stopRequested||ctx?.cancelRequested())return {status:'canceled'};
   if(r.status!=='done'||generation!==songGeneration||sourceId!==nativeSongId||sourceId!==r.sourceId)throw Error('Song changed during recognition');
   const recognized=L.validate(r.document,limit());
   report={engine:r.engine,model:r.model,range:r.range,...r.stats,blocks:recognized.cues.length};
   if(!recognized.cues.length){status('No intelligible words found. Text track unchanged.');return {status:'partial',reason:'No timed words recognized',...report}}
   const next={...doc,enabled:true,language:recognized.language,cues:[...doc.cues.filter(c=>!overlap(c)),...recognized.cues]};
   commit(next);selected=recognized.cues[0].id;renderTrack(true);renderEditor();status('Recognition complete · review text and timings');return {status:'done',...report,track:summary()}
  }finally{clearInterval(timer);busy=false;timeline.importing=false;by('lyricsCancel').disabled=true;enabled();renderTrack(true);renderEditor();if(stopRequested)status('Recognition canceled; existing text preserved')}
 }
 function cancel(){stopRequested=true;return window.nativeMedia?.lyricsCancel?.()}
 function download(kind){const blob=new Blob([kind==='srt'?L.toSRT(doc):JSON.stringify(doc,null,2)],{type:kind==='srt'?'text/plain':'application/json'}),url=URL.createObjectURL(blob),a=create('a',{href:url,download:kind==='srt'?'BeatRender-lyrics.srt':'BeatRender-lyrics.json'});a.click();setTimeout(()=>URL.revokeObjectURL(url),2000)}
 function run(fn){Promise.resolve().then(fn).catch(e=>status(e.message))}
 function addAt(){const t=Math.min(timeline.cursor,limit()),next=doc.cues.find(c=>c.start>=t),end=Math.min(t+2,next?.start??limit(),limit());if(end-t<L.MIN||doc.cues.some(c=>c.start<=t&&t<c.end))throw Error('Choose a free timeline interval');const old=new Set(doc.cues.map(c=>c.id));edit([{type:'add',start:t,end,text:'New text'}]);select(doc.cues.find(c=>!old.has(c.id)).id);by('lyricsText').focus();by('lyricsText').select()}
 function init(){
  const grid=by('lyricsStyleControls');for(const [k,label,type,values] of controls){
   const row=create('label',{},label),el=create(type==='select'?'select':'input',{id:'lyricsStyle-'+k,...(type==='select'?{}:{type})});
   if(type==='select')for(const v of values)el.append(create('option',{value:v},String(v).replace(/_/g,' ')));
   if(type==='number'){el.min=values[0];el.max=values[1];el.step=values[2]}
   el.onchange=()=>run(()=>edit([{type:'style',...(styleScope()?{id:styleScope()}:{}),style:{[k]:type==='number'||k==='weight'?Number(el.value):el.value}}]));
   row.append(el);grid.append(row)
  }
  for(const name of L.schema().presets)by('lyricsPresets').append(create('option',{value:name},name));
  const act=(id,fn)=>by(id).onclick=()=>run(fn);
  by('lyricsStyleScope').onchange=renderStyle;
  by('lyricsEnabled').onchange=()=>run(()=>edit([{type:'enable',enabled:by('lyricsEnabled').checked}]));
  act('lyricsTrackToggle',()=>edit([{type:'enable',enabled:!doc.enabled}]));
  act('lyricsTrackAdd',()=>{by('lyricsPanel').open=true;addAt()});
  by('lyricsBlocks').onchange=()=>select(by('lyricsBlocks').value||null,true);
  by('lyricsTrack').addEventListener('dblclick',e=>{if(e.target!==by('lyricsTrack'))return;run(()=>{tlSeek(tlTrackTime(e,by('lyricsTrack')));by('lyricsPanel').open=true;addAt()})});
  by('lyricsTrack').addEventListener('keydown',e=>{if(e.defaultPrevented||!current())return;if(['Backspace','Delete'].includes(e.key)){e.preventDefault();e.stopPropagation();run(()=>edit([{type:'delete',id:selected}]))}});
  act('lyricsAdd',addAt);
  act('lyricsApply',()=>{const c=current();if(!c)throw Error('Select a block');const a=Number(by('lyricsStart').value),b=Number(by('lyricsEnd').value),ops=[];if(Math.abs(a-c.start)>1e-6||Math.abs(b-c.end)>1e-6)ops.push({type:'retime',id:c.id,start:a,end:b});if(by('lyricsText').value.trim()!==L.cueText(c))ops.push({type:'text',id:c.id,text:by('lyricsText').value});if(ops.length)edit(ops);status('Text correction applied')});
  act('lyricsDelete',()=>{if(current())edit([{type:'delete',id:selected}])});
  act('lyricsSplit',()=>{if(current())edit([{type:'split',id:selected,time:timeline.cursor}])});
  act('lyricsMerge',()=>{const c=current(),next=c&&doc.cues[doc.cues.indexOf(c)+1];if(!next)throw Error('No next block');edit([{type:'merge',id:c.id,nextId:next.id}])});
  act('lyricsDuplicate',()=>{const c=current();if(!c)throw Error('Select a block');edit([{type:'duplicate',id:c.id,start:timeline.cursor}])});
  act('lyricsShift',()=>edit([{type:'shift_all',delta:Number(by('lyricsDelta').value)/1000}]));
  act('lyricsTap',tapWord);act('lyricsUndo',()=>history('undo'));act('lyricsRedo',()=>history('redo'));
  by('lyricsVerified').onchange=()=>run(()=>{if(current())edit([{type:'verify',id:selected,verified:by('lyricsVerified').checked}])});
  act('lyricsPresetApply',()=>edit([{type:'preset',name:by('lyricsPresets').value,...(styleScope()?{id:styleScope()}:{})}]));
  act('lyricsStyleReset',()=>edit([{type:'style',reset:true,...(styleScope()?{id:styleScope()}:{})}]));
  act('lyricsRecognize',async()=>{
   const start=Number(by('lyricsAsrStart').value||0),end=Number(by('lyricsAsrEnd').value||limit()),overlap=doc.cues.some(c=>c.start<end&&c.end>start);
   if(overlap&&!confirm('Replace overlapping text blocks? Undo will restore the previous track.'))return;
   return transcribe({start,end,language:by('lyricsLanguage').value.trim()||'auto',maxWords:Number(by('lyricsMaxWords').value),replaceExisting:overlap})
  });
  act('lyricsCancel',cancel);by('lyricsCancel').disabled=true;
  act('lyricsEngine',async()=>{const x=await window.nativeMedia.lyricsStatus();status(x.ready?'Whisper local model ready':'Whisper CLI or model missing; run Lyrics installer')});
  by('lyricsImport').onchange=()=>run(async()=>{guard(false);const f=by('lyricsImport').files[0];if(!f)return;try{if(f.size>2e6)throw Error('Subtitle file exceeds 2 MB');const allow=!doc.cues.length||confirm('Replace existing text track?');if(allow)importText(f.name.split('.').at(-1).toLowerCase(),await f.text(),true)}finally{by('lyricsImport').value=''}});
  act('lyricsSaveSrt',()=>download('srt'));act('lyricsSaveJson',()=>download('json'));
  act('lyricsClear',()=>{guard(false);if(doc.cues.length&&confirm('Clear text track? Undo is available.'))commit({...doc,cues:[],enabled:false})});
  renderTrack(true);renderEditor()
 }
 function restoreProject(value){doc=value?L.validate(value,limit()):L.empty();undo=[];redo=[];selected=null;wordIndex=0;report=null;update()}
 window.addEventListener('DOMContentLoaded',init);
 return {snapshot:()=>copy(doc),hasDocument:()=>JSON.stringify(doc)!==JSON.stringify(L.empty()),frame:(t,e)=>L.frame(doc,t,e),signature:()=>serial,summary,page,edit,replace,history,importText,transcribe,cancel,select,renderTrack,renderEditor,restoreProject,resetSong:()=>restoreProject(null),exportText:format=>format==='srt'?L.toSRT(doc):JSON.stringify(doc)}
})();
