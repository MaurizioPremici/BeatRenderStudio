'use strict';
(()=>{
 const out=document.getElementById('result'),canvas=document.getElementById('screen');let r;
 const results={},checks=[];const ok=(name,condition)=>{checks.push({name,pass:!!condition});if(!condition)throw Error(name)};
 const color=[1,1,1,1,1,1,1,0,0],legacy=new Float32Array(36),bands=new Float32Array(16),ring={x:.5,y:.5,size:.3,width:.004,tint:[.5,.7,1],response:1,glow:1,logoScale:.5,elastic:0,elasticAmount:1,coreOpacity:0,orbitSpeed:1,kickImpact:1,subGain:1,shapeDistortion:1,logoOpacity:0},energy={beat:0,bass:0,sub:0,mid:0,high:0};
 const settings=(amount,params)=>({amount,params,tintA:[.6,.8,1],tintB:[.9,.35,.7]});
 const liquid=settings(.65,[.45,.35,.65,.75,.05]),smoke=settings(.25,[.42,.35,.70,.55,.60]),echo=settings(.5,[.5,.5,.5,.5,.5]);
 const delta=(a,b)=>{if(a.length!==b.length)throw Error('Pixel dimensions');let sum=0;for(let i=0;i<a.length;i+=4)for(let k=0;k<3;k++)sum+=Math.abs(a[i+k]-b[i+k]);return sum/(a.length/4*3*255)};
 const mean=a=>a.reduce((s,v,i)=>s+(i%4!==3?v:0),0)/(a.length/4*3*255);
 function read(){const g=r.gl,v=new Uint8Array(canvas.width*canvas.height*4);g.readPixels(0,0,canvas.width,canvas.height,g.RGBA,g.UNSIGNED_BYTE,v);const e=g.getError();if(e)throw Error('WebGL readback '+e);return v}
 function draw(effects={},time=1,extra={},fade={amount:0,white:0,mode:0}){r.draw(time,color,legacy,bands,'cover',1,0,0,ring,energy,fade,0,{}, {effects,sourceTime:time,sourceKey:'fixture',strict:true,...extra});return read()}
 function report(extra={}){out.textContent=JSON.stringify({checks,results,...extra},null,2)}
 try{
  r=new Renderer(canvas);const g=r.gl,source=document.createElement('canvas');source.width=384;source.height=216;const c=source.getContext('2d'),grad=c.createLinearGradient(0,0,384,216);grad.addColorStop(0,'#e62147');grad.addColorStop(.5,'#164e75');grad.addColorStop(1,'#23bc98');c.fillStyle=grad;c.fillRect(0,0,384,216);for(let y=0;y<216;y+=24)for(let x=0;x<384;x+=24)if((x/24+y/24)%2===0){c.fillStyle='#ffdc9a';c.fillRect(x,y,10,10)}r.image(source);
  const original=draw(),a=draw({liquidDistortion:liquid}),b=draw({volumetricSmoke:smoke}),ab=draw({liquidDistortion:liquid,volumetricSmoke:smoke}),later=draw({liquidDistortion:liquid,volumetricSmoke:smoke},2),off=draw();
  results.liquid=delta(original,a);results.smoke=delta(original,b);results.combined=delta(original,ab);results.animation=delta(ab,later);
  ok('Source is visible',mean(original)>.05);ok('Liquid changes pixels',results.liquid>.003);ok('Smoke changes pixels',results.smoke>.003);ok('Combined changes pixels',results.combined>.003);ok('Animation changes pixels',results.animation>.003);ok('Bypass preserves base exactly',delta(original,off)===0);
  g.bindFramebuffer(g.FRAMEBUFFER,r.lab.framebuffer);g.framebufferTexture2D(g.FRAMEBUFFER,g.COLOR_ATTACHMENT0,g.TEXTURE_2D,r.lab.targets[0].tex,0);const base=read();g.bindFramebuffer(g.FRAMEBUFFER,null);ok('Direct base RGBA texture exact',delta(original,base)===0);
  ok('Full fade preserved',mean(draw({liquidDistortion:liquid},2,{}, {amount:1,white:0,mode:0}))===0);
  const begin=r.lab.begin;r.lab.begin=()=>{throw Error('Intentional regression fault')};try{const fallback=draw({liquidDistortion:liquid},1,{strict:false});ok('Failed effect preserves photo',delta(original,fallback)===0&&!!r.labError);let rejected=false;try{draw({liquidDistortion:liquid})}catch(e){rejected=e.message.includes('FX LAB')}ok('Strict export rejects failed effect',rejected)}finally{r.lab.begin=begin;r.resetLabHistory()}
  c.fillStyle='#be5320';c.fillRect(0,0,384,216);r.image(source);ok('Second upload changes visible pixels',delta(original,draw())>.01);
  canvas.width=256;canvas.height=144;ok('Resize keeps photo',mean(draw({liquidDistortion:liquid,volumetricSmoke:smoke}))>.03);
  for(let i=0;i<8;i++)draw({timeEcho:echo},3+i*.12);ok('Temporal history populated',r.lab.historyCount===3);draw({timeEcho:echo},3.84,{probe:true});ok('Probe preserves history',r.lab.historyCount===3);draw({timeEcho:echo},1);ok('Seek clears history',r.lab.historyCount===0);
  report({status:'PASS',renderer:g.getParameter(g.RENDERER)});
 }catch(e){report({status:'FAIL',error:e.message})}
 document.getElementById('compileAll').onclick=async()=>{if(!r)return;const button=document.getElementById('compileAll');button.disabled=true;const bank=[];for(const id of FXLabCore.ids){try{r.prepareLab([id]);bank.push({id,pass:true})}catch(e){bank.push({id,pass:false,error:e.message})}report({compiled:bank.length,bank});await new Promise(resolve=>setTimeout(resolve,0))}button.disabled=false;report({compiled:bank.length,bank})};
})();
