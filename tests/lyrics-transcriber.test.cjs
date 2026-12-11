'use strict';
const A=require('node:assert/strict'),fs=require('node:fs'),fsp=require('node:fs/promises'),os=require('node:os'),path=require('node:path');
const T=require('../desktop/lyrics-transcriber.cjs');
async function main(){
 const root=await fsp.mkdtemp(path.join(os.tmpdir(),'beat-lyrics-test-'));
 try{
  const source=path.join(root,'original.wav'),model=path.join(root,'model.bin'),cli=process.execPath;
  await fsp.writeFile(source,'source identity fixture');await fsp.writeFile(model,'');await fsp.truncate(model,T.MODEL.bytes);
  const st=await fsp.stat(source),s={id:'music-fixture',path:source,size:st.size,mtimeMs:st.mtimeMs};
  const calls=[],raw={result:{language:'en'},transcription:[{offsets:{from:100,to:1500},text:' Hello world',tokens:[{text:' Hello',offsets:{from:100,to:600}},{text:' world',offsets:{from:700,to:1400}}]}]};
  let mode='normal',release;
  const engine=T.create({resolvePaths:()=>({model,cli}),tempRoot:()=>root,digest:async()=>mode==='bad-hash'?'invalid':T.MODEL.sha256,run:async(cmd,args,opts)=>{
   calls.push({cmd,args});
   if(mode==='cancel'){await new Promise((resolve,reject)=>{release=resolve;opts.signal.addEventListener('abort',()=>reject(Object.assign(Error('aborted'),{name:'AbortError'})),{once:true})});return}
   if(args.includes('-of'))await fsp.writeFile(args[args.indexOf('-of')+1]+'.json',JSON.stringify(raw));
  }});
  A.equal(engine.status().ready,true);
  A.throws(()=>T.validOptions({start:0,end:1201}),/1200/);A.throws(()=>T.validOptions({start:0,end:2,language:';rm'}),/language/);A.throws(()=>T.validOptions({start:0,end:2,path:'/tmp'}),/options/);
  mode='bad-hash';await A.rejects(engine.transcribe(s,{start:5,end:7}),/checksum/);A.equal(calls.length,0);
  mode='normal';const r=await engine.transcribe(s,{start:5,end:7,language:'en',maxWords:7});A.equal(r.status,'done');A.equal(r.sourceId,s.id);A.equal(r.stats.asrWords,2);A.equal(r.document.cues[0].words[0].start,5.1);A.equal(calls.length,2);
  A.ok(calls[0].args.includes(source));A.ok(calls[0].args.includes('16000'));A.ok(calls[1].args.includes('-ojf'));A.equal(await fsp.readFile(source,'utf8'),'source identity fixture');A.equal(engine.status().busy,false);
  mode='cancel';const pending=engine.transcribe(s,{start:5,end:7});for(let i=0;i<100&&!release;i++)await new Promise(r=>setTimeout(r,5));A.ok(release,'recognition stage reached');
  await A.rejects(engine.transcribe(s,{start:5,end:7}),/already active/);A.equal(engine.cancel(),true);A.equal((await pending).status,'canceled');A.equal(engine.status().busy,false);
  A.deepEqual((await fsp.readdir(root)).sort(),['model.bin','original.wav']);
  await fsp.writeFile(source,'changed original fixture');await A.rejects(engine.transcribe(s,{start:0,end:2}),/Original audio changed/);
  // Real child lifecycle, independent of any Whisper binary.
  await T.runChild(process.execPath,['-e','process.exit(0)'],{timeout:3000});
  await A.rejects(T.runChild(process.execPath,['-e','process.exit(7)'],{timeout:3000}),/Local process failed/);
  const controller=new AbortController(),child=T.runChild(process.execPath,['-e','setInterval(()=>{},1000)'],{signal:controller.signal,timeout:5000});controller.abort();await A.rejects(child,/canceled/);
  console.log('PASS native transcriber options, source identity, model digest gate, JSON conversion, cancellation, temp cleanup and real child lifecycle (ASR process fixture)');
 }finally{await fsp.rm(root,{recursive:true,force:true})}
}
main().catch(e=>{console.error(e);process.exitCode=1});
