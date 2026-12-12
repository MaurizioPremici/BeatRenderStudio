'use strict';
// Use exact original Canvas2D renderers, bounded texture, existing output FBO.
const MusicVisualizerOverlayRenderer=(()=>{
 const vertex='attribute vec2 pos;uniform vec4 rect;varying vec2 uv,frameUV;void main(){uv=(pos+1.)*.5;frameUV=rect.xy+pos*.5*rect.zw;gl_Position=vec4(frameUV*2.-1.,0.,1.);}';
 const fragment='precision mediump float;varying vec2 uv,frameUV;uniform sampler2D overlay;uniform float opacity;uniform vec3 fade;void main(){float f=clamp(fade.x,0.,1.);if(fade.z>.5&&f>0.&&f<1.){float a=fade.z<1.5?frameUV.x:fade.z<2.5?1.-frameUV.x:frameUV.y;f=1.-smoothstep(f-.015,f+.015,a);}vec4 c=texture2D(overlay,vec2(uv.x,1.-uv.y));gl_FragColor=vec4(c.rgb,c.a*opacity*(1.-f));}';
 function surface(){
  const el=document.createElement('canvas'),size={w:640,h:360};
  const host={get clientWidth(){return size.w},get clientHeight(){return size.h},get width(){return el.width},set width(v){el.width=v},get height(){return el.height},set height(v){el.height=v},getContext:(...args)=>el.getContext(...args)};
  return {el,host,resize(w,h){size.w=w;size.h=h}};
 }
 function plotBounds(w,h,c){
  const x=37,pw=Math.max(1,w-x-12),pos=f=>x+pw*Math.log(f/20)/Math.log(1000);
  c.save();c.font=(w<360?9.5:10)+'px -apple-system, BlinkMacSystemFont, system-ui, sans-serif';
  const stacked=[[200,500,'LOW MID'],[2000,6000,'HIGH MID']].some(([lo,hi,n])=>c.measureText(n).width>pos(hi)-pos(lo)-6);c.restore();
  const y=stacked?28:22;return {x,y,w:pw,h:Math.max(1,h-y-24)};
 }
 class Overlay {
  constructor(g){
   this.gl=g;this.graph=surface();this.figure=surface();this.output=document.createElement('canvas');
   this.spectrum=new BeatSpectrumRenderer(this.graph.host);this.neural=new NeuralNetworkRenderer(this.figure.host);
   this.nodes=this.neural.nodes.slice();this.edges=this.neural.edges.slice();this.density=null;this.last=null;
   const compile=(type,source)=>{const a=g.createShader(type);g.shaderSource(a,source);g.compileShader(a);if(!g.getShaderParameter(a,g.COMPILE_STATUS)){const e=g.getShaderInfoLog(a);g.deleteShader(a);throw Error(e)}return a};
   let v,f;
   try{v=compile(g.VERTEX_SHADER,vertex);f=compile(g.FRAGMENT_SHADER,fragment);this.program=g.createProgram();g.attachShader(this.program,v);g.attachShader(this.program,f);g.linkProgram(this.program);if(!g.getProgramParameter(this.program,g.LINK_STATUS))throw Error(g.getProgramInfoLog(this.program));this.pos=g.getAttribLocation(this.program,'pos');this.u=Object.fromEntries(['rect','overlay','opacity','fade'].map(k=>[k,g.getUniformLocation(this.program,k)]));this.buffer=g.createBuffer();this.texture=g.createTexture();if(!this.buffer||!this.texture)throw Error('MusicVisualizer texture allocation failed');g.bindBuffer(g.ARRAY_BUFFER,this.buffer);g.bufferData(g.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,-1,1,1,-1,1,1]),g.STATIC_DRAW)}
   catch(e){this.dispose();throw e}finally{if(v)g.deleteShader(v);if(f)g.deleteShader(f)}
  }
  setDensity(pct){
   const n=Math.max(1,Math.min(this.nodes.length,Math.round(this.nodes.length*pct/100)));if(this.density===n)return;
   const ids=Array.from({length:n},(_,i)=>Math.floor(i*this.nodes.length/n)),map=new Map(ids.map((id,i)=>[id,i]));
   this.neural.nodes=ids.map(i=>this.nodes[i]);this.neural.edges=this.edges.filter(e=>map.has(e.a)&&map.has(e.b)).map(e=>({...e,a:map.get(e.a),b:map.get(e.b)}));this.density=n;
  }
  paint(s,v,aspect){
   const w=Math.max(96,Math.round(640*Math.min(1,aspect))),h=Math.max(96,Math.round(640*Math.min(1,1/aspect)));
   this.graph.resize(w,h);this.spectrum.colors={spectrumLineColor:s.spectrumLineColor,spectrumPeakColor:s.spectrumPeakColor,spectrumFillTopColor:s.spectrumFillTopColor,spectrumFillBottomColor:s.spectrumFillBottomColor};
   this.spectrum._peaks=v.peaks;this.spectrum._current=v.points;this.spectrum._paint(v.points);
   const plot=plotBounds(w,h,this.spectrum.context);
   this.figure.resize(plot.w,plot.h);this.neural.configure({color:s.neuralColor,sensitivity:Math.max(.25,s.gain/100)});this.setDensity(s.neuralDensity);
   const frame=FigureResponse.apply(v,{bassGain:s.neuralBass/100,midGain:s.neuralMid/100,highGain:s.neuralHigh/100},20,v.maxHz);
   const pose=v.poseTime*s.neuralSpeed/100;this.neural._poseTime=pose;this.neural.draw(pose,frame);
   if(this.output.width!==w||this.output.height!==h){this.output.width=w;this.output.height=h}
   const c=this.output.getContext('2d');c.setTransform(1,0,0,1,0,0);c.clearRect(0,0,w,h);
   c.globalAlpha=s.graphOpacity/100;c.drawImage(this.graph.el,0,0,w,h);
   c.save();c.beginPath();c.rect(plot.x,plot.y,plot.w,plot.h);c.clip();c.globalAlpha=s.neuralOpacity/100;
   const z=s.neuralScale/100,fw=plot.w*z,fh=plot.h*z;
   c.drawImage(this.figure.el,plot.x+plot.w*s.neuralX/100-fw/2,plot.y+plot.h*s.neuralY/100-fh/2,fw,fh);c.restore();c.globalAlpha=1;
   return this.output;
  }
  draw(s,v,fade,w,h,fbo){
   if(!v||s.opacity<=0||s.graphOpacity+s.neuralOpacity<=0)return;
   const g=this.gl,rect=SpectrumOverlayCore.rectangle(s),aspect=Math.max(.01,w*rect[2])/Math.max(.01,h*rect[3]),surf=this.paint(s,v,aspect);
   g.activeTexture(g.TEXTURE2);const binding=g.getParameter(g.TEXTURE_BINDING_2D),flip=g.getParameter(g.UNPACK_FLIP_Y_WEBGL),premult=g.getParameter(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL);
   try{
    g.bindTexture(g.TEXTURE_2D,this.texture);g.pixelStorei(g.UNPACK_FLIP_Y_WEBGL,false);g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false);
    for(const [k,val] of [[g.TEXTURE_MIN_FILTER,g.LINEAR],[g.TEXTURE_MAG_FILTER,g.LINEAR],[g.TEXTURE_WRAP_S,g.CLAMP_TO_EDGE],[g.TEXTURE_WRAP_T,g.CLAMP_TO_EDGE]])g.texParameteri(g.TEXTURE_2D,k,val);
    if(this.last&&this.last[0]===surf.width&&this.last[1]===surf.height)g.texSubImage2D(g.TEXTURE_2D,0,0,0,g.RGBA,g.UNSIGNED_BYTE,surf);else{g.texImage2D(g.TEXTURE_2D,0,g.RGBA,g.RGBA,g.UNSIGNED_BYTE,surf);this.last=[surf.width,surf.height]}
    g.bindFramebuffer(g.FRAMEBUFFER,fbo);g.viewport(0,0,w,h);g.useProgram(this.program);g.bindBuffer(g.ARRAY_BUFFER,this.buffer);g.enableVertexAttribArray(this.pos);g.vertexAttribPointer(this.pos,2,g.FLOAT,false,0,0);
    g.uniform4fv(this.u.rect,rect);g.uniform1i(this.u.overlay,2);g.uniform1f(this.u.opacity,s.opacity/100);g.uniform3f(this.u.fade,fade?.amount??0,fade?.white??0,fade?.mode??0);
    g.enable(g.BLEND);g.blendFuncSeparate(g.SRC_ALPHA,g.ONE_MINUS_SRC_ALPHA,g.ZERO,g.ONE);g.drawArrays(g.TRIANGLES,0,6);
   }finally{g.disable(g.BLEND);g.pixelStorei(g.UNPACK_FLIP_Y_WEBGL,flip);g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL,premult);g.bindTexture(g.TEXTURE_2D,binding);g.activeTexture(g.TEXTURE0)}
  }
  dispose(){const g=this.gl;if(this.program)g.deleteProgram(this.program);if(this.buffer)g.deleteBuffer(this.buffer);if(this.texture)g.deleteTexture(this.texture)}
 }
 return Overlay;
})();
