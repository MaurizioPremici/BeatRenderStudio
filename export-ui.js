'use strict';
const ExportUI=(()=>{
 const by=id=>document.getElementById(id),labels={preparing:'Preparing export',destination:'Choose destination', 'encoder-check':'Checking hardware encoder','gpu-check':'Checking fastest GPU path',audio:'Preparing audio',ready:'Encoder ready',decoding:'Preparing source media',rendering:'Rendering and encoding',draining:'Sending remaining frames',finalizing:'Finalizing video file',canceling:'Canceling export',done:'Export complete',canceled:'Export canceled',failed:'Export failed'};
 let s=null,timer=null,lastPaint=0;
 function paint(force=false){
  if(!s)return;const now=performance.now();if(!force&&now-lastPaint<180)return;lastPaint=now;
  const active=!['done','canceled','failed'].includes(s.phase),elapsed=(s.endedAt??now)-s.startedAt;
  const rate=s.renderAt==null?{}:ExportCore.rate(s.rendered,s.total,((s.renderEndedAt??now)-s.renderAt)/1000,s.fps);
  by('exportProgressPanel').hidden=false;by('exportProgressPanel').dataset.phase=s.phase;
  by('exportProgressPhase').textContent=labels[s.phase]??s.phase;
  by('exportProgressPercent').textContent=s.phase==='done'?'100% · Saved':(100*s.rendered/s.total).toFixed(1)+'% frames';
  by('exportRenderBar').max=s.total;by('exportRenderBar').value=s.rendered;
  by('exportRenderFrames').textContent=s.rendered.toLocaleString()+' / '+s.total.toLocaleString()+' frames';
  by('exportEncodeBar').max=s.total;if(s.encoded==null)by('exportEncodeBar').removeAttribute('value');else by('exportEncodeBar').value=s.encoded;
  by('exportEncodeLabel').textContent='Encoded';by('exportEncodedFrames').textContent=s.encoded==null?'Waiting for FFmpeg':s.encoded.toLocaleString()+' / '+s.total.toLocaleString()+' encoded';
  by('exportElapsed').textContent=ExportCore.clock(elapsed/1000);
  by('exportETA').textContent=s.phase==='rendering'?ExportCore.clock(rate.etaSeconds):s.phase==='done'?'00:00':'—';
  by('exportRate').textContent=Number.isFinite(rate.fps)?rate.fps.toFixed(1)+' fps · '+rate.speed.toFixed(2)+'×':'—';
  by('exportEncoder').textContent=s.encoderNote||'Detecting encoder';
  by('exportFileSize').textContent=Number.isFinite(s.bytes)?(s.bytes/1048576).toFixed(1)+' MiB':'—';
  const audio=s.phase==='audio'&&Number.isFinite(s.audioSeconds)&&s.audioDuration>0?' · Audio '+Math.min(100,100*s.audioSeconds/s.audioDuration).toFixed(0)+'%':'';
  by('exportProgressDetail').textContent=(s.detail||s.format+' · '+s.fps+' FPS'+audio)+(s.phase==='done'?' · File saved':'');
  by('exportProgressCounters').textContent=s.sourceTransfers.toLocaleString()+' source uploads · '+s.batches.toLocaleString()+' output batches';
  by('exportTransportBytes').textContent=(s.acceleration?.path??'sync-rgba')+' · '+((s.acknowledged??0)*s.w*s.h*(s.pixelFormat==='rgb24'?3:4)/1048576).toFixed(1)+' MiB sent';
  by('exportStageTimes').textContent=s.timings?'Source '+(s.timings.sourceMs/1000).toFixed(1)+'s · submit '+(s.timings.drawSubmitMs/1000).toFixed(1)+'s · readback '+(s.timings.readbackMs/1000).toFixed(1)+'s · GPU wait '+((s.timings.gpuWaitMs??0)/1000).toFixed(1)+'s · transfer/wait '+(s.timings.transportWaitMs/1000).toFixed(1)+'s':'';
  by('exportProgressCopy').disabled=active;by('exportProgressCopy').hidden=active;
  by('exportProgressCancel').hidden=!active;by('exportProgressCancel').disabled=s.phase==='canceling';by('exportProgressDismiss').hidden=active;by('exportProgressDismiss').disabled=active;
 }
 function begin({id,total,fps,w,h,codec,mb,requestedMode}){if(timer)clearInterval(timer);by('exportProgressCopy').textContent='Copy performance report';s={id,total,fps,w,h,codec,mb,requestedMode,transport:'raw',pixelFormat:'rgba',format:w+' × '+h,startedAt:performance.now(),renderAt:null,phase:'preparing',rendered:0,queued:0,acknowledged:0,encoded:null,bytes:null,sourceTransfers:0,batches:0,detail:''};paint(true);timer=setInterval(()=>paint(true),250)}
 function phase(p,detail=''){if(!s)return;if(s.phase==='canceling'&&!['canceled','failed','done'].includes(p))return;s.phase=p;s.detail=detail;if(p==='rendering'&&s.renderAt==null)s.renderAt=performance.now();if(['draining','finalizing'].includes(p)&&s.renderAt!=null&&s.renderEndedAt==null)s.renderEndedAt=performance.now();paint(true)}
 function event(e){if(!s||e.exportId!==s.id||s.endedAt!=null)return;if(e.note)s.encoderNote=e.note;if(e.verification)s.verification=e.verification;if(Number.isFinite(e.encodedFrames))s.encoded=Math.min(s.total,Math.max(s.encoded??0,e.encodedFrames));if(Number.isFinite(e.bytes)&&e.bytes>=0)s.bytes=e.bytes;if(Number.isFinite(e.audioSeconds)){s.audioSeconds=e.audioSeconds;s.audioDuration=e.audioDuration}if(['destination','encoder-check','audio','ready'].includes(e.phase)&&['preparing','gpu-check','destination','encoder-check','audio','ready'].includes(s.phase))phase(e.phase);else paint()}
 function update(stats,sourceTransfers,timings){if(!s)return;Object.assign(s,stats,{sourceTransfers,...(timings?{timings:{...timings}}:{})});paint()}
 function acceleration(v){if(s){s.acceleration=v;s.pixelFormat=v.pixelFormat??'rgba';paint(true)}}
 function selection(v){if(s&&v?.note){s.encoderNote=v.note;s.transport='raw';s.pixelFormat=v.pixelFormat??s.pixelFormat;s.encoder=v.encoder??null;s.frameTransport=v.frameTransport??'ipc';paint(true)}}
 function verified(v){if(s&&v){s.verification=v;s.encoded=v.frames;s.bytes=v.bytes;paint(true)}}
 function end(p,detail='',failedPhase=null){if(!s)return;s.endedAt=performance.now();s.failure=p==='failed'?{phase:failedPhase??s.phase,message:String(detail).slice(0,2000)}:null;if(p==='done'){s.rendered=s.total;s.encoded=s.total}s.phase=p;s.detail=detail;if(timer)clearInterval(timer);timer=null;paint(true)}
 function report(){if(!s)return null;return {version:1,id:s.id,appVersion:'0.9.10',status:s.phase,format:[s.w,s.h],fps:s.fps,codec:s.codec,bitrateMbps:s.mb,requestedMode:s.requestedMode,transport:s.transport,frameTransport:s.frameTransport??'ipc',verification:s.verification??null,pixelFormat:s.pixelFormat,readbackPath:s.acceleration?.path??'sync-rgba',acceleration:s.acceleration??null,failure:s.failure??null,encoder:s.encoder,encoderNote:s.encoderNote,totalFrames:s.total,rendered:s.rendered,encoded:s.encoded,sourceUploads:s.sourceTransfers,outputCalls:s.batches,outputTransportBytes:s.acknowledged*s.w*s.h*(s.pixelFormat==='rgb24'?3:4),outputFileBytes:s.bytes,elapsedMs:(s.endedAt??performance.now())-s.startedAt,timings:s.timings??null}}
 function init(){window.nativeRender?.onProgress?.(event);by('exportProgressCancel').onclick=()=>by('cancel').click();by('exportProgressDismiss').onclick=()=>{by('exportProgressPanel').hidden=true};by('exportProgressCopy').onclick=async()=>{if(!s||s.endedAt==null)return;try{await copyPresetText(JSON.stringify(report(),null,2));by('exportProgressCopy').textContent='Report copied'}catch(e){by('exportProgressCopy').textContent='Copy failed'}};}
 window.addEventListener('DOMContentLoaded',init);
 return {begin,phase,update,selection,end,report,acceleration,verified};
})();
