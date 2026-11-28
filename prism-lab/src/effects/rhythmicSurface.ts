import type { EffectDef } from './types';

// Internal, source-aware deformation: no bars, sprites, camera movement or audio changes.
export const rhythmicSurface: EffectDef = {
  id: 'rhythmicSurface',
  name: 'Rhythmic Surface',
  category: 'Distortion',
  description: 'Organic, elastic or contour-driven pixel displacement on musical attacks.',
  tags: ['photo','liquid','shockwave','warp','beat','organic','contours'],
  params: [
    {key:'shape',label:'Shape',min:0,max:2,default:0,step:1,options:['Liquid Flow','Elastic Shock','Contour Current']},
    {key:'amount',label:'Displacement',min:0,max:0.18,default:0.018,step:0.001,rand:[0.005,0.07]},
    {key:'scale',label:'Detail Scale',min:0.5,max:12,default:3.2,step:0.05,rand:[1.5,6]},
    {key:'speed',label:'Flow Speed',min:0,max:3,default:0.45,step:0.01,rand:[0.1,1.3]},
    {key:'chroma',label:'Chromatic Flow',min:0,max:0.05,default:0.004,step:0.0005,rand:[0,0.015]},
    {key:'light',label:'Contour Light',min:0,max:1.5,default:0.12,step:0.01,rand:[0,0.6]},
    {key:'mix',label:'Dry / Wet',min:0,max:1,default:1,step:0.01},
  ],
  shader: /* glsl */ `
vec3 surfaceSample(vec2 uv) { return texture(uInput,mirrorUv(uv)).rgb; }
void main() {
  vec3 original = surfaceSample(vUv);
  vec2 asp=aspect();
  vec2 p=(vUv-0.5)*asp;
  vec2 pixel=2.0/uResolution;
  vec2 g=vec2(luma(surfaceSample(vUv+vec2(pixel.x,0.0)))-luma(surfaceSample(vUv-vec2(pixel.x,0.0))),luma(surfaceSample(vUv+vec2(0.0,pixel.y)))-luma(surfaceSample(vUv-vec2(0.0,pixel.y))));
  float edge=smoothstep(0.015,0.35,length(g));
  vec2 tangent=vec2(-g.y,g.x)/max(length(g),0.025);
  float t=uTime*u_speed;
  float seed=fract(uSeed*0.013)*80.0;
  vec2 n=vec2(fbm(p*u_scale+vec2(seed,t)),fbm(p*u_scale+vec2(9.2-t,seed+3.1)));
  vec2 field=n*(0.6+0.65*luma(original));
  int shape=int(u_shape+0.5);
  if(shape==1){
    float r=length(p);
    // Expanding elastic crests remain part of the sampled image.
    float wave=sin(r*u_scale*8.0-t*7.0+2.0*n.x);
    field=(p/max(r,0.05))*wave*(0.35+0.55*edge)+n*0.35;
  }else if(shape==2){
    // Source gradients guide the flow along actual photographic contours.
    field=tangent*(0.35+0.6*edge)*sin(t*3.0+n.x*5.0)+n*0.30;
  }
  vec2 uv=vUv+field*u_amount/asp;
  vec2 shift=field*u_chroma/asp;
  vec3 warped=vec3(surfaceSample(uv+shift).r,surfaceSample(uv).g,surfaceSample(uv-shift).b);
  float rim=edge*u_light*0.35;
  warped+=warped*rim;
  fragColor=vec4(mix(original,warped,u_mix),1.0);
}
`,
};
