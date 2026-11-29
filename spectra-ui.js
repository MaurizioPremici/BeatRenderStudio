'use strict';
// Local Spectra controller. Worker receives copies, never the active AudioBuffer.
const SpectraUI=(()=>{
 const by=id=>document.getElementById(id);
 let job=null,map=null,compactMap=null,serial=0,generation=-1,phase='idle',fraction=0,error='',started=0;
 const sourceDuration=()=>decodedAudio?.duration??0;
 const busy=()=>exporting||timeline.importing||performanceIsRecording()||(typeof DiagnosticUI!=='undefined'&&DiagnosticUI.live());
 const ready=()=>map&&generation===songGeneration;
 const running=()=>!!job;
 function status(){
  const current=ready();
  return {status:running()?'analyzing':current?'ready':phase,phase:running()?phase:null,progress:fraction,analysisId:current?map.analysisId:null,sourceGeneration:songGeneration,sourceDuration:sourceDuration(),...(current?{summary:map.summary,sections:map.sections.length,candidates:map.candidates.length}:{}),...(error?{error}:{})};
 }
 function refresh(){
  if(!by('spectraExtract'))return;
  const disabled=busy(),current=ready(),r=running();
  by('spectraExtract').disabled=disabled||!audioReady||!decodedAudio||r;
  by('spectraCancel').disabled=!r;
  for(const id of ['spectraCopy','spectraSave','spectraSaveFull','spectraSaveCSV'])by(id).disabled=disabled||!current;
  by('spectraProgress').value=r?fraction:current?1:0;by('spectraProgress').hidden=!r;
  by('spectraStatus').textContent=r?'Analyzing · '+phase+' · '+Math.round(fraction*100)+'%':current?'Ready · '+map.summary.frameCount+' frames · '+map.sections.length+' sections · '+map.candidates.length+' candidates':phase==='failed'?'Error · '+error:phase==='canceled'?'Canceled · extract again':'Load music, then Extract';
 }
 function dispose(j){
  if(!j)return;clearTimeout(j.timer);if(j.worker)j.worker.terminate();if(j.url)URL.revokeObjectURL(j.url);
 }
 function invalidate(){
  serial++;dispose(job);job=null;map=null;compactMap=null;generation=-1;phase='idle';fraction=0;error='';
  if(by('spectraCandidates'))by('spectraCandidates').replaceChildren();if(by('spectraSummary'))by('spectraSummary').textContent='';
  if(by('spectraCanvas')){const c=by('spectraCanvas');c.getContext('2d')?.clearRect(0,0,c.width,c.height)}
  refresh();
 }
 function cancel(){if(!job)return status();serial++;dispose(job);job=null;map=null;compactMap=null;phase='canceled';fraction=0;error='';enabled();return status()}
 function finish(j,result,detail){
  if(job!==j||j.id!==serial||j.generation!==songGeneration)return;
  dispose(j);job=null;fraction=0;
  if(result){try{result.analysisId=j.analysisId;compactMap=SpectraCore.compact(result);map=result;phase='ready';fraction=1;error='';try{render()}catch(e){by('spectraSummary').textContent='Map ready; preview unavailable: '+e.message}}catch(e){map=null;compactMap=null;phase='failed';error='Map generation: '+e.message}}
  else{map=null;compactMap=null;phase='failed';error=String(detail||'Analysis failed').slice(0,300)}
  enabled();
 }
 function events(duration){
  const valid=(t,s)=>Number.isFinite(t)&&t>=0&&t<duration&&Number.isFinite(s)&&s>=0&&s<=1;
  const classic=(previewSpectrum?.transients?.hits||[]).filter(e=>valid(e.t,e.strength)).map(e=>[e.t,e.strength]);
  const d=prismAnalysis.status==='ready'?prismAnalysis.data:null;
  const prism=d?Array.from(d.events,(t,i)=>[t,d.strengths[i]]).filter(e=>valid(e[0],e[1])):[];
  return {classicEvents:classic,prismEvents:prism};
 }
 function workerSource(){return "'use strict';\nconst SpectraCore=("+createSpectraCore.toString()+")("+rhythmFit.toString()+");\nself.onmessage=e=>{try{const result=SpectraCore.analyze(e.data,p=>self.postMessage({progress:p}));self.postMessage({result})}catch(err){self.postMessage({error:String(err.message||err)})}};\n"}
 function start({force=false}={}){
  if(running())return status();if(ready()&&!force)return status();
  if(busy())throw Error('Stop export, import, REC or diagnostics first');
  if(!audioReady||!decodedAudio)throw Error('Import music and wait for decoding first');
  const buffer=decodedAudio,sampleRate=buffer.sampleRate,duration=buffer.duration,limits=SpectraCore.limits;
  if(buffer.length*buffer.numberOfChannels>limits.samples||duration>limits.duration||buffer.numberOfChannels>limits.channels)throw Error('Spectra PCM limit exceeded; use a shorter source');
  const ev=events(duration);
  invalidate();generation=songGeneration;phase='copying PCM';started=performance.now();
  const j={id:++serial,generation,analysisId:crypto.randomUUID(),worker:null,url:null,timer:null};job=j;enabled();
  // Yield once so the panel can display progress before copying source PCM.
  setTimeout(()=>{
   if(job!==j||j.generation!==songGeneration)return;
   try{
    const channels=Array.from({length:buffer.numberOfChannels},(_,i)=>buffer.getChannelData(i).slice());
    j.url=URL.createObjectURL(new Blob([workerSource()],{type:'text/javascript'}));j.worker=new Worker(j.url);
    const timeout=Math.min(600000,Math.max(180000,Math.ceil(duration*1000)));j.timer=setTimeout(()=>finish(j,null,'Spectra analysis timed out'),timeout);
    j.worker.onmessage=e=>{
     if(job!==j||j.generation!==songGeneration)return;
     const p=e.data?.progress;if(p){phase=String(p.phase||'analysis');fraction=Math.max(fraction,Math.min(1,Number(p.fraction)||0));refresh();return}
     const result=e.data?.result;
     if(!result||result.type!=='beatrender-spectra'||result.schemaVersion!==1||result.source?.samplesPerChannel!==buffer.length||result.source?.sampleRate!==sampleRate||!Array.isArray(result.frames?.rows))return finish(j,null,e.data?.error||'Invalid worker response');
     result.summary.controllerWallMs=Math.round(performance.now()-started);finish(j,result);
    };
    j.worker.onerror=e=>{e.preventDefault?.();finish(j,null,e.message||'Spectra worker failed')};j.worker.onmessageerror=()=>finish(j,null,'Invalid worker message');
    phase='spectral';refresh();j.worker.postMessage({sampleRate,channels,...ev},channels.map(c=>c.buffer));
   }catch(e){finish(j,null,e.message)}
  },0);
  return status();
 }
 function page(args={}){
  if(!ready())throw Error('Extract Music Map first');
  if(args.analysisId!==map.analysisId)throw Error('Stale Spectra analysisId; call spectra_extract again');
  const {analysisId,...query}=args;return SpectraCore.page(map,query);
 }
 function compact(){if(!ready())throw Error('Extract first');return compactMap}
 function seekTo(t){if(exporting||timeline.importing||performanceIsRecording())return;transportSeek(Math.min(Math.max(0,t),sourceDuration()),false)}
 function render(){
  const p=compact(),s=map.summary;
  by('spectraSummary').textContent=(map.tempo.bpm==null?'Tempo unresolved':map.tempo.bpm.toFixed(1)+' BPM estimated')+' · '+s.rmsDbFS.toFixed(1)+' dBFS RMS · '+s.attackCount+' attacks · '+(s.analysisWallMs/1000).toFixed(2)+' s analysis';
  const list=by('spectraCandidates');list.replaceChildren();
  const top=map.candidates.slice(0,18);for(const candidate of top){
   const t=candidate.time??candidate.start,button=document.createElement('button');button.type='button';button.className='spectraEvent';button.textContent=Math.floor(t/60)+':'+Math.floor(t%60).toString().padStart(2,'0')+' · '+candidate.type.replace(/_candidate$/,'').replaceAll('_',' ')+' · '+Math.round(candidate.score*100);
   button.title='Heuristic evidence score, not probability. Seek to '+t.toFixed(3)+' s';button.onclick=()=>seekTo(t);list.append(button);
  }
  if(map.candidates.length>top.length){const more=document.createElement('small');more.textContent='+'+(map.candidates.length-top.length)+' candidates in JSON';list.append(more)}
  draw(p);
 }
 function draw(p=compactMap){
  const canvas=by('spectraCanvas');if(!p||!canvas||!by('spectraPanel').open)return;
  const w=Math.max(200,Math.round(canvas.clientWidth||320)),h=98;canvas.width=w;canvas.height=h;
  const c=canvas.getContext('2d');if(!c)return;c.fillStyle='#151a20';c.fillRect(0,0,w,h);
  const dur=p.source.duration,rows=p.windows.rows,scale=10;
  c.fillStyle='#71859c';for(const r of rows){const x=r[0]/dur*w,xx=r[1]/dur*w;c.fillRect(x,h-12-r[4]*(h-23),Math.max(1,xx-x-.4),r[4]*(h-23))}
  c.strokeStyle='#445363';for(let i=1;i<4;i++){const y=9+i*(h-22)/4;c.beginPath();c.moveTo(0,y);c.lineTo(w,y);c.stroke()}
  for(const e of p.candidates){if(e.time==null)continue;const x=e.time/dur*w;c.strokeStyle=e.type==='drop_candidate'?'#ff8b67':e.type==='break_candidate'?'#7dbbff':'#97a5b4';c.beginPath();c.moveTo(x,4);c.lineTo(x,h-12);c.stroke()}
  c.fillStyle='#b8c2ce';c.font='10px sans-serif';c.fillText('0:00',3,h-2);const label=Math.floor(dur/60)+':'+Math.floor(dur%60).toString().padStart(2,'0');c.fillText(label,w-c.measureText(label).width-3,h-2);
 }
 function save(mode){
  if(!ready())throw Error('Extract first');let content,name,type='application/json';
  if(mode==='csv'){content=[map.frames.columns.join(','),...map.frames.rows.map(row=>row.map(v=>v==null?'':String(v)).join(','))].join('\n');name='Spectra-Frames.csv';type='text/csv;charset=utf-8'}
  else{content=JSON.stringify(mode==='full'?map:compactMap);name=mode==='full'?'Spectra-Full.json':'Spectra-Director.json'}
  const url=URL.createObjectURL(new Blob([content],{type})),a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);
 }
 function init(){
  by('spectraExtract').onclick=()=>{try{start({force:true})}catch(e){by('spectraStatus').textContent=e.message}};
  by('spectraCancel').onclick=cancel;
  by('spectraCopy').onclick=async()=>{try{await copyPresetText(JSON.stringify(compact()));by('spectraStatus').textContent='Director JSON copied'}catch(e){by('spectraStatus').textContent=e.message}};
  for(const [id,mode] of [['spectraSave','director'],['spectraSaveFull','full'],['spectraSaveCSV','csv']])by(id).onclick=()=>{try{save(mode)}catch(e){by('spectraStatus').textContent=e.message}};
  by('spectraPanel').addEventListener('toggle',()=>draw());
  by('spectraCanvas').onclick=e=>{if(ready()){const r=e.currentTarget.getBoundingClientRect();if(r.width)seekTo((e.clientX-r.left)/r.width*map.source.duration)}};
  window.addEventListener('resize',()=>draw());refresh();
 }
 window.addEventListener('DOMContentLoaded',init);
 return {start,status,page,compact,cancel,invalidate,refresh,running,workerSource};
})();
