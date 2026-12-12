'use strict';
// Original Canvas2D neural network for MusicVisualizer. Visual reference requested
// by the user: musicvid.org/editor?template=UniverseWithin (credited there to
// BigWings, shadertoy.com/view/lscczl). No third-party shader or source is copied.
// This is an audio-reactive illustration, not a simulation of biological neurons.
(function (scope) {
  const clamp = (x, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, Number.isFinite(x) ? x : lo));
  const fract = x => x - Math.floor(x);
  class NeuralNetworkRenderer {
    constructor(canvas) {
      if (!canvas || typeof canvas.getContext !== 'function') throw Error('Canvas neurale non disponibile');
      const ctx = canvas.getContext('2d', { alpha: true });
      if (!ctx) throw Error('Grafica neurale non disponibile');
      this.canvas = canvas; this.ctx = ctx;
      this.settings = { color: '#398cff', sensitivity: 1 };
      this._poseTime = 0;
      this.nodes = []; this.edges = [];
      let seed = 0x7f31ca29;
      const random = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
      // A stable spatial graph, with small clusters around six larger junctions.
      // Geometry is built once. Animation never creates an unbounded particle list.
      const count = 88;
      for (let i = 0; i < count; i++) {
        const y = 1 - 2 * (i + .5) / count;
        const theta = i * Math.PI * (3 - Math.sqrt(5)) + (random() - .5) * .28;
        const radius = .28 + .67 * Math.cbrt(random());
        const horizontal = Math.sqrt(Math.max(0, 1 - y * y));
        this.nodes.push({
          x: Math.cos(theta) * horizontal * radius,
          y: y * radius * .91,
          z: Math.sin(theta) * horizontal * radius,
          phase: random() * Math.PI * 2, band: Math.min(127,Math.floor((i+.5)*128/count)),
          hub: i % 15 === 5, size: .75 + random() * .55
        });
      }
      const seen = new Set();
      for (let a = 0; a < count; a++) {
        const p = this.nodes[a];
        const neighbors = this.nodes.map((q, b) => ({ b, distance: Math.hypot(p.x-q.x, p.y-q.y, p.z-q.z) }))
          .filter(q => q.b !== a).sort((x, y) => x.distance - y.distance);
        for (const q of neighbors.slice(0, p.hub ? 5 : 4)) {
          const lo = Math.min(a, q.b), hi = Math.max(a, q.b), key = lo + ':' + hi;
          if (seen.has(key) || this.edges.length >= 230) continue;
          seen.add(key);
          this.edges.push({ a:lo, b:hi, phase:random(), bend:(random()-.5)*.11,
            band:(lo*17+hi*7)%128, packet:this.edges.length%5===0 });
        }
      }
      this._projected = new Array(count);
      this._lastStats = { nodes:count, edges:this.edges.length, packets:0 };
    }
    configure(settings = {}) {
      if (/^#[0-9a-f]{6}$/i.test(settings.color)) this.settings.color = settings.color;
      if (Number.isFinite(settings.sensitivity)) this.settings.sensitivity = clamp(settings.sensitivity, .25, 3);
    }
    reset() {
      this.ctx.setTransform(1,0,0,1,0,0);
      this.ctx.clearRect(0,0,this.canvas.width,this.canvas.height);
      this._lastStats = { ...this._lastStats, packets:0, signal:0 };
    }
    diagnostics() { return { ...this._lastStats }; }
    draw(time, frame = {}) {
      const canvas = this.canvas, c = this.ctx;
      const width = Math.max(1, Number(canvas.clientWidth) || canvas.width || 280);
      const height = Math.max(1, Number(canvas.clientHeight) || canvas.height || width);
      const dpr = clamp(Number(scope.devicePixelRatio) || 1, 1, 2);
      const backingWidth = Math.max(1, Math.round(width*dpr)), backingHeight = Math.max(1, Math.round(height*dpr));
      if (canvas.width !== backingWidth || canvas.height !== backingHeight) { canvas.width=backingWidth; canvas.height=backingHeight; }
      c.setTransform(dpr,0,0,dpr,0,0); c.clearRect(0,0,width,height);
      c.globalAlpha=1; c.globalCompositeOperation='source-over'; c.lineCap='round'; c.lineJoin='round';
      const gain=this.settings.sensitivity, size=Math.min(width,height), unit=size/500;
      const energy=clamp(frame.energy*gain), beat=clamp(frame.beat*gain), low=clamp(frame.low*gain);
      const mid=clamp(frame.mid*gain), high=clamp(frame.high*gain);
      const data=frame.spectrum||[];
      const bands=Array.from({length:128},(_,i)=>clamp((scope.HybridFigure ? scope.HybridFigure.sampleBand(data,i/127) : (data[Math.floor(i/8)]||0))*gain));
      const signal=Math.max(energy,beat,low,mid,high,...bands);
      // Both the host clock and this local guard freeze rotation on silence.
      if (signal>.005 && Number.isFinite(time)) this._poseTime=time;
      const t=this._poseTime;
      const rgb=[1,3,5].map(i=>parseInt(this.settings.color.slice(i,i+2),16));
      const bright=rgb.map(v=>Math.round(v+(255-v)*.68));
      const rgba=(color,alpha)=>`rgba(${color[0]},${color[1]},${color[2]},${clamp(alpha)})`;
      const yaw=.34+t*.087, pitch=.20+Math.sin(t*.059)*.16;
      const cy=Math.cos(yaw), sy=Math.sin(yaw), cp=Math.cos(pitch), sp=Math.sin(pitch);
      const scale=size*.365*(.96+.045*low+.035*beat);
      const point=(p)=>{
        const sway=.018*energy;
        const x=p.x+Math.sin(t*.37+p.phase)*sway;
        const y=p.y+Math.cos(t*.31+p.phase)*sway;
        const z=p.z+Math.sin(t*.29+p.phase)*sway;
        const rx=x*cy+z*sy, rz=z*cy-x*sy;
        const ry=y*cp-rz*sp, depth=y*sp+rz*cp;
        const perspective=3.8/(3.8-depth);
        return { x:width*.5+rx*scale*perspective, y:height*.5+ry*scale*perspective,
          z:depth, depth:clamp((depth+1)*.5), perspective };
      };
      for(let i=0;i<this.nodes.length;i++) this._projected[i]=point(this.nodes[i]);
      const glow=(x,y,radius,alpha,color=rgb)=>{
        if(alpha<.005 || radius<=0) return;
        const g=c.createRadialGradient(x,y,0,x,y,radius);
        g.addColorStop(0,rgba(color,alpha));g.addColorStop(.24,rgba(color,alpha*.50));g.addColorStop(1,rgba(color,0));
        c.fillStyle=g;c.beginPath();c.arc(x,y,radius,0,Math.PI*2);c.fill();
      };
      const curvePoint=(a,b,bend,u)=>{
        const dx=b.x-a.x,dy=b.y-a.y;
        const wave=2*u*(1-u)*bend;
        return {x:a.x+dx*u-dy*wave,y:a.y+dy*u+dx*wave};
      };
      const ordered=this.edges.map(e=>({e,z:(this._projected[e.a].z+this._projected[e.b].z)*.5}))
        .sort((a,b)=>a.z-b.z);
      let packets=0;
      for(const {e} of ordered) {
        const a=this._projected[e.a],b=this._projected[e.b];
        const depth=(a.depth+b.depth)*.5;
        const activity=clamp(bands[e.band]*.65+energy*.22+mid*.15+beat*.4);
        const alpha=(.10+.24*depth)*(1+activity*.65);
        const mx=(a.x+b.x)*.5-(b.y-a.y)*e.bend;
        const my=(a.y+b.y)*.5+(b.x-a.x)*e.bend;
        c.strokeStyle=rgba(rgb,alpha); c.lineWidth=Math.max(.35,unit*(.45+.7*depth));
        c.beginPath();c.moveTo(a.x,a.y);c.quadraticCurveTo(mx,my,b.x,b.y);c.stroke();
        if(e.packet && signal>.008 && activity>.012) {
          // Moving synaptic packets exist only while measured audio is present.
          const u=fract(t*(.36+.24*low)+e.phase);
          const head=curvePoint(a,b,e.bend,u);
          const tail=curvePoint(a,b,e.bend,Math.max(0,u-.15));
          const envelope=Math.sin(Math.PI*u);
          const strength=activity*envelope;
          c.strokeStyle=rgba(bright,strength*.8); c.lineWidth=Math.max(.55,unit*(.8+depth));
          c.beginPath();c.moveTo(tail.x,tail.y);c.lineTo(head.x,head.y);c.stroke();
          glow(head.x,head.y,Math.max(2,unit*(5+depth*4)),strength*.5);
          c.fillStyle=rgba(bright,strength);c.beginPath();c.arc(head.x,head.y,Math.max(.5,unit*(.65+depth*.65)),0,Math.PI*2);c.fill();
          packets++;
        }
      }
      const order=this.nodes.map((n,i)=>({n,p:this._projected[i]})).sort((a,b)=>a.p.z-b.p.z);
      for(const {n,p} of order) {
        const band=bands[n.band];
        const activation=clamp(band*.6+energy*.25+beat*(n.hub?.7:.3)+high*.12);
        const alpha=.36+.42*p.depth+activation*.20;
        const radius=Math.max(.55,unit*n.size*(.8+1.6*p.depth)*(n.hub?1.55:1)*(1+activation*.3));
        glow(p.x,p.y,radius*(n.hub?7:4.7),(.14+.24*activation)*(n.hub?1.25:1));
        c.fillStyle=rgba(rgb,alpha);c.beginPath();c.arc(p.x,p.y,radius,0,Math.PI*2);c.fill();
        c.fillStyle=rgba(bright,(.3+.5*activation)*p.depth);c.beginPath();c.arc(p.x,p.y,radius*.48,0,Math.PI*2);c.fill();
        if(n.hub) {
          c.strokeStyle=rgba(rgb,.16+activation*.18);c.lineWidth=Math.max(.35,unit*.55);
          c.beginPath();c.arc(p.x,p.y,radius*(2.5+beat*.6),0,Math.PI*2);c.stroke();
        }
      }
      this._lastStats={nodes:this.nodes.length,edges:this.edges.length,packets,signal,
        color:this.settings.color,dpr,cssWidth:width,cssHeight:height};
    }
  }
  scope.NeuralNetworkRenderer=NeuralNetworkRenderer;
  if(typeof module!=='undefined' && module.exports) module.exports=NeuralNetworkRenderer;
})(globalThis);
