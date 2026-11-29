'use strict';
const assert=require('node:assert/strict'),E=require('../export-core');
let n=0;const eq=(a,b)=>{assert.deepEqual(a,b);n++},ok=x=>{assert.ok(x);n++};
(async()=>{
 eq(E.frameCount(0,210,60),12600);eq(E.batchLimit(1920,1080),4);eq(E.batchLimit(3840,2160),1);eq(E.clock(3661.9),'1:01:01');eq(E.clock(null),'—');eq(E.rate(30,300,.5,30).etaSeconds,null);eq(E.rate(60,300,2,30),{fps:30,speed:1,etaSeconds:8});
 const received=[];let inflight=0,maxInflight=0;const writer=E.createBatchWriter(8,3,async (view,count)=>{inflight++;maxInflight=Math.max(maxInflight,inflight);const before=Array.from(view);await new Promise(r=>setTimeout(r,3));eq(Array.from(view),before);eq(view.length,count*8);for(let i=0;i<count;i++)received.push(view[i*8]);inflight--});
 for(let i=0;i<11;i++){writer.pixels().fill(i);const p=writer.commit();if(p)await p}eq(await writer.finish(),11);eq(received,Array.from({length:11},(_,i)=>i));eq(maxInflight,1);eq(writer.stats(),{rendered:11,queued:11,acknowledged:11,batches:4});
 const bad=E.createBatchWriter(4,1,async()=>{throw Error('failed write')});bad.pixels().fill(42);await bad.commit();await bad.wait();await assert.rejects(bad.finish(),/failed write/);n++;eq(bad.stats().acknowledged,0);
 const canceled=E.createBatchWriter(4,2,async()=>{throw Error('canceled')});canceled.pixels().fill(1);canceled.commit();canceled.pixels().fill(2);await canceled.commit();await canceled.wait();eq(canceled.stats().queued,2);eq(canceled.stats().acknowledged,0);
 assert.throws(()=>E.createBatchWriter(4,0,()=>{}));n++;console.log(n+' export core assertions passed');
})().catch(e=>{console.error(e);process.exitCode=1});
