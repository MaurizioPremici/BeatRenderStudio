'use strict';
// GPU RGB packing is lossless: four RGBA source pixels -> three RGBA
// storage texels. FFmpeg interprets those bytes as four RGB24 pixels.
const ExportAccelerator=(()=>{
 const now=()=>performance.now(),pause=()=>new Promise(r=>setTimeout(r,0));
 function packRGB(gl,w,h,source){
  if(w%4!==0)throw Error('RGB packing needs width divisible by four');
  const width=w*3/4;let program,buffer,texture,fbo;const shaders=[];
  const dispose=()=>{for(const s of shaders)gl.deleteShader(s);gl.deleteProgram(program??null);gl.deleteBuffer(buffer??null);gl.deleteFramebuffer(fbo??null);gl.deleteTexture(texture??null)};
  try{
   function compile(type,src){const s=gl.createShader(type);shaders.push(s);gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));return s}
   const vs=compile(gl.VERTEX_SHADER,'#version 300 es\nin vec2 pos;void main(){gl_Position=vec4(pos,0.,1.);}');
   const fs=compile(gl.FRAGMENT_SHADER,`#version 300 es
precision highp float;precision highp int;
uniform sampler2D src;out vec4 packedColor;
void main(){int x=int(gl_FragCoord.x),y=int(gl_FragCoord.y),base=(x/3)*4,lane=x%3;
 if(lane==0){vec3 a=texelFetch(src,ivec2(base,y),0).rgb,b=texelFetch(src,ivec2(base+1,y),0).rgb;packedColor=vec4(a,b.r);}
 else if(lane==1){vec3 a=texelFetch(src,ivec2(base+1,y),0).rgb,b=texelFetch(src,ivec2(base+2,y),0).rgb;packedColor=vec4(a.gb,b.rg);}
 else {vec3 a=texelFetch(src,ivec2(base+2,y),0).rgb,b=texelFetch(src,ivec2(base+3,y),0).rgb;packedColor=vec4(a.b,b);}}`);
   program=gl.createProgram();gl.attachShader(program,vs);gl.attachShader(program,fs);gl.linkProgram(program);if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
   const pos=gl.getAttribLocation(program,'pos'),u=gl.getUniformLocation(program,'src');buffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,-1,1,1,-1,1,1]),gl.STATIC_DRAW);
   texture=gl.createTexture();fbo=gl.createFramebuffer();if(!texture||!fbo)throw Error('RGB packing allocation failed');gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,texture);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,width,h,0,gl.RGBA,gl.UNSIGNED_BYTE,null);gl.bindFramebuffer(gl.FRAMEBUFFER,fbo);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,texture,0);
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
 function makeRenderer(w,h,fast){const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;try{return new Renderer(canvas,fast?{exportContext:true,exportFast:true}:undefined)}catch(e){try{canvas.getContext(fast?'webgl2':'webgl')?.getExtension('WEBGL_lose_context')?.loseContext()}catch{}throw e}}
 function syncRead(r,dest){r.bindOutput();const g=r.gl;g.readPixels(0,0,r.canvas.width,r.canvas.height,g.RGBA,g.UNSIGNED_BYTE,dest);if(g.getError()!==g.NO_ERROR)throw Error('Export probe readback failed')}
 function createReader(r,w,h,format,canceled,pack=null){return FastReadback.create(r.gl,format==='rgb24'?pack.width:w,h,{framebuffer:format==='rgb24'?pack.framebuffer:r.outputFramebuffer,canceled})}
 function draw(r,args){r.draw(...args);if(r.gl.isContextLost?.())throw Error('Export probe context lost')}
 // One automatic exporter; these are internal transfer strategies, not modes
 // exposed to the user. Test the actual project render arguments, not guessed
 // hardware speed. Do not select an unverified RGB packing or framebuffer.
 async function prepare({w,h,samples,logo=null,canceled=()=>false}){
  const report={path:'sync-rgba',pixelFormat:'rgba',reason:'',probeMs:0,measurements:{},parity:{}};const start=now();let ref=null,fast=null,pack=null,keep=false;
  const check=()=>{if(canceled())throw Error('Export canceled')};
  const release=r=>{try{r?.disposeExport()}catch{}};
  try{
   check();if(!Array.isArray(samples)||samples.length<1)throw Error('No render samples for export probe');
   ref=makeRenderer(w,h,false);fast=makeRenderer(w,h,true);const src=fixture();for(const r of [ref,fast]){r.rawImage(src.w,src.h,src.bytes);if(logo)r.setLogo(logo)}
   try{pack=packRGB(fast.gl,w,h,fast.outputTexture)}catch(e){report.parity.rgb24={accepted:false,reason:String(e.message||e)}}
   const rgba=new Uint8Array(w*h*4),candidate=new Uint8Array(w*h*4),rgb=pack?new Uint8Array(w*h*3):null;let passRGBA=true,passRGB=!!pack;
   const stats={rgba:[],rgb24:[]};let i=0;
   const r1=createReader(fast,w,h,'rgba',canceled),r2=pack?createReader(fast,w,h,'rgb24',canceled,pack):null;
   try{
    for(const args of samples){check();draw(ref,args);syncRead(ref,rgba);draw(fast,args);r1.submit(i);await r1.wait();if(r1.take(candidate)!==i)throw Error('Probe readback ordering failed');const d=rgbDelta(rgba,candidate),noise=(args[2]?.[2]??0)>0;stats.rgba.push(d);passRGBA&&=parity(d,noise);
     if(r2){pack.draw();r2.submit(i);await r2.wait();if(r2.take(rgb)!==i)throw Error('Packed readback ordering failed');const exact=rgbDelta(candidate,rgb,true),d2=rgbDelta(rgba,rgb,true);stats.rgb24.push({...d2,packingExact:exact.max===0});passRGB&&=exact.max===0&&parity(d2,noise)}i++;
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
   if(path==='sync-rgba'){report.reason='Synchronous path won the local probe';return {report}}
   report.path=path;report.pixelFormat=path==='pbo-rgb24'?'rgb24':'rgba';report.reason='Parity and local throughput gate passed';fast.resetLabHistory();
   const reader=createReader(fast,w,h,report.pixelFormat,canceled,pack);keep=true;
   if(report.pixelFormat!=='rgb24'){pack?.dispose();pack=null}
   return {report,renderer:fast,reader,pack,dispose(){reader.dispose();pack?.dispose();release(fast)}};
  }catch(e){report.path='sync-rgba';report.pixelFormat='rgba';report.reason=String(e.message||e);return {report}}
  finally{report.probeMs=now()-start;release(ref);if(!keep){try{pack?.dispose()}catch{}release(fast)}}
 }
 return {packRGB,rgbDelta,parity,prepare};
})();
if(typeof module!=='undefined')module.exports=ExportAccelerator;
