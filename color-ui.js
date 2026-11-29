'use strict';
// Original color controls, one compact row each; same ranges and shader units.
function buildColorPanel(root){
 for(const [k,name,min,max,def] of COLORS){
  const current=typeof AdaptiveUI!=='undefined'?AdaptiveUI.colorControl(k,colorValues[k]):colorValues[k];const row=make('div',{className:'compactColorRow'}),label=make('label',{},name),value=make('output',{},String(current)),input=make('input',{type:'range',min,max,step:1,value:current,id:'color-'+k});
  label.htmlFor=input.id;input.setAttribute('aria-label',name);
  input.oninput=()=>{const v=Number(input.value);if(typeof AdaptiveUI!=='undefined'&&AdaptiveUI.updateOverride('colors',k,v))AdaptiveUI.updateRow(row);else colorValues[k]=v;value.textContent=input.value};
  row.append(label,input,value);if(typeof AdaptiveUI!=='undefined')AdaptiveUI.decorate(row,'colors',k);if(typeof ControlReset!=='undefined')ControlReset.attach(input,def,'colors.'+k);root.append(row);
 }
}
