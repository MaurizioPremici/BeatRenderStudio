'use strict';
const assert=require('node:assert/strict'),T=require('../theme-core');
let n=0;const eq=(a,b)=>{assert.deepEqual(a,b);n++},ok=(a,m)=>{assert.ok(a,m);n++};
eq(T.themes.length,10);eq(new Set(T.themes.map(t=>t.id)).size,10);
ok(T.paletteTokens.length>=150,'palette coverage');
const base=T.resolve(null);for(const token of T.paletteTokens)eq(base.palette[token],token);
for(const theme of T.themes){for(const brightness of [65,100,145]){
 const r=T.resolve({themeId:theme.id,brightness});eq(r.themeId,theme.id);eq(r.brightness,brightness);eq(r.palette['#4c9aff'],theme.accent);
 ok(Object.values(r.palette).every(v=>/^#[0-9a-f]{3,8}$/.test(v)),'valid CSS colors');
 const rgb=hex=>{let s=hex.slice(1);if(s.length===3)s=[...s].map(c=>c+c).join('');return [0,2,4].map(i=>parseInt(s.slice(i,i+2),16)/255)};
 const lum=hex=>rgb(hex).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4).reduce((s,v,i)=>s+v*[.2126,.7152,.0722][i],0);
 ok(lum(r.palette['#292929'])<.2,'dark panels');ok((lum(r.palette['#e3e5e9'])+.05)/(lum(r.palette['#292929'])+.05)>=4.5,'primary text contrast');
 ok(r.palette['#0009']==='#0009','alpha unchanged');eq(T.resolve(r),r);
 }}
eq(T.normalize({themeId:'bad',brightness:200,accent:'bad'}),{version:1,themeId:'graphite',brightness:145,accent:'#4c9aff'});
eq(T.resolve({themeId:'ocean',accent:'#ff7700'}).palette['#4c9aff'],'#ff7700');
eq(T.obsidian(null),{version:1,themeId:'obsidian',brightness:100,accent:'#b5c6e8'});
for(const t of T.themes)eq(T.obsidian({themeId:t.id,brightness:117,accent:'#abcdef'}),{version:1,themeId:'obsidian',brightness:117,accent:'#abcdef'});
console.log(n+' theme assertions passed');
