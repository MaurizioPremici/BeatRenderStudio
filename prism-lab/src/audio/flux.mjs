// Centered Hann spectrum, power averaged across channels; positive log spectral flux.
export function lowFlux(channels,sr,hop,count){
 const size=2**Math.round(Math.log2(sr*.0427)),half=size/2,rev=new Uint32Array(size),window=new Float64Array(size),cs=new Float64Array(half),sn=new Float64Array(half),re=new Float64Array(size),im=new Float64Array(size),p=new Float64Array(half+1);
 for(let i=0;i<size;i++){let x=i,r=0;for(let j=1;j<size;j*=2){r=(r<<1)|(x&1);x>>=1}rev[i]=r;window[i]=.5-.5*Math.cos(2*Math.PI*i/(size-1));if(i<half){cs[i]=Math.cos(-2*Math.PI*i/size);sn[i]=Math.sin(-2*Math.PI*i/size)}}
 const bins=Math.min(half,Math.ceil(350*size/sr)),start=Math.max(1,Math.floor(25*size/sr)),lag=3,hist=Array.from({length:lag+1},()=>new Float64Array(bins+1)),flux=new Float32Array(count),abs=new Float32Array(count),scale=2/(size*size*.375*channels.length);
 for(let k=0;k<count;k++){
  const base=k*hop-half;p.fill(0);
  for(const ch of channels){for(let i=0;i<size;i++){re[rev[i]]=(ch[base+i]||0)*window[i];im[rev[i]]=0}for(let len=2;len<=size;len*=2){const m=len/2,st=size/len;for(let i=0;i<size;i+=len)for(let j=0;j<m;j++){const a=i+j,b=a+m,w=j*st,x=cs[w]*re[b]-sn[w]*im[b],y=cs[w]*im[b]+sn[w]*re[b];re[b]=re[a]-x;im[b]=im[a]-y;re[a]+=x;im[a]+=y}}for(let i=start;i<=bins;i++)p[i]+=re[i]*re[i]+im[i]*im[i]}
  const h=hist[k%(lag+1)],prior=hist[(k+1)%(lag+1)];let f=0,energy=0;
  for(let i=start;i<=bins;i++){const mag=Math.sqrt(p[i]*scale);const v=Math.log1p(100*mag);f+=Math.max(0,v-(k<lag?0:prior[i]));h[i]=v;energy+=mag*mag}
  flux[k]=f/(bins-start+1);abs[k]=Math.sqrt(energy);
 }
 return {flux,abs};
}
