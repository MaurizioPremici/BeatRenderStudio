'use strict';
// Original color controls, one compact row each; same ranges and shader units.
function buildColorPanel(root){
 for(const [k,name,min,max,def] of COLORS){
  const row=make('div',{className:'compactColorRow'}),label=make('label',{},name),value=make('output',{},String(colorValues[k])),input=make('input',{type:'range',min,max,step:1,value:colorValues[k],id:'color-'+k});
  label.htmlFor=input.id;input.setAttribute('aria-label',name);
  input.oninput=()=>{colorValues[k]=Number(input.value);value.textContent=input.value};
  row.append(label,input,value);if(typeof ControlReset!=='undefined')ControlReset.attach(input,def,'colors.'+k);root.append(row);
 }
}
