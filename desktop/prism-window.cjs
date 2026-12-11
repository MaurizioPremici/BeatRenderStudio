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
function createPrismLab({BrowserWindow,dialog,screen,session,ipcMain}){
 let lab=null,ses=null;
 const bridge=require('./prism-bridge.cjs').createPrismBridge({ipcMain,getWindow:()=>lab});
 async function open(parent){
  if(lab&&!lab.isDestroyed()){if(lab.isMinimized())lab.restore();lab.focus();return true}
  if(!ready()){await dialog.showMessageBox(parent,{type:'warning',title:'PRISM Lab',message:'PRISM Lab has not been built.',detail:'Classic remains available. Run npm run build:prism from the BeatRender Studio folder, then reopen PRISM Lab.'});return false}
  if(!ses){
   ses=session.fromPartition('persist:beatrender-prism-lab');
   ses.setPermissionRequestHandler((_wc,_permission,callback)=>callback(false));
   ses.setPermissionCheckHandler(()=>false);
   ses.protocol.handle('prismapp',request=>serve(request));
  }
  const created=new BrowserWindow({...windowBounds(screen,parent),title:'BeatRender Studio | PRISM Lab',backgroundColor:'#15151c',show:false,webPreferences:{session:ses,preload:path.join(__dirname,'prism-preload.cjs'),sandbox:true,contextIsolation:true,nodeIntegration:false,webSecurity:true,backgroundThrottling:false}});
  lab=created;
  created.webContents.setWindowOpenHandler(()=>({action:'deny'}));
  created.webContents.on('will-navigate',e=>e.preventDefault());
  created.webContents.on('will-redirect',e=>e.preventDefault());
  created.on('closed',()=>{if(lab===created){bridge.reset();lab=null}});
  try{await created.loadURL('prismapp://lab/index.html');if(!created.isDestroyed())created.show();return true}
  catch(e){if(!created.isDestroyed())created.destroy();throw e}
 }
 function status(){return {built:ready(),open:!!lab&&!lab.isDestroyed(),connected:bridge.connected(),busy:bridge.busy()}}
 async function close(confirmed){
  if(confirmed!==true)throw Error('Explicit confirmation required');
  if(!lab||lab.isDestroyed())return {closed:true};
  if(bridge.busy())throw Error('PRISM operation active');
  if(bridge.connected()){const s=await bridge.call('get_prism_state',{});if(s.recording.active||s.recording.report?.status==='finalizing')throw Error('Finish PRISM recording first')}
  const w=lab;w.close();return {closed:w.isDestroyed(),closing:!w.isDestroyed()};
 }
 async function importFile(args){
  if(!lab||lab.isDestroyed()||!bridge.connected())throw Error('Open PRISM Lab first');
  const s=await bridge.call('get_prism_state',{});
  if(s.prismRevision!==args.prismRevision)throw Error('Stale PRISM revision');
  if(s.recording.active||s.importing||s.view.autopilot)throw Error('Stop PRISM recording/import/autopilot first');
  if((args.kind==='project'||args.kind==='audio'&&s.audio.name)&&args.confirmed!==true)throw Error('Explicit confirmation required for PRISM audio/project replacement');
  const kinds={image:['png','jpg','jpeg','webp'],video:['mp4','mov','m4v','webm'],audio:['mp3','wav','ogg','m4a','aac','flac','opus','aiff','aif'],project:['json']};
  const ext=kinds[args.kind];if(!ext)throw Error('Unknown PRISM import kind');
  const w=lab,result=await dialog.showOpenDialog(w,{properties:['openFile'],filters:[{name:'PRISM '+args.kind,extensions:ext}]});
  if(result.canceled||!result.filePaths[0])return {status:'canceled'};
  if(w!==lab||w.isDestroyed())throw Error('PRISM window closed');
  const file=result.filePaths[0],extension=path.extname(file).slice(1).toLowerCase(),stat=await fs.promises.stat(file);
  if(!ext.includes(extension)||!stat.isFile()||stat.size<1||stat.size>256*1024*1024)throw Error('Unsupported or oversized PRISM file (256 MiB limit)');
  const bytes=await fs.promises.readFile(file);if(bytes.length>256*1024*1024)throw Error('PRISM file exceeds limit');
  const mime=({png:'image/png',jpg:'image/jpeg',jpeg:'image/jpeg',webp:'image/webp',mp4:'video/mp4',mov:'video/quicktime',m4v:'video/mp4',webm:'video/webm',mp3:'audio/mpeg',wav:'audio/wav',ogg:'audio/ogg',m4a:'audio/mp4',aac:'audio/aac',flac:'audio/flac',opus:'audio/ogg',aiff:'audio/aiff',aif:'audio/aiff',json:'application/json'})[extension];
  return bridge.call('import_file',{...args,name:path.basename(file),mime,bytes:new Uint8Array(bytes.buffer,bytes.byteOffset,bytes.byteLength)},{internal:true,deadline:120000});
 }
 return {open,close,status,call:(name,args)=>bridge.call(name,args),importFile}
}
module.exports={createPrismLab,assetPath,serve,windowBounds};
