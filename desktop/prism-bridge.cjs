'use strict';
const {randomUUID}=require('node:crypto');
// One request to the authorized sandboxed PRISM renderer. No execution of arbitrary code.
const PUBLIC=new Set(['get_prism_state','get_prism_schema','edit_prism_stack','set_prism_controls','prism_action','preview_prism_frame']);
function createPrismBridge({ipcMain,getWindow,timeout=12000,setTimer=setTimeout,clearTimer=clearTimeout}){
 let owner=null,pending=null;
 const current=()=>{const w=getWindow();return w&&!w.isDestroyed()&&!w.webContents.isDestroyed()?w:null};
 function sender(e){const w=current();return !!w&&e.sender===w.webContents&&e.senderFrame?.url==='prismapp://lab/index.html'}
 function reject(reason){if(!pending)return;const p=pending;pending=null;clearTimer(p.timer);p.reject(Error(reason))}
 function reset(){owner=null;reject('PRISM Lab disconnected')}
 if(ipcMain){
  ipcMain.handle('prism:bridge-ready',e=>{if(!sender(e))throw Error('Unauthorized PRISM IPC');owner=current();return true});
  ipcMain.handle('prism:bridge-reply',(e,id,result,error)=>{
   if(!sender(e)||owner!==current()||!pending||pending.id!==id)return false;
   const p=pending;pending=null;clearTimer(p.timer);
   if(typeof error==='string'&&error)p.reject(Error(error.slice(0,2000)));
   else try{if(JSON.stringify(result).length>1800000)throw Error('PRISM response exceeds limit');p.resolve(result)}catch(e){p.reject(e)}
   return true
  });
 }
 function call(name,args,{internal=false,deadline=timeout}={}){
  if(!PUBLIC.has(name)&&!(internal&&name==='import_file'))return Promise.reject(Error('Unknown PRISM command'));
  const w=current();if(!w||owner!==w)return Promise.reject(Error('Open PRISM Lab and wait for its bridge'));
  if(pending)return Promise.reject(Error('PRISM Lab request already active'));
  return new Promise((resolve,rejectRequest)=>{
   const id=randomUUID(),timer=setTimer(()=>reject('PRISM request timed out; inspect actual state before retrying'),deadline);
   pending={id,resolve,reject:rejectRequest,timer};
   try{w.webContents.send('prism:bridge-request',{id,name,args})}catch(e){reject(e.message)}
  })
 }
 return {call,reset,connected:()=>!!current()&&owner===current(),busy:()=>!!pending};
}
module.exports={createPrismBridge,PUBLIC};
