'use strict';
const {contextBridge,ipcRenderer,webUtils}=require('electron');
// Keep the media bridge independent of the render bridge. A failed exposure
// must not silently prevent the other one from being registered.
function expose(name,api){try{contextBridge.exposeInMainWorld(name,api)}catch(error){console.error('[BeatRender preload] '+name+':',error);}}
expose('nativeMedia',{local:()=>ipcRenderer.invoke('media:local'),images:()=>ipcRenderer.invoke('media:images'),url:(u,a,silent)=>silent===undefined?ipcRenderer.invoke('media:url',u,a):ipcRenderer.invoke('media:url',u,a,silent),cancelDownload:()=>ipcRenderer.invoke('media:cancel-download'),onProgress:callback=>{const listener=(_event,data)=>callback(data);ipcRenderer.on('media:progress',listener);return ()=>ipcRenderer.removeListener('media:progress',listener)},remove:id=>ipcRenderer.invoke('media:remove',id),start:(clips,o)=>ipcRenderer.invoke('video:start',clips,o),next:()=>ipcRenderer.invoke('video:next'),close:()=>ipcRenderer.invoke('video:close'),status:()=>ipcRenderer.invoke('media:status')});
expose('nativeRender',{start:(opts,file)=>ipcRenderer.invoke('render:start',opts,webUtils.getPathForFile(file)),frame:data=>ipcRenderer.invoke('render:frame',data),finish:()=>ipcRenderer.invoke('render:finish'),cancel:()=>ipcRenderer.invoke('render:cancel')});
