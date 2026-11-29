'use strict';
const ExportCore=(()=>{
 const batchLimit=(w,h,bytesPerPixel=4)=>Math.max(1,Math.min(8,Math.floor(32*1024*1024/(w*h*bytesPerPixel))));
 const frameCount=(start,end,fps)=>Math.ceil((end-start)*fps-1e-9);
 // At most two bounded buffers and one IPC write in flight. Do not reuse a
 // transferred buffer until its write has settled. Failure is consumed even
 // if cancellation interrupts the render loop before the next flush.
 function createBatchWriter(size,capacity,send){
  if(!Number.isSafeInteger(size)||size<=0||!Number.isInteger(capacity)||capacity<1||capacity>8||size*capacity>Math.max(size,32*1024*1024)||typeof send!=='function')throw Error('Invalid export batch');
  const buffers=[new Uint8Array(size*capacity),new Uint8Array(size*capacity)];
  let slot=0,used=0,rendered=0,queued=0,acknowledged=0,batches=0,pending=null,failure=null;
  async function settle(){if(pending){await pending;pending=null}if(failure)throw failure}
  async function flush(){
   if(!used)return;await settle();const count=used,payload=buffers[slot].subarray(0,size*count);
   queued+=count;batches++;slot^=1;used=0;
   pending=Promise.resolve().then(()=>send(payload,count)).then(()=>{acknowledged+=count},e=>{failure=e instanceof Error?e:Error(String(e))});
  }
  function pixels(){if(failure)throw failure;if(used>=capacity)throw Error('Export batch full');return buffers[slot].subarray(used*size,(used+1)*size)}
  function commit(){if(used>=capacity)throw Error('Export batch full');used++;rendered++;return used===capacity?flush():null}
  async function finish(){await flush();await settle();return acknowledged}
  async function wait(){if(pending)await pending}
  function stats(){return {rendered,queued,acknowledged,batches}}
  return {pixels,commit,finish,wait,stats};
 }
 function rate(rendered,total,elapsedSeconds,fps){const measured=elapsedSeconds>=1&&rendered>0?rendered/elapsedSeconds:null;return {fps:measured,speed:measured?measured/fps:null,etaSeconds:measured?Math.max(0,total-rendered)/measured:null}}
 function clock(seconds){if(!Number.isFinite(seconds)||seconds<0)return '—';const s=Math.floor(seconds),h=Math.floor(s/3600),m=Math.floor(s/60)%60;return (h?h+':':'')+String(m).padStart(2,'0')+':'+String(s%60).padStart(2,'0')}
 return {batchLimit,frameCount,createBatchWriter,rate,clock};
})();
if(typeof module!=='undefined')module.exports=ExportCore;
