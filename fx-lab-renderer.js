'use strict';
// Post-processing GPU engine. Only active effects allocate/render; temporal
// textures are separate from probe rendering and bounded in resolution.
const labShaderBank=typeof module!=='undefined'?require('./fx-lab-shaders'):FXLabShaders;
const labRegistry=typeof module!=='undefined'?require('./fx-lab'):FXLabCore;
class FXLabRenderer {
 constructor(gl,canvas,outputFramebuffer=null){
  this.gl=gl;this.canvas=canvas;this.outputFramebuffer=outputFramebuffer;this.programs=new Map();this.failedPrograms=new Map();this.targets=[];this.temporal=[];this.size=null;
  this.framebuffer=gl.createFramebuffer();this.buffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,this.buffer);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,1,1,-1,-1,1,1,-1,1]),gl.STATIC_DRAW);
  this.vertex=this.compile(gl.VERTEX_SHADER,labShaderBank.vertex);this.blit=this.link(labShaderBank.present);
  this.reset();
 }
 compile(type,source){const g=this.gl,s=g.createShader(type);g.shaderSource(s,source);g.compileShader(s);if(!g.getShaderParameter(s,g.COMPILE_STATUS)){const e=g.getShaderInfoLog(s);g.deleteShader(s);throw Error('FX LAB shader: '+e)}return s}
 link(source){
  const g=this.gl,p=g.createProgram(),frag=this.compile(g.FRAGMENT_SHADER,source);
  g.attachShader(p,this.vertex);g.attachShader(p,frag);g.linkProgram(p);g.deleteShader(frag);
  if(!g.getProgramParameter(p,g.LINK_STATUS)){const e=g.getProgramInfoLog(p);g.deleteProgram(p);throw Error('FX LAB link: '+e)}
  const u={};for(const k of ['src','old0','old1','old2','feedback','res','prm','prm5','amount','tm','beat','bass','mid','high','historyCount','feedbackReady','tintA','tintB','fade'])u[k]=g.getUniformLocation(p,k);
  return {p,pos:g.getAttribLocation(p,'pos'),u};
 }
 prepare(ids,{retry=false}={}){for(const id of ids){
  if(!Object.hasOwn(labRegistry.registry,id))throw Error('Unknown FX LAB shader');
  if(retry)this.failedPrograms.delete(id);
  if(this.failedPrograms.has(id))throw Error(this.failedPrograms.get(id));
  if(!this.programs.has(id))try{this.programs.set(id,this.link(labShaderBank.fragment(id)))}catch(e){const detail=id+': '+e.message;this.failedPrograms.set(id,detail);throw Error(detail)}
 }return this.programs.size}
 texture(w,h){
  const g=this.gl,tex=g.createTexture();g.activeTexture(g.TEXTURE0);g.bindTexture(g.TEXTURE_2D,tex);
  for(const [k,v] of [[g.TEXTURE_MIN_FILTER,g.LINEAR],[g.TEXTURE_MAG_FILTER,g.LINEAR],[g.TEXTURE_WRAP_S,g.CLAMP_TO_EDGE],[g.TEXTURE_WRAP_T,g.CLAMP_TO_EDGE]])g.texParameteri(g.TEXTURE_2D,k,v);
  g.texImage2D(g.TEXTURE_2D,0,g.RGBA,w,h,0,g.RGBA,g.UNSIGNED_BYTE,null);
  const fbo=g.createFramebuffer();g.bindFramebuffer(g.FRAMEBUFFER,fbo);g.framebufferTexture2D(g.FRAMEBUFFER,g.COLOR_ATTACHMENT0,g.TEXTURE_2D,tex,0);
  const status=g.checkFramebufferStatus(g.FRAMEBUFFER);g.bindFramebuffer(g.FRAMEBUFFER,null);if(status!==g.FRAMEBUFFER_COMPLETE){g.deleteFramebuffer(fbo);g.deleteTexture(tex);throw Error('FX LAB incomplete framebuffer')}
  return {tex,fbo,w,h};
 }
 release(ts){for(const t of ts){this.gl.deleteFramebuffer(t.fbo);this.gl.deleteTexture(t.tex)}}
 ensure(w,h){
  if(this.size?.[0]===w&&this.size?.[1]===h)return;
  this.release(this.targets);this.release(this.temporal);this.targets=[];this.temporal=[];this.size=null;this.reset();
  if(w<1||h<1||w>this.gl.getParameter(this.gl.MAX_TEXTURE_SIZE)||h>this.gl.getParameter(this.gl.MAX_TEXTURE_SIZE))throw Error('FX LAB unsupported render size');
  try{for(let i=0;i<3;i++)this.targets.push(this.texture(w,h));this.size=[w,h]}
  catch(e){this.release(this.targets);this.targets=[];throw e}
 }
 ensureTemporal(){
  if(this.temporal.length)return;const [w,h]=this.size,ratio=Math.min(.5,960/Math.max(w,h)),tw=Math.max(1,Math.round(w*ratio)),th=Math.max(1,Math.round(h*ratio));
  try{for(let i=0;i<6;i++)this.temporal.push(this.texture(tw,th))}
  catch(e){this.release(this.temporal);this.temporal=[];throw e}
  this.reset();
 }
 reset(){this.lastTime=null;this.lastKey=null;this.historyCount=0;this.history=[0,1,2];this.pending=3;this.pendingTime=null;this.lastStored=-Infinity;this.feedbackRead=4;this.feedbackWrite=5;this.feedbackPending=false;this.feedbackReady=false}
 advance(t,key){
  const discontinuity=this.lastTime==null||this.lastKey!==key||t<this.lastTime-1e-6||t-this.lastTime>.5;
  if(discontinuity)this.reset();
  const advancing=this.lastTime==null||t>this.lastTime+1e-6;
  if(advancing&&this.pendingTime!=null&&this.pendingTime>this.lastStored+1e-6&&(this.historyCount===0||this.pendingTime-this.lastStored>=.115)){
   const recycled=this.history.pop();this.history.unshift(this.pending);this.pending=recycled;this.historyCount=Math.min(3,this.historyCount+1);this.lastStored=this.pendingTime;this.pendingTime=null;
  }
  if(advancing&&this.feedbackPending){const r=this.feedbackRead;this.feedbackRead=this.feedbackWrite;this.feedbackWrite=r;this.feedbackReady=true;this.feedbackPending=false}
  this.lastTime=t;this.lastKey=key;return advancing;
 }
 bindUnit(i,target){const g=this.gl;g.activeTexture(g.TEXTURE0+i);g.bindTexture(g.TEXTURE_2D,target?.tex??null)}
 unbindUnits(){for(let i=0;i<5;i++)this.bindUnit(i,null);this.gl.activeTexture(this.gl.TEXTURE0)}
 attach(target){const g=this.gl;if(!target){g.bindFramebuffer(g.FRAMEBUFFER,this.outputFramebuffer);return}
  // Never leave an attached texture bound to a sampler from the last pass.
  this.unbindUnits();g.bindFramebuffer(g.FRAMEBUFFER,target.fbo);
 }
 begin(frame){
  const active=labRegistry.ids.filter(k=>(frame.effects?.[k]?.amount??0)>.00001),w=this.canvas.width,h=this.canvas.height;
  this.ensure(w,h);if(active.some(k=>labRegistry.registry[k].temporal))this.ensureTemporal();
  this.prepare(active);this.attach(this.targets[0]);
  return this.targets[0];
 }
 pass(program,input,target,frame,settings=null,fade=null){
  const g=this.gl,u=program.u;
  this.attach(target);
  g.viewport(0,0,target?.w??this.canvas.width,target?.h??this.canvas.height);g.useProgram(program.p);g.bindBuffer(g.ARRAY_BUFFER,this.buffer);g.enableVertexAttribArray(program.pos);g.vertexAttribPointer(program.pos,2,g.FLOAT,false,0,0);
  this.bindUnit(0,input);g.uniform1i(u.src,0);
  if(settings){
   const h=this.temporal;
   for(let i=0;i<3;i++)if(u['old'+i]!==null){this.bindUnit(i+1,h.length?h[this.history[i]]:input);g.uniform1i(u['old'+i],i+1)}
   if(u.feedback!==null){this.bindUnit(4,h.length?h[this.feedbackRead]:input);g.uniform1i(u.feedback,4);}
   g.uniform2f(u.res,input.w,input.h);g.uniform4f(u.prm,...settings.params.slice(0,4));g.uniform1f(u.prm5,settings.params[4]);
   g.uniform1f(u.amount,settings.amount);g.uniform1f(u.tm,frame.time);g.uniform1f(u.historyCount,this.historyCount);g.uniform1f(u.feedbackReady,this.feedbackReady?1:0);
   for(const k of ['beat','bass','mid','high'])g.uniform1f(u[k],frame.energy?.[k]??0);
   g.uniform3fv(u.tintA,settings.tintA);g.uniform3fv(u.tintB,settings.tintB);
  }else g.uniform3f(u.fade,fade?.amount??0,fade?.white??0,fade?.mode??0);
  g.drawArrays(g.TRIANGLES,0,6);g.activeTexture(g.TEXTURE0);
 }
 draw(frame,fade){
  const g=this.gl,active=labRegistry.ids.filter(k=>(frame.effects?.[k]?.amount??0)>.00001);
  if(!active.length){if(!frame.probe)this.reset();return}
  const temporal=active.some(k=>labRegistry.registry[k].temporal);
  const w=this.canvas.width,h=this.canvas.height;
  if(this.size?.[0]!==w||this.size?.[1]!==h||!this.targets[0])throw Error('FX LAB base frame was not prepared');
  const t=Number.isFinite(frame.sourceTime)?frame.sourceTime:frame.time,key=frame.sourceKey??'source';
  if(!frame.probe&&!temporal)this.reset();
  const advancing=!frame.probe&&temporal?this.advance(t,key):false;
  try{
   const [base,a,b]=this.targets; // already filled by Renderer.drawBase
   // With no fade/history, the final effect can write directly to the screen.
   const direct=!temporal&&(fade?.amount??0)===0;
   let current=base;for(let i=0;i<active.length;i++){const id=active[i],next=direct&&i===active.length-1?null:i%2?b:a;this.pass(this.programs.get(id),current,next,frame,frame.effects[id]);current=next}
   if(advancing){
    this.pass(this.blit,base,this.temporal[this.pending],frame);this.pendingTime=t;
    this.pass(this.blit,current,this.temporal[this.feedbackWrite],frame);this.feedbackPending=true;
   }
   if(!direct)this.pass(this.blit,current,null,frame,null,fade);
  }finally{g.bindFramebuffer(g.FRAMEBUFFER,null);g.viewport(0,0,w,h);g.activeTexture(g.TEXTURE0)}
 }
 dispose(){const g=this.gl;this.release(this.targets);this.release(this.temporal);this.targets=[];this.temporal=[];for(const p of this.programs.values())g.deleteProgram(p.p);this.programs.clear();this.failedPrograms.clear();g.deleteProgram(this.blit.p);g.deleteShader(this.vertex);g.deleteBuffer(this.buffer);g.deleteFramebuffer(this.framebuffer);this.reset()}
}
if(typeof module!=='undefined')module.exports=FXLabRenderer;
