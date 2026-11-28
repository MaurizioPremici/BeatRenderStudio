'use strict';
let curveChannel='rgb',curveSelected=-1,curveUI=null,curveBypass=false;
const CURVE_TINT={rgb:'#eceff4',red:'#f27676',green:'#82c99a',blue:'#75a9ff'};
function syncCurves(){if(renderer)renderer.setCurves(curveValues,curveBypass);if(curveUI)curveUI.paint()}
function buildColorPanel(root){
 const wrapper=make('div',{className:'curvesPanel'}),head=make('div',{className:'curveHeader'}),channels=make('div',{className:'curveChannels'});
 head.append(make('b',{},'Curves'));
 const compare=make('button',{type:'button',title:'Temporarily bypass all color grading'},'Before');compare.setAttribute('aria-pressed',String(curveBypass));compare.onclick=()=>{curveBypass=!curveBypass;compare.textContent=curveBypass?'After':'Before';compare.setAttribute('aria-pressed',String(curveBypass));syncCurves()};head.append(compare);wrapper.append(head,channels);
 const graph=make('canvas',{className:'curveCanvas',width:512,height:512,tabIndex:0});graph.setAttribute('aria-label','Color curve. Click to add, drag to move, right-click to remove an interior point.');wrapper.append(graph);
 const readout=make('div',{className:'curveReadout'}),inBox=make('input',{type:'number',min:0,max:255,step:1}),outBox=make('input',{type:'number',min:0,max:255,step:1});
 for(const [label,box] of [['Input',inBox],['Output',outBox]]){const l=make('label',{},label);l.append(box);readout.append(l)}
 const del=make('button',{type:'button',title:'Remove selected interior point'},'×');readout.append(del);wrapper.append(readout);
 const actions=make('div',{className:'curveActions'}),reset=make('button',{type:'button'},'Reset channel'),all=make('button',{type:'button'},'Reset all');actions.append(reset,all);wrapper.append(actions);
 const points=()=>curveValues[curveChannel];const color=()=>CURVE_TINT[curveChannel];
 const buttons={};for(const [k,label] of [['rgb','RGB'],['red','R'],['green','G'],['blue','B']]){const btn=make('button',{type:'button'},label);btn.setAttribute('aria-label',k==='rgb'?'Master RGB curve':k+' curve');btn.onclick=()=>{curveChannel=k;curveSelected=-1;paint()};buttons[k]=btn;channels.append(btn)}
 function paint(){
  const c=graph.getContext('2d'),w=graph.width,h=graph.height,pad=20,size=w-2*pad;const X=x=>pad+x/255*size,Y=y=>h-pad-y/255*size;
  c.fillStyle='#181818';c.fillRect(0,0,w,h);c.lineWidth=1.5;c.strokeStyle='#393939';for(let i=0;i<=4;i++){const a=i*size/4;c.beginPath();c.moveTo(pad+a,pad);c.lineTo(pad+a,h-pad);c.moveTo(pad,pad+a);c.lineTo(w-pad,pad+a);c.stroke()}
  const hist=renderer?.histogram?.[curveChannel];if(hist){const peak=Math.max(1,...hist);c.beginPath();c.moveTo(X(0),Y(0));for(let i=0;i<256;i++)c.lineTo(X(i),Y(255*Math.sqrt(hist[i]/peak)*.85));c.lineTo(X(255),Y(0));c.closePath();c.fillStyle='#77777755';c.fill()}
  c.beginPath();c.moveTo(X(0),Y(0));c.lineTo(X(255),Y(255));c.strokeStyle='#686868';c.setLineDash([6,6]);c.stroke();c.setLineDash([]);
  const sample=curveSample(points());c.beginPath();for(let x=0;x<256;x++){if(x)c.lineTo(X(x),Y(sample[x]));else c.moveTo(X(x),Y(sample[x]))}c.strokeStyle=color();c.lineWidth=3;c.stroke();
  for(const [i,p] of points().entries()){c.beginPath();c.arc(X(p[0]),Y(p[1]),i===curveSelected?9:7,0,Math.PI*2);c.fillStyle=i===curveSelected?color():'#1e1e1e';c.fill();c.strokeStyle=color();c.lineWidth=2;c.stroke()}
  for(const k of CURVE_CHANNELS)buttons[k].setAttribute('aria-pressed',String(k===curveChannel));const p=points()[curveSelected];if(document.activeElement!==inBox)inBox.value=p?String(p[0]):'';if(document.activeElement!==outBox)outBox.value=p?String(p[1]):'';inBox.disabled=!p||curveSelected===0||curveSelected===points().length-1||exporting;outBox.disabled=!p||exporting;del.disabled=!p||curveSelected===0||curveSelected===points().length-1||exporting;
 }
 function coords(e){const r=graph.getBoundingClientRect(),pad=20,size=graph.width-40;return [Math.max(0,Math.min(255,((e.clientX-r.left)*graph.width/r.width-pad)/size*255)),Math.max(0,Math.min(255,(graph.height-pad-(e.clientY-r.top)*graph.height/r.height)/size*255))]}
 function nearest(x,y){const r=graph.getBoundingClientRect(),tol=10*255/Math.max(1,r.width*.92);let best=tol,index=-1;points().forEach((p,i)=>{const d=Math.hypot(x-p[0],y-p[1]);if(d<=best){best=d;index=i}});return index}
 let dragging=null;graph.onpointerdown=e=>{if(exporting||e.button!==0)return;e.preventDefault();graph.focus({preventScroll:true});const [x,y]=coords(e);curveSelected=nearest(x,y);if(curveSelected<0)curveSelected=curveAdd(points(),x,y);if(curveSelected<0)return;dragging=e.pointerId;graph.setPointerCapture(e.pointerId);syncCurves()};graph.onpointermove=e=>{if(exporting||dragging!==e.pointerId)return;curveMove(points(),curveSelected,...coords(e));syncCurves()};graph.onpointerup=graph.onpointercancel=graph.onlostpointercapture=()=>{dragging=null};
 graph.oncontextmenu=e=>{e.preventDefault();if(exporting)return;const i=nearest(...coords(e));if(curveDelete(points(),i)){curveSelected=-1;syncCurves()}};
 graph.onkeydown=e=>{if(exporting||curveSelected<0)return;const p=points()[curveSelected],step=e.shiftKey?10:1;if(['Delete','Backspace'].includes(e.key)){e.preventDefault();if(curveDelete(points(),curveSelected)){curveSelected=-1;syncCurves()}}else if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key)){e.preventDefault();curveMove(points(),curveSelected,p[0]+(e.key==='ArrowRight'?step:e.key==='ArrowLeft'?-step:0),p[1]+(e.key==='ArrowUp'?step:e.key==='ArrowDown'?-step:0));syncCurves()}};
 const updatePoint=()=>{const p=points()[curveSelected];if(!p||exporting)return;curveMove(points(),curveSelected,inBox.value===''?p[0]:Number(inBox.value),outBox.value===''?p[1]:Number(outBox.value));syncCurves()};inBox.onchange=outBox.onchange=updatePoint;del.onclick=()=>{if(curveDelete(points(),curveSelected)){curveSelected=-1;syncCurves()}};reset.onclick=()=>{curveValues[curveChannel]=curveIdentity()[curveChannel];curveSelected=-1;syncCurves()};all.onclick=()=>{Object.assign(curveValues,curveIdentity());curveSelected=-1;syncCurves()};
 curveUI={paint};root.append(wrapper);paint();
 // Keep v1 color fields exactly compatible. The former large sliders are now compact numeric fields.
 const compact=make('div',{className:'compactColors'});function field(parent,k){const [,name,min,max]=COLORS.find(v=>v[0]===k),l=make('label',{},name),input=make('input',{type:'number',min,max,step:1,value:colorValues[k]});input.onchange=()=>{colorValues[k]=Math.max(min,Math.min(max,Math.round(Number.isFinite(input.valueAsNumber)?input.valueAsNumber:colorValues[k])));input.value=String(colorValues[k])};l.append(input);parent.append(l)}
 for(const k of ['hue','saturation','temperature'])field(compact,k);root.append(compact);
 const legacy=make('details',{className:'legacyColors'}),summary=make('summary',{},'Fine adjustments'),grid=make('div',{className:'compactColors'});for(const k of ['brightness','contrast','gamma','red','green','blue'])field(grid,k);legacy.append(summary,grid);root.append(legacy);
}
