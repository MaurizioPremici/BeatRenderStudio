export interface PrecisionData {
  step: number;
  duration: number;
  events: Float64Array;
  strengths: Float32Array;
  bands: Float32Array[];
}
export interface PrecisionSample {
  bands: {low:number;mid:number;high:number;energy:number;beat:number};
  index: number;
  since: number;
}
export function analyzePrecision(channels: Float32Array[], sr: number): PrecisionData;
export function samplePrecision(data: PrecisionData,time:number,attack?:number,hold?:number,decay?:number): PrecisionSample;
export function eventClock(data: PrecisionData,time:number): {position:number;bpm:number|null};
