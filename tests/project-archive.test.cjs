'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs/promises'),os=require('node:os'),path=require('node:path');
const {writeProject,readProject}=require('../desktop/project-archive.cjs');
(async()=>{
 const root=await fs.mkdtemp(path.join(os.tmpdir(),'br-project-test-'));let n=0;
 const check=(v,m)=>{assert.ok(v,m);n++};
 try{
  const data=Buffer.alloc(2*1024*1024+53);for(let i=0;i<data.length;i++)data[i]=i%251;
  const src=path.join(root,'original.png'),dest=path.join(root,'saved.beatrender');await fs.writeFile(src,data);
  const p={format:'BeatRenderProject',schemaVersion:1,createdWith:'99.0.0',state:{assets:[{id:'a',kind:'image',name:'original.png',duration:7200}],hasMusic:true,hasLogo:true,customState:{timeline:[{start:.125,end:5}]}}};
  const music=Buffer.from([1,4,9,16]),logo=Buffer.from([5,6,7,8]);
  const sources=[{id:'a',role:'asset',name:'../../original.png',path:src},{id:'$music',role:'music',name:'song.wav',bytes:music},{id:'$logo',role:'logo',name:'logo.png',bytes:logo}];
  const result=await writeProject(dest,p,sources),original=await fs.readFile(dest);check(result.bytes===original.length,'size');check(original.subarray(0,8).toString()==='BRPROJ01','magic');
  await fs.unlink(src);const unpack=await fs.mkdtemp(path.join(root,'open-')),r=await readProject(dest,unpack);assert.deepStrictEqual(r.project,p);n++;check(r.files.length===3,'entry count');
  for(const [i,b] of [data,music,logo].entries()){assert.deepStrictEqual(await fs.readFile(r.files[i].path),b);n++;check(r.files[i].path.startsWith(unpack+path.sep),'safe extraction path')}
  check(!(await fs.stat(dest)).mode||process.platform==='win32'||((await fs.stat(dest)).mode&0o077)===0,'private file permissions');
  const reject=async(bytes,label)=>{const file=path.join(root,label+'.beatrender'),out=await fs.mkdtemp(path.join(root,'bad-'));await fs.writeFile(file,bytes);await assert.rejects(readProject(file,out));n++;await assert.rejects(fs.stat(out));n++;assert.deepStrictEqual(await fs.readFile(file),bytes);n++};
  const corrupted=Buffer.from(original);corrupted[corrupted.length-33]^=1;await reject(corrupted,'media-corrupt');
  const manifest=Buffer.from(original);manifest[15]^=1;await reject(manifest,'manifest-corrupt');await reject(original.subarray(0,original.length-1),'truncated');await reject(Buffer.concat([original,Buffer.from([0])]),'trailing');
  const badMagic=Buffer.from(original);badMagic[0]=0;await reject(badMagic,'magic');
  await assert.rejects(writeProject(dest,{...p,schemaVersion:2},sources));n++;assert.deepStrictEqual(await fs.readFile(dest),original);n++;
  await assert.rejects(writeProject(dest,p,sources));n++;assert.deepStrictEqual(await fs.readFile(dest),original);n++;
  const valid=sources.map(s=>s.id==='a'?{id:'a',role:'asset',name:'original.png',bytes:data}:s);await assert.rejects(writeProject(dest,p,[...valid,valid[0]]));n++;assert.deepStrictEqual(await fs.readFile(dest),original);n++;
  check((await fs.readdir(root)).every(x=>!x.endsWith('.tmp')),'no temporary save files');
  const updated={...p,createdWith:'0.9.7'};await writeProject(dest,updated,valid);const reopen=await readProject(dest,await fs.mkdtemp(path.join(root,'again-')));assert.deepStrictEqual(reopen.project,updated);n++;
  console.log(n+' real filesystem archive assertions passed');
 }finally{await fs.rm(root,{recursive:true,force:true})}
})().catch(e=>{console.error(e);process.exitCode=1});
