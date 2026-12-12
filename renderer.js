'use strict';
class Renderer {
 constructor(canvas,{exportContext=false,exportFast=false}={}){
 this.canvas=canvas;const gl=this.gl=canvas.getContext(exportContext?'webgl2':'webgl',{alpha:false,preserveDrawingBuffer:true,...(exportFast?{antialias:false,depth:false,stencil:false,preserveDrawingBuffer:false}: {})});if(!gl)throw Error(exportContext?'WebGL2 export unavailable':'WebGL unavailable');
 const vertex=`attribute vec2 pos;varying vec2 uv;void main(){uv=(pos+1.0)*.5;gl_Position=vec4(pos,0.,1.);}`;
 const fragment=`precision highp float;varying vec2 uv;uniform sampler2D pic;uniform vec2 res,im,pan;uniform float tm,fit,zoom;uniform float c[9],f[36];uniform float bands[16];uniform vec4 ringShape;uniform vec3 ringTint;uniform vec3 ringStyle;uniform vec2 ringEnergy;uniform vec4 elasticStyle;uniform vec3 elasticDrive;uniform sampler2D logo;uniform vec2 logoSize;uniform float logoOpacity;uniform vec3 clipFade;uniform float softVignette;uniform vec4 dropCamera;uniform float dropTime;
 float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
 vec3 photo(vec2 p){vec2 s=vec2(res.x/im.x,res.y/im.y);float z=(fit>0.5?min(s.x,s.y):max(s.x,s.y))*zoom;vec2 q=(p-.5)*res/(im*z)+.5+pan*.25;if(any(lessThan(q,vec2(0.)))||any(greaterThan(q,vec2(1.))))return vec3(0.);return texture2D(pic,vec2(q.x,1.-q.y)).rgb;}

 float ringBand(float k){float v=0.;for(int i=0;i<16;i++){v+=bands[i]*max(0.,1.-abs(k-float(i)));}return v;}
 float angularPeak(float a,float center,float spread){float v=atan(sin(a-center),cos(a-center));return exp(-v*v/(spread*spread));}
 float neon(float distanceToLine,float width){return 1.-smoothstep(width*.3,width*1.3,distanceToLine);}
 void main(){vec2 p=uv;vec2 d=p-.5;float tick=floor(tm*24.);float n=hash(vec2(tick,13.));
 float spin=f[33]*.075*sin(tm*8.)+dropCamera.z*.14*cos(dropTime*25.);p=.5+mat2(cos(spin),-sin(spin),sin(spin),cos(spin))*(p-.5);p=(p-.5)/(1.+f[28]*.32+dropCamera.x*.85)+.5; p+=dropCamera.y*.065*vec2(cos(dropTime*91.),sin(dropTime*117.+1.));
 p+=d*dot(d,d)*f[5]*.65;p=(p-.5)/(1.+f[11]*.22)+.5;p+=vec2(n-.5,hash(vec2(tick,2.))-.5)*f[12]*.025;
 p.x+=(hash(vec2(floor(p.y*110.),tick))-.5)*f[3]*.04;p.x+=sin(p.y*60.+tm*9.)*f[8]*.035;
 p.x+=sin(p.y*20.+tm*4.)*f[22]*.035;
 float block=hash(vec2(floor(p.y*17.),floor(tm*12.)));if(block>1.-f[18]*.7)p.x+=(hash(vec2(block,tick))-.5)*f[18]*.3;
 if(f[19]>.001){float cells=mix(350.,20.,f[19]);p=floor(p*cells)/cells;}
 if(f[23]>.001){vec2 k=p-.5;float a=atan(k.y,k.x);float r=length(k);a=abs(mod(a,1.0472)-.5236);p=mix(p,.5+r*vec2(cos(a),sin(a)),f[23]);}
 vec3 col=photo(p);
 if(f[29]>.001){vec2 off=(p-.5)*f[29]*.18;col=mix(col,(photo(p-off)+photo(p-off*2.)+photo(p+off*.4))*.3333,f[29]*.8);}
 if(f[34]>.001){vec2 off=vec2(.055,.016)*f[34];col=mix(col,(photo(p-off)+photo(p-off*2.)+photo(p+off))*.3333,f[34]*.65);}
 if(f[9]>0.){float shift=f[9]*.025;col.r=mix(col.r,photo(p+vec2(shift,0.)).r,f[9]);col.b=mix(col.b,photo(p-vec2(shift,0.)).b,f[9]);}
 if(f[1]>0.)col=mix(col,photo(p+vec2(.018,.004)),f[1]*.45);if(f[0]>0.){vec3 blur=(photo(p+vec2(.009,0.))+photo(p-vec2(.009,0.))+photo(p+vec2(0.,.009))+photo(p-vec2(0.,.009)))*.25;col+=max(blur-.45,0.)*f[0]*1.3;}
 float lum=dot(col,vec3(.2126,.7152,.0722));col=mix(vec3(lum),col,c[0]);col=(col-.5)*c[1]+.5;col*=c[2]*vec3(c[3],c[4],c[5]);col=pow(max(col,0.),vec3(1./max(c[6],.3)));col*=vec3(1.+c[7]*.22,1.,1.-c[7]*.22);
 float a=c[8]*.0174533;vec3 axis=normalize(vec3(1.));col=col*cos(a)+cross(axis,col)*sin(a)+axis*dot(axis,col)*(1.-cos(a));
 col+=(hash(p*res+tick)-.5)*f[2]*.4;col*=1.-f[13]*.27*(.5+.5*sin(p.y*res.y*3.14159));
 col+=f[4]*.16*exp(-abs(p.y-fract(tm*.28))*85.);col+=f[6]*.1*(1.-length(d));col*=1.-f[7]*.16*(.5+.5*sin(tm*18.));col+=f[14]*.16;col=mix(col,vec3(1.),dropCamera.w*.65);col+=f[21]*.12;
 col*=1.-f[17]*smoothstep(.2,.72,length(d));float edge=max(abs(d.x),abs(d.y));col+=f[10]*.18*smoothstep(.43,.5,edge);
 float scratch=hash(vec2(floor(p.x*170.),floor(tm*5.)));if(scratch>.985)col+=f[20]*.15;
 if(f[16]>.001){vec2 cell=floor((p+vec2(tm*.025,tm*.055))*35.);vec2 loc=fract((p+vec2(tm*.025,tm*.055))*35.);float star=step(.93,hash(cell))*(1.-smoothstep(.025,.11,length(loc-.5)));col+=vec3(.6,.8,1.)*star*f[16];}
 if(f[15]>.001){float b=0.;for(int i=0;i<16;i++){if(floor(uv.x*16.)==float(i))b=bands[i];}float bar=step(uv.y,.015+b*.22*f[15])*step(.13,fract(uv.x*16.))*step(fract(uv.x*16.),.87);col=mix(col,vec3(.52,.92,.72),bar*f[15]);}

 // The neon overlay is independent of the background distortions.
 if(f[25]>.001){
  vec2 q=(uv-ringShape.xy)*res/min(res.x,res.y);float r=length(q);float ang=atan(q.y,q.x);
  float phase=ang/6.2831853+.5;
  float bin=15.*(1.-abs(2.*phase-1.));float level=pow(clamp(ringBand(bin),0.,1.),1.8);
  float beat=ringEnergy.x;float bass=ringEnergy.y;
  float pulse=f[26]*(.075*beat+.025*bass);
  if(elasticStyle.x>.5)pulse=f[26]*(.09*beat*elasticDrive.x+.10*elasticDrive.y);
  float base=ringShape.z*(1.+pulse);
  float shape=ringStyle.x*(level*.105*(.32+.68*pow(abs(sin(ang*11.+tm*1.7)),3.))+.019*beat*sin(ang*5.-tm*2.));
  float target=base*(1.+shape);
  float elastic=step(.5,elasticStyle.x);
  // Broad bilateral peaks and independent smaller side lobes. Bass attacks
  // drive the silhouette directly, not the square of the beat envelope.
  float attack=pow(clamp(beat*elasticDrive.x,0.,1.5),.75);
  float ears=angularPeak(ang,.99,.22)+angularPeak(ang,2.15159,.22);
  float cheeks=angularPeak(ang,.16,.23)+angularPeak(ang,2.98159,.23);
  float spring=f[26]*elasticStyle.y*(.78*attack+.16*elasticDrive.y);
  float elasticTarget=base*(1.+spring*(ears+.29*cheeks)+elasticDrive.z*(.045*level*sin(ang*9.+tm*2.)+.023*bass*sin(ang*5.-tm*2.)));
  target=mix(target,elasticTarget,elastic);
  if(elastic>.5){float fill=1.-smoothstep(target-max(.001,ringShape.w),target+max(.001,ringShape.w),r);col=mix(col,vec3(.008,.003,.012),fill*elasticStyle.z);}

  float width=max(1.05/min(res.x,res.y),ringShape.w);
  float lineDist=abs(r-target);float rim=neon(lineDist,width);
  float inner=neon(abs(r-(target-width*3.4)),width*.60);
  float outer=neon(abs(r-(target+width*4.4)),width*.48);
  float halo=exp(-lineDist/max(.001,width*7.));
  float twinkle=pow(max(0.,cos(ang*3.+tm*1.8)),18.);
  float light=(rim*(.76+.55*beat)+inner*.56+outer*.43+halo*ringStyle.y*(.55+.45*beat)+twinkle*halo*.6)*f[25];
  if(elastic>.5){
   float wide=exp(-lineDist/max(.004,width*19.));
   float spill=wide*(.13+.55*attack)*ringStyle.y;
   light=(rim*(.85+.65*attack)+outer*.35+halo*ringStyle.y*(.4+.55*attack)+spill)*f[25];
  }
  col+=ringTint*light;col+=vec3(.8,.9,1.)*rim*twinkle*.40*f[25];
  if(f[27]>.001 && elastic<.5){
   float sector=floor(phase*36.);float local=fract(phase*36.)-.5;
   float seed=hash(vec2(sector,17.));float cycle=fract(tm*(.45+seed*.5)+seed);
   float particleR=base+(.018+cycle*.20)*(1.+beat*.6);
   float tangential=local*6.2831853/36.*max(particleR,.001);
   float spark=exp(-abs(r-particleR)/(.0035+.003*beat)-abs(tangential)/.0019)*(1.-cycle);
   col+=ringTint*spark*f[27]*(.35+.85*beat+.4*level);
  }
  if(f[27]>.001 && elastic>.5){
   // Four independently shaped, rotating luminous motifs, not the reference logo.
   float orbitAngle=ang-tm*elasticStyle.w;
   float local=mod(orbitAngle+0.785398,1.570796)-.785398;
   float radius=ringShape.z*(.85+.075*attack);
   float x=local*radius;float y=r-radius;
   float body=exp(-pow(abs(x)/.035,2.)-pow(abs(y)/.007,2.));
   float tail=exp(-pow(abs(x+.036)/.017,2.)-pow(abs(y-.009*sin(x*95.+tm*6.))/.003,2.));
   float stripes=.35+.65*pow(abs(sin(x*320.+y*100.)),4.);
   float bloom=exp(-pow(abs(x)/.055,2.)-pow(abs(y)/.018,2.));
   col+=ringTint*(body*stripes+tail*.8+bloom*.32)*f[27]*(.8+.45*attack);
  }
  if(logoOpacity>.0){
   float scale=base*ringStyle.z*2.;vec2 sz=logoSize/max(logoSize.x,logoSize.y)*scale;
   vec2 l=q/sz+.5;
   if(all(greaterThanEqual(l,vec2(0.)))&&all(lessThanEqual(l,vec2(1.)))){vec4 lc=texture2D(logo,vec2(l.x,1.-l.y));col=mix(col,lc.rgb,lc.a*logoOpacity);}
  }
 }
 // Whole-composition lighting, non-temporal and deterministic for offline export.
 col+=max(col-.18,0.)*f[30]*.55;
 col*=1.-f[31]*.85*smoothstep(.12,.70,length(d));
 if(f[32]>.001){vec2 grid=uv*res/min(res.x,res.y)*18.;vec2 id=floor(grid);float seed=hash(id);vec2 loc=fract(grid)-vec2(hash(id+3.1),hash(id+8.2));float tw=pow(.5+.5*sin(tm*(2.+seed*4.)+seed*31.),5.);vec2 z=abs(loc);float star=exp(-length(z)*23.)+exp(-z.x*150.-z.y*13.)*.48+exp(-z.y*150.-z.x*13.)*.48;col+=mix(vec3(.65,.8,1.),ringTint,.5)*star*tw*f[32]*step(.82,seed);}
 if(f[35]>.001){float leak=exp(-pow((uv.x-.08-.06*sin(tm*.7))*5.,2.))*exp(-pow((uv.y-.78)*2.5,2.));col+=ringTint*leak*f[35]*.42;}
 col*=1.-softVignette*.85*smoothstep(.35,1.25,length((uv-.5)*2.));
 if(abs(d.y)>.5-f[24]*.14)col=vec3(0.);float fade=clamp(clipFade.x,0.,1.);if(clipFade.z>.5&&fade>0.&&fade<1.){float axis=clipFade.z<1.5?uv.x:clipFade.z<2.5?1.-uv.x:uv.y;fade=1.-smoothstep(fade-.015,fade+.015,axis);}col=mix(col,vec3(clipFade.y),fade);gl_FragColor=vec4(clamp(col,0.,1.),1.);}`;
 const compile=(type,source)=>{let sh=gl.createShader(type);gl.shaderSource(sh,source);gl.compileShader(sh);if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(sh));return sh};
 const program=this.program=gl.createProgram();gl.attachShader(program,compile(gl.VERTEX_SHADER,vertex));gl.attachShader(program,compile(gl.FRAGMENT_SHADER,fragment));gl.linkProgram(program);if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));gl.useProgram(program);
 const buffer=this.buffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,-1,1,1,-1,1,1]),gl.STATIC_DRAW);const pos=this.pos=gl.getAttribLocation(program,'pos');gl.enableVertexAttribArray(pos);gl.vertexAttribPointer(pos,2,gl.FLOAT,false,0,0);
 this.u={};for(const k of ['pic','res','im','pan','tm','fit','zoom','c[0]','f[0]','bands[0]','ringShape','ringTint','ringStyle','ringEnergy','elasticStyle','elasticDrive','logo','logoSize','logoOpacity','clipFade','softVignette','dropCamera','dropTime'])this.u[k]=gl.getUniformLocation(program,k);
 this.texture=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,this.texture);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);this.w=1;this.h=1;gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array([0,0,0,255]));
 this.logoTexture=gl.createTexture();this.logoW=1;this.logoH=1;this.hasLogo=false;this.outputFramebuffer=null;this.outputTexture=null;
 gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,this.logoTexture);
 for(const [k,v] of [[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]])gl.texParameteri(gl.TEXTURE_2D,k,v);
 gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array([0,0,0,0]));gl.activeTexture(gl.TEXTURE0);
 if(exportFast){
  this.outputTexture=gl.createTexture();this.outputFramebuffer=gl.createFramebuffer();
  if(!this.outputTexture||!this.outputFramebuffer)throw Error('Export framebuffer allocation failed');
  gl.bindTexture(gl.TEXTURE_2D,this.outputTexture);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,canvas.width,canvas.height,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
  gl.bindFramebuffer(gl.FRAMEBUFFER,this.outputFramebuffer);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,this.outputTexture,0);
  const ok=gl.checkFramebufferStatus(gl.FRAMEBUFFER)===gl.FRAMEBUFFER_COMPLETE&&gl.getError()===gl.NO_ERROR;gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.bindTexture(gl.TEXTURE_2D,this.texture);if(!ok)throw Error('Export framebuffer incomplete');
 }
 }
 bindOutput(){this.gl.bindFramebuffer(this.gl.FRAMEBUFFER,this.outputFramebuffer)}
 disposeExport(){const g=this.gl;this.lab?.dispose();this.spectrumOverlay?.dispose();this.lyricsOverlay?.dispose();g.deleteFramebuffer(this.outputFramebuffer);g.deleteTexture(this.outputTexture);g.deleteTexture(this.texture);g.deleteTexture(this.logoTexture);g.deleteProgram(this.program);g.deleteBuffer(this.buffer);this.logoSource=null;g.getExtension('WEBGL_lose_context')?.loseContext();}
 setLogo(img){const gl=this.gl,max=gl.getParameter(gl.MAX_TEXTURE_SIZE);let src=img;if(img.width>max||img.height>max){src=document.createElement('canvas');const ratio=max/Math.max(img.width,img.height);src.width=Math.max(1,Math.round(img.width*ratio));src.height=Math.max(1,Math.round(img.height*ratio));src.getContext('2d').drawImage(img,0,0,src.width,src.height)}this.logoW=src.width;this.logoH=src.height;gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,this.logoTexture);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,src);gl.activeTexture(gl.TEXTURE0);this.hasLogo=true;this.logoSource=src;}
 clearLogo(){this.hasLogo=false;this.logoSource=null;}
 image(img){const gl=this.gl;const max=gl.getParameter(gl.MAX_TEXTURE_SIZE);let src=img;const iw=img.videoWidth||img.width,ih=img.videoHeight||img.height;if(iw>max||ih>max){src=document.createElement('canvas');const ratio=max/Math.max(iw,ih);src.width=Math.max(1,Math.round(iw*ratio));src.height=Math.max(1,Math.round(ih*ratio));src.getContext('2d').drawImage(img,0,0,src.width,src.height)}const w=src.videoWidth||src.width,h=src.videoHeight||src.height;gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,this.texture);if(w===this.w&&h===this.h)gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,gl.RGBA,gl.UNSIGNED_BYTE,src);else gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,src);this.w=w;this.h=h;}
 rawImage(w,h,bytes){const gl=this.gl;gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,this.texture);if(w===this.w&&h===this.h)gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,bytes);else gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,w,h,0,gl.RGBA,gl.UNSIGNED_BYTE,bytes);this.w=w;this.h=h;}
 clearBlack(){const gl=this.gl;this.lyricsError=null;this.overlayError=null;this.labError=null;this.lab?.reset();this.bindOutput();gl.clearColor(0,0,0,1);gl.clear(gl.COLOR_BUFFER_BIT)}
 drawBase(time,colors,fx,bands,fit,zoom,x,y,ring,energy,fade,vignette,drop,target=null){const gl=this.gl,u=this.u;if(!target)this.bindOutput();gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,this.texture);gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,this.logoTexture);gl.activeTexture(gl.TEXTURE0);gl.bindBuffer(gl.ARRAY_BUFFER,this.buffer);gl.enableVertexAttribArray(this.pos);gl.vertexAttribPointer(this.pos,2,gl.FLOAT,false,0,0);gl.viewport(0,0,this.canvas.width,this.canvas.height);gl.useProgram(this.program);gl.uniform2f(u.res,this.canvas.width,this.canvas.height);gl.uniform2f(u.im,this.w,this.h);gl.uniform2f(u.pan,x,y);gl.uniform1f(u.tm,time);gl.uniform1f(u.fit,fit==='contain'?1:0);gl.uniform1f(u.zoom,zoom);gl.uniform1fv(u['c[0]'],colors);gl.uniform1fv(u['f[0]'],fx);gl.uniform1fv(u['bands[0]'],bands);gl.uniform1i(u.pic,0);gl.uniform1i(u.logo,1);gl.uniform4f(u.ringShape,ring.x,1-ring.y,ring.size,ring.width);gl.uniform3fv(u.ringTint,ring.tint);gl.uniform3f(u.ringStyle,ring.response,ring.glow,ring.logoScale);gl.uniform2f(u.ringEnergy,energy.beat,energy.bass);gl.uniform4f(u.elasticStyle,ring.elastic,ring.elasticAmount,ring.coreOpacity,ring.orbitSpeed);gl.uniform3f(u.elasticDrive,ring.kickImpact,Math.min(1.5,(energy.sub||0)*ring.subGain),ring.shapeDistortion);gl.uniform2f(u.logoSize,this.logoW,this.logoH);gl.uniform1f(u.logoOpacity,this.hasLogo?ring.logoOpacity:0);gl.uniform3f(u.clipFade,fade.amount,fade.white,fade.mode||0);gl.uniform1f(u.softVignette,Math.max(0,Math.min(1,vignette)));gl.uniform4f(u.dropCamera,drop.zoom||0,drop.shake||0,drop.rotation||0,drop.flash||0);gl.uniform1f(u.dropTime,drop.local||0);gl.drawArrays(gl.TRIANGLES,0,6);}
 drawFX(time,colors,fx,bands,fit,zoom,x,y,ring,energy,fade={amount:0,white:0},vignette=0,drop={},lab=null){
  const gl=this.gl,active=Object.keys(lab?.effects??{}).filter(k=>lab.effects[k].amount>.00001).sort(),useLab=active.length>0;
  const args=[time,colors,fx,bands,fit,zoom,x,y,ring,energy],base=()=>this.drawBase(...args,fade,vignette,drop);
  if(!useLab){if(!lab?.probe){this.lab?.reset();this.labFault=null}this.labError=null;base();return}
  const signature=this.canvas.width+'x'+this.canvas.height+':'+active.join(',');
  if(this.labFault?.signature===signature){this.labError=this.labFault.message;if(lab?.strict||lab?.probe)throw Error(this.labError);base();return}
  try{
   if(!this.lab)this.lab=new FXLabRenderer(gl,this.canvas,this.outputFramebuffer);
   const target=this.lab.begin(lab);
   this.drawBase(...args,{amount:0,white:0,mode:0},vignette,drop,target);
   this.lab.draw({...lab,time,energy},fade);
   if(!lab.deferErrorCheck){const error=gl.getError();if(error!==gl.NO_ERROR)throw Error('WebGL error 0x'+error.toString(16));}
   this.labError=null;this.labFault=null;
  }catch(e){
   const message='FX LAB: '+e.message;this.labError=message;
   if(!lab?.probe)this.labFault={signature,message};
   // Never replace a valid source photo with a failed effect. Native export and
   // diagnostic probe calls must fail, rather than silently deliver missing FX.
   this.lab?.reset();gl.bindFramebuffer(gl.FRAMEBUFFER,null);base();
   if(lab?.strict||lab?.probe)throw Error(message);
  }finally{gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,this.logoTexture);gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,this.texture)}
 }
 draw(time,colors,fx,bands,fit,zoom,x,y,ring,energy,fade={amount:0,white:0},vignette=0,drop={},lab=null){
  this.overlayError=null;this.drawFX(time,colors,fx,bands,fit,zoom,x,y,ring,energy,fade,vignette,drop,lab);
  if(lab?.spectrumLayers?.length)try{if(!this.spectrumOverlay)this.spectrumOverlay=new SpectrumOverlayRenderer(this.gl);this.spectrumOverlay.draw(lab.spectrumLayers,bands,fade,this.canvas.width,this.canvas.height,this.outputFramebuffer,lab.musicFrames,!!(lab.strict||lab.probe));if(!lab.deferErrorCheck){const e=this.gl.getError();if(e!==this.gl.NO_ERROR)throw Error('WebGL error 0x'+e.toString(16))}}catch(e){this.overlayError='Spectrum Visualizer: '+e.message;if(lab.strict||lab.probe)throw Error(this.overlayError)}
  this.drawLyrics(lab?.lyrics??null,!!(lab?.strict||lab?.probe),!!lab?.deferErrorCheck&&!lab?.probe);
 }
 drawLyrics(frame,strict=false,deferErrorCheck=false){
  this.lyricsError=null;if(!frame)return;
  try{if(!this.lyricsOverlay)this.lyricsOverlay=new LyricsRenderer(this.gl);this.lyricsOverlay.draw(frame,this.canvas.width,this.canvas.height,this.outputFramebuffer,this.texture);if(!deferErrorCheck){const e=this.gl.getError();if(e!==this.gl.NO_ERROR)throw Error('WebGL error 0x'+e.toString(16))}}
  catch(e){this.lyricsError='Lyrics: '+e.message;if(strict)throw Error(this.lyricsError)}
 }
 prepareLab(ids){if(!ids.length)return 0;if(!this.lab)this.lab=new FXLabRenderer(this.gl,this.canvas,this.outputFramebuffer);this.labFault=null;this.labError=null;return this.lab.prepare(ids,{retry:true})}
 resetLabHistory(){this.lab?.reset();this.labFault=null;this.labError=null}
}
