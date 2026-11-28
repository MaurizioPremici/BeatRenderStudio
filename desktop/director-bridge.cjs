'use strict';
const {randomUUID}=require('node:crypto');const {startLocal}=require('../mcp/local-transport.cjs');
// Only the authorized Classic renderer can answer one typed request; never execute arbitrary JS.
function createDirectorBridge({start=startLocal,timeout=18000}={}){
 let bridge=null,owner=null,opening=false,epoch=0,pending=null;
 function rejectPending(reason){if(!pending)return;const p=pending;pending=null;clearTimeout(p.timer);p.reject(Error(reason))}
 function dispatch(win,name,args){if(!bridge||owner!==win||win.isDestroyed()||win.webContents.isDestroyed())return Promise.reject(Error('Editor disconnected'));if(pending)return Promise.reject(Error('Editor busy'));
  return new Promise((resolve,reject)=>{const id=randomUUID(),timer=setTimeout(()=>rejectPending('Editor timed out; inspect state before retrying'),timeout);pending={id,resolve,reject,timer};try{win.webContents.send('director:request',{id,name,args})}catch(e){rejectPending(e.message)}})}
 function stop(){epoch++;rejectPending('MCP disconnected');bridge?.stop();bridge=null;owner=null;return false}
 async function toggle(win){if(opening)throw Error('MCP connection is starting');if(bridge)return stop();const current=++epoch;owner=win;opening=true;try{const next=await start((name,args)=>dispatch(win,name,args));if(current!==epoch||owner!==win||win.isDestroyed()){next.stop();throw Error('Editor closed')}bridge=next;return true}catch(e){if(current===epoch)owner=null;throw e}finally{opening=false}}
 function reply(win,id,result,error){if(owner!==win||!pending||pending.id!==id)return false;const p=pending;pending=null;clearTimeout(p.timer);if(typeof error==='string'&&error)p.reject(Error(error));else p.resolve(result);return true}
 return {toggle,stop,reply,enabled:()=>!!bridge};
}
module.exports={createDirectorBridge};
