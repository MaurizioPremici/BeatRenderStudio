'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {assetPath,serve,windowBounds}=require('../desktop/prism-window.cjs'),{sourceDigest}=require('../desktop/prepare-prism.cjs');
(async()=>{
 const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'beat-prism-'));
 try{
 fs.mkdirSync(path.join(tmp,'assets'));fs.writeFileSync(path.join(tmp,'index.html'),'<html></html>');fs.writeFileSync(path.join(tmp,'assets','bundle.js'),'/* local */');fs.writeFileSync(path.join(tmp,'.private'),'secret');fs.symlinkSync(__filename,path.join(tmp,'assets','outside.js'));
 assert.equal(assetPath('prismapp://lab/index.html',tmp),fs.realpathSync(path.join(tmp,'index.html')));
 assert.equal(assetPath('prismapp://lab/assets/bundle.js',tmp),fs.realpathSync(path.join(tmp,'assets','bundle.js')));
 for(const u of ['https://lab/index.html','prismapp://other/index.html','prismapp://lab/%2eprivate','prismapp://lab/assets/%2e%2e%2f%2eprivate','prismapp://lab/assets/outside.js','prismapp://lab/assets/no.js','prismapp://lab/%ZZ'])assert.equal(assetPath(u,tmp),null,u);
 const response=serve({url:'prismapp://lab/assets/bundle.js',method:'GET'},tmp);assert.equal(response.status,200);assert.equal(await response.text(),'/* local */');assert.ok(response.headers.get('Content-Security-Policy').includes("script-src 'self'"));assert.equal(serve({url:'prismapp://lab/index.html',method:'POST'},tmp).status,405);
 const a={id:1,workArea:{x:0,y:0,width:1280,height:800}},b={id:2,workArea:{x:1280,y:0,width:1920,height:1080}};
 const parent={getBounds:()=>({})},screen={getDisplayMatching:()=>a,getAllDisplays:()=>[a,b]};assert.ok(windowBounds(screen,parent).x>=1280);screen.getAllDisplays=()=>[a];assert.ok(windowBounds(screen,parent).x>=0&&windowBounds(screen,parent).width<=1280);
 const d=sourceDigest(tmp);fs.mkdirSync(path.join(tmp,'dist'));fs.writeFileSync(path.join(tmp,'dist','ignored'),'x');assert.equal(sourceDigest(tmp),d);fs.writeFileSync(path.join(tmp,'assets','bundle.js'),'changed');assert.notEqual(sourceDigest(tmp),d);
 const root=path.resolve(__dirname,'..'),read=p=>fs.readFileSync(path.join(root,p),'utf8');
 assert.ok(read('prism-lab/LICENSE').includes('Copyright (c) 2026 Mario Schebly'));assert.ok(read('index.html').includes('id="openPrismLab"'));assert.ok(read('desktop/main.cjs').includes("ipcMain.handle('prism:open',async e=>{check(e);"));assert.ok(read('desktop/preload.cjs').includes("openPrism:()=>ipcRenderer.invoke('prism:open')"));
 console.log('PRISM integration tests passed (local asset routing, isolation boundaries, display selection, build cache; not Electron GUI)');
 }finally{fs.rmSync(tmp,{recursive:true,force:true})}
})().catch(e=>{console.error(e);process.exitCode=1});
