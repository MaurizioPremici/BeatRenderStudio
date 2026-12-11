'use strict';
const MCPVideoEditor=(()=>{
 const names=new Set(['get_video_editor_schema','get_edit_analysis','plan_rhythm_montage','apply_video_edits']);
 function call(name,args,api){
  if(name==='get_video_editor_schema')return VideoEditorCore.schema();
  if(name==='get_edit_analysis')return {revision:api.revision(),...VideoEditorUI.analysis(args)};
  if(name==='plan_rhythm_montage'){api.idle();return {revision:api.revision(),...VideoEditorUI.plan(args)}}
  if(name==='apply_video_edits'){api.requireRevision(args);if(args.authorized!==true)throw Error('Explicit authorization required');const r=VideoEditorUI.apply(args.operations);return {...r,revision:api.revision()}}
  throw Error('Unknown video editor operation')
 }
 return {has:name=>names.has(name),call}
})();
