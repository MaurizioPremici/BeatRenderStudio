'use strict';
const CueUI=(()=>{
 const by=id=>document.getElementById(id);let cues=[],selected=null,undo=[],redo=[],serial=0,collapsed=false;
 let usedByTake=new WeakMap();
 const duration=()=>Number.isFinite(audio.duration)&&audio.duration>0?audio.duration:0;
 const allowed=()=>duration()>0&&!exporting&&!timeline.importing&&audioReady;
 const selectedCue=()=>cues.find(c=>c.id===selected)||null;
 function snapshot(){return {cues:CueCore.copy(cues),selected,serial}}
 function restore(s){cues=CueCore.copy(s.cues);selected=s.selected;serial=s.serial;render()}
 function mutate(next,id,nextSerial=serial){undo.push(snapshot());if(undo.length>100)undo.shift();redo=[];cues=next;selected=id;serial=nextSerial;render()}
 function add(){if(!allowed())return;try{const id=tlId(),n=serial+1,t=Math.max(0,Math.min(duration(),audio.currentTime));const next=CueCore.add(cues,{id,time:t,name:'Cue '+n,color:'#e55757'},duration());mutate(next,id,n)}catch(e){say('Cue: '+e.message)}}
 function edit(){if(!allowed()||!selectedCue())return;try{const next=CueCore.edit(cues,selected,{time:Number(by('cueTime').value),name:by('cueName').value,color:by('cueColor').value},duration());mutate(next,selected)}catch(e){say('Cue: '+e.message)}}
 function remove(){if(allowed()&&selectedCue())mutate(CueCore.remove(cues,selected),null)}
 function navigate(dir){if(!allowed())return;const c=CueCore.adjacent(cues,audio.currentTime,dir);if(c){selected=c.id;transportSeek(c.time,transportPlaying());render()}}
 function history(from,to){if(!allowed()||!from.length)return;to.push(snapshot());restore(from.pop())}
 function render(){
  const track=by('cueTrack'),c=selectedCue(),span=tlSpan();track.replaceChildren();track.classList.toggle('cueCollapsed',collapsed);by('cueFold').textContent=collapsed?'▸':'▾';by('cueFold').setAttribute('aria-expanded',String(!collapsed));
  if(!collapsed)for(const m of cues){const b=document.createElement('button');b.type='button';b.className='cuePoint'+(m.id===selected?' selected':'');b.dataset.diagId='cue:'+m.id;b.style.left=(100*m.time/span)+'%';b.style.setProperty('--cue-color',m.color);b.title=m.name+' · '+m.time.toFixed(3)+' s';b.setAttribute('aria-label',b.title);b.onclick=()=>{selected=m.id;render()};b.oncontextmenu=e=>{e.preventDefault();selected=m.id;remove()};track.append(b)}
  by('cueCount').textContent=String(cues.length);const list=by('cueList');list.replaceChildren(make('option',{value:''},'Select cue'));for(const m of cues)list.append(make('option',{value:m.id},m.name+' · '+m.time.toFixed(3)+' s'));list.value=selected||'';
  by('cueEditor').hidden=collapsed||!c; if(c){by('cueName').value=c.name;by('cueTime').value=String(c.time);by('cueTime').max=String(duration());by('cueColor').value=c.color}
  by('cueUndo').disabled=!allowed()||!undo.length;by('cueRedo').disabled=!allowed()||!redo.length;by('cueDelete').disabled=!allowed()||!c;
 }
 function position(){const track=by('cueTrack');if(!track)return;track.style.setProperty('--playhead',100*Math.min(1,timeline.cursor/tlSpan())+'%');by('cueAdd').disabled=!allowed()}
 function resetSong(){cues=[];selected=null;undo=[];redo=[];serial=0;usedByTake=new WeakMap();render()}
 function snap(t,take){if(!by('cueSnap').checked||!take)return {time:t,id:null};let used=usedByTake.get(take);if(!used){used=new Set();usedByTake.set(take,used)}return CueCore.snap(cues,t,used,Math.max(take.start,take.pads.at(-1)?.start??take.start),Math.max(0,Math.min(.25,Number(by('cueTolerance').value)/1000||0)))}
 function consume(take,id){if(id&&take)usedByTake.get(take)?.add(id)}
 function fullSnapshot(){return {current:snapshot(),undo:CueCore.copy(undo),redo:CueCore.copy(redo),collapsed}}
 function restoreFull(s){undo=CueCore.copy(s.undo);redo=CueCore.copy(s.redo);collapsed=!!s.collapsed;restore(s.current)}
 function mcpEdit(operations){
  if(!allowed()||performanceIsRecording()||performanceReplay())throw Error('Cue editing unavailable');
  if(!Array.isArray(operations)||!operations.length||operations.length>100)throw Error('Invalid cue operations');
  const before=fullSnapshot();let next=CueCore.copy(cues),nextSelected=selected,nextSerial=serial,created=[];
  try{
   if(operations.some(op=>op.type==='undo'||op.type==='redo')){
    if(operations.length!==1)throw Error('Cue undo/redo must be a single operation');
    const from=operations[0].type==='undo'?undo:redo,to=operations[0].type==='undo'?redo:undo;
    if(!from.length)throw Error('Nothing to '+operations[0].type);history(from,to);
   }else{
    for(const op of operations){
     if(op.type==='add'){const id=tlId();nextSerial++;next=CueCore.add(next,{id,time:op.time,name:op.name??'Cue '+nextSerial,color:op.color??'#e55757'},duration());created.push(id);nextSelected=id}
     else if(op.type==='edit'){const patch={};for(const k of ['time','name','color'])if(Object.hasOwn(op,k))patch[k]=op[k];if(!Object.keys(patch).length)throw Error('Empty cue edit');next=CueCore.edit(next,op.cueId,patch,duration());nextSelected=op.cueId}
     else if(op.type==='remove'){if(!next.some(c=>c.id===op.cueId))throw Error('Unknown cue ID');next=CueCore.remove(next,op.cueId);if(nextSelected===op.cueId)nextSelected=null}
     else throw Error('Unknown cue operation');
    }
    mutate(next,nextSelected,nextSerial);
   }
  }catch(e){restoreFull(before);throw e}
  return {cues:CueCore.copy(cues),created,undo:undo.length,redo:redo.length};
 }
 function init(){
  by('cueAdd').onclick=add;by('cueList').onchange=()=>{selected=by('cueList').value||null;render()};by('cueApply').onclick=edit;by('cueDelete').onclick=remove;by('cuePrev').onclick=()=>navigate(-1);by('cueNext').onclick=()=>navigate(1);
  by('cueUndo').onclick=()=>history(undo,redo);by('cueRedo').onclick=()=>history(redo,undo);by('cueFold').onclick=()=>{collapsed=!collapsed;render()};
  document.addEventListener('keydown',e=>{if(e.code!=='KeyM'||e.repeat||e.isComposing||e.defaultPrevented||e.ctrlKey||e.metaKey||e.altKey||e.target?.closest?.('input,textarea,select,[contenteditable]')||!allowed())return;e.preventDefault();add()});
  render();position();
 }
 init();
 return {render,position,resetSong,snap,consume,get:()=>CueCore.copy(cues),fullSnapshot,restoreFull,mcpEdit,historyCounts:()=>[undo.length,redo.length],isCollapsed:()=>collapsed,setCollapsed:v=>{collapsed=!!v;render()}};
})();
