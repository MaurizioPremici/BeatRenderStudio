'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const W=require('../workspace'),T=require('../theme-core');
let n=0;function eq(a,b){assert.deepStrictEqual(JSON.parse(JSON.stringify(a)),b);n++}
eq(W.projectDimensions({left:280,right:260,preview:480,mediaOpen:true,retired:123}),{left:280,right:260,preview:480});
for(const v of [null,[],42,'bad',{left:null,right:'300',preview:Infinity},{left:-1,right:10001}])eq(W.projectDimensions(v),{});
const elements={};const style={setProperty(){},removeProperty(){}};
const get=id=>elements[id]??={style,open:false,addEventListener(){},getBoundingClientRect:()=>({width:280,height:480})};
let pref=JSON.stringify({mediaOpen:true,left:300,right:260,preview:400,ignored:'old'});
const env={document:{querySelector:()=>({clientWidth:1450,style}),getElementById:get},window:{innerHeight:900,addEventListener(){}},localStorage:{getItem:()=>pref,setItem:(_,v)=>pref=v}};
const Wp=new Function('document','window','localStorage',fs.readFileSync(require.resolve('../workspace.js'),'utf8')+'\ninitWorkspace();return WorkspaceProject;')(env.document,env.window,env.localStorage);
eq(Wp.snapshot(),{left:300,right:260,preview:400});Wp.restore({left:310,preview:440});eq(Wp.snapshot(),{left:310,preview:440});eq(JSON.parse(pref),{left:310,preview:440});
const html=fs.readFileSync(require.resolve('../index.html'),'utf8');for(const id of ['vignettePanel','spectrumPanel','timelinePanel']){assert.ok(new RegExp('<details id="'+id+'" open').test(html));n++}
for(const id of ['themeSelect','themeCopy','themeReset']){assert.ok(!html.includes('id="'+id+'"'));n++}
eq(T.obsidian({themeId:'graphite',brightness:121,accent:'#f01234'}),{version:1,themeId:'obsidian',brightness:121,accent:'#f01234'});
console.log(n+' workspace migration / simplified UI assertions passed (simulated DOM)');
