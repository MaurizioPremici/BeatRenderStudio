'use strict';
const ThemeUI=(()=>{
 const T=ThemeCore,key='BeatRender.theme.v1',by=id=>document.getElementById(id);
 let settings=T.normalize(null),resolved=T.resolve(settings),raf=0;
 function apply(){raf=0;resolved=T.resolve(settings);const style=document.documentElement.style;
  for(const [k,v] of Object.entries(resolved.palette))style.setProperty('--skin-'+k.slice(1),v);
  by('themeBrightnessValue').textContent=settings.brightness+'%';by('themeName').textContent=T.themes.find(t=>t.id===settings.themeId).name.split(' · ')[0];
 }
 function save(){try{localStorage.setItem(key,JSON.stringify(settings))}catch{}}
 function sync(){by('themeSelect').value=settings.themeId;by('themeBrightness').value=settings.brightness;by('themeAccent').value=settings.accent}
 function schedule(){if(!raf)raf=requestAnimationFrame(apply)}
 function set(input){settings=T.normalize(input);sync();apply();save()}
 function init(){
  const picker=by('themePicker');if(!picker)return;
  for(const t of T.themes){const o=document.createElement('option');o.value=t.id;o.textContent=t.name;by('themeSelect').append(o)}
  try{settings=T.normalize(JSON.parse(localStorage.getItem(key)||'null'))}catch{settings=T.normalize(null)}
  sync();apply();
  by('themeSelect').onchange=()=>set({themeId:by('themeSelect').value,brightness:settings.brightness});
  by('themeBrightness').oninput=()=>{settings=T.normalize({...settings,brightness:Number(by('themeBrightness').value)});by('themeBrightnessValue').textContent=settings.brightness+'%';schedule()};
  by('themeBrightness').onchange=save;
  by('themeAccent').oninput=()=>{settings=T.normalize({...settings,accent:by('themeAccent').value});schedule()};
  by('themeAccent').onchange=save;
  by('themeReset').onclick=()=>set({themeId:settings.themeId,brightness:100});
  by('themeCopy').onclick=async()=>{try{const text=JSON.stringify(T.resolve(settings),null,2);await copyPresetText(text);by('themeStatus').textContent='Exact theme JSON copied'}catch(e){by('themeStatus').textContent=e.message}};
  document.addEventListener('pointerdown',e=>{if(picker.open&&!picker.contains(e.target))picker.open=false});
 }
 window.addEventListener('DOMContentLoaded',init);
 return {snapshot:()=>T.resolve(settings),projectSnapshot:()=>({...settings}),restoreProject:set};
})();
