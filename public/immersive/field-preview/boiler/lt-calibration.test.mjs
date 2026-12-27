import assert from 'node:assert/strict';
import {createCalibrationExercise,CAL_CASES,calculateCalibrationPoint} from './lt-calibration.mjs';
for(const id of Object.keys(CAL_CASES)){
 const t=createCalibrationExercise();t.reset(id);assert.equal(t.beginAsLeft({offset:0,span:0}),false);for(let i=0;i<10;i++)assert.equal(t.capture(),true);
 assert.equal(t.capture(),false);const before=t.snapshot();assert.equal(before.foundSummary.count,10);assert.equal(before.foundSummary.pass,false);assert.equal(t.beginAsLeft({offset:Infinity,span:0}),false);
 const m=CAL_CASES[id];assert.equal(t.beginAsLeft({offset:-m.offset,span:-m.span}),true);for(let i=0;i<10;i++)assert.equal(t.capture(),true);
 const after=t.snapshot();assert.deepEqual(after.found,before.found);assert.equal(after.leftSummary.pass,id!=='hysteresis');assert.equal(after.leftSummary.count,10);
}
const model=CAL_CASES.hysteresis;assert.notEqual(calculateCalibrationPoint(50,'up',model).measuredMa,calculateCalibrationPoint(50,'down',model).measuredMa);
assert.equal(calculateCalibrationPoint(0,'up',model).expectedMa,4);assert.equal(calculateCalibrationPoint(100,'down',model).expectedMa,20);console.log('PASS independent simulated calibration, 10 captured points per phase, invalid trim rejected, hysteresis remains');
