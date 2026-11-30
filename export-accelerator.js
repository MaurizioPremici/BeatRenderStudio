'use strict';
// GPU RGB packing is lossless: four RGBA source pixels -> three RGBA
// storage texels. FFmpeg interprets those bytes as four RGB24 pixels.
const ExportAccelerator=(()=>{
 const now=()=>performance.now(),pause=()=>new Promise(r=>setTimeout(r,0));
 function packRGB(gl,w,h,source,legacy=false){
  if(w%4!==0)throw Error('RGB packing needs width divisible by four');
  const width=w*3/4;let program,buffer,texture,fbo;const shaders=[];
  const dispose=()=>{for(const s of shaders)gl.deleteShader(s);gl.deleteProgram(program??null);gl.deleteBuffer(buffer??null);gl.deleteFramebuffer(fbo??null);gl.deleteTexture(texture??null)};
  try{
   function compile(type,src){const s=gl.createShader(type);shaders.push(s);gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));return s}
   const vs=compile(gl.VERTEX_SHADER,legacy?'attribute vec2 pos;void main(){gl_Position=vec4(pos,0.,1.);}':'#version 300 es\nin vec2 pos;void main(){gl_Position=vec4(pos,0.,1.);}');
   const fs=compile(gl.FRAGMENT_SHADER,legacy?`precision highp float;
uniform sampler2D src;
vec3 pixel(float x,float y){return texture2D(src,(vec2(x,y)+.5)/vec2(${w}.0,${h}.0)).rgb;}
void main(){float x=floor(gl_FragCoord.x),y=floor(gl_FragCoord.y),group=floor(x/3.),base=group*4.,lane=x-group*3.;
if(lane<.5){vec3 a=pixel(base,y),b=pixel(base+1.,y);gl_FragColor=vec4(a,b.r);}
else if(lane<1.5){vec3 a=pixel(base+1.,y),b=pixel(base+2.,y);gl_FragColor=vec4(a.gb,b.rg);}
else {vec3 a=pixel(base+2.,y),b=pixel(base+3.,y);gl_FragColor=vec4(a.b,b);}}`:`#version 300 es
precision highp float;precision highp int;
uniform sampler2D src;out vec4 packedColor;
void main(){int x=int(gl_FragCoord.x),y=int(gl_FragCoord.y),base=(x/3)*4,lane=x%3;
 if(lane==0){vec3 a=texelFetch(src,ivec2(base,y),0).rgb,b=texelFetch(src,ivec2(base+1,y),0).rgb;packedColor=vec4(a,b.r);}
 else if(lane==1){vec3 a=texelFetch(src,ivec2(base+1,y),0).rgb,b=texelFetch(src,ivec2(base+2,y),0).rgb;packedColor=vec4(a.gb,b.rg);}
 else {vec3 a=texelFetch(src,ivec2(base+2,y),0).rgb,b=texelFetch(src,ivec2(base+3,y),0).rgb;packedColor=vec4(a.b,b);}}`);
   program=gl.createProgram();gl.attachShader(program,vs);gl.attachShader(program,fs);gl.linkProgram(program);if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
   const pos=gl.getAttribLocation(program,'pos'),u=gl.getUniformLocation(program,'src');buffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,-1,1,1,-1,1,1]),gl.STATIC_DRAW);
   texture=gl.createTexture();fbo=gl.createFramebuffer();if(!texture||!fbo)throw Error('RGB packing allocation failed');gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,texture);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);gl.texImage2D(gl.TEXTURE_2D,0,legacy?gl.RGBA:gl.RGBA8,width,h,0,gl.RGBA,gl.UNSIGNED_BYTE,null);gl.bindFramebuffer(gl.FRAMEBUFFER,fbo);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,texture,0);
   if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE||gl.getError()!==gl.NO_ERROR)throw Error('RGB packing framebuffer incomplete');gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.bindTexture(gl.TEXTURE_2D,null);
   function draw(){gl.bindFramebuffer(gl.FRAMEBUFFER,fbo);gl.viewport(0,0,width,h);gl.disable(gl.BLEND);gl.useProgram(program);gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,source);gl.uniform1i(u,0);gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.enableVertexAttribArray(pos);gl.vertexAttribPointer(pos,2,gl.FLOAT,false,0,0);gl.drawArrays(gl.TRIANGLES,0,6);gl.bindTexture(gl.TEXTURE_2D,null)}
   return {width,height:h,framebuffer:fbo,draw,dispose};
  }catch(e){dispose();throw e}
 }
 function rgbDelta(ref,actual,packed=false){
  if(ref.length/4!==actual.length/(packed?3:4))throw Error('Export parity size mismatch');let sum=0,max=0,large=0;const stride=packed?3:4;
  for(let i=0,j=0;i<ref.length;i+=4,j+=stride)for(let k=0;k<3;k++){const d=Math.abs(ref[i+k]-actual[j+k]);sum+=d;if(d>max)max=d;if(d>2)large++}
  const count=ref.length/4*3;return {max,mean:sum/count,largeFraction:large/count};
 }
 function parity(delta,noise=false){return delta.max<=2||noise&&delta.max<=32&&delta.mean<=.015&&delta.largeFraction<=.002}
 function fixture(){const w=128,h=96,bytes=new Uint8Array(w*h*4);for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=(y*w+x)*4;bytes[i]=(x*3+y*7+(x^y)*11)&255;bytes[i+1]=(x*11+y*2)&255;bytes[i+2]=(x*2+y*13)&255;bytes[i+3]=255}return {w,h,bytes}}
 function makeRenderer(w,h,fast,legacy=false){const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;try{return new Renderer(canvas,fast?{exportContext:!legacy,exportFast:true}:undefined)}catch(e){try{canvas.getContext(fast&&!legacy?'webgl2':'webgl')?.getExtension('WEBGL_lose_context')?.loseContext()}catch{}throw e}}
 function syncRead(r,dest){r.bindOutput();const g=r.gl;g.readPixels(0,0,r.canvas.width,r.canvas.height,g.RGBA,g.UNSIGNED_BYTE,dest);if(g.getError()!==g.NO_ERROR)throw Error('Export probe readback failed')}
 function createReader(r,w,h,format,canceled,pack=null){return FastReadback.create(r.gl,format==='rgb24'?pack.width:w,h,{framebuffer:format==='rgb24'?pack.framebuffer:r.outputFramebuffer,canceled})}
 function draw(r,args){r.draw(...args);if(r.gl.isContextLost?.())throw Error('Export probe context lost')}
 // One automatic exporter; these are internal transfer strategies, not modes
 // exposed to the user. Test the actual project render arguments, not guessed
 // hardware speed. Do not select an unverified RGB packing or framebuffer.
 async function prepareWebGL2({w,h,samples,logo=null,canceled=()=>false,pipeline=null}){
  const report={path:'sync-rgba',pixelFormat:'rgba',reason:'',probeMs:0,measurements:{},parity:{}};const start=now();let ref=null,fast=null,pack=null,keep=false;
  const check=()=>{if(canceled())throw Error('Export canceled')};
  const release=r=>{try{r?.disposeExport()}catch{}};
  try{
   check();if(!Array.isArray(samples)||samples.length<1)throw Error('No render samples for export probe');
   ref=makeRenderer(w,h,false);fast=makeRenderer(w,h,true);const src=fixture();for(const r of [ref,fast]){r.rawImage(src.w,src.h,src.bytes);if(logo)r.setLogo(logo)}
   try{pack=packRGB(fast.gl,w,h,fast.outputTexture)}catch(e){report.parity.rgb24={accepted:false,reason:String(e.message||e)}}
   const rgba=new Uint8Array(w*h*4),candidate=new Uint8Array(w*h*4),rgb=pack?new Uint8Array(w*h*3):null;let passRGBA=true,passRGB=!!pack;
   const stats={rgba:[],rgb24:[]};const fastSync=new Uint8Array(w*h*4);let i=0;
   const r1=createReader(fast,w,h,'rgba',canceled),r2=pack?createReader(fast,w,h,'rgb24',canceled,pack):null;
   try{
    for(const args of samples){check();draw(ref,args);syncRead(ref,rgba);draw(fast,args);syncRead(fast,fastSync);r1.submit(i);await r1.wait();if(r1.take(candidate)!==i)throw Error('Probe readback ordering failed');const d=rgbDelta(rgba,candidate),noise=(args[2]?.[2]??0)>0;const readbackDelta=rgbDelta(fastSync,candidate),pboExact=readbackDelta.max===0;stats.rgba.push({...d,render:rgbDelta(rgba,fastSync),sameFramebufferPBO:readbackDelta,pboExact});passRGBA&&=pboExact&&parity(d,noise);
     if(r2){pack.draw();r2.submit(i);await r2.wait();if(r2.take(rgb)!==i)throw Error('Packed readback ordering failed');const exact=rgbDelta(candidate,rgb,true),d2=rgbDelta(rgba,rgb,true);stats.rgb24.push({...d2,packingExact:exact.max===0});passRGB&&=pboExact&&exact.max===0&&parity(d2,noise)}i++;
    }
   }finally{r1.dispose();r2?.dispose()}
   report.parity.rgba={accepted:passRGBA,checks:stats.rgba};if(pack)report.parity.rgb24={accepted:passRGB,checks:stats.rgb24};
   if(!passRGBA&&!passRGB)throw Error('WebGL2 render parity gate rejected');
   async function trial(mode){check();const r=mode==='sync-rgba'?ref:fast,packed=mode==='pbo-rgb24';r.resetLabHistory();const buf=packed?rgb:candidate,reader=mode==='sync-rgba'?null:createReader(r,w,h,packed?'rgb24':'rgba',canceled,pack),count=Math.max(6,samples.length);let expected=0;
    const begin=now();try{for(let k=0;k<count;k++){check();draw(r,samples[k%samples.length]);if(reader){if(packed)pack.draw();reader.submit(k);if(reader.pending===reader.capacity){await reader.wait();if(reader.take(buf)!==expected++)throw Error('Probe frame mismatch')}}else syncRead(r,buf)}if(reader)while(reader.pending){await reader.wait();if(reader.take(buf)!==expected++)throw Error('Probe drain mismatch')}if(reader&&expected!==count)throw Error('Probe frame count mismatch');return (now()-begin)/count}finally{reader?.dispose()}
   }
   const modes=['sync-rgba',...(passRGBA?['pbo-rgba']:[]),...(passRGB?['pbo-rgb24']:[])];
   for(let round=0;round<2;round++){for(const m of round?modes.slice().reverse():modes){check();(report.measurements[m]??=[]).push(await trial(m))}await pause()}
   const scores=Object.fromEntries(modes.map(m=>[m,report.measurements[m].reduce((a,b)=>a+b,0)/report.measurements[m].length]));report.meanMsPerFrame=scores;
   // Choose the lower-transfer candidate if timing is effectively tied. A
   // slower probe is not assumed to be faster just because it has a new API.
   const candidates=modes.filter(m=>m!=='sync-rgba'&&scores[m]<=scores['sync-rgba']*1.03).sort((a,b)=>scores[a]-scores[b]);
   let path=candidates[0]??'sync-rgba';if(candidates.includes('pbo-rgb24')&&scores['pbo-rgb24']<=scores[path]*1.03)path='pbo-rgb24';
   if(pipeline){
    report.pipeline=await pipeline.benchmark(modes,async(mode,writer,count)=>{
     const r=mode==='sync-rgba'?ref:fast,packed=mode==='pbo-rgb24';r.resetLabHistory();const reader=mode==='sync-rgba'?null:createReader(r,w,h,packed?'rgb24':'rgba',canceled,pack);let expected=0;
     async function take(){await reader.wait();if(reader.take(writer.pixels())!==expected++)throw Error('Trial frame order mismatch');const p=writer.commit();if(p)await p}
     try{for(let k=0;k<count;k++){check();draw(r,samples[k%samples.length]);if(reader){if(packed)pack.draw();reader.submit(k);if(reader.pending===reader.capacity)await take()}else{syncRead(r,writer.pixels());const p=writer.commit();if(p)await p}}if(reader)while(reader.pending)await take();if(reader&&expected!==count)throw Error('Trial frame count mismatch')}finally{reader?.dispose()}
    },{baselinePath:path});
    const chosen=report.pipeline.result?.chosen;if(chosen){path=chosen.path;report.frameTransport=chosen.transport;report.pipelineEncoder=chosen.encoder;report.reason='Verified MP4 trial versus existing preferred IPC path'}
   }
   if(path==='sync-rgba'){report.reason=report.reason||'Synchronous path won the local probe';return {report}}
   report.path=path;report.pixelFormat=path==='pbo-rgb24'?'rgb24':'rgba';report.reason=report.reason||'Parity and local throughput gate passed';fast.resetLabHistory();
   const reader=createReader(fast,w,h,report.pixelFormat,canceled,pack);keep=true;
   if(report.pixelFormat!=='rgb24'){pack?.dispose();pack=null}
   return {report,renderer:fast,reader,pack,dispose(){reader.dispose();pack?.dispose();release(fast)}};
  }catch(e){report.path='sync-rgba';report.pixelFormat='rgba';delete report.frameTransport;delete report.pipelineEncoder;report.reason=String(e.message||e);return {report}}
  finally{report.probeMs=now()-start;release(ref);if(!keep){try{pack?.dispose()}catch{}release(fast)}}
 }
 // A WebGL1-only route can avoid the cross-context shader differences seen on M1.
 // Never select it unless both the FBO RGB and packing match the reference exactly.
 async function prepareLegacy({w,h,samples,logo=null,canceled=()=>false,pipeline=null}){
  const report={path:'sync-rgba',pixelFormat:'rgba',reason:'',probeMs:0,measurements:{},parity:{}};const start=now();let ref=null,fast=null,pack=null,keep=false;
  const check=()=>{if(canceled())throw Error('Export canceled')},release=r=>{try{r?.disposeExport()}catch{}};
  function packedRead(dest){pack.draw();const g=fast.gl;g.readPixels(0,0,pack.width,h,g.RGBA,g.UNSIGNED_BYTE,dest);if(g.getError()!==g.NO_ERROR)throw Error('Legacy RGB24 readback failed')}
  try{
   check();if(w%4!==0||!samples.length)throw Error('No compatible WebGL1 packing samples');
   ref=makeRenderer(w,h,false);fast=makeRenderer(w,h,true,true);const src=fixture();
   for(const r of [ref,fast]){r.rawImage(src.w,src.h,src.bytes);if(logo)r.setLogo(logo)}
   pack=packRGB(fast.gl,w,h,fast.outputTexture,true);
   const rgba=new Uint8Array(w*h*4),direct=new Uint8Array(w*h*4),rgb=new Uint8Array(w*h*3),checks=[];
   let pass=true;for(const args of samples){check();draw(ref,args);syncRead(ref,rgba);draw(fast,args);syncRead(fast,direct);packedRead(rgb);
    const render=rgbDelta(rgba,direct),packing=rgbDelta(direct,rgb,true),same=rgbDelta(rgba,rgb,true);checks.push({render,packing,reference:same});pass&&=render.max===0&&packing.max===0&&same.max===0}
   report.parity.webgl1={accepted:pass,checks};if(!pass)throw Error('WebGL1 packed path failed exact RGB parity');
   async function trial(mode){const r=mode==='sync-rgba'?ref:fast,count=Math.max(6,samples.length);r.resetLabHistory();const begin=now();
    for(let i=0;i<count;i++){check();draw(r,samples[i%samples.length]);if(mode==='sync-rgba')syncRead(ref,rgba);else packedRead(rgb)}return (now()-begin)/count}
   for(let round=0;round<2;round++){const modes=round?['webgl1-rgb24','sync-rgba']:['sync-rgba','webgl1-rgb24'];for(const m of modes)(report.measurements[m]??=[]).push(await trial(m));await pause()}
   const scores=Object.fromEntries(Object.entries(report.measurements).map(([m,a])=>[m,a.reduce((x,y)=>x+y,0)/a.length]));report.meanMsPerFrame=scores;
   let path=scores['webgl1-rgb24']<=scores['sync-rgba']*1.03?'webgl1-rgb24':'sync-rgba';
   if(pipeline){
    report.pipeline=await pipeline.benchmark(['sync-rgba','webgl1-rgb24'],async(mode,writer,count)=>{const r=mode==='sync-rgba'?ref:fast;r.resetLabHistory();for(let i=0;i<count;i++){check();draw(r,samples[i%samples.length]);if(mode==='sync-rgba')syncRead(ref,writer.pixels());else packedRead(writer.pixels());const p=writer.commit();if(p)await p}},{baselinePath:path});
    const chosen=report.pipeline.result?.chosen;if(chosen){path=chosen.path;report.frameTransport=chosen.transport;report.pipelineEncoder=chosen.encoder;report.reason='Verified MP4 trial versus existing preferred IPC path'}
   }
   if(path==='sync-rgba'){report.reason=report.reason||'WebGL1 packing lost local throughput gate';return {report}}
   report.path='webgl1-rgb24';report.pixelFormat='rgb24';report.reason=report.reason||'Exact WebGL1 RGB parity and local throughput gate passed';fast.resetLabHistory();keep=true;
   return {report,renderer:fast,reader:null,pack,dispose(){pack.dispose();release(fast)}};
  }catch(e){report.path='sync-rgba';report.pixelFormat='rgba';delete report.frameTransport;delete report.pipelineEncoder;report.reason=String(e.message||e);return {report}}
  finally{report.probeMs=now()-start;release(ref);if(!keep){try{pack?.dispose()}catch{}release(fast)}}
 }
 async function prepare(options){
  const first=await prepareWebGL2(options);if(first.renderer||first.report.pipeline?.result||options.canceled?.())return first;
  const legacy=await prepareLegacy(options);const total=(first.report.probeMs||0)+(legacy.report.probeMs||0);
  if(legacy.renderer||legacy.report.pipeline?.result){legacy.report.webgl2=first.report;legacy.report.probeMs=total;return legacy}
  first.report.webgl1=legacy.report;first.report.probeMs=total;return first
 }
 return {packRGB,rgbDelta,parity,prepare};
})();
if(typeof module!=='undefined')module.exports=ExportAccelerator;
