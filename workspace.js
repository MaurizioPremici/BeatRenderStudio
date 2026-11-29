'use strict';
const WorkspaceCore=(()=>{
 function selected(state){const primary=state.selectedFX,ids=new Set(state.selectedFXIds||[]);if(!primary)return [];if(!ids.has(primary))return state.regions.some(r=>r.id===primary)?[primary]:[];return state.regions.filter(r=>ids.has(r.id)).map(r=>r.id)}
 function select(state,ids){const wanted=new Set(ids);state.selectedFXIds=state.regions.filter(r=>wanted.has(r.id)).map(r=>r.id);state.selectedFX=state.selectedFXIds.at(-1)||null;state.selected=null;return state.selectedFXIds}
 function toggle(state,id,add){const ids=add?new Set(selected(state)):new Set();if(add&&ids.has(id))ids.delete(id);else ids.add(id);return select(state,ids)}
 function rows(regions){const lanes=[],map=new Map();for(const r of [...regions].sort((a,b)=>a.start-b.start||a.end-b.end)){let lane=lanes.findIndex(end=>end<=r.start+1e-8);if(lane<0)lane=lanes.length;lanes[lane]=r.end;map.set(r.id,lane)}return {map,count:lanes.length}}
 function panelSize(kind,value,width,height,other=0){const min=kind==='preview'?120:180,max=kind==='preview'?Math.max(min,height-180):Math.max(min,width-other-360);return Math.round(Math.max(min,Math.min(max,value)))}
 // Local preferences may contain retired fields (e.g. mediaOpen). Only
 // the three finite dimensions belong to a portable project.
 function projectDimensions(raw){const result={};if(raw&&typeof raw==='object'&&!Array.isArray(raw))for(const k of ['left','right','preview'])if(Object.hasOwn(raw,k)&&Number.isFinite(raw[k])&&raw[k]>=0&&raw[k]<=10000)result[k]=raw[k];return result}
 return {selected,select,toggle,rows,panelSize,projectDimensions};
})();
const WorkspaceProject={snapshot:()=>({}),restore:()=>{}};
function initWorkspace(){
 const root=document.querySelector('main'),left=document.getElementById('mediaSidebar'),right=document.getElementById('exportSidebar'),stage=document.getElementById('stage');
 const config=[['leftDivider','left','--left-width',left],['rightDivider','right','--right-width',right],['previewDivider','preview','--preview-height',stage]];
 let stored={};try{stored=WorkspaceCore.projectDimensions(JSON.parse(localStorage.getItem('BeatRender.workspace.v1')||'{}'))}catch{}
 const value=(kind,el)=>kind==='preview'?el.getBoundingClientRect().height:el.getBoundingClientRect().width;
 function set(kind,prop,v){const other=kind==='left'?right.getBoundingClientRect().width:kind==='right'?left.getBoundingClientRect().width:0;const next=WorkspaceCore.panelSize(kind,v,root.clientWidth,window.innerHeight,other);root.style.setProperty(prop,next+'px');stored[kind]=next;return next}
 function save(){try{localStorage.setItem('BeatRender.workspace.v1',JSON.stringify(stored))}catch{}}
 for(const [id,kind,prop,el] of config){const divider=document.getElementById(id);if(Number.isFinite(stored[kind]))set(kind,prop,stored[kind]);let drag=null;divider.addEventListener('pointerdown',e=>{if(e.button!==0)return;e.preventDefault();drag={id:e.pointerId,x:e.clientX,y:e.clientY,v:value(kind,el)};divider.setPointerCapture(e.pointerId);divider.classList.add('resizing')});divider.addEventListener('pointermove',e=>{if(drag?.id!==e.pointerId)return;const delta=kind==='preview'?e.clientY-drag.y:(e.clientX-drag.x)*(kind==='right'?-1:1);set(kind,prop,drag.v+delta)});for(const ev of ['pointerup','pointercancel','lostpointercapture'])divider.addEventListener(ev,()=>{drag=null;divider.classList.remove('resizing');save()});divider.addEventListener('keydown',e=>{if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key))return;e.preventDefault();const sign=['ArrowRight','ArrowDown'].includes(e.key)?1:-1;set(kind,prop,value(kind,el)+sign*(kind==='right'?-1:1)*12);save()});divider.addEventListener('dblclick',()=>{root.style.removeProperty(prop);delete stored[kind];save()})}
 WorkspaceProject.snapshot=()=>WorkspaceCore.projectDimensions(stored);WorkspaceProject.restore=state=>{const dimensions=WorkspaceCore.projectDimensions(state);stored={};for(const [,kind,prop] of config){root.style.removeProperty(prop);if(Object.hasOwn(dimensions,kind))set(kind,prop,dimensions[kind])}save()};
 // Initial panel expansion is declared in HTML; project open can override it.
 const timeline=document.getElementById('timelinePanel');timeline?.addEventListener('toggle',()=>{if(timeline.open){if(typeof tlPosition==='function')tlPosition();if(typeof tlZoom==='function')tlZoom();}});
}
if(typeof module!=='undefined')module.exports=WorkspaceCore;else window.addEventListener('DOMContentLoaded',initWorkspace);
