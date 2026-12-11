'use strict';
// Canvas2D rasterizes only the current text block into a small texture.
// The GPU composites it after the existing image/effect/spectrum passes.
// No full-frame CPU readback or additional video encode.
const LyricsRenderer=(()=>{
 const vertex='attribute vec2 pos;uniform vec2 center,extent;uniform float angle;varying vec2 uv;void main(){uv=vec2((pos.x+1.)*.5,(1.-pos.y)*.5);vec2 q=pos*extent;float c=cos(angle),s=sin(angle);gl_Position=vec4(center+vec2(c*q.x-s*q.y,s*q.x+c*q.y),0.,1.);}';
 const fragment='precision mediump float;varying vec2 uv;uniform sampler2D textTexture;uniform float opacity;void main(){vec4 c=texture2D(textTexture,uv);gl_FragColor=vec4(c.rgb,c.a*opacity);}';
 const rgba=(hex,a)=>'rgba('+[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)).join(',')+','+a+')';
 const casing=(t,mode)=>mode==='upper'?t.toLocaleUpperCase():mode==='lower'?t.toLocaleLowerCase():t;
 function layout(ctx,frame,w,h,maxTex=4096){
  const s=frame.style,words=frame.words.map(t=>casing(t,s.case)),min=Math.min(w,h),target=s.size/100*min,limit=Math.max(20,w*s.maxWidth/100);let size=target;
  const font=()=>s.weight+' '+size.toFixed(3)+'px '+LyricsCore.fonts[s.font];
  let rows,lineHeight,pad,contentW,contentH;
  for(let tries=0;tries<20;tries++){
   ctx.font=font();const spacing=size*s.letterSpacing/100,measure=t=>Math.max(1,ctx.measureText(t).width+Math.max(0,Array.from(t).length-1)*spacing),space=measure(' ')+spacing;rows=[];let row=[],width=0;
   for(let i=0;i<words.length;i++){
    const text=words[i],tw=measure(text);
    if(row.length&&width+space+tw>limit){rows.push({items:row,width});row=[];width=0}
    const x=width+(row.length?space:0);row.push({text,index:i,x,width:tw});width=x+tw
   }if(row.length)rows.push({items:row,width});
   lineHeight=size*s.lineHeight;contentW=Math.max(1,...rows.map(r=>r.width));contentH=rows.length*lineHeight;
   pad=Math.ceil(size*.22+size*(s.strokeWidth+s.shadowBlur+s.shadowOffset)/100+3);
   if(contentW+2*pad<=Math.min(w*.99,maxTex)&&contentH+2*pad<=Math.min(h*.98,maxTex))break;
   size*=.83
  }
  return {rows,size,font:font(),lineHeight,pad,contentW,contentH,width:Math.max(1,Math.min(maxTex,Math.ceil(contentW+2*pad))),height:Math.max(1,Math.min(maxTex,Math.ceil(contentH+2*pad)))}
 }
 function raster(canvas,frame,w,h,maxTex){
  let ctx=canvas.getContext('2d');const l=layout(ctx,frame,w,h,maxTex),s=frame.style;
  canvas.width=l.width;canvas.height=l.height;ctx=canvas.getContext('2d');ctx.clearRect(0,0,l.width,l.height);
  ctx.font=l.font;ctx.textBaseline='middle';ctx.textAlign='left';ctx.lineJoin='round';ctx.lineCap='round';
  if(s.backgroundOpacity){ctx.fillStyle=rgba(s.background,s.backgroundOpacity/100);const r=Math.min(l.size*.25,l.height/4);ctx.beginPath();if(ctx.roundRect)ctx.roundRect(0,0,l.width,l.height,r);else ctx.rect(0,0,l.width,l.height);ctx.fill()}
  ctx.shadowColor=s.shadow;ctx.shadowBlur=l.size*s.shadowBlur/100;ctx.shadowOffsetY=l.size*s.shadowOffset/100;ctx.strokeStyle=s.stroke;ctx.lineWidth=l.size*s.strokeWidth/100;
  const spacing=l.size*s.letterSpacing/100,draw=(t,x,y)=>{
   if(!spacing){if(s.strokeWidth)ctx.strokeText(t,x,y);ctx.fillText(t,x,y);return}
   let at=x;for(const char of Array.from(t)){if(s.strokeWidth)ctx.strokeText(char,at,y);ctx.fillText(char,at,y);at+=ctx.measureText(char).width+spacing}
  };
  for(let r=0;r<l.rows.length;r++){
   const row=l.rows[r],x=l.pad+(s.align==='left'?0:s.align==='right'?l.contentW-row.width:(l.contentW-row.width)/2),y=l.pad+(r+.5)*l.lineHeight;
   for(const word of row.items){
    if(word.index>=frame.reveal)continue;
    const highlight=s.animation==='karaoke'?word.index<=frame.spoken:s.animation==='word_pop'?word.index===frame.active:false;
    ctx.fillStyle=highlight?s.activeFill:s.fill;
    draw(word.text,x+word.x,y)
   }
  }return l
 }
 class Renderer{
  constructor(gl){this.gl=gl;this.surface=document.createElement('canvas');this.key=null;this.stats={uploads:0,draws:0};
   const compile=(type,source)=>{const s=gl.createShader(type);gl.shaderSource(s,source);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS)){const e=gl.getShaderInfoLog(s);gl.deleteShader(s);throw Error(e)}return s};
   let v,f;
   try{v=compile(gl.VERTEX_SHADER,vertex);f=compile(gl.FRAGMENT_SHADER,fragment);const p=this.program=gl.createProgram();gl.attachShader(p,v);gl.attachShader(p,f);gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));this.pos=gl.getAttribLocation(p,'pos');this.u=Object.fromEntries(['center','extent','angle','textTexture','opacity'].map(k=>[k,gl.getUniformLocation(p,k)]));this.buffer=gl.createBuffer();this.texture=gl.createTexture();if(!this.buffer||!this.texture)throw Error('Lyrics texture allocation failed');gl.bindBuffer(gl.ARRAY_BUFFER,this.buffer);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,-1,1,1,-1,1,1]),gl.STATIC_DRAW)}
   catch(e){this.dispose();throw e}finally{if(v)gl.deleteShader(v);if(f)gl.deleteShader(f)}
  }
  draw(frame,w,h,fbo,restoreTexture){
   if(!frame||frame.alpha<=0||!frame.words.length)return;
   const g=this.gl,s=frame.style,highlight=s.animation==='karaoke'?frame.spoken:s.animation==='word_pop'?frame.active:-1,key=JSON.stringify([w,h,frame.words,s,highlight,frame.reveal]);
   // The enclosing Renderer owns texture unit 0. Restore its binding explicitly;
   // do not query GL state at every animated frame.
   g.activeTexture(g.TEXTURE0);
   try{
    g.bindTexture(g.TEXTURE_2D,this.texture);
    if(this.key!==key){
     raster(this.surface,frame,w,h,Math.min(4096,g.getParameter(g.MAX_TEXTURE_SIZE)));
     const flip=g.getParameter(g.UNPACK_FLIP_Y_WEBGL),premult=g.getParameter(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL);
     try{g.pixelStorei(g.UNPACK_FLIP_Y_WEBGL,false);g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false);
      for(const [k,v] of [[g.TEXTURE_MIN_FILTER,g.LINEAR],[g.TEXTURE_MAG_FILTER,g.LINEAR],[g.TEXTURE_WRAP_S,g.CLAMP_TO_EDGE],[g.TEXTURE_WRAP_T,g.CLAMP_TO_EDGE]])g.texParameteri(g.TEXTURE_2D,k,v);
      g.texImage2D(g.TEXTURE_2D,0,g.RGBA,g.RGBA,g.UNSIGNED_BYTE,this.surface)
     }finally{g.pixelStorei(g.UNPACK_FLIP_Y_WEBGL,flip);g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL,premult)}
     const err=g.getError();if(err!==g.NO_ERROR)throw Error('Text upload WebGL error 0x'+err.toString(16));this.key=key;this.stats.uploads++
    }
    const ex=Math.min(1,this.surface.width/w*frame.scale),ey=Math.min(1,this.surface.height/h*frame.scale);
    // Keep the entire caption inside safe output bounds, including animated scale.
    let x=s.x/50-1,y=1-s.y/50;if(s.align==='left')x+=ex;else if(s.align==='right')x-=ex;
    x=Math.max(-1+ex,Math.min(1-ex,x+frame.dx*2));y=Math.max(-1+ey,Math.min(1-ey,y-frame.dy*2));
    g.bindFramebuffer(g.FRAMEBUFFER,fbo);g.viewport(0,0,w,h);g.useProgram(this.program);g.bindBuffer(g.ARRAY_BUFFER,this.buffer);g.enableVertexAttribArray(this.pos);g.vertexAttribPointer(this.pos,2,g.FLOAT,false,0,0);
    g.uniform2f(this.u.center,x,y);g.uniform2f(this.u.extent,ex,ey);g.uniform1f(this.u.angle,frame.angle);g.uniform1f(this.u.opacity,frame.alpha);g.uniform1i(this.u.textTexture,0);
    g.enable(g.BLEND);g.blendFuncSeparate(g.SRC_ALPHA,g.ONE_MINUS_SRC_ALPHA,g.ZERO,g.ONE);try{g.drawArrays(g.TRIANGLES,0,6);this.stats.draws++}finally{g.disable(g.BLEND)}
   }finally{g.bindTexture(g.TEXTURE_2D,restoreTexture??null);g.activeTexture(g.TEXTURE0)}
  }
  dispose(){const g=this.gl;if(this.texture)g.deleteTexture(this.texture);if(this.buffer)g.deleteBuffer(this.buffer);if(this.program)g.deleteProgram(this.program);this.key=null}
 }
 return Renderer
})();
if(typeof module!=='undefined')module.exports=LyricsRenderer;
