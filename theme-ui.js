'use strict';
const ThemeUI=(()=>{
 const T=ThemeCore,key='BeatRender.theme.v1',by=id=>document.getElementById(id);
 let settings=T.obsidian(null),resolved=T.resolve(settings),raf=0;
 function apply(){raf=0;resolved=T.resolve(settings);const style=document.documentElement.style;
  for(const [k,v] of Object.entries(resolved.palette))style.setProperty('--skin-'+k.slice(1),v);
  by('themeBrightnessValue').textContent=settings.brightness+'%';by('themeName').textContent='Obsidian';
 }
 function save(){try{localStorage.setItem(key,JSON.stringify(settings))}catch{}}
 function sync(){by('themeBrightness').value=settings.brightness;by('themeAccent').value=settings.accent}
 function schedule(){if(!raf)raf=requestAnimationFrame(apply)}
 function set(input){settings=T.obsidian(input);sync();apply();save()}
 function init(){
  const picker=by('themePicker');if(!picker)return;
  try{settings=T.obsidian(JSON.parse(localStorage.getItem(key)||'null'))}catch{settings=T.obsidian(null)}
  sync();apply();save();
  by('themeBrightness').oninput=()=>{settings=T.obsidian({...settings,brightness:Number(by('themeBrightness').value)});by('themeBrightnessValue').textContent=settings.brightness+'%';schedule()};
  by('themeBrightness').onchange=save;
  by('themeAccent').oninput=()=>{settings=T.obsidian({...settings,accent:by('themeAccent').value});schedule()};
  by('themeAccent').onchange=save;
  document.addEventListener('pointerdown',e=>{if(picker.open&&!picker.contains(e.target))picker.open=false});
 }
 window.addEventListener('DOMContentLoaded',init);
 return {snapshot:()=>T.resolve(settings),projectSnapshot:()=>({...settings}),restoreProject:set};
})();
