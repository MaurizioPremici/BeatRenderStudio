'use strict';
// UI-only themes. Palette tokens match the original CSS color declarations.
const ThemeCore=(()=>{
 const version=1,clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
 const paletteTokens=["#000","#0003","#0009","#000b","#080808","#091319","#0d1013","#101820","#111317","#121417","#142028","#14232d","#151a20","#181818","#183c2d","#1a1b1d","#1b1e23","#1b222a","#1d4c73","#1e1d23","#1e1e1e","#202020","#21252b","#222428","#24202b","#242424","#24282e","#252525","#25282d","#262626","#26394a","#263a4d","#272727","#273328","#282431","#282828","#283744","#284a39","#285b91","#2878d6","#292929","#292d33","#293743","#294665","#2d333b","#2e3948","#303030","#303842","#313131","#333","#333333","#353535","#363b43","#364d75","#365b42","#37464e","#383838","#383c42","#383e48","#393345","#393939","#3976b9","#3b3640","#3b4e73","#3c4149","#3c424c","#3c5976","#3d4149","#3e3357","#3e6ba2","#405265","#414141","#41464e","#424852","#434343","#434a52","#43505c","#435d74","#444","#446e9a","#454545","#454b55","#485b6e","#487e69","#49345e","#49414f","#494949","#494d54","#4b4b4b","#4b5057","#4b85c9","#4bce82","#4bce8244","#4c9aff","#4c9aff29","#4c9aff35","#4d425b","#4e6579","#505050","#51455e","#516b89","#51cc91","#51cc91aa","#52371f","#525861","#528767","#536474","#559eff","#587cad","#5eaaff","#60656b","#615572","#61b48e","#61b4ff55","#626262","#626a74","#63a9ff","#63baff55","#656c76","#69abff","#6aabff","#6b3820","#6b707a","#6c4d93","#713838","#713dab","#735197","#75b5ff","#76b8ff","#76ccff","#7893bf","#78b6ff","#7a818a","#7ac4ff","#7bb5db","#7e54a5","#805db6","#8068b1","#84aeeb","#84bdff70","#85bda8","#86c0ff","#87d8b6","#888","#8abffd","#8c2639","#8d95a2","#8ebcdb","#8fbdff","#8fdbac","#90c4ff","#91a5bd","#92c7ec","#93a5b5","#949ba555","#97dbff","#999","#9aa3b0","#9bc6fa","#9bc9ef","#9ca5b1","#9cc8ff","#9da6b1","#9da8ba","#9dccff","#9e9ba8","#9ebde5","#9ebde7","#a0a5b0","#a0a9b5","#a34848","#a3ccff","#a4a4a4","#a4b9d1","#a5ffd1","#a66b35","#a6aab6","#a6acb6","#a6adb7","#a7aab4","#a7d6ef","#a8a8a8","#a8aeb8","#a8c9ff","#a9afbc","#a9bfdc","#a9c5e0","#aab2bd","#aab8ca","#aab8cf","#addbff","#b1a0df","#b1e6c6","#b68453","#b8a9c7","#b8c2d0","#b9c3cf","#b9c9d6","#b9c9da","#bcd8eb","#bfc3ca","#c0e0ff","#c1c6ce","#c3cad4","#c3cddc","#c3dfb2","#c59de8","#c5cbd6","#c5dfff","#c5edff","#c6c6c6","#c7afdc","#c7b5d8","#c7ccd5","#c9cbd1","#c9d553","#c9dcf330","#cbd1d9","#cfe6ff","#d0d0d0","#d0d5df","#d2f3ff","#d3afff","#d4a9ff","#d4b8f5","#d4d8e0","#d5d9e0","#d6e5fa","#d6e9ff","#d7b16e","#d7b4f7","#d7eaff","#d9d3e2","#d9d9d9","#dbb1ff","#dce1e8","#ddd","#e3c9ff","#e3e5e9","#e4e6eb","#e55757","#e8dfff","#eee","#eff4f9","#f46a80","#f6f6f6","#f9895b55","#ff5861","#ff5861aa","#ff7373","#ffab65","#ffbc5c","#ffd2a0","#ffdec3","#fff","#ffffff45","#ffffff55","#ffffff66"];
 const themes=[
  {id:'graphite',name:'Graphite · Original',hue:215,saturation:0,shade:1,accent:'#4c9aff'},
  {id:'obsidian',name:'Obsidian',hue:220,saturation:.13,shade:.65,accent:'#b5c6e8'},
  {id:'midnight',name:'Midnight Blue',hue:221,saturation:.42,shade:.86,accent:'#6c9fff'},
  {id:'carbon',name:'Carbon Amber',hue:36,saturation:.19,shade:.85,accent:'#e9b568'},
  {id:'amethyst',name:'Amethyst',hue:274,saturation:.29,shade:.95,accent:'#c19bff'},
  {id:'forest',name:'Deep Forest',hue:151,saturation:.32,shade:.88,accent:'#76d9a3'},
  {id:'copper',name:'Copper Night',hue:21,saturation:.24,shade:.98,accent:'#efa17c'},
  {id:'burgundy',name:'Burgundy',hue:345,saturation:.33,shade:.90,accent:'#e990a9'},
  {id:'slate',name:'Slate Steel',hue:207,saturation:.16,shade:1.13,accent:'#98c8de'},
  {id:'ocean',name:'Deep Ocean',hue:187,saturation:.38,shade:.81,accent:'#59d6da'}
 ];
 function normalize(input){const t=themes.find(t=>t.id===input?.themeId)||themes[0];return {version,themeId:t.id,brightness:Number.isFinite(input?.brightness)?Math.round(clamp(input.brightness,65,145)):100,accent:typeof input?.accent==='string'&&/^#[0-9a-f]{6}$/i.test(input.accent)?input.accent.toLowerCase():t.accent}}
 // Retain legacy theme definitions for schema-1 validation, not selection.
 function obsidian(raw){const t=themes.find(t=>t.id==='obsidian');return normalize({themeId:t.id,brightness:raw?.brightness,accent:raw?.accent})}
 function parse(hex){let h=hex.slice(1);if(h.length===3||h.length===4)h=[...h].map(c=>c+c).join('');return {r:parseInt(h.slice(0,2),16)/255,g:parseInt(h.slice(2,4),16)/255,b:parseInt(h.slice(4,6),16)/255,alpha:h.slice(6)}}
 function hsl({r,g,b}){const hi=Math.max(r,g,b),lo=Math.min(r,g,b),d=hi-lo,l=(hi+lo)/2;let h=0,s=0;if(d){s=d/(1-Math.abs(2*l-1));h=hi===r?(g-b)/d+(g<b?6:0):hi===g?(b-r)/d+2:(r-g)/d+4;h*=60}return {h,s,l}}
 function hex({h,s,l},alpha=''){const c=(1-Math.abs(2*l-1))*s,x=c*(1-Math.abs(((h/60)%2)-1)),m=l-c/2;const rgb=h<60?[c,x,0]:h<120?[x,c,0]:h<180?[0,c,x]:h<240?[0,x,c]:h<300?[x,0,c]:[c,0,x];return '#'+rgb.map(v=>Math.round(clamp(v+m,0,1)*255).toString(16).padStart(2,'0')).join('')+alpha}
 function resolve(raw){const settings=normalize(raw),theme=themes.find(t=>t.id===settings.themeId),accent=hsl(parse(settings.accent)),factor=settings.brightness/100,palette={};
  for(const token of paletteTokens){const rgba=parse(token),v=hsl(rgba);let {h,s,l}=v;
   if(theme.id==='graphite'&&factor===1&&settings.accent===theme.accent){palette[token]=token;continue}
   // Preserve truly black video backing, white text and alpha overlays.
   if(l<.035||l>.97){palette[token]=token;continue}
   // Accent-family blues shift hue; purple FX, red REC and green audio retain meaning.
   const blue=h>=195&&h<=231&&s>.34;
   if(blue){h=accent.h;s=clamp(s*.45+accent.s*.55,.18,.95);if(l>.5)l=clamp(l*.65+accent.l*.35,.46,.91)}
   else if(l<.5&&s<.31&&theme.id!=='graphite'){h=theme.hue;s=clamp(theme.saturation+s*.22,0,.52)}
   if(v.l<.50)l=clamp(l*theme.shade*factor,.04,.45);
   else l=clamp(l*(.96+.04*factor),.50,.95);
   palette[token]=hex({h:(h+360)%360,s,l},rgba.alpha);
  }
  palette['#4c9aff']=settings.accent;return {type:'beatrender-ui-theme',...settings,themeName:theme.name,palette,note:'UI-only CSS palette. Does not modify visual effects, color grade, source media or export.'}
 }
 return {version,themes,paletteTokens,normalize,resolve,obsidian};
})();
if(typeof module!=='undefined')module.exports=ThemeCore;
