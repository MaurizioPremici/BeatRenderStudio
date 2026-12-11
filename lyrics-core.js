'use strict';
// A single editable lyrics/title lane, in source-audio seconds. No rendering,
// network, filesystem, hidden interpolation or model calls in this module.
const LyricsCore=(()=>{
 const VERSION=1,MAX_TIME=86400,MAX_CUES=2000,MIN=.04,MAX_WORDS=60;
 const copy=v=>JSON.parse(JSON.stringify(v)),own=(o,k)=>Object.hasOwn(o,k);
 const fail=m=>{throw Error('Lyrics: '+m)},obj=(v,keys,label)=>{if(!v||typeof v!=='object'||Array.isArray(v)||Object.keys(v).some(k=>!keys.includes(k)))fail('invalid '+label);return v};
 const num=(v,a,b,k)=>{if(typeof v!=='number'||!Number.isFinite(v)||v<a-1e-8||v>b+1e-8)fail('invalid '+k);return v};
 const bool=(v,k)=>{if(typeof v!=='boolean')fail('invalid '+k);return v};
 const choice=(v,a,k)=>{if(!a.includes(v))fail('unknown '+k);return v};
 const str=(v,max,k)=>{if(typeof v!=='string'||!v.trim()||v.length>max||/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(v))fail('invalid '+k);return v.trim()};
 const color=(v,k)=>{if(typeof v!=='string'||!/^#[0-9a-f]{6}$/i.test(v))fail('invalid '+k);return v.toUpperCase()};
 const fonts={
  modern:'"Helvetica Neue",Arial,sans-serif',impact:'Impact,"Arial Black",sans-serif',condensed:'"Avenir Next Condensed","Arial Narrow",sans-serif',
  geometric:'"Avenir Next",Arial,sans-serif',editorial:'Georgia,"Times New Roman",serif',classic:'Baskerville,Georgia,serif',
  mono:'Menlo,Monaco,monospace',typewriter:'"American Typewriter",Courier,monospace',script:'"Snell Roundhand",cursive',
  rounded:'"Arial Rounded MT Bold","Avenir Next",sans-serif',industrial:'"DIN Alternate","Avenir Next Condensed",sans-serif',
  elegant:'Didot,Georgia,serif',system:'system-ui,sans-serif'
 };
 const animations=['none','fade','slide_up','slide_down','pop','bounce','pulse','glitch','typewriter','karaoke','word_pop'];
 const timing=['estimated','asr','imported','manual'];
 const defaults={font:'modern',weight:700,size:7.5,x:50,y:82,maxWidth:88,align:'center',letterSpacing:0,lineHeight:1.16,case:'original',fill:'#FFFFFF',activeFill:'#FCE04B',stroke:'#101014',strokeWidth:5,shadow:'#000000',shadowBlur:8,shadowOffset:4,background:'#101014',backgroundOpacity:0,opacity:100,animation:'karaoke',intensity:70,enter:.15,exit:.12};
 const numeric={size:[2,30],x:[0,100],y:[0,100],maxWidth:[20,98],letterSpacing:[-5,25],lineHeight:[.9,1.8],strokeWidth:[0,20],shadowBlur:[0,30],shadowOffset:[0,20],backgroundOpacity:[0,100],opacity:[0,100],intensity:[0,100],enter:[0,2],exit:[0,2]};
 const styleKeys=Object.keys(defaults);
 function stylePatch(raw,base={}){
  obj(raw,styleKeys,'style');const out={...base};
  for(const [k,v] of Object.entries(raw)){
   if(own(numeric,k))out[k]=num(v,...numeric[k],k);
   else if(k==='font')out[k]=choice(v,Object.keys(fonts),k);
   else if(k==='weight')out[k]=choice(v,[400,500,600,700,800,900],k);
   else if(k==='align')out[k]=choice(v,['left','center','right'],k);
   else if(k==='case')out[k]=choice(v,['original','upper','lower'],k);
   else if(k==='animation')out[k]=choice(v,animations,k);
   else out[k]=color(v,k);
  }return out
 }
 const presets={
  'Clean captions':{font:'modern',size:6.5,strokeWidth:4,animation:'fade',activeFill:'#FFFFFF',backgroundOpacity:25},
  'Karaoke gold':{animation:'karaoke',font:'geometric',weight:800,size:8,activeFill:'#FFD84D'},
  'Phonk impact':{font:'impact',weight:900,size:12,case:'upper',activeFill:'#F7F9FF',fill:'#E3E4EB',strokeWidth:5,animation:'glitch',intensity:65,y:52},
  'Rap punch':{font:'condensed',weight:900,size:13,case:'upper',activeFill:'#FFFFFF',strokeWidth:4,animation:'word_pop',y:55},
  'Neon rave':{font:'industrial',weight:700,size:10,fill:'#E9FFFC',activeFill:'#3DFFF0',shadow:'#00D9FF',shadowBlur:27,stroke:'#062037',animation:'pulse',y:65},
  'Cinema':{font:'editorial',weight:400,size:6.5,fill:'#FFF6DF',activeFill:'#FFF6DF',strokeWidth:0,shadowBlur:15,animation:'fade',y:80},
  'Luxury editorial':{font:'elegant',weight:400,size:10,letterSpacing:6,fill:'#F4D6A4',activeFill:'#FFFFFF',strokeWidth:0,animation:'slide_up',y:68},
  'Terminal type':{font:'mono',weight:600,size:6,fill:'#9FFFB2',activeFill:'#E7FFEB',animation:'typewriter',backgroundOpacity:65,align:'left',x:10,y:83},
  'Pop bounce':{font:'rounded',weight:700,size:9,fill:'#FFFFFF',activeFill:'#FF71D9',stroke:'#31163F',strokeWidth:7,animation:'bounce'},
  'Minimal lower third':{font:'geometric',weight:500,size:5.5,align:'left',x:7,y:88,strokeWidth:0,backgroundOpacity:70,animation:'slide_up'},
  'Dream script':{font:'script',weight:400,size:12,fill:'#FFF3FF',activeFill:'#FFB7F9',shadow:'#9955FF',shadowBlur:20,strokeWidth:0,animation:'fade'},
  'Bold poster':{font:'impact',weight:900,size:18,y:50,case:'upper',animation:'pop',strokeWidth:3}
 };
 function preset(name){if(!own(presets,name))fail('unknown style preset');return stylePatch(presets[name],defaults)}
 const empty=()=>({version:VERSION,enabled:false,language:'und',style:{...defaults},cues:[]});
 const round=x=>Math.round(x*1e6)/1e6;
 const cueText=c=>c.words.map(w=>w.text).join(' ');
 function wordsFromText(text,start,end,kind='estimated'){
  const parts=str(text,500,'text').split(/\s+/u);if(parts.length>MAX_WORDS)fail('too many words in one block');
  const weights=parts.map(p=>Math.max(1,Array.from(p).length)),sum=weights.reduce((a,b)=>a+b,0);let t=start;
  return parts.map((p,i)=>{const a=t;t=i===parts.length-1?end:t+(end-start)*weights[i]/sum;return {text:p,start:a,end:t,timing:kind}})
 }
 function word(w,c,previous){
  obj(w,['text','start','end','timing'],'word');
  const start=num(w.start,previous,c.end,'word start'),end=num(w.end,start,c.end,'word end');
  return {text:str(w.text,160,'word text'),start,end,timing:choice(w.timing,timing,'timing source')}
 }
 function cue(raw,limit){
  obj(raw,['id','start','end','words','style','verified'],'text block');
  const start=num(raw.start,0,limit,'block start'),end=num(raw.end,start+MIN,limit,'block end'),id=str(raw.id,100,'block ID');
  if(!/^[a-zA-Z0-9_-]+$/.test(id)||!Array.isArray(raw.words)||!raw.words.length||raw.words.length>MAX_WORDS)fail('invalid block words/ID');
  const c={id,start,end,words:[],style:stylePatch(raw.style??{}),verified:bool(raw.verified??false,'verified')};let last=start;
  for(const w of raw.words){const v=word(w,c,last);c.words.push(v);last=v.end}
  if(cueText(c).length>500)fail('text block exceeds 500 characters');
  return c
 }
 function validate(raw,limit=MAX_TIME){
  num(limit,0,MAX_TIME,'duration');obj(raw,['version','enabled','language','style','cues'],'document');if(raw.version!==VERSION)fail('unsupported schema');
  if(!Array.isArray(raw.cues)||raw.cues.length>MAX_CUES)fail('too many text blocks');
  const language=raw.language??'und';if(typeof language!=='string'||!/^[a-z]{2,3}(?:-[a-zA-Z]{2,8})?$/.test(language))fail('invalid language');
  const cues=raw.cues.map(c=>cue(c,limit)).sort((a,b)=>a.start-b.start||a.end-b.end),ids=new Set();let end=0;
  for(const c of cues){if(ids.has(c.id)||c.start<end-1e-7)fail('overlapping or duplicate text blocks');ids.add(c.id);end=c.end}
  return {version:VERSION,enabled:bool(raw.enabled,'enabled'),language,style:stylePatch(raw.style??{},defaults),cues}
 }
 function retime(c,start,end){
  const k=(end-start)/(c.end-c.start);
  return {...c,start,end,verified:false,words:c.words.map(w=>({...w,start:Math.min(end,Math.max(start,start+(w.start-c.start)*k)),end:Math.min(end,Math.max(start,start+(w.end-c.start)*k)),timing:Math.abs(k-1)<1e-8?w.timing:'estimated'}))}
 }
 function trim(c,start,end){
  if(start>=c.end||end<=c.start||end-start<MIN)fail('invalid trim');
  const words=c.words.filter(w=>w.end>start+1e-9&&w.start<end-1e-9).map(w=>({...w,start:Math.max(start,w.start),end:Math.min(end,w.end)}));
  if(!words.length)fail('trim would remove every word');
  return {...c,start,end,words,verified:false}
 }
 function edit(doc,operations,limit,id){
  const d=copy(doc);if(!Array.isArray(operations)||!operations.length||operations.length>150||typeof id!=='function')fail('invalid edit batch');
  const find=v=>{const c=d.cues.find(c=>c.id===v);if(!c)fail('unknown block '+v);return c};
  const replace=(old,next)=>{d.cues[d.cues.indexOf(old)]=next};
  for(const op of operations){
   if(!op||typeof op.type!=='string')fail('invalid operation');
   switch(op.type){
    case 'add':{obj(op,['type','start','end','text','style'],'add');const start=num(op.start,0,limit,'start'),end=num(op.end,start+MIN,limit,'end');d.cues.push({id:id(),start,end,words:wordsFromText(op.text,start,end),style:stylePatch(op.style??{}),verified:false});d.enabled=true;break}
    case 'delete':{obj(op,['type','id'],'delete');const c=find(op.id);d.cues.splice(d.cues.indexOf(c),1);break}
    case 'text':{obj(op,['type','id','text'],'text');const c=find(op.id),parts=str(op.text,500,'text').split(/\s+/u);c.words=parts.length===c.words.length?c.words.map((w,i)=>({...w,text:parts[i]})):wordsFromText(op.text,c.start,c.end);c.verified=false;break}
    case 'move':{obj(op,['type','id','start'],'move');const c=find(op.id),start=num(op.start,0,limit,'start');replace(c,retime(c,start,start+c.end-c.start));break}
    case 'retime':{obj(op,['type','id','start','end'],'retime');const c=find(op.id),start=num(op.start,0,limit,'start'),end=num(op.end,start+MIN,limit,'end');replace(c,retime(c,start,end));break}
    case 'trim':{obj(op,['type','id','start','end'],'trim');const c=find(op.id);replace(c,trim(c,num(op.start,0,limit,'start'),num(op.end,0,limit,'end')));break}
    case 'word':{obj(op,['type','id','index','text','start','end'],'word edit');const c=find(op.id),i=op.index;if(!Number.isInteger(i)||i<0||i>=c.words.length)fail('unknown word');const w=c.words[i];for(const k of ['text','start','end'])if(own(op,k))w[k]=op[k];if(own(op,'start')||own(op,'end'))w.timing='manual';c.verified=false;break}
    case 'split':{obj(op,['type','id','time'],'split');const c=find(op.id),t=num(op.time,c.start+MIN,c.end-MIN,'split time'),left=c.words.filter(w=>(w.start+w.end)/2<t),right=c.words.filter(w=>(w.start+w.end)/2>=t);if(!left.length||!right.length)fail('split between words');replace(c,{...c,end:t,verified:false,words:left.map(w=>({...w,start:Math.min(w.start,t),end:Math.min(w.end,t)}))});d.cues.push({...c,id:id(),start:t,verified:false,words:right.map(w=>({...w,start:Math.max(w.start,t),end:Math.max(w.end,t)}))});break}
    case 'merge':{obj(op,['type','id','nextId'],'merge');const a=find(op.id),b=find(op.nextId),ordered=d.cues.slice().sort((x,y)=>x.start-y.start);if(ordered[ordered.indexOf(a)+1]!==b)fail('merge adjacent blocks only');replace(a,{...a,end:b.end,words:[...a.words,...b.words],verified:false});d.cues.splice(d.cues.indexOf(b),1);break}
    case 'duplicate':{obj(op,['type','id','start'],'duplicate');const c=find(op.id),start=num(op.start,0,limit,'start');d.cues.push({...retime(c,start,start+c.end-c.start),id:id(),verified:false});break}
    case 'shift_all':{obj(op,['type','delta'],'shift');const delta=num(op.delta,-limit,limit,'offset');d.cues=d.cues.map(c=>retime(c,c.start+delta,c.end+delta));break}
    case 'style':{obj(op,['type','id','style','reset'],'style');const c=op.id?find(op.id):d;if(op.reset!==undefined)bool(op.reset,'reset');c.style=stylePatch(op.style??{},op.reset?(op.id?{}:defaults):c.style);break}
    case 'preset':{obj(op,['type','id','name'],'preset');(op.id?find(op.id):d).style=preset(op.name);break}
    case 'enable':obj(op,['type','enabled'],'enable');d.enabled=bool(op.enabled,'enabled');break;
    case 'verify':{obj(op,['type','id','verified'],'verify');find(op.id).verified=bool(op.verified,'verified');break}
    default:fail('unknown edit '+op.type)
   }
  }return validate(d,limit)
 }
 // Binary search; captions are half-open intervals on the unmodified song clock.
 function at(d,t){if(!d.enabled||!Number.isFinite(t))return null;let lo=0,hi=d.cues.length;while(lo<hi){const m=(lo+hi)>>1;if(d.cues[m].start<=t)lo=m+1;else hi=m}const c=d.cues[lo-1];return c&&t<c.end?c:null}
 const clamp=(v,a=0,b=1)=>Math.min(b,Math.max(a,v));
 function frame(d,t,energy={}){
  const c=at(d,t);if(!c)return null;
  const s={...d.style,...c.style},elapsed=t-c.start,left=c.end-t;
  let active=-1,spoken=-1;for(let i=0;i<c.words.length;i++){const w=c.words[i];if(t>=w.start)spoken=i;if(t>=w.start&&t<w.end)active=i}
  const a=s.animation,p=s.intensity/100,enter=s.enter?clamp(elapsed/s.enter):1,exit=s.exit?clamp(left/s.exit):1,ease=x=>1-Math.pow(1-x,3);
  const local=spoken>=0?Math.max(0,t-c.words[spoken].start):elapsed,beat=clamp(Number(energy.beat)||0);
  let alpha=s.opacity/100,scale=1,dx=0,dy=0,angle=0;
  if(a!=='none'&&a!=='karaoke'&&a!=='typewriter')alpha*=Math.min(enter,exit);
  if(a==='fade')alpha=s.opacity/100*Math.min(enter,exit);
  if(a==='slide_up'||a==='slide_down')dy=(a==='slide_up'?1:-1)*.09*p*(1-ease(enter));
  if(a==='pop')scale=1+.22*p*Math.exp(-elapsed*9)*Math.cos(elapsed*18);
  if(a==='word_pop')scale=1+.19*p*Math.exp(-local*11);
  if(a==='bounce')dy=-.045*p*Math.abs(Math.sin(elapsed*12))*Math.exp(-elapsed*2.7);
  if(a==='pulse')scale=1+.09*p*beat;
  if(a==='glitch'){const tick=Math.floor(t*24),h=Math.sin((tick+1)*127.1)*43758.5453,r=h-Math.floor(h);dx=(r-.5)*.032*p*Math.max(beat,Math.exp(-local*13));angle=(r-.5)*.04*p*beat}
  return {id:c.id,words:c.words.map(w=>w.text),style:s,active,spoken,reveal:a==='typewriter'?Math.max(0,spoken+1):c.words.length,alpha,scale,dx,dy,angle}
 }
 function clock(v){const m=/^(\d{1,2}):(\d{2}):(\d{2})[,.](\d{3})$/.exec(v.trim());if(!m||+m[2]>59||+m[3]>59)fail('invalid subtitle timestamp');return +m[1]*3600+ +m[2]*60+ +m[3]+ +m[4]/1000}
 function stamp(t){let n=Math.round(t*1000),ms=n%1000;n=Math.floor(n/1000);return [Math.floor(n/3600),Math.floor(n/60)%60,n%60].map(v=>String(v).padStart(2,'0')).join(':')+','+String(ms).padStart(3,'0')}
 function fromRows(rows,limit,id,language='und'){
  const d=empty();d.language=language;d.enabled=true;d.cues=rows.map(r=>({id:id(),start:r.start,end:r.end,words:r.words??wordsFromText(r.text,r.start,r.end),style:{},verified:false}));return validate(d,limit)
 }
 function parseSRT(text,limit,id){
  if(typeof text!=='string'||text.length>2e6)fail('subtitle file too large');const rows=[];
  for(const block of text.replace(/^\uFEFF/,'').replace(/\r/g,'').trim().split(/\n\s*\n/)){
   if(!block.trim())continue;const lines=block.split('\n');if(/^\d+$/.test(lines[0].trim()))lines.shift();const match=/^(\S+)\s*-->\s*(\S+)(?:\s+.*)?$/.exec(lines.shift()??'');if(!match)fail('invalid SRT block');
   rows.push({start:clock(match[1]),end:clock(match[2]),text:lines.join(' ').replace(/<\/?(?:i|b|u)>/gi,'').trim()})
  }return fromRows(rows,limit,id)
 }
 function parseLRC(text,limit,id){
  if(typeof text!=='string'||text.length>2e6)fail('LRC file too large');let rows=[],offset=0;
  for(const line of text.replace(/\r/g,'').split('\n')){
   const o=/^\[offset:([+-]?\d+)\]/i.exec(line);if(o){offset=Number(o[1])/1000;continue}
   const tags=[...line.matchAll(/\[(\d{1,4}):(\d{2})(?:[.:](\d{1,3}))?\]/g)],s=line.replace(/\[[^\]]*\]/g,'').trim();
   for(const m of tags){if(+m[2]>=60)fail('invalid LRC seconds');rows.push({start:+m[1]*60+ +m[2]+Number('0.'+(m[3]||'0')),text:s})}
  }
  rows=rows.map(r=>({...r,start:round(r.start+offset)})).sort((a,b)=>a.start-b.start);
  const result=[];for(let i=0;i<rows.length;i++){const r=rows[i];if(!r.text||r.start<0||r.start>=limit)continue;const end=Math.min(limit,rows[i+1]?.start??r.start+3);if(end-r.start>=MIN)result.push({...r,end})}return fromRows(result,limit,id)
 }
 // Whisper.cpp JSON full tokens carry millisecond offsets. A token is not
 // necessarily a word. Only use them if text and monotonic intervals agree;
 // otherwise mark the duration-weighted timing as estimated.
 function whisperWords(seg,start,end,offset){
  const text=String(seg.text??'').trim(),estimated=()=>wordsFromText(text,start,end);
  if(!Array.isArray(seg.tokens)||!seg.tokens.length)return estimated();
  let joined='',ranges=[];
  for(const tok of seg.tokens){
   const s=typeof tok.text==='string'?tok.text:'';if(!s||/^\[_.*_\]$/.test(s)||/^<\|.*\|>$/.test(s))continue;
   const a=tok.offsets?.from,b=tok.offsets?.to,lo=joined.length;joined+=s;
   ranges.push({lo,hi:joined.length,a:Number.isFinite(a)?a/1000+offset:null,b:Number.isFinite(b)?b/1000+offset:null})
  }
  if(joined.trim().replace(/\s+/g,' ')!==text.replace(/\s+/g,' '))return estimated();
  const out=[];let last=start;
  for(const m of joined.matchAll(/\S+/gu)){
   const r=ranges.filter(r=>r.lo<m.index+m[0].length&&r.hi>m.index);
   if(!r.length||r.some(x=>x.a===null||x.b===null||x.b<x.a))return estimated();
   const a=clamp(Math.min(...r.map(x=>x.a)),start,end),b=clamp(Math.max(...r.map(x=>x.b)),start,end);
   if(a<last-1e-6||b-a<.005)return estimated();
   out.push({text:m[0],start:a,end:b,timing:'asr'});last=b
  }return out.length?out:estimated()
 }
 function fromWhisper(raw,{offset=0,limit=MAX_TIME,id,maxWords=7}={}){
  if(!Array.isArray(raw?.transcription)||raw.transcription.length>12000||typeof id!=='function'||!Number.isInteger(maxWords)||maxWords<1||maxWords>20)fail('invalid Whisper JSON');
  const language=/^[a-z]{2,3}$/.test(raw.result?.language??'')?raw.result.language:'und';
  const segs=raw.transcription.map(s=>({s,start:s.offsets?.from/1000+offset,end:s.offsets?.to/1000+offset})).filter(x=>Number.isFinite(x.start)&&Number.isFinite(x.end)&&x.end>x.start).sort((a,b)=>a.start-b.start);
  const rows=[];let skipped=raw.transcription.length-segs.length,estimated=0,asr=0;
  for(let i=0;i<segs.length;i++){
   const {s}=segs[i],start=Math.max(0,segs[i].start),end=Math.min(limit,segs[i].end,segs[i+1]?.start??limit);
   const text=String(s.text??'').trim();if(!text||end-start<MIN||/^[\[(][^\])]{1,80}[\])]$/.test(text)){skipped++;continue}
   // Whisper may return long segments; split into bounded editing blocks.
   let words;try{words=whisperWords(s,start,end,offset)}catch{
    const parts=text.split(/\s+/u),step=(end-start)/parts.length;
    words=parts.map((p,j)=>({text:p,start:Math.min(end,start+j*step),end:j===parts.length-1?end:Math.min(end,start+(j+1)*step),timing:'estimated'}))
   }
   for(let j=0;j<words.length;j+=maxWords){
    const block=words.slice(j,j+maxWords),a=Math.max(start,block[0].start),b=Math.min(end,block.at(-1).end);
    if(b-a<MIN){skipped++;continue}
    const adjusted=block.map(w=>({...w,start:Math.max(a,w.start),end:Math.min(b,w.end)}));if(adjusted.some(w=>w.text.length>160)||adjusted.map(w=>w.text).join(' ').length>500){skipped++;continue}
    for(const w of adjusted){if(w.timing==='asr')asr++;else estimated++}
    rows.push({start:a,end:b,words:adjusted})
   }
  }
  return {document:fromRows(rows,limit,id,language),stats:{asrWords:asr,estimatedWords:estimated,skipped,reviewRequired:true}}
 }
 function toSRT(d){return d.cues.map((c,i)=>(i+1)+'\n'+stamp(c.start)+' --> '+stamp(c.end)+'\n'+cueText(c)).join('\n\n')+(d.cues.length?'\n':'')}
 function schema(){return {version:VERSION,fonts,animations,timingSources:timing,defaultStyle:{...defaults},ranges:numeric,presets:Object.keys(presets),maxCues:MAX_CUES,operations:['add','delete','text','move','retime','trim','word','split','merge','duplicate','shift_all','style','preset','enable','verify'],note:'ASR timestamps are estimates; verified means an operator explicitly reviewed that block.'}}
 return {VERSION,MAX_TIME,MAX_CUES,MIN,fonts,animations,defaults,preset,stylePatch,empty,validate,edit,at,frame,cueText,wordsFromText,parseSRT,parseLRC,fromWhisper,toSRT,schema}
})();
if(typeof module!=='undefined')module.exports=LyricsCore;
