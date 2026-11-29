'use strict';
// A single portable archive. Container/schema version is deliberately unrelated to appVersion.
// BRPROJ01 | uint32 LE JSON length | UTF-8 manifest | SHA256(manifest) |
// for each media: bytes followed by SHA256(bytes). No archive-supplied filesystem paths.
const fs=require('node:fs/promises'),path=require('node:path');
const {createHash,randomUUID}=require('node:crypto');
const MAGIC=Buffer.from('BRPROJ01'),MAX_JSON=64*1024*1024,MAX_TOTAL=64*1024*1024*1024,CHUNK=1024*1024;
const hash=b=>createHash('sha256').update(b).digest();
function fail(s){throw Error(s)}
function object(x){return x&&typeof x==='object'&&!Array.isArray(x)}
function id(x){return typeof x==='string'&&/^[a-zA-Z0-9_-]{1,128}$/.test(x)}
function checkProject(p){
 if(!object(p)||p.format!=='BeatRenderProject'||p.schemaVersion!==1)fail('Unsupported BeatRender project schema (file left unchanged)');
 if(!object(p.state)||!Array.isArray(p.state.assets)||p.state.assets.length>20)fail('Invalid project state');
 const ids=new Set();let images=0,videos=0;
 for(const a of p.state.assets){if(!object(a)||!id(a.id)||ids.has(a.id)||!['image','video'].includes(a.kind)||typeof a.name!=='string'||!a.name.length||a.name.length>1024||!Number.isFinite(a.duration)||a.duration<=0)fail('Invalid project asset');ids.add(a.id);a.kind==='image'?images++:videos++}
 if(images>16||videos>4)fail('Project source limit exceeded');
 if(typeof p.state.hasMusic!=='boolean'||typeof p.state.hasLogo!=='boolean')fail('Invalid project media flags');
 return p;
}
function checkEntries(p,entries){
 checkProject(p);if(!Array.isArray(entries)||entries.length>22)fail('Invalid archive media list');
 const expected=new Map(p.state.assets.map(a=>[a.id,'asset']));if(p.state.hasMusic)expected.set('$music','music');if(p.state.hasLogo)expected.set('$logo','logo');
 let total=0;for(const e of entries){if(!object(e)||typeof e.id!=='string'||expected.get(e.id)!==e.role||typeof e.name!=='string'||!e.name.length||e.name.length>1024||!Number.isSafeInteger(e.size)||e.size<=0)fail('Invalid archive entry');
  if(e.role==='music'&&e.size>512*1024*1024||e.role==='logo'&&e.size>32*1024*1024)fail('Project music/logo exceeds size limit');
  expected.delete(e.id);total+=e.size+32;if(total>MAX_TOTAL)fail('Project exceeds 64 GiB archive limit');
 }if(expected.size)fail('Missing project media');return total;
}
async function readExact(f,buffer,position){let n=0;while(n<buffer.length){const r=await f.read(buffer,n,buffer.length-n,position+n);if(!r.bytesRead)fail('Truncated BeatRender project');n+=r.bytesRead}return buffer}
async function writeExact(f,buffer,position){let n=0;while(n<buffer.length){const r=await f.write(buffer,n,buffer.length-n,position+n);if(!r.bytesWritten)fail('Unable to write project');n+=r.bytesWritten}return position+n}
function filename(e){const ext=path.extname(e.name).toLowerCase();return 'source'+(/^\.[a-z0-9]{1,10}$/.test(ext)?ext:'.bin')}
async function writeProject(dest,project,sources){
 checkProject(project);const entries=[],inputs=[];
 for(const s of sources){let stat=null,bytes=null;if(s.path){stat=await fs.stat(s.path);if(!stat.isFile())fail('Missing source: '+s.name)}else{bytes=Buffer.from(s.bytes??[])}
  entries.push({id:s.id,role:s.role,name:s.name,size:stat?stat.size:bytes.length});inputs.push({path:s.path,stat,bytes});
 }
 const dataSize=checkEntries(project,entries),manifest=Buffer.from(JSON.stringify({format:'BeatRenderProjectArchive',schemaVersion:1,project,media:entries}),'utf8');
 if(!manifest.length||manifest.length>MAX_JSON)fail('Project state exceeds 64 MiB; not saved');
 if(dataSize+12+manifest.length+32>MAX_TOTAL)fail('Project exceeds archive limit');
 const header=Buffer.alloc(12);MAGIC.copy(header);header.writeUInt32LE(manifest.length,8);
 const tmp=path.join(path.dirname(dest),'.'+path.basename(dest)+'.'+randomUUID()+'.tmp');let out;
 try{
  out=await fs.open(tmp,'wx',0o600);let pos=0;for(const b of [header,manifest,hash(manifest)])pos=await writeExact(out,b,pos);
  const buffer=Buffer.allocUnsafe(CHUNK);
  for(let i=0;i<entries.length;i++){
   const entry=entries[i],input=inputs[i],digest=createHash('sha256');let at=0;
   if(input.path){const f=await fs.open(input.path,'r');try{const before=await f.stat();if(before.size!==entry.size||before.mtimeMs!==input.stat.mtimeMs||before.ino!==input.stat.ino)fail('Source changed before save: '+entry.name);
    while(at<entry.size){const b=buffer.subarray(0,Math.min(CHUNK,entry.size-at));await readExact(f,b,at);digest.update(b);pos=await writeExact(out,b,pos);at+=b.length}
    const after=await f.stat();if(after.size!==before.size||after.mtimeMs!==before.mtimeMs||after.ctimeMs!==before.ctimeMs)fail('Source changed during save: '+entry.name);
   }finally{await f.close()}}
   else{digest.update(input.bytes);pos=await writeExact(out,input.bytes,pos)}
   pos=await writeExact(out,digest.digest(),pos);
  }
  await out.sync();await out.close();out=null;await fs.rename(tmp,dest);return {bytes:pos};
 }catch(e){if(out)await out.close().catch(()=>{});await fs.rm(tmp,{force:true}).catch(()=>{});throw e}
}
async function readProject(file,root){
 const f=await fs.open(file,'r');let success=false;try{
  const st=await f.stat();if(!st.isFile()||st.size<44||st.size>MAX_TOTAL)fail('Invalid project size');
  const header=await readExact(f,Buffer.alloc(12),0);if(!header.subarray(0,8).equals(MAGIC))fail('Not a supported BeatRender project archive');
  const length=header.readUInt32LE(8);if(length<2||length>MAX_JSON||44+length>st.size)fail('Invalid project manifest length');
  const raw=await readExact(f,Buffer.alloc(length),12),digest=await readExact(f,Buffer.alloc(32),12+length);
  if(!hash(raw).equals(digest))fail('Project manifest checksum mismatch');
  const m=JSON.parse(raw.toString('utf8'));if(!object(m)||m.format!=='BeatRenderProjectArchive'||m.schemaVersion!==1)fail('Unsupported archive schema');
  const total=checkEntries(m.project,m.media);let pos=44+length;if(pos+total!==st.size)fail('Project archive size mismatch');
  const files=[],buffer=Buffer.allocUnsafe(CHUNK);
  for(let i=0;i<m.media.length;i++){
   const e=m.media[i],dir=path.join(root,String(i));await fs.mkdir(dir,{mode:0o700});const dest=path.join(dir,filename(e)),out=await fs.open(dest,'wx',0o600),h=createHash('sha256');let at=0;
   try{while(at<e.size){const b=buffer.subarray(0,Math.min(CHUNK,e.size-at));await readExact(f,b,pos);h.update(b);await writeExact(out,b,at);at+=b.length;pos+=b.length}}finally{await out.close()}
   const expected=await readExact(f,Buffer.alloc(32),pos);pos+=32;if(!h.digest().equals(expected))fail('Media checksum mismatch: '+e.name);
   files.push({...e,path:dest,dir});
  }
  success=true;return {project:m.project,files};
 }finally{await f.close();if(!success)await fs.rm(root,{recursive:true,force:true}).catch(()=>{})}
}
module.exports={writeProject,readProject,checkProject,checkEntries,MAGIC,MAX_JSON};
