'use strict';
const MCPLab=(()=>{
 const names=new Set(['get_logo','start_logo_import','remove_logo','get_prism_lab','open_prism_lab','close_prism_lab','get_prism_state','get_prism_schema','edit_prism_stack','set_prism_controls','prism_action','preview_prism_frame','start_prism_import']);
 const labNames=new Set(['get_prism_state','get_prism_schema','edit_prism_stack','set_prism_controls','prism_action','preview_prism_frame']);
 function logo(){return {loaded:!!renderer?.hasLogo,name:logoFile?.name??null,bytes:logoFile?.size??null,width:renderer?.hasLogo?renderer.logoW:null,height:renderer?.hasLogo?renderer.logoH:null,scale:Number($('logoScale').value),opacity:Number($('logoOpacity').value),pending:logoPending}}
 async function importLogo(args,ctx){
  if(renderer?.hasLogo&&args.confirmed!==true)throw Error('Explicit confirmation required to replace logo');
  if(!renderer||logoPending)throw Error('Logo decoder unavailable or busy');
  const before=logoGeneration;let ownedGeneration=null;
  ctx.progress({phase:'choose_logo'});
  timeline.importing=true;audio.pause();transportSilentPause();tlRender();enabled();
  try{
   const result=await window.nativeMedia.logo();
   if(!result)return {status:'canceled'};
   if(before!==logoGeneration)throw Error('Logo changed while picker was open');
   const f=new File([result.bytes],result.name,{type:result.mime});
   ctx.progress({phase:'decode_logo'});
   ownedGeneration=++logoGeneration;logoPending=true;
   const decoded=await decodeLogoSource(f);
   if(ownedGeneration!==logoGeneration)throw Error('Logo changed during decode');
   const t=new DataTransfer();t.items.add(f);
   renderer.setLogo(decoded);$('logo').files=t.files;logoFile=f;say('Logo loaded');
   return {status:'done',logo:{...logo(),pending:false}};
  }finally{if(ownedGeneration!==null&&ownedGeneration===logoGeneration)logoPending=false;timeline.importing=false;tlRender();enabled();tlPreview(timeline.cursor)}
 }
 async function call(name,args,api,startJob){
  if(labNames.has(name)){api.idle({allowReplay:true});return window.nativeMedia.prismCall(name,args)}
  switch(name){
   case 'get_logo':return {revision:api.revision(),...logo()};
   case 'start_logo_import':return startJob('logo_import',args,api,ctx=>importLogo(args,ctx));
   case 'remove_logo':api.requireRevision(args);if(args.confirmed!==true)throw Error('Explicit confirmation required to remove logo');if(logoPending)throw Error('Logo decoder busy');$('removeLogo').onclick();return {revision:api.revision(),...logo()};
   case 'get_prism_lab':return window.nativeMedia.prismStatus();
   case 'open_prism_lab':return startJob('prism_open',args,api,async ctx=>{ctx.progress({phase:'open_prism_window'});const ok=await window.nativeMedia.openPrism();const state=await window.nativeMedia.prismStatus();return ok?{status:'done',lab:state}:{status:'failed',error:'PRISM Lab build unavailable',lab:state}});
   case 'close_prism_lab':api.requireRevision(args);if(args.confirmed!==true)throw Error('Explicit confirmation required to close PRISM Lab');return window.nativeMedia.prismClose(true);
   case 'start_prism_import':return startJob('prism_import',args,api,async ctx=>{ctx.progress({phase:'prism_native_picker_and_decode'});return window.nativeMedia.prismImport({prismRevision:args.prismRevision,kind:args.kind,confirmed:args.confirmed===true})});
   default:throw Error('Unknown lab operation');
  }
 }
 return {has:name=>names.has(name),call,signature:()=>[logoGeneration,logoFile?.name??null,logoFile?.size??null,!!renderer?.hasLogo]};
})();
