'use strict';
// Sidebar monitor only. Original MusicVisualizer 0.1.5 renderers/FFT, project PCM host.
const MusicVisualizerSidebar=(()=>{
 const spec=typeof module==='object'&&module.exports?require('./musicvisualizer/spectrum-live.js'):globalThis.BeatSpectrumLive;
 const response=typeof module==='object'&&module.exports?require('./musicvisualizer/figure-response.js'):globalThis.FigureResponse;
 const ranges=[["graphOpacity","Spectrum opacity",0,100,100,"%"],["neuralOpacity","Neural opacity",0,100,100,"%"],["neuralX","Neural X",0,100,50,"%"],["neuralY","Neural Y",0,100,50,"%"],["neuralScale","Neural size",25,250,150,"%"],["neuralSpeed","Neural speed",0,300,100,"%"],["neuralDensity","Node density",25,100,100,"%"],["neuralAttack","Attack",5,250,20," ms"],["neuralRelease","Release",20,800,110," ms"],["neuralBass","Bass response",0,400,120,"%"],["neuralMid","Mid response",0,400,135,"%"],["neuralHigh","High response",0,400,150,"%"],["neuralGain","Sensitivity",25,300,100,"%"],["graphHeight","Graph height",150,400,220," px"]];
 const colors=[["neuralColor","Neural color","#398cff"],["spectrumLineColor","Spectrum curve","#c2cbd5"],["spectrumPeakColor","Peak trace","#72a3cf"],["spectrumFillTopColor","Fill top","#a8b7c8"],["spectrumFillBottomColor","Fill bottom","#727b85"]];
 const defaults=Object.freeze(Object.fromEntries([...ranges.map(x=>[x[0],x[4]]),...colors.map(x=>[x[0],x[2]])]));
 const storageKey='beatrender.musicvisualizer.sidebar.v1';
 const clamp=(n,a=0,b=1)=>Math.max(a,Math.min(b,Number.isFinite(n)?n:a));
 function sanitize(v={}){if(!v||typeof v!=='object')v={};const out={...defaults};for(const [k,,lo,hi] of ranges)if(Number.isFinite(v[k]))out[k]=clamp(v[k],lo,hi);for(const [k] of colors)if(typeof v[k]==='string'&&/^#[0-9a-f]{6}$/i.test(v[k]))out[k]=v[k];return out}
 class PCMMonitor {
  constructor(buffer){
   this.buffer=buffer;this.sr=buffer.sampleRate;this.fft=new spec.SpectrumLive(this.sr);
   this.channels=Array.from({length:Math.min(8,buffer.numberOfChannels)},(_,i)=>buffer.getChannelData(i));
   if(!this.channels.length)throw Error('Missing audio channels');
   this.length=this.channels[0].length;this.maxHz=Math.min(20000,this.sr*.45);
   this.last=-1;this.smooth=new Float32Array(128);this.pose=0;this.reference=0;
  }
  reset(){this.fft.reset();this.last=-1;this.smooth.fill(0);this.reference=0;this.pose=0}
  read(time,settings,beat=0){
   const end=Math.round(clamp(time,0,this.length/this.sr)*this.sr);
   const jump=this.last<0||end<this.last||end-this.last>this.sr*.25;
   if(jump){this.fft.reset();this.smooth.fill(0);this.reference=0;this.pose=time*settings.neuralSpeed/100}
   const start=jump?Math.max(0,end-this.fft.ringSize):this.last;
   if(end>start)this.fft.push(this.channels.map(c=>c.subarray(start,end)));
   const dt=jump?1/30:Math.max(0,(end-this.last)/this.sr);this.last=end;
   const points=this.fft.read(),r0=Math.max(0,end-Math.round(this.sr*.035));let sum=0,n=0;
   for(const c of this.channels)for(let i=r0;i<end;i++){const v=c[i];if(Number.isFinite(v)){sum+=v*v;n++}}
   const rms=Math.sqrt(sum/Math.max(1,n)),alpha=-Math.expm1(-dt/(rms>this.reference?.08:2.5));this.reference+=(rms-this.reference)*alpha;
   const ref=Math.max(.0001,rms*Math.SQRT2,this.reference),target=new Float32Array(128);
   if(rms>1e-5)for(const p of points){if(p.db<=-90||p.hz>this.maxHz)continue;const amp=Math.pow(10,p.db/20),i=Math.min(127,Math.max(0,Math.floor(128*Math.log(p.hz/20)/Math.log(this.maxHz/20))));if(amp>=Math.max(1e-5,ref*.003))target[i]=Math.max(target[i],clamp(Math.pow(amp/ref,.72)))}
   const group=[0,0,0];for(let i=0;i<128;i++){const v=target[i],tau=(v>this.smooth[i]?settings.neuralAttack:settings.neuralRelease)/1000;this.smooth[i]+=(v-this.smooth[i])*(-Math.expm1(-dt/tau));const f=20*Math.pow(this.maxHz/20,(i+.5)/128);const j=f<200?0:f<2000?1:2;group[j]=Math.max(group[j],this.smooth[i])}
   if(rms>1e-5&&!jump)this.pose+=dt*settings.neuralSpeed/100;
   const frame=response.apply({spectrum:this.smooth,low:group[0],mid:group[1],high:group[2],energy:Math.max(...group),beat:rms>1e-5?clamp(beat):0},{bassGain:settings.neuralBass/100,midGain:settings.neuralMid/100,highGain:settings.neuralHigh/100},20,this.maxHz);
   return {points,frame,pose:this.pose,rms,jump};
  }
 }
 let settings={...defaults},graph,neural,monitor,originalNodes,originalEdges,density=0,lastDraw=-Infinity,wasPaused=true,initialized=false,lastError='',lastFrame=null;
 const by=id=>document.getElementById(id);
 function paintSettings(){
  const p=by('mvSidebarPlot');p.style.setProperty('--mv-height',settings.graphHeight+'px');by('spectrumCanvas').style.opacity=String(settings.graphOpacity/100);
  const c=by('mvSidebarNeural');Object.assign(c.style,{opacity:String(settings.neuralOpacity/100),left:settings.neuralX+'%',top:settings.neuralY+'%',width:settings.neuralScale+'%',height:settings.neuralScale+'%'});
  for(const [k,,,,,unit] of ranges){by('mvside_'+k).value=settings[k];by('mvside_'+k+'Value').textContent=settings[k]+unit}
  for(const [k] of colors)by('mvside_'+k).value=settings[k];
  graph.configure(settings);neural.configure({color:settings.neuralColor,sensitivity:settings.neuralGain/100});
  const count=Math.max(1,Math.min(originalNodes.length,Math.round(originalNodes.length*settings.neuralDensity/100)));
  if(count!==density){const ids=Array.from({length:count},(_,i)=>Math.floor(i*originalNodes.length/count)),map=new Map(ids.map((id,i)=>[id,i]));neural.nodes=ids.map(i=>originalNodes[i]);neural.edges=originalEdges.filter(e=>map.has(e.a)&&map.has(e.b)).map(e=>({...e,a:map.get(e.a),b:map.get(e.b)}));density=count}
  lastDraw=-Infinity;
 }
 function save(){try{localStorage.setItem(storageKey,JSON.stringify(settings))}catch(e){console.warn('MusicVisualizer settings not saved',e)}}
 function init(){
  if(initialized)return;
  try{settings=sanitize(JSON.parse(localStorage.getItem(storageKey)||'{}'))}catch{settings={...defaults}}
  graph=new BeatSpectrumRenderer(by('spectrumCanvas'));neural=new NeuralNetworkRenderer(by('mvSidebarNeural'));originalNodes=neural.nodes.slice();originalEdges=neural.edges.slice();paintSettings();
  const button=by('mvSidebarSettingsButton'),panel=by('mvSidebarSettings');
  button.addEventListener('click',()=>{panel.hidden=!panel.hidden;button.setAttribute('aria-expanded',String(!panel.hidden))});
  for(const [k] of [...ranges,...colors])by('mvside_'+k).addEventListener('input',e=>{settings=sanitize({...settings,[k]:e.target.type==='range'?Number(e.target.value):e.target.value});paintSettings();save()});
  by('mvSidebarReset').addEventListener('click',()=>{settings={...defaults};paintSettings();save()});
  initialized=true;
 }
 function layout(focus){
  const c=graph.context,w=graph.canvas.clientWidth,pw=Math.max(1,w-49),pos=f=>Math.log(f/20)/Math.log(1000);
  c.save();c.font=(w<360?9.5:10)+'px -apple-system, BlinkMacSystemFont, system-ui, sans-serif';const stacked=[[200,500,'LOW MID'],[2000,6000,'HIGH MID']].some(([lo,hi,n])=>c.measureText(n).width>pw*(pos(hi)-pos(lo))-6);c.restore();
  by('mvSidebarClip').style.top=(stacked?28:22)+'px';const h=by('mvSidebarFocus');h.hidden=!focus?.range;
  if(focus?.range){const a=clamp(pos(focus.range.lo)),b=clamp(pos(focus.range.hi));h.style.left=a*100+'%';h.style.width=Math.max(0,b-a)*100+'%'}
  if(focus?.text)by('spectrumTrigger').textContent=focus.text;
 }
 function draw(buffer,time,paused,focus,energy={}){
  try{
   init();const now=performance.now();if(now-lastDraw<32)return !lastError;lastDraw=now;
   if(!graph.canvas.clientWidth||!graph.canvas.clientHeight)return true;
   if(monitor?.buffer!==buffer){monitor=buffer?new PCMMonitor(buffer):null;graph.reset();wasPaused=true}
   layout(focus);
   if(paused||!monitor){if(!wasPaused)monitor?.reset();graph.draw([],now/1000,false);neural.draw(0,{spectrum:new Float32Array(128)});lastFrame=null;wasPaused=true}
   else{const v=monitor.read(time,settings,energy.beat);if(v.jump||wasPaused)graph.reset();graph.draw(v.points,now/1000,true);neural.draw(v.pose,v.frame);lastFrame={rms:v.rms,points:v.points.length,signal:neural.diagnostics().signal,nodes:neural.diagnostics().nodes};wasPaused=false}
   by('mvSidebarNeural').hidden=false;by('mvSidebarStatus').textContent='';lastError='';return true;
  }catch(e){lastError=String(e.message||e);const status=by('mvSidebarStatus');if(status)status.textContent='MusicVisualizer error: '+lastError+' · legacy analyzer fallback';const canvas=by('mvSidebarNeural');if(canvas)canvas.hidden=true;return false}
 }
 return {draw,PCMMonitor,sanitize,defaults,diagnostics:()=>({lastFrame,lastError,settings:{...settings}})};
})();
if(typeof module==='object'&&module.exports)module.exports=MusicVisualizerSidebar;
