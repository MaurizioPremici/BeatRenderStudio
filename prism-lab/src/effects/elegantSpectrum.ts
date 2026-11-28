import type { EffectDef } from './types';

// BeatRender addition: a transparent, typographic spectrum overlay.
// Independent of the upstream visualizer and all Classic code.
export const elegantSpectrum: EffectDef = {
  id: 'elegantSpectrum',
  name: 'Elegant Spectrum',
  category: 'Generate',
  description: 'Fine, monochromatic music spectrum bars over a photo or video. Five understated layouts.',
  tags: ['spectrum', 'bars', 'minimal', 'white', 'mirror', 'equalizer', 'music', 'overlay'],
  params: [
    { key: 'layout', label: 'Style', min: 0, max: 4, default: 0, step: 1, options: ['Fine Lines', 'Mirrored', 'Center Wave', 'Dot Matrix', 'Rounded Bars'] },
    { key: 'count', label: 'Bars', min: 16, max: 128, default: 80, step: 1 },
    { key: 'width', label: 'Width', min: 0.1, max: 1, default: 0.75, step: 0.01 },
    { key: 'height', label: 'Height', min: 0.01, max: 0.4, default: 0.12, step: 0.005 },
    { key: 'x', label: 'Position X', min: 0, max: 1, default: 0.5, step: 0.01 },
    { key: 'y', label: 'Position Y', min: 0, max: 1, default: 0.1, step: 0.01 },
    { key: 'thickness', label: 'Thickness', min: 0.06, max: 0.85, default: 0.24, step: 0.01 },
    { key: 'opacity', label: 'Opacity', min: 0, max: 1, default: 0.85, step: 0.01 },
    { key: 'palette', label: 'Color', min: 0, max: 4, default: 0, step: 1, options: ['White', 'Silver', 'Ice Blue', 'Warm Ivory', 'Custom Hue'] },
    { key: 'hue', label: 'Custom Hue', min: 0, max: 1, default: 0.58, step: 0.005 },
    { key: 'glow', label: 'Soft Glow', min: 0, max: 1, default: 0, step: 0.01 },
    { key: 'response', label: 'Response', min: 0.5, max: 3, default: 1.2, step: 0.05 },
  ],
  shader: /* glsl */ `
void main() {
  vec3 src = texture(uInput, vUv).rgb;
  float x = (vUv.x-u_x)/max(0.001,u_width)+0.5;
  float n = floor(u_count+0.5);
  float idx = clamp(floor(x*n),0.0,n-1.0);
  float f = (idx+0.5)/n;
  int layout = int(u_layout+0.5);
  if(layout==1 || layout==2) f=abs(f-0.5)*2.0;
  // No invented beat pulses: only the measured spectrum texture.
  float level = pow(clamp(texture(uAudio,vec2(f,0.25)).r,0.0,1.0),1.0/u_response);
  float h = level*u_height;
  float y = vUv.y-u_y;
  if(layout==2) y=abs(y);
  float a = abs(fract(x*n)-0.5);
  float aa = max(fwidth(a),0.0001);
  float halfw = u_thickness*0.5;
  float edge = 1.0-smoothstep(halfw-aa,halfw+aa,a);
  float dy = max(fwidth(y),1.0/uResolution.y);
  float mask = edge*smoothstep(-dy,dy,y)*(1.0-smoothstep(h-dy,h+dy,y));
  if(layout==3) {
    float dotStep=max(4.0/uResolution.y,0.008);
    float d=abs(fract(y/dotStep)-0.5);
    mask*=1.0-smoothstep(0.20,0.35,d);
  }
  if(layout==4){
    float radius=min(h*0.5,halfw*u_width/n*uResolution.x/uResolution.y);
    vec2 p=vec2(a*u_width/n*uResolution.x/uResolution.y,abs(y-h*0.5));
    vec2 q=p-vec2(halfw*u_width/n*uResolution.x/uResolution.y,h*0.5)+radius;
    float sd=length(max(q,0.0))+min(max(q.x,q.y),0.0)-radius;
    mask=1.0-smoothstep(-dy,dy,sd);
  }
  float glow=0.0;
  if(u_glow>0.0) {
    float gx=max(0.0,a-halfw);
    float gy=max(max(-y,y-h),0.0);
    glow=exp(-gx*18.0-gy*180.0)*u_glow*0.18;
  }
  vec3 col=vec3(1.0);
  int palette=int(u_palette+0.5);
  if(palette==1)col=vec3(0.74,0.79,0.84);
  if(palette==2)col=vec3(0.69,0.88,1.0);
  if(palette==3)col=vec3(1.0,0.92,0.78);
  if(palette==4)col=hsv2rgb(vec3(u_hue,0.55,1.0));
  float inside=step(0.0,x)*step(x,1.0);
  float gate=smoothstep(0.005,0.025,level);
  float alpha=clamp((mask+glow)*u_opacity*inside*gate,0.0,1.0);
  fragColor=vec4(mix(src,col,alpha),1.0);
}
`,
};
