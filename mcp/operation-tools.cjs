'use strict';
// Long-running operations use app-local jobs, not long-lived MCP requests.
const id={type:'string',minLength:1,maxLength:150};
const name={type:'string',minLength:1,maxLength:100};
const bool={type:'boolean'};
const time={type:'number',minimum:0,maximum:86400};
const integer=(minimum,maximum)=>({type:'integer',minimum,maximum});
const choice=(...values)=>({type:'string',enum:values});
const obj=(properties,required=[])=>({type:'object',properties,required,additionalProperties:false});
const arr=(items,maxItems)=>({type:'array',items,maxItems});
const tool=(name,description,schema,readOnlyHint=true,destructiveHint=false,openWorldHint=false)=>({name,description,inputSchema:schema,annotations:{readOnlyHint,destructiveHint,openWorldHint}});
const write=(name,description,props,required,destructive=false,external=false)=>tool(name,description,obj({revision:id,...props},['revision',...required]),false,destructive,external);
const cueProps={time,name:{type:'string',minLength:1,maxLength:80},color:{type:'string',minLength:7,maxLength:7}};
const cueOp={oneOf:[
 obj({type:{type:'string',const:'add'},...cueProps},['type','time']),
 obj({type:{type:'string',const:'edit'},cueId:id,...cueProps},['type','cueId']),
 obj({type:{type:'string',const:'remove'},cueId:id},['type','cueId']),
 obj({type:{type:'string',const:'undo'}},['type']),
 obj({type:{type:'string',const:'redo'}},['type'])
]};
module.exports=[
 write('start_media_import','Open the native file chooser to import photos, videos or music into BeatRender. Returns job ID immediately; poll get_job. Music replacement requires explicit replaceAudio=true and uses the existing GUI loader. Original files are not changed. The user chooses local files.',{kind:choice('images','videos','audio'),replaceAudio:bool},['kind'],true,true),
 write('start_video_download','Download one user-authorized public video through the existing native downloader into the media bin. Requires authorized=true confirming download and reuse rights. Returns job ID. No arbitrary commands, credentials or private URLs. Poll get_job; cancel_job can request cancellation.',{url:{type:'string',minLength:8,maxLength:4096},authorized:bool,noAudio:bool},['url','authorized'],false,true),
 write('remove_media','Remove an imported asset from the media bin, and optionally its referencing clips, with explicit confirmRemove=true. Native temporary files may be removed; original files never deleted. Clears timeline Undo/Redo like the GUI. Returns a job ID; use edit_timeline remove instead to retain an asset.',{assetId:id,confirmRemove:bool,removeClips:bool},['assetId','confirmRemove'],true),
 write('start_project_operation','Open/save/save-as a native portable project using existing project archive and native dialogs. authorized=true required; opening over unsaved work additionally requires discardUnsaved=true. Returns job ID; do not assume completion before polling. Save may update the currently saved project.',{operation:choice('open','save','save_as'),authorized:bool,discardUnsaved:bool},['operation','authorized'],true,true),
 write('start_export','Start the existing verified native MP4 exporter with the current settings. Requires authorized=true from user. Native Save dialog still chooses destination. Returns job ID; poll get_job or get_export_report. Never overwrites media sources.',{authorized:bool},['authorized'],false,true),
 tool('get_jobs','List active and recent editor jobs, without changing editor state.',obj({})),
 tool('get_job','Read one job status and its actual result. A queued/running/canceling job is not completed.',obj({jobId:id},['jobId'])),
 tool('cancel_job','Request cancellation of an existing queued, download or export job. Native file dialogs may still need dismissal. Do not retry a mutation after timeout; poll job state.',obj({jobId:id},['jobId']),false),
 tool('get_project_status','Read current project name, dirty state and archive operation readiness. No filesystem paths.',obj({})),
 write('edit_cues','Atomically add/edit/remove named music cue markers, or undo/redo one cue transaction. Time is source audio seconds. Uses the existing Cue Core and independent cue history.',{operations:arr(cueOp,100)},['operations'],true),
 tool('get_preset_library','List names of locally saved artistic presets and current preset name.',obj({})),
 tool('get_preset','Read the current or a named saved preset. Returns complete settings; not a media file.',obj({name})),
 write('preset_action','Save current preset, load a named saved preset or delete a named preset. Loading may replace artistic, audio and export settings. confirmed=true is required. Existing-name overwrite additionally requires replaceExisting=true.',{action:choice('save','load','delete'),name,confirmed:bool,replaceExisting:bool},['action','name','confirmed'],true),
 write('diagnostics_start','Start bounded local runtime diagnostic capture of actual preview frames, state changes and events. Optional pixel probes add overhead. Automatically stops after durationSeconds (default 30). No code execution or automatic tuning.',{durationSeconds:integer(1,120),pixelProbe:bool},[],false),
 tool('diagnostics_stop','Stop the current local diagnostic capture and return its measured counts. Does not stop playback or change artistic settings.',obj({}),false),
 tool('get_diagnostic_report','Read bounded pages of the last completed diagnostic capture. Inspect actual frame/errors/pixels and state; observed events are not proof of success. Pixel probes affect performance.',obj({section:choice('summary','frames','events','stateChanges','pixelSamples','coverage','analysis','onsets'),cursor:integer(0,10000000),limit:integer(1,100)}))
];
