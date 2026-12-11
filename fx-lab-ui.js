'use strict';
const FXLabUI=(()=>{
 const L=FXLabCore,by=id=>document.getElementById(id);
 let config={version:1,enabled:true,effects:{}},solo=null,built=false,warming=false,lastLevels={},lastShow=0;
 const director=()=>typeof AdaptiveUI!=='undefined'&&AdaptiveUI.isEnabled();
 const busy=()=>exporting||timeline.importing||performanceIsRecording()||performanceReplay();
 const snapshot=()=>JSON.parse(JSON.stringify(config));
 function hasActive(raw=config){return !!raw?.enabled&&Object.values(raw.effects??{}).some(s=>s.on&&s.amount>0)}
 function inUse(){return hasActive()||!!solo}
 function assertAvailable(raw){if(hasActive(raw)&&(performanceIsRecording()||performanceReplay()))throw Error('Stop Performance REC / replay before enabling FX LAB')}
 function set(raw){assertAvailable(raw);config=raw??{version:1,enabled:true,effects:{}};solo=null;lastLevels={};rebuild();refresh()}
 function clear(){set(null)}
 function base(energy){return config.enabled?L.resolve(config.effects,energy):{}}
 function filter(levels){if(!config.enabled)return {};if(solo)return levels?.[solo]?{[solo]:levels[solo]}:{};return levels??{}}
 const current=id=>JSON.parse(JSON.stringify((director()?AdaptiveUI.manualLab(id):null)??config.effects[id]??L.defaults(id,false)));
 function note(s){by('labStatus').textContent=s}
 function commit(id,s){if(busy())return;const normalized=L.block({[id]:s})[id];if(director())AdaptiveUI.updateOverride('fxLab',id,normalized);else config.effects[id]=normalized;refresh();if(typeof enabled==='function')enabled()}
 function release(id){if(director())AdaptiveUI.updateOverride('fxLab',id,null);else delete config.effects[id];rebuild();refresh();enabled()}
 function label(parent,text,input){const row=make('label',{className:'labParam'},text);row.append(input);parent.append(row);return row}
 function select(values,value){const s=make('select');for(const v of values)s.append(make('option',{value:v},v));s.value=value;return s}
 function rebuild(){
  const root=by('labGroups');if(!root||!by('fxLabPanel').open)return;
  const old=new Map(Array.from(root.querySelectorAll('details[data-lab-group],details[data-lab-effect]'),e=>[e.dataset.labGroup??e.dataset.labEffect,e.open]));
  root.replaceChildren();
  for(const g of L.groups){
   const details=make('details',{className:'labGroup'});details.dataset.labGroup=g.id;details.open=!!old.get(g.id);
   const entries=L.entries.filter(e=>e.group===g.id);details.append(make('summary',{},g.label+' · '+entries.length));const list=make('div',{className:'labList'});
   for(const e of entries){
    const row=make('details',{className:'labEffect'});row.dataset.labEffect=e.id;row.open=!!old.get(e.id);
    const summary=make('summary',{},e.label+(e.temporal?' · temporal':'')),live=make('small',{className:'labLive'},'0%');summary.append(live);row.append(summary);
    const s=current(e.id),body=make('div',{className:'labParams'}),on=make('input',{type:'checkbox',checked:s.on}),amount=make('input',{type:'range',min:0,max:100,step:1,value:s.amount}),val=make('output',{},s.amount+'%'),mode=select(['constant','react','both'],s.mode),band=select(['sub','bass','mid','high','beat'],s.band);
    band.disabled=s.mode==='constant';label(body,'Enable',on);const l=label(body,'Amount',amount);l.append(val);label(body,'Mode',mode);label(body,'Band',band);
    const changed=()=>{commit(e.id,s);live.textContent='MAN · '+Math.round(s.amount)+'%'};
    on.onchange=()=>{s.on=on.checked;changed()};amount.oninput=()=>{s.amount=Number(amount.value);s.on=s.amount>0;on.checked=s.on;val.textContent=s.amount+'%';changed()};mode.onchange=()=>{s.mode=mode.value;band.disabled=s.mode==='constant';changed()};band.onchange=()=>{s.band=band.value;changed()};
    for(const p of e.params){
     const input=p.type==='choice'?select(p.choices,s.params[p.key]):make('input',{type:p.type==='color'?'color':'range',min:0,max:100,step:1,value:s.params[p.key]});
     const value=make('output',{},String(s.params[p.key]));const el=label(body,p.label,input);el.append(value);
     const update=()=>{s.params[p.key]=p.type==='number'?Number(input.value):input.value;value.textContent=input.value;changed()};
     input.oninput=update;input.onchange=update;
    }
    const actions=make('div',{className:'labActions'}),reset=make('button',{type:'button'},'Reset'),auto=make('button',{type:'button'},'Release / AUTO'),soloButton=make('button',{type:'button'},solo===e.id?'Unsolo':'Solo');
    reset.onclick=()=>{commit(e.id,L.defaults(e.id,false));rebuild()};
    auto.onclick=()=>release(e.id);
    soloButton.onclick=()=>{if(busy())return;solo=solo===e.id?null:e.id;if(solo&&!s.on&&!lastLevels[e.id]){s.on=true;commit(e.id,s)}rebuild();refresh();enabled()};
    actions.append(reset,auto,soloButton);body.append(actions);row.append(body);list.append(row);
   }
   details.append(list);root.append(details);
  }built=true;refresh();show(lastLevels,true);
 }
 function refresh(){
  if(!by('labMaster'))return;const locked=busy();
  by('labMaster').checked=config.enabled;by('labMaster').disabled=locked;
  for(const id of ['labResetAll','labCopy','labApply','labSaveBlock','labLoadBlock','labQuick','labQuickApply','labClearSolo'])by(id).disabled=locked;
  by('labWarm').disabled=locked||warming||!renderer;
  by('labClearSolo').disabled=locked||!solo;
  for(const row of by('labGroups').querySelectorAll('input,select,button')){if(row.tagName==='SELECT'&&row.options.length===5&&row.options[0]?.value==='sub'){const body=row.closest('.labParams'),mode=Array.from(body.querySelectorAll('select')).find(e=>e.options[0]?.value==='constant');row.disabled=locked||mode?.value==='constant'}else row.disabled=locked}
  by('labModeStatus').textContent=(config.enabled?'Enabled':'Bypassed')+' · '+(director()?'Manual layer over director':'Global FX')+(solo?' · SOLO '+L.registry[solo].label:'');
 }
 function show(levels,force=false){lastLevels=levels??{};if(!by('fxLabPanel')?.open||!built)return;const now=performance.now();if(!force&&now-lastShow<200)return;lastShow=now;
  for(const row of by('labGroups').querySelectorAll('[data-lab-effect]')){const id=row.dataset.labEffect,live=row.querySelector('.labLive'),amount=lastLevels[id]?.amount??0;live.textContent=(director()?(AdaptiveUI.manualLab(id)?'MAN ':'AUTO '):'')+Math.round(amount*100)+'%';live.classList.toggle('labActive',amount>.001)}
 }
 const quick=[
 ['Liquid Dream',['liquidDistortion','waterRipples','inkDiffusion']],['Melt Drop',['melting','shockwave','liquidMetal']],['Ink Storm',['inkDiffusion','organicMorphing','fluidVortex']],['Metal Flow',['liquidMetal','heatDistortion','waterRipples']],
 ['Dark Smoke',['volumetricSmoke','groundFog','embers']],['Fire Burst',['fire','embers','heatDistortion']],['Dust Ride',['dustStorm','cloudFlow','groundFog']],['Rain Window',['rainOnGlass','bokeh','anamorphicLensFlare']],
 ['Cinematic Flare',['anamorphicLensFlare','godRays','depthOfField']],['Dream Bokeh',['bokeh','doubleExposure','motionTrails']],['Prismatic Vision',['prismaticRefraction','lightPainting','chromaticWaves']],['God Ray Wash',['godRays','cloudFlow','bokeh']],
 ['Acid Trip',['acidColors','hypnoticSpiral','chromaticWaves']],['Spiral Gate',['hypnoticSpiral','infiniteTunnel','fractalZoom']],['Hologram Wash',['holographicSurface','chromaticWaves','prismaticRefraction']],['Mirror Collapse',['mirrorTunnel','fractalZoom','gravityDistortion']],
 ['Datamosh Crash',['datamosh','glitchTrails','digitalDissolve']],['Neon Circuit',['neonEdge','cyberGrid','electricDischarge']],['Electric Storm',['electricDischarge','plasmaField','neonEdge']],['Pixel Collapse',['pixelExplosion','digitalDissolve','datamosh']],
 ['Orbit Pulse',['cameraOrbit','depthPulse','parallax25d']],['Shock Bass',['shockwave','gravityDistortion','liquidDistortion']],['Vertigo Push',['dollyZoom','depthOfField','cameraOrbit']],['Time Echo Drift',['timeEcho','motionTrails','feedbackLoop']]
 ];
 function blockForExport(){const effects=director()?L.merge(config.effects,AdaptiveUI.labOverrides()):config.effects;return {version:1,enabled:config.enabled,effects}}
 function applyBlock(raw){if(busy())throw Error('Stop REC/replay/export/import first');const p=L.validate(raw);if(!p)throw Error('FX LAB block required');assertAvailable(p);
  if(director()){for(const id of L.ids)AdaptiveUI.updateOverride('fxLab',id,p.effects[id]??L.defaults(id,false));config.enabled=p.enabled}else config=p;solo=null;rebuild();enabled();readJSON();note('FX LAB block applied')}
 function resetAll(){if(busy()||!confirm('Reset every FX LAB effect?'))return;
  if(director()){for(const id of L.ids)AdaptiveUI.updateOverride('fxLab',id,L.defaults(id,false))}else config.effects={};
  solo=null;rebuild();enabled();readJSON();note('FX LAB reset; release overrides to resume director')}
 function mcpLibrary(){
  const raw=localStorage.getItem('BeatRender.fxLab.block.v1');
  return {quickPresets:quick.map(([name,ids])=>({name,ids:[...ids]})),savedBlock:raw?L.validate(JSON.parse(raw)):null};
 }
 function mcpAction(args){
  if(busy()||warming)throw Error('FX LAB busy');
  const action=args.action,key='BeatRender.fxLab.block.v1';
  if(action==='save_block'){
   if(localStorage.getItem(key)!==null&&args.confirmed!==true)throw Error('Explicit confirmation required to overwrite saved block');
   localStorage.setItem(key,JSON.stringify(blockForExport()));
  }else{
   if(args.confirmed!==true)throw Error('Explicit user confirmation required');
   if(action==='apply_quick'){
    const p=quick.find(([name])=>name===args.name);if(!p)throw Error('Unknown FX LAB quick preset');
    applyBlock({version:1,enabled:true,effects:Object.fromEntries(p[1].map((id,i)=>[id,{...L.defaults(id,true),amount:[55,36,23][i]}]))});
    by('labQuick').value=String(quick.indexOf(p));
   }else if(action==='load_block'){
    const raw=localStorage.getItem(key);if(!raw)throw Error('No saved FX LAB block');applyBlock(JSON.parse(raw));
   }else if(action==='reset_all'){
    if(director()){for(const id of L.ids)AdaptiveUI.updateOverride('fxLab',id,L.defaults(id,false))}else config.effects={};
    solo=null;rebuild();refresh();enabled();readJSON();
   }else if(action==='release'){
    if(!L.ids.includes(args.effectId))throw Error('Unknown FX LAB shader');release(args.effectId);
    if(solo===args.effectId){solo=null;rebuild();refresh();enabled()}
   }else throw Error('Unknown FX LAB action');
  }
  note('MCP FX LAB '+action);return {action,fxLab:snapshot(),solo,library:mcpLibrary()};
 }
 function mcpSolo(id){
  if(busy()||warming)throw Error('FX LAB busy');
  if(id!==null&&!L.ids.includes(id))throw Error('Unknown FX LAB shader');
  if(id!==null&&!config.enabled)throw Error('Enable FX LAB master before Solo');
  if(id!==null){const s=current(id);if(!s.on&&!lastLevels[id]){s.on=true;commit(id,s)}}
  solo=id;rebuild();refresh();enabled();readJSON();
 }
 async function warmup(progress=()=>{},canceled=()=>false){
  if(warming||busy()||!renderer)throw Error('FX LAB warm-up unavailable');
  warming=true;refresh();let compiled=0;
  try{
   for(const id of L.ids){
    if(canceled())return {status:'canceled',compiled,total:L.ids.length};
    if(busy())throw Error('Warm-up interrupted by editor state');
    renderer.prepareLab([id]);compiled++;note('Compiled '+compiled+' / '+L.ids.length);progress({phase:'shader_compile',compiled,total:L.ids.length,shader:id});
    await new Promise(r=>setTimeout(r,0));
   }
   note(compiled+' / '+L.ids.length+' shaders compiled on this GPU');return {status:'done',compiled,total:L.ids.length};
  }finally{warming=false;refresh()}
 }
 function init(){
  by('fxLabPanel').addEventListener('toggle',()=>{if(by('fxLabPanel').open)rebuild()});
  by('labMaster').onchange=()=>{if(busy())return;config.enabled=by('labMaster').checked;solo=null;refresh();enabled();readJSON()};
  by('labResetAll').onclick=resetAll;
  by('labClearSolo').onclick=()=>{solo=null;rebuild();refresh();enabled()};
  by('labCopy').onclick=async()=>{try{const s=JSON.stringify(blockForExport(),null,2);by('labJSON').value=s;await copyPresetText(s);note('FX LAB block copied')}catch(e){note(e.message)}};
  by('labApply').onclick=()=>{try{applyBlock(JSON.parse(by('labJSON').value))}catch(e){note(e.message)}};
  by('labSaveBlock').onclick=()=>{try{localStorage.setItem('BeatRender.fxLab.block.v1',JSON.stringify(blockForExport()));note('FX LAB block saved locally')}catch(e){note(e.message)}};
  by('labLoadBlock').onclick=()=>{try{const s=localStorage.getItem('BeatRender.fxLab.block.v1');if(!s)throw Error('No saved FX LAB block');applyBlock(JSON.parse(s))}catch(e){note(e.message)}};
  for(let i=0;i<quick.length;i++)by('labQuick').append(make('option',{value:String(i)},quick[i][0]));
  by('labQuickApply').onclick=()=>{try{const [name,ids]=quick[Number(by('labQuick').value)];applyBlock({version:1,enabled:true,effects:Object.fromEntries(ids.map((id,i)=>[id,{...L.defaults(id,true),amount:[55,36,23][i]}]))});note(name+' applied')}catch(e){note(e.message)}};
  by('labWarm').onclick=async()=>{if(warming||busy()||!renderer)return;try{await warmup()}catch(e){note(e.message)}};
  refresh();
 }
 window.addEventListener('DOMContentLoaded',init);
 return {snapshot,set,clear,base,filter,inUse,assertAvailable,rebuild,refresh,show,soloActive:()=>!!solo,soloId:()=>solo,mcpSolo,mcpWarmup:warmup,mcpLibrary,mcpAction};
})();
