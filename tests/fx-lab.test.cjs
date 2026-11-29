'use strict';
const L=require('../fx-lab'),assert=require('node:assert/strict');
let n=0;const ok=(v,m)=>{assert.ok(v,m);n++},eq=(a,b)=>{assert.deepEqual(a,b);n++},throws=f=>{assert.throws(f);n++};
eq(L.entries.length,50);eq(new Set(L.ids).size,50);eq(L.groups.length,6);
for(const e of L.entries){
 const settings=L.defaults(e.id,true);eq(Object.keys(settings.params).length,5);
 const v=L.validate({[e.id]:settings});eq(v,L.validate(v));
 const f=L.resolve(v.effects,{bass:1,mid:1,sub:1,beat:1,high:1});eq(f[e.id].amount,.5);eq(f[e.id].params.length,5);eq(f[e.id].tintA.length,3);
}
const e={sub:.5,bass:.25,mid:.4,high:.7,beat:0};
const p=L.validate({liquidDistortion:{on:true,amount:60,mode:'both',band:'sub',speed:20}});eq(p.effects.liquidDistortion.params.speed,20);
const r=L.resolve(p.effects,e);ok(Math.abs(r.liquidDistortion.amount-.405)<1e-9,'mixed');
const q=L.block({liquidDistortion:{amount:50,mode:'constant',keyframes:[[0,0],[4,100]],paramKeyframes:{speed:[[0,0],[4,100]]},interpolation:'smooth'}},{duration:4,partial:true});
const m=L.resolve(L.merge(p.effects,q),e,1);eq(m.liquidDistortion.amount,.15625);eq(m.liquidDistortion.params[0],.15625);
const blank=L.resolve({liquidDistortion:{on:false}},e,0,r,true);eq(blank,{});
const b=L.blend({},r,.5);ok(Math.abs(b.liquidDistortion.amount-r.liquidDistortion.amount/2)<1e-12,'fade');
eq(L.blend(r,{},1),{});eq(L.blend(r,{},0),r);
throws(()=>L.validate({unknown:{amount:30}}));throws(()=>L.validate({liquidDistortion:{amount:101}}));throws(()=>L.validate({neonEdge:{color:'bad'}}));throws(()=>L.validate({doubleExposure:{blendMode:'bad'}}));throws(()=>L.validate({liquidDistortion:{speed:30,params:{speed:40}}}));throws(()=>L.block({waterRipples:{keyframes:[[1,0],[.5,50]]}},{duration:2}));throws(()=>L.block({neonEdge:{paramKeyframes:{color:[[0,10]]}}},{duration:2}));
console.log(n+' FX LAB registry assertions passed');
