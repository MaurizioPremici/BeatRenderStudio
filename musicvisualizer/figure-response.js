/* Visual response only. Never changes the audio, the Spectrum dB trace or the
 * measured events sent to BluePet Music. */
(function(root,factory){
  const api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;
  if(root)root.FigureResponse=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(){
  'use strict';
  const bound=(x,a,b)=>Math.max(a,Math.min(b,Number.isFinite(x)?x:a));
  function gain(settings,key,fallback){return Number.isFinite(settings[key])?bound(settings[key],0,4):fallback;}
  function apply(frame={},settings={},minimumHz=20,maximumHz=20000){
    const lowGain=gain(settings,'bassGain',1.2),midGain=gain(settings,'midGain',1.35),highGain=gain(settings,'highGain',1.5);
    const boost=(value,weight)=>weight===0?0:bound(Math.pow(bound(value,0,1),.78)*weight,0,1);
    const lo=boost(frame.low,lowGain),mi=boost(frame.mid,midGain),hi=boost(frame.high,highGain);
    const min=bound(minimumHz,1,1000),max=Math.max(min+1,bound(maximumHz,2,96000));
    const bins=Array.from(frame.spectrum||new Float32Array(16));
    const spectrum=Float32Array.from(bins,(value,index)=>{
      const hz=min*Math.pow(max/min,(index+.5)/Math.max(1,bins.length));
      // Smooth transitions between the same 200 Hz / 2 kHz band boundaries
      // used by the measured PRISM envelopes.
      const blend=(hz,a,b)=>bound(Math.log(hz/a)/Math.log(b/a),0,1);
      let weight;
      if(hz<280)weight=lowGain+(midGain-lowGain)*blend(hz,140,280);
      else weight=midGain+(highGain-midGain)*blend(hz,1400,2800);
      return boost(value,weight);
    });
    const energy=Math.max(lo,mi,hi,...spectrum);
    // A kick remains bass-weighted; broadband visual attacks respect the
    // bands that actually produced them. Raw BluePet events are untouched.
    let beat=boost(frame.beat,lowGain);
    if(Number.isFinite(frame.kickBeat)&&Number.isFinite(frame.transient)&&frame.transientMix?.length===3){
      const mix=frame.transientMix.map(v=>bound(v,0,1));
      const weight=mix[0]*lowGain+mix[1]*midGain+mix[2]*highGain;
      beat=Math.max(boost(frame.kickBeat,lowGain),boost(frame.transient,weight));
    }
    return {...frame,low:lo,mid:mi,high:hi,energy,beat,spectrum};
  }
  return {apply};
});
