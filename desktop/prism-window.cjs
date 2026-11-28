'use strict';
const fs=require('node:fs'),path=require('node:path'),{ready}=require('./prepare-prism.cjs');
const DIST=path.resolve(__dirname,'../prism-lab/dist');
const MIME={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.mjs':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json','.png':'image/png','.svg':'image/svg+xml','.ico':'image/x-icon','.woff2':'font/woff2','.wasm':'application/wasm'};
const CSP="default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; media-src 'self' blob: data:; font-src 'self' data:; connect-src 'self'; object-src 'none'; frame-src 'none'; base-uri 'none'; form-action 'none'";
function assetPath(raw,root=DIST){
 try{const u=new URL(raw);if(u.protocol!=='prismapp:'||u.hostname!=='lab'||u.port||u.username||u.password)return null;
 const parts=decodeURIComponent(u.pathname).split('/').filter(Boolean);if(parts.some(x=>x.startsWith('.')||x.includes('\\')||x.includes('\0')))return null;
 const file=path.resolve(root,...(parts.length?parts:['index.html']));
 if(!file.startsWith(path.resolve(root)+path.sep)||!MIME[path.extname(file)])return null;
 const real=fs.realpathSync(file),realRoot=fs.realpathSync(root);
 return real.startsWith(realRoot+path.sep)&&fs.statSync(real).isFile()?real:null
 }catch{return null}
}
function serve(request,root=DIST){
 if(!['GET','HEAD'].includes(request.method))return new Response(null,{status:405});
 const file=assetPath(request.url,root);if(!file)return new Response('Not found',{status:404});
 try{return new Response(request.method==='HEAD'?null:fs.readFileSync(file),{headers:{'Content-Type':MIME[path.extname(file)],'Content-Security-Policy':CSP,'X-Content-Type-Options':'nosniff','Cache-Control':'no-store'}})}catch{return new Response('Not found',{status:404})}
}
function windowBounds(screen,parent){
 const current=screen.getDisplayMatching(parent.getBounds()),other=screen.getAllDisplays().find(d=>d.id!==current.id),a=(other||current).workArea;
 const width=Math.min(1450,Math.max(1,a.width-24)),height=Math.min(900,Math.max(1,a.height-24));
 return {x:a.x+Math.round((a.width-width)/2),y:a.y+Math.round((a.height-height)/2),width,height}
}
function createPrismLab({BrowserWindow,dialog,screen,session}){
 let lab=null,ses=null;
 async function open(parent){
  if(lab&&!lab.isDestroyed()){if(lab.isMinimized())lab.restore();lab.focus();return true}
  if(!ready()){await dialog.showMessageBox(parent,{type:'warning',title:'PRISM Lab',message:'PRISM Lab has not been built.',detail:'Classic remains available. Run npm run build:prism from the BeatRender Studio folder, then reopen PRISM Lab.'});return false}
  if(!ses){
   ses=session.fromPartition('persist:beatrender-prism-lab');
   ses.setPermissionRequestHandler((_wc,_permission,callback)=>callback(false));
   ses.setPermissionCheckHandler(()=>false);
   ses.protocol.handle('prismapp',request=>serve(request));
  }
  const created=new BrowserWindow({...windowBounds(screen,parent),title:'BeatRender Studio | PRISM Lab',backgroundColor:'#15151c',show:false,webPreferences:{session:ses,sandbox:true,contextIsolation:true,nodeIntegration:false,webSecurity:true,backgroundThrottling:false}});
  lab=created;
  created.webContents.setWindowOpenHandler(()=>({action:'deny'}));
  created.webContents.on('will-navigate',e=>e.preventDefault());
  created.webContents.on('will-redirect',e=>e.preventDefault());
  created.on('closed',()=>{if(lab===created)lab=null});
  try{await created.loadURL('prismapp://lab/index.html');if(!created.isDestroyed())created.show();return true}
  catch(e){if(!created.isDestroyed())created.destroy();throw e}
 }
 return {open}
}
module.exports={createPrismLab,assetPath,serve,windowBounds};
