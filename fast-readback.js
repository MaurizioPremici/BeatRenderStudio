'use strict';
// Ordered asynchronous GPU readback. PBOs own snapshots until their fences
// signal. The FFmpeg RGBA/row order and every render timestamp are unchanged.
const FastReadback=(()=>{
 const clock=()=>performance.now();
 const sleep=()=>new Promise(r=>setTimeout(r,0));
 const capacity=(w,h)=>Math.max(2,Math.min(6,Math.floor(64*1024*1024/(w*h*4))));
 function create(gl,w,h,{slots=capacity(w,h),canceled=()=>false,now=clock,yieldTask=sleep,timeoutMs=30000,framebuffer=null}={}){
  const size=w*h*4;if(!Number.isSafeInteger(size)||size<=0||!Number.isInteger(slots)||slots<2||slots>6||typeof gl.fenceSync!=='function'||typeof gl.getBufferSubData!=='function')throw Error('Asynchronous WebGL2 readback unavailable');
  const free=[],pending=[];let disposed=false,next=0,taken=0;
  function error(label){if(gl.isContextLost?.())throw Error('Export GPU context lost');const e=gl.getError();if(e!==gl.NO_ERROR)throw Error(label+' WebGL error 0x'+e.toString(16))}
  function check(){if(disposed)throw Error('Readback closed');if(canceled())throw Error('Export canceled');if(gl.isContextLost?.())throw Error('Export GPU context lost')}
  function dispose(){if(disposed)return;disposed=true;gl.bindBuffer(gl.PIXEL_PACK_BUFFER,null);for(const q of pending){gl.deleteSync(q.fence);gl.deleteBuffer(q.buffer)}for(const b of free)gl.deleteBuffer(b);pending.length=free.length=0}
  try{for(let i=0;i<slots;i++){const b=gl.createBuffer();if(!b)throw Error('Cannot allocate export PBO');free.push(b);gl.bindBuffer(gl.PIXEL_PACK_BUFFER,b);gl.bufferData(gl.PIXEL_PACK_BUFFER,size,gl.STREAM_READ)}gl.bindBuffer(gl.PIXEL_PACK_BUFFER,null);error('Export PBO allocation:')}catch(e){dispose();throw e}
  function submit(index){check();if(index!==next||!free.length)throw Error('Readback order/capacity violation');const buffer=free.pop();let fence=null;
   try{gl.bindFramebuffer(gl.FRAMEBUFFER,framebuffer);gl.bindBuffer(gl.PIXEL_PACK_BUFFER,buffer);gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,0);fence=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0);if(!fence)throw Error('Cannot fence export frame');gl.flush();pending.push({buffer,fence,index});next++}
   catch(e){if(fence)gl.deleteSync(fence);free.push(buffer);throw e}finally{gl.bindBuffer(gl.PIXEL_PACK_BUFFER,null)}
  }
  function ready(){check();if(!pending.length)return false;const status=gl.clientWaitSync(pending[0].fence,0,0);if(status===gl.ALREADY_SIGNALED||status===gl.CONDITION_SATISFIED)return true;if(status===gl.TIMEOUT_EXPIRED)return false;error('Export PBO fence:');throw Error('Export GPU fence failed')}
  async function wait(){const start=now();while(!ready()){check();if(!pending.length)throw Error('No pending export frame');if(now()-start>timeoutMs)throw Error('Export GPU readback timeout');await yieldTask()}}
  function take(dest){check();if(!(dest instanceof Uint8Array)||dest.byteLength!==size)throw Error('Invalid readback destination');if(!ready())return null;const q=pending[0];if(q.index!==taken)throw Error('Readback frame order violation');
   try{gl.bindBuffer(gl.PIXEL_PACK_BUFFER,q.buffer);gl.getBufferSubData(gl.PIXEL_PACK_BUFFER,0,dest);error('Export PBO readback:')}finally{gl.bindBuffer(gl.PIXEL_PACK_BUFFER,null)}
   gl.deleteSync(q.fence);pending.shift();free.push(q.buffer);taken++;return q.index;
  }
  return {submit,ready,wait,take,dispose,capacity:slots,size,get pending(){return pending.length}};
 }
 return {capacity,create};
})();
if(typeof module!=='undefined')module.exports=FastReadback;
