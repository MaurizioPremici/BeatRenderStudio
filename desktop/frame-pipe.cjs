'use strict';
// A single capability-scoped local binary upload endpoint. No HTTP listener,
// no path supplied by renderer, no disk buffering, no unbounded write queue.
const {randomUUID}=require('node:crypto');
const {performance}=require('node:perf_hooks');
function createFramePipe(){
 let active=null;
 const headers={'Content-Type':'application/json','Access-Control-Allow-Origin':'*','Cache-Control':'no-store'};
 const reply=(status,data)=>new Response(JSON.stringify(data),{status,headers});
 function open({write,frameBytes,maxBatch,total}){
  if(active)throw Error('Frame pipe already open');
  if(typeof write!=='function'||![frameBytes,maxBatch,total].every(Number.isSafeInteger)||frameBytes<1||maxBatch<1||maxBatch>8||total<1)throw Error('Invalid frame pipe');
  const state={token:randomUUID(),seq:0,sent:0,busy:false,closed:false,failed:false,scratch:null,write,frameBytes,maxBatch,total};
  active=state;return {url:'beatframes://stream/'+state.token,close(){state.closed=true;if(active===state)active=null}};
 }
 async function handle(request){
  const u=new URL(request.url),m=/^\/([a-f0-9-]{36})\/(\d+)\/(\d+)$/.exec(u.pathname),a=active;
  if(u.hostname!=='stream'||u.search||!m||!a||m[1]!==a.token||a.closed)return reply(404,{error:'No active frame pipe'});
  if(request.method!=='POST')return reply(405,{error:'POST required'});
  const seq=Number(m[2]),count=Number(m[3]),size=count*a.frameBytes;
  if(a.failed||a.busy||!Number.isSafeInteger(seq)||seq!==a.seq||!Number.isInteger(count)||count<1||count>a.maxBatch||a.sent+count>a.total)return reply(409,{error:'Frame pipe sequence or size mismatch'});
  const contentLength=request.headers.get('content-length');if(contentLength!==null&&Number(contentLength)!==size)return reply(400,{error:'Frame pipe body size mismatch'});
  a.busy=true;const stamp=performance.now();let body=null;
  try{
   if(!request.body)throw Error('Frame pipe body missing');
   // Read exactly one bounded batch; never trust content-length alone.
   let bytes=null;body=request.body.getReader();let used=0;
   while(true){const {done,value}=await body.read();if(done)break;if(a.closed||active!==a)throw Error('Frame pipe closed');if(used+value.byteLength>size)throw Error('Frame pipe body too long');
    if(!value.byteLength)continue;
    // A complete incoming chunk needs no additional JS copy. Split chunks
    // reuse one bounded scratch buffer only after the previous write settles.
    if(!used&&value.byteLength===size)bytes=value;
    else{if(!bytes){a.scratch??=new Uint8Array(a.frameBytes*a.maxBatch);bytes=a.scratch.subarray(0,size)}bytes.set(value,used)}
    used+=value.byteLength;
   }
   if(used!==size||!bytes)throw Error('Frame pipe body truncated');if(a.closed||active!==a)throw Error('Frame pipe closed');
   const receiveMs=performance.now()-stamp,result=await a.write(bytes,count);
   if(a.closed||active!==a)throw Error('Frame pipe closed');
   a.sent+=count;a.seq++;return reply(200,{...result,submittedFrames:a.sent,sequence:seq,receiveMs});
  }catch(e){a.failed=true;try{await body?.cancel()}catch{}return reply(400,{error:String(e.message||e)})}
  finally{a.busy=false;try{body?.releaseLock()}catch{}}
 }
 return {open,handle};
}
module.exports={createFramePipe};
