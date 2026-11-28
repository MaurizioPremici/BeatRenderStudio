'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const {COLORS,FX}=require('../core'),{PRESET_CONTROLS,validatePreset}=require('../preset');
let n=0;const eq=(a,b)=>{assert.deepEqual(a,b);n++};
const make=(tag,attrs={},text='')=>({tag,...attrs,textContent:text,children:[],append(...xs){this.children.push(...xs)},setAttribute(k,v){this[k]=v}});
const colorValues=Object.fromEntries(COLORS.map(([k,,,,v])=>[k,v]));const root=make('section');
const ctx=vm.createContext({COLORS,colorValues,make});vm.runInContext(fs.readFileSync(require.resolve('../color-ui.js'),'utf8'),ctx);ctx.buildColorPanel(root);
eq(root.children.length,9);for(let i=0;i<COLORS.length;i++){const [key,label,min,max,def]=COLORS[i],row=root.children[i],[l,s,o]=row.children;eq([l.textContent,s.type,s.min,s.max,s.step,s.value,o.textContent],[label,'range',min,max,1,def,String(def)]);eq(l.htmlFor,s.id);s.value=String(max);s.oninput();eq(colorValues[key],max);eq(o.textContent,String(max));}
const app=fs.readFileSync(require.resolve('../app.js'),'utf8'),renderer=fs.readFileSync(require.resolve('../renderer.js'),'utf8');eq(app.includes('curveBypass'),false);eq(app.includes('curveValues'),false);eq(renderer.includes('curveTex'),false);eq(renderer.includes('captureHistogram'),false);eq(app.includes('Legacy curves ignored'),true);eq(app.includes('colors:{...colorValues},effects:'),true);console.log(n+' compact color assertions passed (simulated DOM and source wiring)');
