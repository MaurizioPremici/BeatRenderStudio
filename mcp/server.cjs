#!/usr/bin/env node
'use strict';
// MCP stdio server. Stdout is protocol only; the app is a separate local process.
const readline=require('node:readline');const {TOOLS,validateCall}=require('./tools.cjs');const {callLocal}=require('./local-transport.cjs');
const versions=['2025-11-25','2025-06-18','2025-03-26','2024-11-05'];
function createProtocol(call=callLocal){let initialized=false;return async msg=>{
 const id=msg?.id,hasId=Object.hasOwn(msg||{},'id');const result=r=>({jsonrpc:'2.0',id,result:r}),error=(code,message)=>({jsonrpc:'2.0',id:hasId?id:null,error:{code,message}});
 if(!msg||msg.jsonrpc!=='2.0'||typeof msg.method!=='string')return hasId?error(-32600,'Invalid request'):null;
 if(!hasId){if(msg.method==='notifications/initialized')initialized=true;return null}
 if(msg.method==='initialize'){const requested=msg.params?.protocolVersion;return result({protocolVersion:versions.includes(requested)?requested:versions[0],capabilities:{tools:{}},serverInfo:{name:'beatrender-director',version:'0.9.9-dev.5'},instructions:'Use get_state first. Use get_editor_schema and get_visual_state for full editor settings. Edit the already-open BeatRender project, not source files. Read AGENTS.md and docs/CODEX-MCP.md. Use fresh revisions; never replace an existing edit without user authorization. Import/download/project/export tools start jobs: poll get_job until a real terminal result; do not retry after timeout. Local files and export destinations use native dialogs. PRISM Lab uses its own prismRevision, not the Classic project revision; open it and inspect its state and schema first. For music-driven visual direction, call spectra_extract, poll until ready, read spectra_get_map pages, get spectra_director_schema, then apply only an authorized director with spectra_apply_director.'})}
 if(msg.method==='ping')return result({});if(!initialized)return error(-32002,'Initialize the MCP session first');
 if(msg.method==='tools/list')return result({tools:TOOLS});
 if(msg.method==='tools/call')try{const name=msg.params?.name,args=msg.params?.arguments??{};validateCall(name,args);const value=await call(name,args);const data=value?.image;if(data){if(data.mimeType!=='image/jpeg'||typeof data.data!=='string'||data.data.length>1_500_000)throw Error('Invalid editor image');return result({content:[{type:'text',text:JSON.stringify(value.meta||{})},{type:'image',mimeType:data.mimeType,data:data.data}]})}return result({content:[{type:'text',text:JSON.stringify(value)}]})}catch(e){return result({isError:true,content:[{type:'text',text:e.message||String(e)}]})}
 return error(-32601,'Method not found');
}}
if(require.main===module){const handle=createProtocol(),rl=readline.createInterface({input:process.stdin,crlfDelay:Infinity});let chain=Promise.resolve();rl.on('line',line=>{chain=chain.then(async()=>{let msg;try{if(Buffer.byteLength(line)>1024*1024)throw Error('Too large');msg=JSON.parse(line)}catch{process.stdout.write(JSON.stringify({jsonrpc:'2.0',id:null,error:{code:-32700,message:'Parse error'}})+'\n');return}const out=await handle(msg);if(out)process.stdout.write(JSON.stringify(out)+'\n')}).catch(e=>console.error('[BeatRender MCP]',e.message))})}
module.exports={createProtocol};
