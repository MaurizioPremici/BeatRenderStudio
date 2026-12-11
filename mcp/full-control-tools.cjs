'use strict';
// Extra typed MCP contracts. The original nineteen tools remain compatible.
const {FX,COLORS}=require('../core.js');
const {PRESET_CONTROLS}=require('../preset.js');
const DJ=require('../dj-core.js');
const text={type:'string',minLength:1,maxLength:150};
const json={type:'string',minLength:2,maxLength:262144};
const bool={type:'boolean'};
const obj=(properties,required=[])=>({type:'object',properties,required,additionalProperties:false});
const number=(minimum,maximum)=>({type:'number',minimum,maximum});
const choices=(...values)=>({type:'string',enum:values});
const read=(name,description,schema=obj({}))=>({name,description,inputSchema:schema,annotations:{readOnlyHint:true,destructiveHint:false,openWorldHint:false}});
const write=(name,description,properties,required=[],destructiveHint=false)=>({name,description,inputSchema:obj({revision:text,...properties},['revision',...required]),annotations:{readOnlyHint:false,destructiveHint,openWorldHint:false}});
const spec=s=>s==='boolean'||typeof s==='boolean'?bool:s==='hex'?{type:'string',minLength:7,maxLength:7}:typeof s[0]==='number'?number(s[0],s[1]):choices(...s);
const controls=obj(Object.fromEntries(Object.entries(PRESET_CONTROLS).map(([k,s])=>[k,spec(s)])));
const effect=obj({on:bool,value:number(0,100),mode:choices('constant','react','both'),band:choices('bass','sub','beat','mid','high')});
const effects=obj(Object.fromEntries(FX.map(([k])=>[k,effect])));
const colors=obj(Object.fromEntries(COLORS.map(([k,,lo,hi])=>[k,number(lo,hi)])));
const scopes=['global_effects','color_grading','fx_lab','director','spectrum_overlay','soft_vignette','circular_visualizer'];
const dj=obj(Object.fromEntries(Object.entries(DJ.SPEC).map(([k,s])=>[k,spec(s)])));
module.exports=[
 read('get_visual_state','Read every global native FX including disabled ones, all nine color controls, complete Director, FX Lab, Spectrum overlay, visual controls and current revision. Base effects may be overridden by timeline regions or the Director.'),
 read('get_editor_schema','Read native setting ranges, FX Lab/Director/overlay schemas, DJ controls and reset scopes. Legacy curves are not rendered by the current UI.'),
 read('get_global_effects','Read all 36 global effect settings, including disabled effects. Timeline regions and Director may take precedence.'),
 write('set_global_effects','Patch only global native effect parameters. Unspecified parameters and Director are preserved. No timeline edits. Read back the base settings and inspect actual frames.',{effects},['effects']),
 read('get_color_grading','Read the nine global color controls, limits and defaults. Legacy RGB curves are not active renderer controls.'),
 write('set_color_grading','Patch only the global nine-channel color grading. Does not remove Director color overrides.',{colors},['colors']),
 read('get_fx_lab','Read full FX Lab configuration, current master enabled and Solo status, and registered shaders.'),
 write('set_fx_lab','Patch FX Lab master and individual shader settings using a JSON object string with optional enabled and effects fields. Each shader patch preserves unspecified fields. Set replaceEffects=true only when explicitly replacing the entire block. Solo must be cleared first.',{settingsJson:json,replaceEffects:bool},['settingsJson']),
 read('get_director','Read full current Adaptive FX Director configuration, not just metadata.'),
 write('set_director','Apply a complete native Director object (JSON string), or null to clear. Requires explicit replaceExisting=true to replace or clear an existing Director. Independent of Spectra analysis; do not claim beat synchronization without evidence. Only Director state changes.',{directorJson:json,replaceExisting:bool},['directorJson','replaceExisting'],true),
 write('reset_visual_effects','Disable selected visual scopes and restore neutral colors/vignette. Does not modify audio, timeline regions, source files, framing, resolution or saved presets. Disabled Director/shader/overlay configuration is retained. Use all_global for every listed scope.',{scopes:{type:'array',items:choices('all_global',...scopes),maxItems:7}},['scopes']),
 read('get_editor_controls','Read every current native preset control and its supported schema: audio reaction, circular visualizer, soft vignette, framing and export parameters.'),
 write('set_editor_controls','Patch native preset controls in their documented units. Applies only supplied fields; does not replace FX, Director or timeline. Export settings are not an export request.',{controls},['controls']),
 read('get_dj_mixer','Read requested and effective DJ Mixer settings, DSP readiness, telemetry, and schema.'),
 write('set_dj_mixer','Patch DJ Mixer settings through its native validator and audio DSP. This affects the audio mix, not source audio or visual analysis.',{settings:dj},['settings']),
 read('get_transport','Read playback, cursor, monitor volume/mute and loop markers.'),
 write('transport_action','Operate playback and frame navigation, monitor or loop markers without changing clips. set_in/set_out use the specified time; volume is 0–1. Play requires imported playable media.',{action:choices('play','pause','next_frame','prev_frame','set_in','set_out','clear_loop','loop_on','loop_off','mute','unmute','volume'),time:number(0,86400),volume:number(0,1)},['action']),
 read('diagnose_project','Read actual editor/native dependency status, rendering errors, media coverage gaps, effect precedence, Spectra status and last export metrics. Findings are structural diagnostics, not a visual or performance guarantee.'),
 read('get_export_report','Read the actual last/current native export performance and verification report. Does not start exporting.')
];
