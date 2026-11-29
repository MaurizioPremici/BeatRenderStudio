'use strict';
const assert=require('node:assert/strict'),F=require('../fast-readback'),A=require('../export-accelerator');
let n=0;const eq=(a,b)=>{assert.deepEqual(a,b);n++},ok=x=>{assert.ok(x);n++},reject=f=>{assert.throws(f);n++};
function fake(){
 let bound=null,current=0,framebuffer=null,error=0,lost=false,created=0,deleted=0,deletedSync=0;
 const buffers=new Map(),fences=[];
 const gl={PIXEL_PACK_BUFFER:1,STREAM_READ:2,FRAMEBUFFER:3,RGBA:4,UNSIGNED_BYTE:5,SYNC_GPU_COMMANDS_COMPLETE:6,ALREADY_SIGNALED:7,CONDITION_SATISFIED:8,TIMEOUT_EXPIRED:9,WAIT_FAILED:10,NO_ERROR:0,
 createBuffer(){const b={id:++created};buffers.set(b,null);return b},deleteBuffer(b){buffers.delete(b);deleted++},bindBuffer(t,b){bound=b},bufferData(t,size){buffers.set(bound,new Uint8Array(size))},bindFramebuffer(t,b){framebuffer=b},readPixels(){buffers.get(bound).fill(current)},fenceSync(){const f={ready:false};fences.push(f);return f},flush(){},deleteSync(){deletedSync++},clientWaitSync(s){if(lost)return this.WAIT_FAILED;return s.ready?this.CONDITION_SATISFIED:this.TIMEOUT_EXPIRED},getBufferSubData(t,offset,dest){dest.set(buffers.get(bound))},getError(){const e=error;error=0;return e},isContextLost(){return lost}};
 return {gl,frame:v=>current=v,signal:()=>fences.forEach(f=>f.ready=true),lose:()=>lost=true,fail:()=>error=1282,stats:()=>({created,deleted,deletedSync,bound,framebuffer})};
}
(async()=>{
 eq(F.capacity(1920,1080),6);eq(F.capacity(3840,2160),2);
 const ref=new Uint8Array([5,2,7,255,1,3,9,255]);eq(A.rgbDelta(ref,new Uint8Array([5,2,7,1,3,9]),true),{max:0,mean:0,largeFraction:0});ok(A.parity({max:2,mean:.01,largeFraction:0}));ok(!A.parity({max:17,mean:.001,largeFraction:.0001}));ok(A.parity({max:17,mean:.001,largeFraction:.0001},true));ok(!A.parity({max:33,mean:.001,largeFraction:.0001},true));
 const m=fake(),r=F.create(m.gl,4,2,{slots:3,framebuffer:'output',yieldTask:async()=>m.signal()});eq(r.size,32);eq(r.pending,0);eq(r.capacity,3);
 m.frame(1);r.submit(0);m.frame(2);r.submit(1);m.frame(3);r.submit(2);eq(r.pending,3);reject(()=>r.submit(3));eq(r.take(new Uint8Array(32)),null);await r.wait();const b=new Uint8Array(32);eq(r.take(b),0);ok(b.every(x=>x===1));m.frame(4);r.submit(3);await r.wait();eq(r.take(b),1);ok(b.every(x=>x===2));await r.wait();eq(r.take(b),2);ok(b.every(x=>x===3));await r.wait();eq(r.take(b),3);ok(b.every(x=>x===4));eq(r.pending,0);reject(()=>r.submit(7));r.dispose();eq(m.stats().deleted,3);eq(m.stats().deletedSync,4);eq(m.stats().bound,null);eq(m.stats().framebuffer,'output');r.dispose();eq(m.stats().deleted,3);
 let canceled=false;const c=fake(),q=F.create(c.gl,2,2,{slots:2,canceled:()=>canceled,yieldTask:async()=>{canceled=true}});q.submit(0);await assert.rejects(q.wait(),/canceled/);n++;q.dispose();eq(c.stats().deleted,2);
 let tick=0;const t=fake(),z=F.create(t.gl,2,2,{slots:2,now:()=>++tick*10,yieldTask:async()=>{},timeoutMs:20});z.submit(0);await assert.rejects(z.wait(),/timeout/);n++;z.dispose();eq(t.stats().deleted,2);
 const l=fake(),p=F.create(l.gl,2,2,{slots:2});p.submit(0);l.lose();reject(()=>p.take(new Uint8Array(16)));p.dispose();eq(l.stats().deleted,2);
 const e=fake(),s=F.create(e.gl,2,2,{slots:2});s.submit(0);e.signal();e.fail();reject(()=>s.take(new Uint8Array(16)));s.dispose();eq(e.stats().deleted,2);
 console.log(n+' asynchronous readback / RGB parity assertions passed (simulated GL lifecycle)');
})().catch(e=>{console.error(e);process.exitCode=1});
