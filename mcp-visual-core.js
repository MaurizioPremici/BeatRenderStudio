'use strict';
// Pure validation and planning for MCP settings. This module never executes user input.
const MCPVisualCore=(()=>{
 const copy=x=>JSON.parse(JSON.stringify(x));
 const own=(o,k)=>Object.hasOwn(o,k);
 function object(v,keys,label){if(!v||typeof v!=='object'||Array.isArray(v)||Object.keys(v).some(k=>!keys.includes(k)))throw Error('Invalid '+label);return v}
 const scopes=['global_effects','color_grading','fx_lab','director','spectrum_overlay','soft_vignette','circular_visualizer'];
 function plan(current,name,args,{validatePreset,FX,COLORS,FXLabCore,AdaptiveFX,SpectrumOverlayCore}){
  const before=copy(current),raw={version:1,name:before.name||'Custom',director:before.director??null,fxLab:before.fxLab??null},touched=new Set();
  switch(name){
   case 'set_global_effects':raw.effects=args.effects;touched.add('effects');break;
   case 'set_color_grading':raw.colors=args.colors;touched.add('colors');break;
   case 'set_editor_controls':raw.controls=args.controls;touched.add('controls');break;
   case 'set_fx_lab':{
    const patch=object(JSON.parse(args.settingsJson),['enabled','effects'],'FX Lab patch');
    if(own(patch,'enabled')&&typeof patch.enabled!=='boolean')throw Error('FX Lab enabled must be boolean');
    const old=before.fxLab??{version:1,enabled:true,effects:{}};
    const partial=FXLabCore.block(patch.effects??{},{partial:true});
    const effects=FXLabCore.merge(args.replaceEffects===true?{}:old.effects,partial);
    raw.fxLab=FXLabCore.validate({version:1,enabled:patch.enabled??old.enabled,effects});
    touched.add('fxLab');break;
   }
   case 'set_director':{
    if(before.director&&args.replaceExisting!==true)throw Error('Existing Director: explicit replaceExisting true required');
    raw.director=AdaptiveFX.validate(JSON.parse(args.directorJson),FX,COLORS);touched.add('director');break;
   }
   case 'reset_visual_effects':{
    const list=args.scopes;
    if(!Array.isArray(list)||!list.length||new Set(list).size!==list.length||list.some(k=>k!=='all_global'&&!scopes.includes(k))||(list.includes('all_global')&&list.length!==1))throw Error('Invalid reset scopes');
    for(const k of list[0]==='all_global'?scopes:list){
     if(k==='global_effects'){raw.effects=Object.fromEntries(FX.map(([id])=>[id,{on:false}]));touched.add('effects')}
     if(k==='color_grading'){raw.colors=Object.fromEntries(COLORS.map(([id,,,,v])=>[id,v]));touched.add('colors')}
     if(k==='fx_lab'){raw.fxLab={...(before.fxLab??{version:1,effects:{}}),enabled:false};touched.add('fxLab')}
     if(k==='director'&&before.director){raw.director={...before.director,enabled:false};touched.add('director')}
     if(k==='spectrum_overlay'){raw.spectrumOverlay=SpectrumOverlayCore.validate({...before.spectrumOverlay,enabled:false,followDirector:false});touched.add('spectrumOverlay')}
     if(k==='soft_vignette'||k==='circular_visualizer'){raw.controls??={};raw.controls[k==='soft_vignette'?'softVignette':'showVisualizer']=k==='soft_vignette'?0:false;touched.add('controls')}
    }break;
   }
   default:throw Error('Unknown visual operation');
  }
  // Existing GUI preset semantics clear omitted director and lab. Always carry
  // them through validation; only explicitly touched sections are committed.
  const controlKeys=Object.keys(raw.controls??{}),validationBase=copy(before);
  // An unrelated invalid export range must not prevent a visual-only patch.
  // Never silently repair the real range; validate it whenever either bound is written.
  if(!controlKeys.some(k=>k==='start'||k==='end'))validationBase.controls.end=0;
  const validated=validatePreset(raw,validationBase,COLORS,FX),next=copy(before);
  for(const key of touched){
   if(key==='controls')for(const k of controlKeys)next.controls[k]=validated.controls[k];
   else next[key]=validated[key]??null;
  }
  return {next,touched:[...touched],controlKeys};
 }
 return {plan,scopes};
})();
if(typeof module!=='undefined')module.exports=MCPVisualCore;
