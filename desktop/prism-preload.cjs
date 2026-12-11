'use strict';
const {contextBridge,ipcRenderer}=require('electron');
// Fixed, narrow IPC surface; no Node or arbitrary channel exposure.
contextBridge.exposeInMainWorld('prismMCP',{
 onRequest:fn=>{const listener=(_event,req)=>fn(req);ipcRenderer.on('prism:bridge-request',listener);return ()=>ipcRenderer.removeListener('prism:bridge-request',listener)},
 reply:(id,result,error)=>ipcRenderer.invoke('prism:bridge-reply',id,result,error),
 ready:()=>ipcRenderer.invoke('prism:bridge-ready')
});
