'use strict';
// Project IO is mediated by native dialogs and the existing registered media.
// The pending transaction never replaces the live asset map until renderer validation.
const fs=require('node:fs/promises'),path=require('node:path');
const {randomUUID}=require('node:crypto');
const Archive=require('./project-archive.cjs');
function installProjects({ipcMain,dialog,check,getWin,busy,setBusy,assets,getMusic,setMusic,mediaDir,video}){
 let active={file:null,root:null,token:null},pending=null,saveOwner=null;
 const remove=dir=>dir?fs.rm(dir,{recursive:true,force:true}).catch(e=>console.warn('Project cleanup:',e.message)):Promise.resolve();
 const cleanup=async (map,root)=>{for(const a of map.values())await remove(a.dir);await remove(root)};
 const swap=map=>{assets.clear();for(const [id,a] of map)assets.set(id,a)};
 const filter=[{name:'BeatRender Project',extensions:['beatrender']}];
 const current=t=>{if(pending!==t||t.owner!==getWin()||t.controller.signal.aborted)throw Error('Project operation ended')};
 function resolve(id,token){if(!token||token===active.token)return assets.get(id);if(pending&&token===pending.token)return pending.map.get(id);if(pending?.old&&token===pending.old.active.token)return pending.old.map.get(id);return null}
 ipcMain.handle('project:save',async(e,project,saveAs,music,logo)=>{
  check(e);if(busy()||pending||saveOwner)throw Error('Stop export/import before saving');Archive.checkProject(project);if(typeof saveAs!=='boolean')throw Error('Invalid save request');
  const owner=getWin(),s=project.state;saveOwner=owner;setBusy(true);
  try{
   if(s.assets.length!==assets.size)throw Error('Project media bin changed');
   const sources=s.assets.map(a=>{const x=assets.get(a.id);if(!x||(x.kind==='image'?'image':'video')!==a.kind||x.name!==a.name||x.duration!==a.duration||x.width!==a.width||x.height!==a.height)throw Error('Project media bin changed');return {id:a.id,role:'asset',name:path.basename(x.path),path:x.path}});
   if(s.hasMusic){const registered=getMusic();if(!registered||music!==registered.id)throw Error('Music is not registered. Import it using Import music before saving.');const stat=await fs.stat(registered.path);if(registered.size!==undefined&&(stat.size!==registered.size||stat.mtimeMs!==registered.mtimeMs))throw Error('Original music changed since import; reload it before saving');sources.push({id:'$music',role:'music',name:registered.name||path.basename(registered.path),path:registered.path})}
   if(s.hasLogo){if(!logo||typeof logo.name!=='string'||!ArrayBuffer.isView(logo.bytes)||logo.bytes.byteLength>32*1024*1024)throw Error('Logo source unavailable or too large');sources.push({id:'$logo',role:'logo',name:logo.name,bytes:logo.bytes})}
   let dest=active.file;if(saveAs||!dest){const r=await dialog.showSaveDialog(owner,{title:'Save BeatRender project',defaultPath:dest||'BeatRender.beatrender',filters:filter});if(r.canceled||!r.filePath)return null;dest=r.filePath;if(path.extname(dest).toLowerCase()!=='.beatrender')dest+='.beatrender'}
   if(owner!==getWin())throw Error('Session closed');
   const target=await fs.realpath(dest).catch(()=>path.resolve(dest));
   for(const x of sources)if(x.path&&(path.resolve(x.path)===path.resolve(dest)||await fs.realpath(x.path)===target))throw Error('Project destination matches source media');
   const out=await Archive.writeProject(dest,project,sources);
   if(owner===getWin())active.file=dest;return {name:path.basename(dest),bytes:out.bytes};
  }finally{if(saveOwner===owner){saveOwner=null;setBusy(false)}}
 });
 ipcMain.handle('project:prepare',async e=>{
  check(e);if(busy()||pending||saveOwner)throw Error('Stop export/import before opening a project');
  const t={owner:getWin(),token:randomUUID(),controller:new AbortController(),root:null,map:new Map(),music:null,old:null,file:null};
  pending=t;setBusy(true);
  try{
   const r=await dialog.showOpenDialog(t.owner,{title:'Open BeatRender project',properties:['openFile'],filters:filter});current(t);
   if(r.canceled||!r.filePaths[0]){pending=null;setBusy(false);return null}
   t.file=r.filePaths[0];t.root=mediaDir();const data=await Archive.readProject(t.file,t.root);current(t);
   const s=data.project.state,byId=new Map(data.files.map(f=>[f.id,f])),descriptors=[];
   for(const a of s.assets){
    const f=byId.get(a.id);const info=a.kind==='image'?await video.inspectImage(f.path):await video.preparePreview(f.path,f.dir,{signal:t.controller.signal});current(t);
    if(info.width!==a.width||info.height!==a.height||a.kind==='video'&&Math.abs(info.duration-a.duration)>.05)throw Error('Media metadata differs: '+a.name);
    const x={...a,path:f.path,proxy:info.file||f.path,mime:info.mime,dir:f.dir};t.map.set(a.id,x);
    descriptors.push({...a,url:'beatmedia://asset/'+a.id+'?project='+t.token});
   }
   const read=async f=>{const b=await fs.readFile(f.path);return {name:f.name,bytes:new Uint8Array(b.buffer,b.byteOffset,b.byteLength)}};
   let music=null,logo=null;
   if(s.hasMusic){const f=byId.get('$music');music=await read(f);const stat=await fs.stat(f.path);t.music={id:randomUUID(),name:f.name,path:f.path,size:stat.size,mtimeMs:stat.mtimeMs};music.id=t.music.id;current(t)}
   if(s.hasLogo){logo=await read(byId.get('$logo'));current(t)}
   return {token:t.token,name:path.basename(t.file),project:data.project,assets:descriptors,music,logo};
  }catch(err){await remove(t.root);if(pending===t){pending=null;setBusy(false)}throw err}
 });
 function transaction(token){if(!pending||pending.token!==token)throw Error('Unknown project transaction');current(pending);return pending}
 ipcMain.handle('project:activate',(e,token)=>{
  check(e);const t=transaction(token);if(t.old)throw Error('Project is already activated');
  t.old={map:new Map(assets),music:getMusic(),active:{...active}};swap(t.map);setMusic(t.music);active={file:t.file,root:t.root,token:t.token};return true;
 });
 ipcMain.handle('project:finish',async(e,token,accept)=>{
  check(e);const t=transaction(token);if(typeof accept!=='boolean'||accept&&!t.old)throw Error('Invalid project completion');
  if(accept){await cleanup(t.old.map,t.old.active.root)}
  else{if(t.old){swap(t.old.map);setMusic(t.old.music);active=t.old.active}await cleanup(t.map,t.root)}
  if(pending===t){pending=null;setBusy(false)}return true;
 });
 function close(){const t=pending;pending=null;if(t){t.controller.abort();void cleanup(t.map,t.root);if(t.old)void cleanup(t.old.map,t.old.active.root)}void remove(active.root);active={file:null,root:null,token:null};saveOwner=null}
 return {resolve,close};
}
module.exports={installProjects};
