'use strict';
// Photoshop-style input/output curves. 8-bit coordinates, shape-preserving cubic interpolation.
const CURVE_CHANNELS=['rgb','red','green','blue'];
const curveIdentity=()=>Object.fromEntries(CURVE_CHANNELS.map(k=>[k,[[0,0],[255,255]]]));
function validateCurves(raw,base=curveIdentity()){
 if(!raw||typeof raw!=='object'||Array.isArray(raw))throw Error('curves: object required');
 const result=JSON.parse(JSON.stringify(base));
 for(const [k,p] of Object.entries(raw)){
  if(!CURVE_CHANNELS.includes(k)||!Array.isArray(p)||p.length<2||p.length>32)throw Error('curves.'+k+': expected 2–32 points');
  if(p.some((v,i)=>!Array.isArray(v)||v.length!==2||v.some(x=>!Number.isInteger(x)||x<0||x>255)||(i>0&&v[0]<=p[i-1][0]))||p[0][0]!==0||p.at(-1)[0]!==255)throw Error('curves.'+k+': ordered [input, output] points, endpoints 0 and 255 required');
  result[k]=p.map(v=>v.slice());
 }
 return result;
}
function curveSample(points){
 const n=points.length,h=[],d=[],m=[];
 for(let i=0;i<n-1;i++){h[i]=points[i+1][0]-points[i][0];d[i]=(points[i+1][1]-points[i][1])/h[i]}
 m[0]=d[0];m[n-1]=d[n-2];
 for(let i=1;i<n-1;i++){if(d[i-1]*d[i]<=0)m[i]=0;else{const w1=2*h[i]+h[i-1],w2=h[i]+2*h[i-1];m[i]=(w1+w2)/(w1/d[i-1]+w2/d[i])}}
 // Limit endpoint/interior slopes to prevent overshoot, including non-monotone curves.
 for(let i=0;i<n-1;i++){if(!d[i]){m[i]=m[i+1]=0;continue}const a=m[i]/d[i],b=m[i+1]/d[i],r=Math.hypot(a,b);if(r>3){m[i]=3*a/r*d[i];m[i+1]=3*b/r*d[i]}}
 const out=new Float32Array(256);let i=0;
 for(let x=0;x<256;x++){while(i<n-2&&x>points[i+1][0])i++;const t=(x-points[i][0])/h[i],t2=t*t,t3=t2*t;const y=(2*t3-3*t2+1)*points[i][1]+(t3-2*t2+t)*h[i]*m[i]+(-2*t3+3*t2)*points[i+1][1]+(t3-t2)*h[i]*m[i+1];out[x]=Math.max(0,Math.min(255,y))}
 return out;
}
function curveLUT(curves){
 const master=curveSample(curves.rgb),channels=CURVE_CHANNELS.slice(1).map(k=>curveSample(curves[k])),data=new Uint8Array(256*4);
 const at=(a,x)=>{const lo=Math.floor(x),hi=Math.min(255,lo+1);return a[lo]+(a[hi]-a[lo])*(x-lo)};
 for(let i=0;i<256;i++){for(let k=0;k<3;k++)data[4*i+k]=Math.round(at(channels[k],master[i]));data[4*i+3]=255}return data;
}
function curveIsIdentity(curves){return CURVE_CHANNELS.every(k=>curves[k].every(([x,y])=>x===y))}
function curveMove(points,index,x,y){const p=points[index];if(!p||!Number.isFinite(x)||!Number.isFinite(y))return false;const lo=index===0?0:points[index-1][0]+1,hi=index===points.length-1?255:points[index+1][0]-1;p[0]=index===0?0:index===points.length-1?255:Math.max(lo,Math.min(hi,Math.round(x)));p[1]=Math.max(0,Math.min(255,Math.round(y)));return true}
function curveAdd(points,x,y){if(!Number.isFinite(x)||!Number.isFinite(y))return -1;x=Math.max(1,Math.min(254,Math.round(x)));if(points.length>=32||points.some(p=>p[0]===x))return -1;const i=points.findIndex(p=>p[0]>x);points.splice(i,0,[x,Math.max(0,Math.min(255,Math.round(y)))]);return i}
function curveDelete(points,index){if(index<=0||index>=points.length-1)return false;points.splice(index,1);return true}
function curveHistogram(bytes){const bins=Object.fromEntries(CURVE_CHANNELS.map(k=>[k,new Uint32Array(256)]));for(let i=0;i+3<bytes.length;i+=4){if(bytes[i+3]===0)continue;const r=bytes[i],g=bytes[i+1],b=bytes[i+2];bins.red[r]++;bins.green[g]++;bins.blue[b]++;bins.rgb[Math.round(.2126*r+.7152*g+.0722*b)]++}return bins}
if(typeof module!=='undefined')module.exports={CURVE_CHANNELS,curveIdentity,validateCurves,curveSample,curveLUT,curveIsIdentity,curveMove,curveAdd,curveDelete,curveHistogram};
