'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),{spawnSync}=require('node:child_process');
const root=path.resolve(__dirname,'../prism-lab'),dist=path.join(root,'dist'),stamp=path.join(dist,'.beatrender-source');
function sourceDigest(dir=root){
 const hash=crypto.createHash('sha256');
 function walk(p){for(const item of fs.readdirSync(p,{withFileTypes:true}).sort((a,b)=>a.name.localeCompare(b.name))){if(['node_modules','dist','.git'].includes(item.name))continue;const full=path.join(p,item.name);if(item.isDirectory())walk(full);else if(item.isFile()){hash.update(path.relative(dir,full));hash.update('\0');hash.update(fs.readFileSync(full));hash.update('\0')}}}
 walk(dir);return hash.digest('hex')
}
function ready(){try{return fs.existsSync(path.join(dist,'index.html'))&&fs.readFileSync(stamp,'utf8')===sourceDigest()}catch{return false}}
function prepare(){
 if(ready()){console.log('[PRISM Lab] build already available');return}
 const digest=sourceDigest();
 fs.rmSync(stamp,{force:true});
 const npm=process.platform==='win32'?'npm.cmd':'npm';
 function run(args){const r=spawnSync(npm,args,{cwd:root,stdio:'inherit',timeout:240000,shell:process.platform==='win32'});if(r.error||r.status!==0)throw Error(r.error?.message||('npm '+args.join(' ')+' exited '+r.status))}
 run(['ci','--include=dev','--no-audit','--no-fund']);run(['run','build']);
 if(!fs.existsSync(path.join(dist,'index.html')))throw Error('Missing PRISM build output');
 fs.writeFileSync(stamp,digest);console.log('[PRISM Lab] ready')
}
if(require.main===module)try{prepare()}catch(e){console.error('[PRISM Lab] '+e.message+'; Classic remains available. Retry: npm run build:prism');if(process.argv.includes('--strict'))process.exitCode=1}
module.exports={sourceDigest,prepare,ready};
