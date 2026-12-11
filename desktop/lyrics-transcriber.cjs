'use strict';
// A single local Whisper process. Never send source audio to an API.
// Accept only the registered source music and fixed CLI arguments.
const fs=require('node:fs'),fsp=require('node:fs/promises'),os=require('node:os'),path=require('node:path');
const {spawn}=require('node:child_process'),{createHash,randomUUID}=require('node:crypto');
const L=require('../lyrics-core.js'),{ffmpegPath}=require('./encode.cjs');
const MODEL={name:'ggml-small.bin',bytes:487601967,sha256:'1be3a9b2063867b937e64e2ec7483364a79917e157fa98c5d94b5c1fffea987b',url:'https://huggingface.co/ggerganov/whisper.cpp/resolve/fb5ed9369c26eaf08392504d8446da431e0fffb9/ggml-small.bin'};
function paths(){
 const cli=[process.env.BEATRENDER_WHISPER_CLI,'/opt/homebrew/bin/whisper-cli','/usr/local/bin/whisper-cli','/usr/bin/whisper-cli'].find(p=>{try{fs.accessSync(p,fs.constants.X_OK);return true}catch{return false}})??null;
 const model=process.env.BEATRENDER_LYRICS_MODEL||path.join(os.homedir(),'Library','Application Support','BeatRenderStudio','models',MODEL.name);
 return {cli,model}
}
function validOptions(a){
 if(!a||typeof a!=='object'||Array.isArray(a)||Object.keys(a).some(k=>!['start','end','language','maxWords'].includes(k)))throw Error('Invalid transcription options');
 const {start,end,language='auto',maxWords=7}=a;
 if(!Number.isFinite(start)||!Number.isFinite(end)||start<0||end>86400||end-start<.1||end-start>1200)throw Error('Select 0.1–1200 seconds for local transcription');
 if(typeof language!=='string'||! /^(auto|[a-z]{2,3})$/.test(language)||!Number.isInteger(maxWords)||maxWords<1||maxWords>20)throw Error('Invalid language or words per block');
 return {start,end,language,maxWords}
}
function abortError(){const e=Error('Transcription canceled');e.name='AbortError';return e}
function runChild(command,args,{signal,timeout=900000,onLine=()=>{}}={}){
 return new Promise((resolve,reject)=>{
  if(signal?.aborted)return reject(abortError());
  let child,timer,killTimer,settled=false,stopReason=null,tail='',partial='';
  const finish=(e)=>{if(settled)return;settled=true;clearTimeout(timer);clearTimeout(killTimer);signal?.removeEventListener('abort',cancel);e?reject(e):resolve()};
  const stop=reason=>{if(settled||stopReason)return;stopReason=reason;child.kill('SIGTERM');killTimer=setTimeout(()=>{if(!settled)child.kill('SIGKILL')},2000)};
  const cancel=()=>stop(abortError());
  try{child=spawn(command,args,{stdio:['ignore','ignore','pipe'],shell:false,windowsHide:true})}catch(e){finish(e);return}
  child.stderr.setEncoding('utf8');child.stderr.on('data',s=>{tail=(tail+s).slice(-4096);partial=(partial+s).slice(-16384);const lines=partial.split(/[\r\n]/);partial=lines.pop();for(const line of lines)try{onLine(line)}catch{}});
  child.once('error',finish);child.once('close',(code,sg)=>finish(stopReason??(code===0?null:Error('Local process failed ('+(code??sg)+'): '+tail))));
  timer=setTimeout(()=>stop(Error('Local transcription stage timed out')),timeout);signal?.addEventListener('abort',cancel,{once:true});if(signal?.aborted)cancel()
 })
}
async function hashFile(file,signal){
 const hash=createHash('sha256');for await(const chunk of fs.createReadStream(file,{signal}))hash.update(chunk);return hash.digest('hex')
}
function create({resolvePaths=paths,run=runChild,tempRoot=()=>os.tmpdir(),digest=hashFile}={}){
 let active=null,phase='idle',progress=null,verified=null;
 function status(){const p=resolvePaths();let model=false;try{const st=fs.statSync(p.model);model=st.isFile()&&st.size===MODEL.bytes}catch{}return {engine:'whisper.cpp',model:MODEL.name,cliAvailable:!!p.cli,modelAvailable:model,ready:!!p.cli&&model,busy:!!active,phase,progress,local:true,maxSeconds:1200}}
 async function transcribe(source,args){
  if(active)throw Error('Lyrics recognition already active');
  const o=validOptions(args),p=resolvePaths();
  if(!source?.path||!source.id)throw Error('Import music through BeatRender first');
  if(!p.cli||!status().modelAvailable)throw Error('Install local Whisper and its multilingual model using the Lyrics installer');
  const controller=new AbortController(),signal=controller.signal;active=controller;phase='verify';progress=0;let dir;
  try{
   const st=await fsp.stat(source.path);if(!st.isFile()||(source.size!==undefined&&(source.size!==st.size||source.mtimeMs!==st.mtimeMs)))throw Error('Original audio changed; import it again');
   const ms=await fsp.stat(p.model),key=[p.model,ms.size,ms.mtimeMs,ms.ctimeMs].join(':');
   if(verified!==key){if(await digest(p.model,signal)!==MODEL.sha256)throw Error('Whisper model checksum mismatch; reinstall model');verified=key}
   if(signal.aborted)throw abortError();
   dir=await fsp.mkdtemp(path.join(tempRoot(),'beatrender-lyrics-'));await fsp.chmod(dir,0o700);
   const wav=path.join(dir,'source.wav'),prefix=path.join(dir,'lyrics');
   phase='decode';progress=0;
   await run(ffmpegPath(),['-nostdin','-v','error','-y','-ss',String(o.start),'-i',source.path,'-t',String(o.end-o.start),'-vn','-ac','1','-ar','16000','-c:a','pcm_s16le',wav],{signal,timeout:120000});
   phase='recognize';progress=null;
   await run(p.cli,['-m',p.model,'-f',wav,'-l',o.language,'-t',String(Math.max(1,Math.min(4,os.cpus().length))),'-ojf','-of',prefix,'-ml','70','-sow','-pp'],{signal,timeout:900000,onLine:line=>{const m=/progress\s*=\s*(\d+)\s*%/i.exec(line);if(m)progress=Math.max(0,Math.min(100,+m[1]))}});
   if(signal.aborted)throw abortError();
   phase='parse';const file=prefix+'.json',resultStat=await fsp.stat(file);if(resultStat.size>24*1024*1024)throw Error('Whisper output exceeds limit');
   const raw=JSON.parse(await fsp.readFile(file,'utf8')),result=L.fromWhisper(raw,{offset:o.start,limit:o.end,id:randomUUID,maxWords:o.maxWords});
   const after=await fsp.stat(source.path);if(st.size!==after.size||st.mtimeMs!==after.mtimeMs||st.ctimeMs!==after.ctimeMs)throw Error('Audio changed during recognition');
   return {status:'done',...result,sourceId:source.id,range:[o.start,o.end],engine:'whisper.cpp',model:MODEL.name}
  }catch(e){if(signal.aborted||e.name==='AbortError')return {status:'canceled'};throw e}
  finally{if(dir)await fsp.rm(dir,{recursive:true,force:true}).catch(e=>console.warn('Lyrics cleanup:',e.message));if(active===controller){active=null;phase='idle';progress=null}}
 }
 return {status,transcribe,cancel:()=>{if(!active)return false;active.abort();return true}}
}
module.exports={MODEL,paths,validOptions,runChild,hashFile,create};
