'use strict';
const assert=require('node:assert/strict'),T=require('../turbo-export');let n=0;const eq=(a,b)=>{assert.deepEqual(a,b);n++},ok=x=>{assert.ok(x);n++};
const key=new Uint8Array([0,0,0,1,0x67,1,0,0,1,0x68,2,0,0,1,0x65,3]),delta=new Uint8Array([0,0,0,1,0x41,4]);
let framesClosed=0,encClosed=0,canvasClosed=0;
class Frame{constructor(canvas,o){Object.assign(this,o);this.value=canvas.value}close(){framesClosed++}}
function encoder({drop=false,reorder=false,error=false,stall=false,unsupported=false}={}){return class Encoder{
 static async isConfigSupported(){return {supported:!unsupported}}
 constructor(c){this.c=c;this.pending=[];this.state='unconfigured';this.encodeQueueSize=0}
 configure(c){this.config=c;this.state='configured'}
 encode(f,opts){if(error)throw Error('mock encode failure');const ts=f.timestamp+(reorder?1:0),data=opts.keyFrame?key:delta;const task=()=>{if(this.state==='closed'||drop)return;this.c.output({timestamp:ts,type:opts.keyFrame?'key':'delta',byteLength:data.length,copyTo:v=>v.set(data)})};this.pending.push(task);if(!stall)setTimeout(()=>{if(this.pending[0]===task)this.pending.shift()();},0)}
 async flush(){for(const f of this.pending.splice(0))f()}
 close(){this.state='closed';encClosed++}
}}
const opts={w:1920,h:1080,fps:60,mb:8,codec:'mp4'},cfg=T.configs(opts)[0];
(async()=>{
 eq(cfg.codec,'avc1.42e02a');eq(T.configs({...opts,w:3840,h:2160})[0].codec,'avc1.42e034');eq(T.stamp(3,60),50000);eq(T.configs({...opts,w:10000,h:10000}),[]);
 const received=[],w=T.createWriter(cfg,25,async(data,index,ts,isKey)=>{await new Promise(r=>setTimeout(r,1));received.push({index,ts,isKey,data:[...data]})},{Encoder:encoder(),Frame,queueLimit:4,stallMs:100});for(let i=0;i<25;i++)await w.submit({value:i},i);eq(await w.finish(),25);eq(received.map(x=>x.index),Array.from({length:25},(_,i)=>i));eq(received.map(x=>x.ts),Array.from({length:25},(_,i)=>T.stamp(i,60)));eq(received[0].isKey,true);eq(w.stats().acknowledged,25);eq(w.stats().compressedBytes,key.length+24*delta.length);eq(framesClosed,25);
 const stalled=T.createWriter(cfg,10,async()=>{}, {Encoder:encoder({stall:true}),Frame,queueLimit:3,stallMs:10});for(let i=0;i<10;i++)await stalled.submit({},i);eq(await stalled.finish(),10);
 for(const mode of [{drop:true},{reorder:true},{error:true}]){const bad=T.createWriter(cfg,3,async()=>{}, {Encoder:encoder(mode),Frame,queueLimit:4});await assert.rejects(async()=>{for(let i=0;i<3;i++)await bad.submit({},i);await bad.finish()});n++;bad.abort();await bad.wait()}
 const reject=T.createWriter(cfg,3,async()=>{throw Error('IPC failed')},{Encoder:encoder(),Frame,queueLimit:4});await assert.rejects(async()=>{for(let i=0;i<3;i++)await reject.submit({},i);await reject.finish()});n++;reject.abort();await reject.wait();
 const cancel=T.createWriter(cfg,20,async()=>{}, {Encoder:encoder({stall:true}),Frame,queueLimit:2});await cancel.submit({},0);await cancel.submit({},1);const pending=cancel.submit({},2);cancel.abort();await assert.rejects(pending);n++;await cancel.wait();
 const makeCanvas=()=>({canvas:{},draw(){},close(){canvasClosed++}});const p=await T.probe(opts,{Encoder:encoder(),Frame,makeCanvas});ok(p.ok);eq(p.config,cfg);eq(canvasClosed,1);eq((await T.probe(opts,{Encoder:encoder({unsupported:true}),Frame,makeCanvas})).ok,false);eq((await T.probe(opts,{Encoder:encoder({drop:true}),Frame,makeCanvas})).ok,false);eq((await T.probe({...opts,codec:'webm'},{Encoder:encoder(),Frame,makeCanvas})).ok,false);eq((await T.probe(opts,{Encoder:encoder(),Frame,makeCanvas,canceled:()=>true})).ok,false);ok(encClosed>=7);
 console.log(n+' Turbo WebCodecs contract checks passed (simulated encoder, frames, IPC)');
})().catch(e=>{console.error(e);process.exitCode=1});
