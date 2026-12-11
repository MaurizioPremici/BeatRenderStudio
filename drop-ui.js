'use strict';
// The editor stores only preset data. Apply inserts one independent FX region.
const DropDiagnostic={snapshot:()=>null,restore:()=>{throw Error('Drop controls not initialized')}};
function initDropToolbox(){
 const $d=id=>document.getElementById(id),root=$d('dropToolbox'),json=$d('dropJSON'),fields=$d('dropFields'),status=$d('dropStatus'),picker=$d('dropPreset'),saved=$d('dropSaved'),storageKey='BeatRenderStudio.dropPresets.v1';
 let current=DropCore.validate(DropCore.builtins[0]);
 const note=t=>status.textContent=t,guard=fn=>async()=>{if(exporting||timeline.importing)return;try{await fn()}catch(e){note('Error: '+e.message)}};
 const read=()=>DropCore.validate(JSON.parse(json.value));
 const refresh=()=>{json.value=JSON.stringify(current,null,2);$d('dropName').value=current.name;$d('dropDuration').value=current.duration;$d('dropIntensity').value=current.intensity;$d('dropProfile').value=current.profile;for(const [k] of DropCore.channels){$d('drop-'+k).value=current.effects[k];$d('drop-value-'+k).textContent=current.effects[k]+'%'}$d('dropIntensityValue').textContent=current.intensity+'%'};
 const library=()=>{const data=JSON.parse(localStorage.getItem(storageKey)||'[]');if(!Array.isArray(data))throw Error('Invalid saved drop library');return data.map(DropCore.validate)};
 const refreshSaved=()=>{saved.replaceChildren(make('option',{value:''},'Saved drops'));for(const [i,p] of library().entries())saved.append(make('option',{value:String(i)},p.name))};
 for(const [i,p] of DropCore.builtins.entries())picker.append(make('option',{value:String(i)},p.name));for(const p of DropCore.profiles)$d('dropProfile').append(make('option',{value:p},p));
 for(const [k,name] of DropCore.channels){const row=make('label',{className:'dropField'}),text=make('span',{},name),slider=make('input',{id:'drop-'+k,type:'range',min:0,max:100,step:1}),out=make('output',{id:'drop-value-'+k});slider.setAttribute('aria-label',name);slider.oninput=()=>{current.effects[k]=Number(slider.value);refresh()};row.append(text,slider,out);if(typeof ControlReset!=='undefined')ControlReset.attach(slider,DropCore.builtins[0].effects[k],'ui.drop-'+k);fields.append(row)}
 picker.onchange=guard(()=>{current=DropCore.validate(DropCore.builtins[Number(picker.value)]);refresh();note('Preset ready')});
 for(const [id,key,numeric] of [['dropName','name',false],['dropDuration','duration',true],['dropIntensity','intensity',true],['dropProfile','profile',false]])$d(id).onchange=guard(()=>{current=DropCore.validate({...current,[key]:numeric?Number($d(id).value):$d(id).value});refresh()});
 const insert=(p,t)=>{const limit=Math.max(tlDuration(),Number.isFinite(audio.duration)?audio.duration:0);if(timeline.regions.length>=100)throw Error('Maximum 100 FX regions');const r=DropCore.region(p,t,limit,tlId());tlEdit(()=>{timeline.regions.push(r);timeline.selected=null;timeline.selectedFX=r.id});note('Inserted '+p.name+' at '+tlTime(t));return r};
 $d('dropApply').onclick=guard(()=>{current=read();refresh();note('JSON applied')});
 $d('dropInsert').onclick=guard(()=>{current=read();refresh();insert(current,timeline.cursor)});
 $d('dropInsert').ondragstart=e=>{if(exporting||timeline.importing){e.preventDefault();return}try{e.dataTransfer.setData('application/x-beat-drop',JSON.stringify(read()));e.dataTransfer.effectAllowed='copy'}catch(err){e.preventDefault();note(err.message)}};
 $d('dropCopy').onclick=guard(async()=>{current=read();refresh();await copyPresetText(json.value);note('Drop JSON copied')});
 $d('dropPaste').onclick=guard(async()=>{if(!navigator.clipboard?.readText){json.focus();note('Paste into the editor using Cmd+V');return}try{json.value=await navigator.clipboard.readText();current=read();refresh();note('Drop JSON pasted')}catch(e){json.focus();note('Paste with Cmd+V, then Apply JSON: '+e.message)}});
 $d('dropSave').onclick=guard(()=>{const p=read(),list=library(),i=list.findIndex(x=>x.name===p.name);if(i>=0&&!confirm('Overwrite '+p.name+'?'))return;if(i<0){if(list.length>=100)throw Error('Maximum 100 saved drops');list.push(p)}else list[i]=p;localStorage.setItem(storageKey,JSON.stringify(list));refreshSaved();saved.value=String(i<0?list.length-1:i);note('Saved '+p.name)});
 $d('dropLoad').onclick=guard(()=>{if(saved.value==='')return;current=DropCore.validate(library()[Number(saved.value)]);refresh();note('Loaded '+current.name)});
 $d('dropDelete').onclick=guard(()=>{if(saved.value===''||!confirm('Delete saved drop?'))return;const list=library();list.splice(Number(saved.value),1);localStorage.setItem(storageKey,JSON.stringify(list));refreshSaved();note('Deleted')});
 $d('dropReadSelected').onclick=guard(()=>{const r=timeline.regions.find(r=>r.id===timeline.selectedFX&&r.key==='drop');if(!r)throw Error('Select a drop block');current=DropCore.validate({...r.drop,duration:r.end-r.start});refresh();note('Selected drop loaded')});
 $d('dropUpdate').onclick=guard(()=>{const r=timeline.regions.find(r=>r.id===timeline.selectedFX&&r.key==='drop');if(!r)throw Error('Select a drop block');current=read();const b=r.clipId?TimelineCore.bounds(timeline.clips).find(b=>b.c.id===r.clipId):null,limit=b?.end??Math.max(tlDuration(),Number.isFinite(audio.duration)?audio.duration:0);const next=DropCore.region(current,r.start,limit,r.id);tlEdit(()=>Object.assign(r,next,{clipId:r.clipId}));refresh();note('Selected drop updated')});
 const track=$d('effectTrack');track.addEventListener('dragover',e=>{if(!exporting&&!timeline.importing&&Array.from(e.dataTransfer.types).includes('application/x-beat-drop')){e.preventDefault();e.dataTransfer.dropEffect='copy'}});track.addEventListener('drop',e=>{const data=e.dataTransfer.getData('application/x-beat-drop');if(!data)return;e.preventDefault();try{if(!exporting&&!timeline.importing)insert(DropCore.validate(JSON.parse(data)),tlTrackTime(e,track))}catch(err){note(err.message)}});
 refresh();try{refreshSaved()}catch(e){note(e.message)}
 DropDiagnostic.mcpGet=()=>({preset:JSON.parse(JSON.stringify(current)),builtins:DropCore.builtins,saved:library(),channels:DropCore.channels,profiles:DropCore.profiles});
 DropDiagnostic.mcpSet=raw=>{current=DropCore.validate(raw);refresh();note('MCP preset applied');return JSON.parse(JSON.stringify(current))};
 DropDiagnostic.mcpAction=args=>{
  const action=args.action,list=library(),named=list.findIndex(p=>p.name===args.name);
  let region=null;
  if(action==='insert'){region=insert(current,args.time??timeline.cursor)}
  else if(action==='update'||action==='read_region'){
   const r=timeline.regions.find(x=>x.id===args.effectId&&x.key==='drop');if(!r)throw Error('Unknown drop region');
   if(action==='read_region')current=DropCore.validate({...r.drop,duration:r.end-r.start});
   else{const b=r.clipId?TimelineCore.bounds(timeline.clips).find(b=>b.c.id===r.clipId):null,limit=b?.end??Math.max(tlDuration(),Number.isFinite(audio.duration)?audio.duration:0);const next=DropCore.region(current,r.start,limit,r.id);region={...next,clipId:r.clipId};tlEdit(()=>Object.assign(r,region))}
  }else if(action==='builtin'){
   const p=DropCore.builtins.find(p=>p.name===args.name);if(!p)throw Error('Unknown builtin drop');current=DropCore.validate(p);picker.value=String(DropCore.builtins.indexOf(p));
  }else if(action==='load'){
   if(named<0)throw Error('Unknown saved drop');current=DropCore.validate(list[named]);saved.value=String(named);
  }else if(action==='save'){
   const p=DropCore.validate({...current,name:args.name??current.name}),i=list.findIndex(x=>x.name===p.name);
   if(i>=0&&args.confirmed!==true)throw Error('Explicit confirmation required to replace saved drop');
   if(i<0){if(list.length>=100)throw Error('Maximum 100 saved drops');list.push(p)}else list[i]=p;
   localStorage.setItem(storageKey,JSON.stringify(list));refreshSaved();saved.value=String(i<0?list.length-1:i);
  }else if(action==='delete'){
   if(args.confirmed!==true||named<0)throw Error('Explicit confirmation and existing saved drop required');
   list.splice(named,1);localStorage.setItem(storageKey,JSON.stringify(list));refreshSaved();
  }else throw Error('Unknown drop action');
  refresh();note('MCP drop '+action);return {action,preset:JSON.parse(JSON.stringify(current)),region,saved:library().map(p=>p.name)};
 };
 DropDiagnostic.snapshot=()=>({preset:JSON.parse(JSON.stringify(current)),picker:picker.value,saved:saved.value,text:json.value});
 DropDiagnostic.restore=s=>{current=DropCore.validate(s.preset);picker.value=s.picker;saved.value=s.saved;refresh();json.value=s.text};
}
window.addEventListener('DOMContentLoaded',initDropToolbox);
