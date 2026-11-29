'use strict';
// A separate WebGL 1 post-processing bank. One program per effect, lazy
// compilation and GPU ping-pong; no large uniform arrays or CPU readback.
const FXLabShaders=(()=>{
 const vertex='attribute vec2 pos;varying vec2 uv;void main(){uv=(pos+1.0)*.5;gl_Position=vec4(pos,0.,1.);}';
 const common=`precision highp float;
varying vec2 uv;uniform sampler2D src,old0,old1,old2,feedback;
uniform vec2 res;uniform vec4 prm;uniform float prm5,amount,tm,beat,bass,mid,high,historyCount,feedbackReady;
uniform vec3 tintA,tintB;
float lum(vec3 c){return dot(c,vec3(.2126,.7152,.0722));}
vec2 boundUV(vec2 p){return clamp(p,vec2(.0001),vec2(.9999));}
vec3 tex(vec2 p){return texture2D(src,boundUV(p)).rgb;}
float rnd(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(rnd(i),rnd(i+vec2(1.,0.)),f.x),mix(rnd(i+vec2(0.,1.)),rnd(i+1.),f.x),f.y);}
mat2 rot(float a){float c=cos(a),s=sin(a);return mat2(c,s,-s,c);}
float fbm(vec2 p){float s=0.,w=.52;for(int i=0;i<4;i++){s+=w*n2(p);p=rot(.63)*p*2.03+vec2(17.2,9.3);w*=.49;}return s;}
vec2 flow(vec2 p){return vec2(fbm(p),fbm(p+vec2(8.7,3.2)))-.5;}
vec3 palette(float h){return .5+.5*cos(6.2831853*(h+vec3(0.,.6666667,.3333333)));}
float edgeAt(vec2 p,float width){vec2 d=vec2(max(.0002,width))/res;float x=lum(tex(p+vec2(d.x,0.)))-lum(tex(p-vec2(d.x,0.)));float y=lum(tex(p+vec2(0.,d.y)))-lum(tex(p-vec2(0.,d.y)));return clamp(length(vec2(x,y))*2.,0.,1.);}
vec3 blur5(vec2 p,float r){vec2 d=vec2(r)/res;return (tex(p)*2.+tex(p+vec2(d.x,0.))+tex(p-vec2(d.x,0.))+tex(p+vec2(0.,d.y))+tex(p-vec2(0.,d.y)))/6.;}
float proxyDepth(vec2 p){return clamp(.62*(1.-lum(tex(p)))+.38*smoothstep(.02,.71,length(p-.5)),0.,1.);}
vec3 past(float k,vec2 p){vec3 cur=tex(p);p=boundUV(p);vec3 h0=historyCount>.5?texture2D(old0,p).rgb:cur;vec3 h1=historyCount>1.5?texture2D(old1,p).rgb:h0;vec3 h2=historyCount>2.5?texture2D(old2,p).rgb:h1;return k<1.?mix(cur,h0,max(k,0.)):k<2.?mix(h0,h1,k-1.):mix(h1,h2,clamp(k-2.,0.,1.));}
vec3 prev(vec2 p){return feedbackReady>.5?texture2D(feedback,boundUV(p)).rgb:tex(p);}
float lineMask(float x,float w){return 1.-smoothstep(w,w*2.+.00001,abs(x));}
`;
 // Each body uses its own five controls a..e, with HEX parameters provided
 // as tintA/tintB. Amount is a separate final blend and audio-reactive input.
 const bodies={
 liquidDistortion:`float t=tm*(.08+2.*a),s=2.+14.*b;vec2 q=p*s+vec2(t,-t*.7);vec2 v=flow(q+flow(q*.6)*c*5.);vec2 d=v*(.01+.18*d0)*(.2+.8*c);vec2 r0=p+d;col=mix(tex(r0),blur5(r0,1.+e*12.),e*.75);`,
 liquidMetal:`vec2 q=p*(3.+8.*c)+vec2(tm*(.12+a),-tm*.3);vec2 v=flow(q);vec2 r0=p+v*(.015+.12*a);float h=fbm(q+v*4.);float shine=pow(clamp(.5+.5*sin(h*22.+p.y*7.),0.,1.),1.+8.*c);vec3 metal=tintA*(.25+.75*shine)+vec3(shine*shine)*b;col=mix(tex(r0),metal,b*.78);col=(col-.5)*(1.+2.*d0)+.5;`,
 waterRipples:`vec2 center=.5+e*.16*vec2(sin(tm*.8),cos(tm*.61));vec2 v=p-center;float r=length(v),radius=.06+.62*a;float wave=sin(r*(18.+100.*b)-tm*(2.+14.*c))*exp(-r*(.5+8.*d0))*exp(-abs(r-radius)*2.);col=tex(p+normalize(v+vec2(.00001))*wave*.075);`,
 melting:`float s=6.+34.*b;float v=fbm(vec2(p.x*s,tm*(.1+c*1.6)));float fall=pow(v,1.+3.*b)*(.04+.36*a);vec2 q=vec2(p.x+(n2(vec2(p.x*s,p.y*5.))-.5)*.045*d0,p.y+fall*(.3+.7*(1.-p.y))*fract(tm*(.08+.22*c)+v));q.y=.5+(q.y-.5)/(1.+d0*.7);col=mix(tex(q),blur5(q,1.+14.*e),e*.65);`,
 inkDiffusion:`vec2 q=p*(2.+8.*a);vec2 v=flow(q+tm*.13)*c*3.;float f=fbm(q+v+vec2(tm*.09,-tm*.07));float m=smoothstep(.50-.38*b,.51-.38*b+.035+.3*d0,f);vec3 ink=tintA*(.7+.3*f);col=mix(tex(p+v*.025*a),ink,m*(.2+.8*a));`,
 heatDistortion:`vec2 q=p*(6.+40.*a);q.y+=tm*(.1+3.*e);float h=sin(q.y+tm*(1.+10.*b)+fbm(q*.2)*6.);vec2 d=vec2(h,n2(q*.6)-.5)*(.005+.08*c);col=mix(tex(p+d),blur5(p+d,1.+d0*10.),d0*.8);`,
 organicMorphing:`float t=tm*(.1+2.*a);vec2 q=p*(2.+14.*d0);vec2 v=flow(q+vec2(t,-t*.8)+e*17.);float breath=sin(t+fbm(q*.45)*6.);vec2 k=p-.5;col=tex(p+v*(.025+.15*c)+k*breath*.28*b);`,
 fluidVortex:`vec2 center=.5+e*.2*vec2(sin(tm*.3),cos(tm*.37));vec2 v=p-center;float r=length(v),rr=.05+.7*c;float w=exp(-r*r/(rr*rr));vec2 q=rot((.3+5.*a)*w*sin(tm*.7+.7))*v/(1.+b*w*.8);q+=flow(p*10.+tm*.3)*d0*.07*w;col=tex(center+q);`,
 volumetricSmoke:`vec2 q=p*4.;float t=tm*(.08+1.3*b);vec2 v=flow(q+vec2(t,-t))*c*3.;float f=fbm(q+v+vec2(-t*.33,t));float back=fbm(q*1.6+vec2(t*.4,-t*.8)+4.);float m=smoothstep(.65-.48*a,.68-.48*a+.04+.3*d0,f);float m2=smoothstep(.65-.32*a,.95-.25*a,back);vec3 fog=mix(vec3(.18,.22,.28),vec3(.75,.82,.91),clamp(f*.75+m2*.5,0.,1.));float opacity=clamp(m*(.45+.45*a)+m2*e*.35,0.,.96);col=mix(orig,fog,opacity);`,
 coloredSmoke:`vec2 q=p*4.5+vec2(tm*(.12+b),-tm*(.07+b*.6));float f=fbm(q+flow(q*.8)*3.);float g=fbm(q*1.4+vec2(5.,2.));float m=smoothstep(.70-.55*a,.88-.40*a,f);col=mix(orig,mix(tintA,tintB,clamp(g*(.5+e)+.25*e,0.,1.)),m*(.4+.55*e));`,
 groundFog:`vec2 q=vec2(p.x*6.+tm*(.1+c),p.y*7.);float f=fbm(q+flow(q*.7)*2.);float limit=.08+.72*a;float y=1.-smoothstep(limit*(.15+.45*e),limit+.05+.25*d0,p.y);float m=y*smoothstep(.68-.48*b,.90-.30*b,f);col=mix(orig,vec3(.65,.73,.81)*(.65+.35*f),m*(.35+.65*b));`,
 fire:`float t=tm*(.8+6.*c);vec2 q=vec2(p.x*6.,p.y*5.-t);float f=fbm(q+flow(q*.9)*b*3.);float h=.10+.72*a;float flame=(f-.2)*h*(.6+.4*sin(p.x*19.+t*.4));float m=1.-smoothstep(flame-.05,flame+.05,p.y);float heat=clamp(f*(.65+d0)+.35*(1.-p.y),0.,1.);vec3 fireCol=mix(vec3(.8,.07,.008),vec3(1.,.85,.30+e*.55),pow(heat,1.5));col=orig+fireCol*m*(.25+.8*d0);`,
 embers:`float grid=6.+a*30.;vec2 q=p*grid;vec2 id=floor(q);float h=rnd(id);float life=fract(tm*(.15+b*1.6)*(.4+h)+h);vec2 pos=vec2(rnd(id+3.1),fract(rnd(id+1.4)+life*(.6+d0)));vec2 r=fract(q)-pos;float z=exp(-length(r)*(12.+(1.-c)*25.))*pow(1.-life,.3+3.*e)*step(.40,h);col=orig+vec3(1.,.32+.25*h,.06)*z*(.6+2.*c);`,
 dustStorm:`float g=14.+70.*c;vec2 q=p*g+vec2(tm*(1.+12.*b),tm*(.25+2.*b));vec2 id=floor(q),r=fract(q)-vec2(rnd(id+1.2),rnd(id+5.));float z=exp(-abs(r.x)*(5.+15.*(1.-d0))-abs(r.y)*24.)*step(1.-a,rnd(id));float fog=fbm(p*5.+vec2(tm*b,0.))*a*.30;col=mix(orig,vec3(.68,.58,.43),fog*e)+vec3(.85,.76,.58)*z*e;`,
 cloudFlow:`vec2 q=p*(1.5+9.*c)+vec2(tm*(.06+b*.6),tm*.04);float f=fbm(q+flow(q*.6)*2.);float far0=fbm(q*.55+8.+tm*.07);float m=smoothstep(.8-.6*a,.83-.6*a+.06+.3*d0,f);col=mix(orig,mix(vec3(.28,.35,.47),vec3(.88,.9,.95),clamp(f+far0*e*.5,0.,1.)),m*(.35+.55*e));`,
 rainOnGlass:`float g=7.+36.*(1.-a);vec2 q=p*vec2(g,g*.65)+vec2(0.,tm*(.4+b*5.));vec2 id=floor(q),r=fract(q)-vec2(.25+.5*rnd(id),.15+.7*rnd(id+7.));float drop=exp(-pow(r.x*5.,2.)-pow(r.y*(3.+8.*(1.-e)),2.));vec2 off=r*drop*(.02+.18*c);col=mix(tex(p+off),blur5(p+off,1.+d0*10.),drop*d0)+vec3(drop*.05+exp(-abs(r.x)*30.)*drop*e*.1);`,
 anamorphicLensFlare:`float cutoff=.35+.55*e;vec3 light0=vec3(0.);float s=.015+.22*a;for(int i=1;i<=5;i++){float k=float(i)/5.;vec3 l=tex(p+vec2(s*k,0.))+tex(p-vec2(s*k,0.));light0+=max(l-vec3(cutoff*2.),0.)*(1.-k*.65);}float streak=pow(.5+.5*cos((p.y-.5)*(6.+30.*c)),7.);col=orig+light0*(.12+b*.5)*mix(vec3(.35,.65,1.),palette(d0),.7)*(.3+.7*streak);`,
 bokeh:`float grid=4.+24.*b;vec2 q=p*grid+vec2(tm*(.04+e*.4),-tm*e*.15);vec2 id=floor(q),r=fract(q)-vec2(rnd(id+1.1),rnd(id+4.4));float rad=.07+.39*a;float z=(1.-smoothstep(rad*(.55-.35*d0),rad+.04+d0*.08,length(r)))*step(.42,rnd(id));vec3 b0=tex((id+.5)/grid);col=orig+max(b0-.2,0.)*z*(.3+2.*c);`,
 depthOfField:`float dep=proxyDepth(p),m=smoothstep(.025+.15*c,.10+.4*c,abs(dep-a))*(.2+.8*d0);vec3 b0=blur5(p,1.+b*27.);col=mix(orig,b0,m)+max(b0-.65,0.)*e*m*.7;`,
 motionTrails:`vec2 d=vec2(cos(d0*6.283),sin(d0*6.283))*.02*b;vec3 t0=past(.7+.3*c,p-d),t1=past(1.7+.3*c,p-d*2.),t2=past(2.7+.3*c,p-d*3.);vec3 tr=(t0+t1*c*(1.-e*.5)+t2*c*c*(1.-e*.75))/(1.+c*(1.-e*.5)+c*c*(1.-e*.75));col=mix(orig,mix(tr,blur5(p,1.+b*5.),b*.2),a*(.4+.6*(1.-e)));`,
 doubleExposure:`vec2 q=p+vec2(a-.5,b-.5)*.28;vec3 ghost=mix(tex(q),blur5(q,1.+15.*d0),d0);vec3 screen0=1.-(1.-orig)*(1.-ghost);vec3 blend=e<.25?ghost:e<.75?screen0:min(orig+ghost,1.);col=mix(orig,blend,.1+.85*c);`,
 prismaticRefraction:`vec2 v=flow(p*(3.+9.*c)+tm*.25)*(.01+.10*b);vec2 q=p+v;float s=.004+.045*a;vec2 dir=normalize(p-.5+vec2(.001));vec3 t0=vec3(tex(q+dir*s).r,tex(q).g,tex(q-dir*s).b);col=mix(t0,t0*palette(e)*1.6,.25*e)+max(t0-.6,0.)*d0*.7;`,
 godRays:`vec2 center=.5+.24*vec2(cos(e*6.283),sin(e*6.283));vec2 v=(center-p)*(.015+.13*a);vec3 rays=vec3(0.);for(int i=1;i<=6;i++){float k=float(i);rays+=max(tex(p+v*k)-vec3(.45-.25*b),0.)*pow(.96-.45*d0,k);}col=orig+rays*(.08+.5*c);`,
 lightPainting:`vec2 v=vec2(sin(tm*(.2+c*2.)),cos(tm*(.13+c)))*a*.07;vec3 q=past(1.+a*2.,p-v);vec3 tr=max(q-orig*.6,0.);float l=lum(tr);tr=mix(vec3(l),tr,1.+d0*.7);col=orig+tr*(.4+b*1.6)+max(prev(p-v*.4)-orig,0.)*e*.65;`,
 infrared:`float y=lum(orig),h=clamp(y*(.65+1.1*b)+.2*b,0.,1.);vec3 ir=mix(vec3(.05,.01,.12),vec3(.95,.12,.25),smoothstep(.03,.6,h));ir=mix(ir,vec3(1.,.88,.75),smoothstep(.45,1.,h));ir=(ir-.5)*(1.+a*1.7)+.5;col=mix(ir,vec3(h),e*.35)+vec3((rnd(p*res+floor(tm*12.))-.5)*c*.12)+max(blur5(p,6.)-.6,0.)*d0;`,
 thermalVision:`float h=clamp(lum(orig)*(1.+c)-c*.5+(rnd(p*res+floor(tm*15.))-.5)*d0*.1,0.,1.);vec3 t0=palette(.7-h*.74+e*.18);t0=mix(t0,vec3(1.,.9,.55),smoothstep(.8,1.,h));col=mix(orig,t0,.25+.75*a)+vec3(edgeAt(p,1.+b*4.)*b*.4);`,
 fractalZoom:`vec2 v=p-.5;float t=tm*(.08+a*.8);vec3 total=vec3(0.);float weight=0.;for(int i=0;i<5;i++){float k=float(i),w=step(k,b*4.+.01)*(1.-k*.13);vec2 q=rot(c*(t+k)*.45)*v*pow(1.2+d0*.8,k+fract(t));q+=flow(q*4.+tm*.17)*e*.12;total+=tex(fract(q+.5))*w;weight+=w;}col=total/max(weight,.01);`,
 infiniteTunnel:`vec2 v=p-.5;float r=max(.018,length(v)),ang=atan(v.y,v.x)/6.2831853;vec2 q=vec2(fract(ang+tm*c*.13+e*.13*sin(r*21.)),fract((.1+.5*b)/r+tm*(.1+a*1.4)));col=tex(q)*(.35+.65*smoothstep(0.,.24,r))+palette(ang+tm*.1)*d0*.17*pow(1.-min(r,1.),2.);`,
 hypnoticSpiral:`vec2 v=p-.5;float r=length(v),ang=atan(v.y,v.x),t=tm*(.2+a*3.);float phase=ang*(2.+b*10.)+r*(12.+b*40.)-t;vec2 q=.5+rot(sin(phase)*c*.9+e*beat*.45)*v;col=tex(q)*(.75+.25*cos(phase)*d0+.25*(1.-d0));`,
 mirrorTunnel:`vec2 v=p-.5;float r=length(v),angle=atan(v.y,v.x)+tm*e*.5;float seg=2.+floor(a*14.);float unit=6.2831853/seg;angle=abs(mod(angle,unit)-unit*.5);float rr=fract(r*(1.+b*5.)-tm*c*.3);vec2 q=.5+vec2(cos(angle),sin(angle))*rr*.6;col=mix(tex(p),tex(q),.25+.75*d0);`,
 chromaticWaves:`float wave=sin(p.y*(8.+a*50.)+tm*(.3+b*5.)+c*6.283);float s=wave*(.005+d0*.07);vec3 q=vec3(tex(p+vec2(s,0.)).r,tex(p+vec2(0.,s*.5)).g,tex(p-vec2(s,0.)).b);col=mix(q,blur5(p+vec2(s*.5,0.),1.+e*8.),e*.5);`,
 holographicSurface:`float f=fbm(p*6.+tm*.14);vec2 q=p+flow(p*8.+tm*.3)*d0*.05;float stripe=.65+.35*sin(p.y*(40.+b*400.)-tm*8.);vec3 holo=palette(f*1.6+tm*.11+e);col=mix(tex(q),tex(q)*holo*1.8,a*.75)*stripe+max(orig-.45,0.)*holo*c*.7;`,
 feedbackLoop:`vec2 q=.5+rot((c-.5)*.12)*(p-.5)/(1.+b*.18);vec3 trail=prev(q);vec2 d=vec2(1.+d0*8.)/res;trail=mix(trail,(prev(q+d)+prev(q-d))*.5,d0*.6);trail=mix(trail,past(1.+2.*e,q),e*.35);col=mix(orig,trail,.18+.78*a);`,
 acidColors:`float y=lum(orig),h=fract(y*(1.+c*2.)+tm*(.02+b*.24)+beat*e*.2);vec3 acid=palette(h);acid=mix(vec3(y),acid,.35+.65*a);col=(acid-.5)*(1.+c)+.5+max(orig-.5,0.)*d0*.65;`,
 datamosh:`float g=8.+(1.-a)*80.;vec2 id=floor(p*g);float h=rnd(id+floor(tm*(1.+e*12.)));vec2 d=(vec2(rnd(id+7.),rnd(id+2.))- .5)*(.015+b*.18);float mask=step(.30+.55*(1.-e),h);vec3 prev0=past(1.+c*2.,p+d);float steps=4.+(1.-d0)*64.;prev0=floor(prev0*steps)/steps;col=mix(orig,mix(prev0,past(2.,p+d*.5),c*.5),mask*(.3+.7*c));`,
 digitalDissolve:`float g=8.+(1.-a)*100.;vec2 q=p*g,id=floor(q);float h=rnd(id+floor(tm*d0*3.));float threshold=b*(.6+.4*sin(tm*.4)*e);float m=smoothstep(threshold-.035,threshold+.035,h);float edge0=exp(-abs(h-threshold)*45.);col=mix(vec3(.015,.02,.025),orig,mix(m,1.,1.-e)) + palette(h)*edge0*c*.7;`,
 cyberGrid:`float z=max(.08,p.y+.10),pers=.25+1.75*b;vec2 q=vec2((p.x-.5)/pow(z,pers),1./pow(z,pers*.8)+tm*(.08+2.*d0))*(3.+a*14.);vec2 d=abs(fract(q)-.5);float grid=max(lineMask(d.x-.5,.015+c*.035),lineMask(d.y-.5,.015+c*.035));vec3 tint=vec3(.15,.65,1.);col=mix(orig,orig*.6+tint*grid*(.5+c*1.5),e);`,
 glitchTrails:`float g=12.+48.*c;vec2 id=floor(p*g);float h=rnd(id+floor(tm*12.));vec2 q=p+vec2((h-.5)*c*.22,0.);float s=.003+b*.03;vec3 t0=past(1.+d0*2.,q);t0.r=past(1.+d0*2.,q+vec2(s,0.)).r;t0.b=past(1.+d0*2.,q-vec2(s,0.)).b;col=mix(orig,t0,a*(.35+.65*step(.5,h))*(1.-e*.6));`,
 pixelExplosion:`float grid=12.+a*80.;vec2 cell=floor(p*grid),q=(cell+.5)/grid;float h=rnd(cell);float life=fract(tm*(.15+c*1.6)+h);vec2 drift=(q-.5)*life*b*.7;vec2 local=fract((p-drift)*grid)-.5;float mask=1.-smoothstep(.13+.24*d0,.17+.28*d0,length(local));float fade0=pow(1.-life,.4+e*3.);col=mix(orig*.15,tex(q-drift),mask*fade0);`,
 wireframeOverlay:`vec2 q=(p-.5)*vec2(8.+a*60.,8.+a*60.)/(1.+c*(1.-p.y));vec2 g=fract(q);float w=.008+b*.075;float m=max(max(lineMask(g.x-.5,w),lineMask(g.y-.5,w)),lineMask(g.x-g.y,w));float ed=edgeAt(p,2.+b*3.);col=mix(orig,orig*.55+vec3(.18,.8,1.)*m*(.2+d0)+vec3(ed*.18),e);`,
 neonEdge:`float ed=edgeAt(p,1.+c*5.);float m=smoothstep(.01+e*.6,.08+e*.6,ed)*(.3+.7*a);float halo=edgeAt(p,3.+b*14.)*.5*b;col=orig*(1.-m*.2)+tintA*(m+halo)*(1.+b);`,
 electricDischarge:`vec2 q=p;float t=floor(tm*(3.+b*28.));float y=.5+(fbm(vec2(q.x*9.+t*.9,2.1))-.5)*.65;float bolt=exp(-abs(q.y-y)/(.001+.02*d0));float branch=exp(-abs(q.y-y-(q.x-.35)*(.2+.7*a))/(.0015+.012*d0))*a;float halo=exp(-abs(q.y-y)/(.018+.06*c));col=orig+vec3(.42,.76,1.)*(bolt+branch*.65+halo*c*.55)*(.3+.9*e);`,
 plasmaField:`vec2 q=p*(3.+a*8.);float t=tm*(.2+b*2.);float f=sin(q.x+t)+sin(q.y*1.4-t*.8)+sin(length(q+flow(q)*a*3.)*2.+t);vec3 v=palette(f*.17+d0+tm*.04);col=mix(orig,v*(.25+c*1.2),.35+.45*(1.-e))+v*fbm(q*.6)*e*.2;`,
 parallax25d:`float dep=proxyDepth(p);float layer=mix(dep,floor(dep*4.+.5)/4.,b);vec2 movement=vec2(sin(tm*(.18+d0*.8)),cos(tm*(.13+d0*.45)))*c*.10;vec2 q=.5+(p-.5)/(1.+e*(layer-.5)*.18)+movement*(layer-.5)*(.2+a);col=tex(q);`,
 dollyZoom:`float z=sin(tm*(.18+a*1.8))*(.2+.8*b);float dep=mix(proxyDepth(p),.5,c);vec2 v=p-.5;vec2 q=.5+v/(1.+z*(.35+dep*.6))+v*dot(v,v)*d0*z;col=mix(tex(q),blur5(q,1.+e*4.),e*.25);`,
 cameraOrbit:`float t=tm*(.15+b*1.6);vec2 v=p-.5;float dep=proxyDepth(p);vec2 q=rot(sin(t*.4)*d0*.22)*v;q.x/=1.+c*.25*cos(t)*(dep+.2);q+=vec2(cos(t),sin(t))*(.02+.15*a)*(dep-.4)+vec2(sin(t*.3),0.)*e*.05;col=tex(q+.5);`,
 depthPulse:`float dep=proxyDepth(p),pulse=(.3+.7*beat)*(.5+.5*sin(tm*(.6+b*10.)));float m=smoothstep(.1,.25+e*.6,abs(dep-c));vec2 q=.5+(p-.5)/(1.+pulse*a*m*.45);col=mix(tex(q),blur5(q,1.+d0*18.),m*d0*.8*pulse);`,
 shockwave:`vec2 v=p-.5;float r=length(v),front=fract(tm*(.25+c*1.8))*(.18+a*.65);float width=.008+b*.11;float w=exp(-pow((r-front)/width,2.));vec2 dir=normalize(v+vec2(.00001));col=tex(p+dir*w*(.02+d0*.13)*cos((r-front)/width*2.))+vec3(.45,.7,1.)*w*e*.25;`,
 gravityDistortion:`vec2 center=.5+e*.15*vec2(sin(tm*.5),cos(tm*.42));vec2 v=p-center;float r=length(v),radius=.06+b*.65;float w=exp(-pow(r/radius,1.+d0*3.));vec2 q=center+rot(c*w*.55)*v/(1.+a*w*1.3);col=tex(q);`,
 timeEcho:`float k=.35+2.65*b;vec2 d=vec2(e*.07,e*.025);vec3 t0=past(k,p-d),t1=past(min(3.,k+1.),p-d*2.),t2=past(min(3.,k+2.),p-d*3.);float w1=a*(1.-c*.5),w2=a*a*(1.-c*.8);vec3 tr=(t0+t1*w1+t2*w2)/(1.+w1+w2);col=mix(mix(orig,tr,.65+.3*a),blur5(p,1.+d0*9.),d0*.2);`
 };
 function fragment(id){if(!Object.hasOwn(bodies,id))throw Error('Missing FX LAB shader '+id);return common+'\nvoid main(){vec2 p=uv;vec3 orig=tex(p),col=orig;float a=prm.x,b=prm.y,c=prm.z,d0=prm.w,e=prm5;{'+bodies[id]+'}gl_FragColor=vec4(clamp(mix(orig,col,amount),0.,1.),1.);}'}
 const present=`precision highp float;varying vec2 uv;uniform sampler2D src;uniform vec3 fade;void main(){vec3 col=texture2D(src,uv).rgb;float f=clamp(fade.x,0.,1.);if(fade.z>.5&&f>0.&&f<1.){float a=fade.z<1.5?uv.x:fade.z<2.5?1.-uv.x:uv.y;f=1.-smoothstep(f-.015,f+.015,a);}gl_FragColor=vec4(mix(col,vec3(fade.y),f),1.);}`;
 return {vertex,fragment,present,ids:Object.keys(bodies)};
})();
if(typeof module!=='undefined')module.exports=FXLabShaders;
