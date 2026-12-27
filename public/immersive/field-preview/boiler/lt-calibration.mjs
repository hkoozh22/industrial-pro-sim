/* Independent synthetic calibration exercise. The values and tolerance exist
   only in this lab; no real plant connection or calibration instructions. */
export const CAL_CASES=Object.freeze({
 offset:Object.freeze({label:'Zero offset',offset:1.6,span:0,hysteresis:0}),
 span:Object.freeze({label:'Span error',offset:0.1,span:2.1,hysteresis:0}),
 hysteresis:Object.freeze({label:'Hysteresis',offset:0.4,span:.5,hysteresis:1.5})
});
export const EXERCISE_TOLERANCE=.5;
const sequence=Object.freeze([0,25,50,75,100,100,75,50,25,0].map((reference,i)=>Object.freeze({reference,direction:i<5?'up':'down'})));
const round=(x,d=3)=>Number(x.toFixed(d));
export function calculateCalibrationPoint(reference,direction,model,trim={offset:0,span:0}){
 if(![0,25,50,75,100].includes(reference)||!['up','down'].includes(direction))throw RangeError('Invalid virtual reference');
 const expectedMa=4+16*reference/100;
 // Symmetric simulated hysteresis closes at endpoints, giving direction-dependent mid-span error.
 const shape=4*(reference/100)*(1-reference/100),h=(direction==='up'?1:-1)*model.hysteresis*shape/2;
 const errorPct=model.offset+trim.offset+(model.span+trim.span)*reference/100+h;
 const measuredMa=expectedMa+16*errorPct/100;
 const measuredErrorPct=100*(measuredMa-expectedMa)/16;
 return {reference,direction,expectedMa:round(expectedMa),measuredMa:round(measuredMa),errorPct:round(measuredErrorPct,2),within:Math.abs(measuredErrorPct)<=EXERCISE_TOLERANCE+1e-10};
}
export function createCalibrationExercise(){
 let id='offset',phase='as-found',found=[],left=[],trim={offset:0,span:0};
 const summary=rows=>({count:rows.length,maxError:rows.length?round(Math.max(...rows.map(r=>Math.abs(r.errorPct))),2):null,pass:rows.length===sequence.length&&rows.every(r=>r.within)});
 function snapshot(){
  const active=phase==='as-found'?found:left,next=sequence[active.length]||null;
  return {case:id,phase,found:found.map(x=>({...x})),left:left.map(x=>({...x})),trim:{...trim},next:next?{...next}:null,
   current:next?calculateCalibrationPoint(next.reference,next.direction,CAL_CASES[id],trim):null,foundSummary:summary(found),leftSummary:summary(left),tolerance:EXERCISE_TOLERANCE};
 }
 return {snapshot,reset(caseId='offset'){if(!(caseId in CAL_CASES))throw RangeError('Unknown virtual exercise');id=caseId;phase='as-found';found=[];left=[];trim={offset:0,span:0};return snapshot();},
  capture(){const a=phase==='as-found'?found:left;const n=sequence[a.length];if(!n)return false;a.push(calculateCalibrationPoint(n.reference,n.direction,CAL_CASES[id],trim));return true;},
  beginAsLeft(values){if(phase!=='as-found'||found.length!==sequence.length)return false;const off=values?.offset,gain=values?.span;if(![off,gain].every(Number.isFinite)||Math.abs(off)>5||Math.abs(gain)>5)return false;trim={offset:off,span:gain};phase='as-left';return true;}
 };
}
