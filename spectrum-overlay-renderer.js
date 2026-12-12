'use strict';
// Blended GPU overlay; writes directly on the existing rendered frame.
// Does not sample or copy the framebuffer and has no temporal GPU history.
const SpectrumOverlayRenderer=(()=>{
 const vertex=`attribute vec2 pos;uniform vec4 rect;varying vec2 uv;varying vec2 frameUV;
 void main(){uv=(pos+1.)*.5;frameUV=rect.xy+(pos*.5)*rect.zw;gl_Position=vec4(frameUV*2.-1.,0.,1.);}`;
 const fragment=`precision highp float;varying vec2 uv;varying vec2 frameUV;
 uniform float freq[16];uniform float style,opacity,thickness;uniform vec2 size;
 uniform vec3 colorA,colorB,fade;const float PI=3.14159265359;
 float sampleBand(float x){float k=clamp(x,0.,1.)*15.;float v=0.;for(int i=0;i<16;i++)v+=freq[i]*max(0.,1.-abs(k-float(i)));return clamp(v,0.,1.);}
 float barBand(float x){return sampleBand((floor(clamp(x,0.,.99999)*16.))/15.);}
 float soft(float d,float w){return 1.-smoothstep(w,w+max(.001,1./min(size.x,size.y)),abs(d));}
 float barMask(float y,float h){return step(.002,h)*(1.-smoothstep(h,h+.009,y));}
 void main(){
  vec2 p=uv;float h=barBand(p.x),f=sampleBand(p.x),cell=fract(p.x*16.);
  float thick=mix(.004,.032,thickness),gap=mix(.32,.08,thickness),inside=step(gap,cell)*step(cell,1.-gap);
  float mask=0.,halo=0.,tone=p.x;
  if(style<.5){ // Classic bars
   mask=inside*barMask(p.y,h*.96);
  }else if(style<1.5){ // Mirror bars
   mask=inside*barMask(abs(p.y-.5)*2.,h*.94);
   tone=abs(p.y-.5)*2.;
  }else if(style<2.5){ // Segmented LED columns
   float row=floor(p.y*14.),level=floor(h*14.+.001);
   mask=inside*step(row+.5,level)*step(.15,fract(p.y*14.))*step(fract(p.y*14.),.83);
   tone=p.y;
  }else if(style<3.5){ // Neon line, interpolated frequency envelope
   float y=.08+f*.84;mask=step(.002,f)*soft(p.y-y,thick);halo=step(.002,f)*.32*soft(p.y-y,thick*3.5);
  }else if(style<4.5){ // Filled spectrum ribbon
   float y=.10+f*.80;
   mask=step(.002,f)*(soft(p.y-y,thick)+.48*barMask(p.y,y)*smoothstep(0.,.2,p.y));
   tone=p.y;
  }else if(style<5.5){ // Dot matrix
   vec2 grid=vec2(16.,12.),q=p*grid;float cy=(floor(q.y)+.5)/grid.y;
   float d=length(fract(q)-.5);mask=step(cy,h)* (1.-smoothstep(.20+.16*thickness,.28+.16*thickness,d));tone=cy;
  }else if(style<8.5){ // Radial styles, intentionally stretchable by W/H
   vec2 q=(p-.5)*2.;float r=length(q);
   float angle=atan(q.y,q.x)/(2.*PI)+.5,k=fract(angle)*16.,rad=barBand(angle),smoothRad=sampleBand(1.-abs(2.*angle-1.));
   tone=angle;
   if(style<6.5){float target=.40+.42*smoothRad;mask=step(.002,smoothRad)*soft(r-target,thick*1.7);halo=step(.002,smoothRad)*.27*soft(r-target,thick*5.);}
   else if(style<7.5){float local=abs(fract(k)-.5);mask=step(.002,rad)*step(.38,r)*step(r,.38+rad*.58)*step(local,.39-gap*.42);}
   else {float local=fract(k)-.5,delta=r-(.43+.46*rad),d=length(vec2(delta,local*.32));mask=step(.002,rad)*(1.-smoothstep(.022+thickness*.037,.035+thickness*.037,d));}
   mask*=step(r,.99);halo*=step(r,.99);
  }else{ // Dual lines, mirrored around center
   float a=.5+f*.43,b=.5-f*.43;
   mask=step(.002,f)*max(soft(p.y-a,thick),soft(p.y-b,thick));halo=.22*step(.002,f)*max(soft(p.y-a,thick*3.),soft(p.y-b,thick*3.));tone=p.y;
  }
  float f0=clamp(fade.x,0.,1.);if(fade.z>.5&&f0>0.&&f0<1.){float a=fade.z<1.5?frameUV.x:fade.z<2.5?1.-frameUV.x:frameUV.y;f0=1.-smoothstep(f0-.015,f0+.015,a);}
  vec3 col=mix(colorA,colorB,clamp(tone,0.,1.));
  gl_FragColor=vec4(col,clamp(mask+halo,0.,1.)*opacity*(1.-f0));
 }`;
 class Overlay{
  constructor(gl){this.gl=gl;
   const compile=(type,source)=>{const s=gl.createShader(type);gl.shaderSource(s,source);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS)){const e=gl.getShaderInfoLog(s);gl.deleteShader(s);throw Error('Spectrum Visualizer shader: '+e)}return s};
   const v=compile(gl.VERTEX_SHADER,vertex),f=compile(gl.FRAGMENT_SHADER,fragment),p=this.program=gl.createProgram();gl.attachShader(p,v);gl.attachShader(p,f);gl.linkProgram(p);gl.deleteShader(v);gl.deleteShader(f);if(!gl.getProgramParameter(p,gl.LINK_STATUS)){const e=gl.getProgramInfoLog(p);gl.deleteProgram(p);throw Error('Spectrum Visualizer link: '+e)}
   this.pos=gl.getAttribLocation(p,'pos');this.u={};for(const k of ['rect','freq[0]','style','opacity','thickness','size','colorA','colorB','fade'])this.u[k]=gl.getUniformLocation(p,k);
   this.buffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,this.buffer);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,-1,1,1,-1,1,1]),gl.STATIC_DRAW);
  }
  draw(layers,bands,fade,w,h,outputFramebuffer=null,musicFrames=null,strict=false){
   if(!layers?.length)return;const gl=this.gl,u=this.u,S=SpectrumOverlayCore,hex=s=>[1,3,5].map(i=>parseInt(s.slice(i,i+2),16)/255);
   gl.bindFramebuffer(gl.FRAMEBUFFER,outputFramebuffer);gl.viewport(0,0,w,h);gl.useProgram(this.program);gl.bindBuffer(gl.ARRAY_BUFFER,this.buffer);gl.enableVertexAttribArray(this.pos);gl.vertexAttribPointer(this.pos,2,gl.FLOAT,false,0,0);
   gl.enable(gl.BLEND);gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ZERO,gl.ONE);
   let legacyBound=true;try{for(const s of layers){if(s.style==='neuralSpectrum'){const v=musicFrames?.[MusicVisualizerProject.key(s)];if(v){if(!this.music)this.music=new MusicVisualizerOverlayRenderer(gl);this.music.draw(s,v,fade,w,h,outputFramebuffer);legacyBound=false;}else if(strict)throw Error('MusicVisualizer project spectrum missing');continue;}if(!legacyBound){gl.useProgram(this.program);gl.bindBuffer(gl.ARRAY_BUFFER,this.buffer);gl.enableVertexAttribArray(this.pos);gl.vertexAttribPointer(this.pos,2,gl.FLOAT,false,0,0);gl.enable(gl.BLEND);gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ZERO,gl.ONE);legacyBound=true;}const rect=S.rectangle(s);gl.uniform4fv(u.rect,rect);gl.uniform2f(u.size,Math.max(1,w*rect[2]),Math.max(1,h*rect[3]));gl.uniform1fv(u['freq[0]'],S.bands(bands,s.gain));gl.uniform1f(u.style,S.styles.findIndex(x=>x[0]===s.style));gl.uniform1f(u.opacity,s.opacity/100);gl.uniform1f(u.thickness,s.thickness/100);gl.uniform3fv(u.colorA,hex(s.colorA));gl.uniform3fv(u.colorB,hex(s.colorB));gl.uniform3f(u.fade,fade?.amount??0,fade?.white??0,fade?.mode??0);gl.drawArrays(gl.TRIANGLES,0,6)}}finally{gl.disable(gl.BLEND)}
  }
  dispose(){this.music?.dispose();this.gl.deleteBuffer(this.buffer);this.gl.deleteProgram(this.program)}
 }
 return Overlay;
})();
if(typeof module!=='undefined')module.exports=SpectrumOverlayRenderer;
