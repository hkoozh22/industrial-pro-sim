import assert from 'node:assert/strict';
import {compareVirtualPid} from '../public/immersive/field-preview/pid-comparison.mjs';
import {createWaterRig} from '../public/immersive/wire-rig-core.mjs';
const active=createWaterRig();const before=active.snapshot();
const report=compareVirtualPid();assert.deepEqual(active.snapshot(),before);assert.deepEqual(report,compareVirtualPid());assert.equal(report.runs.length,3);
for(const r of report.runs){assert.equal(r.points.length,301);assert.equal(r.points[0].pv,40);assert.equal(r.latched,false);assert.ok(r.points.every((p,i)=>p.time===i&&p.pv>=0&&p.pv<=100&&p.out>=0&&p.out<=100));assert.equal(r.peak,Math.max(...r.points.map(p=>p.pv)));}
assert.ok(report.runs[1].crossings>report.runs[0].crossings&&report.runs[1].crossings>report.runs[2].crossings);
console.log('PASS independent fixed initial state three virtual experiment traces without active rig mutation',report.runs.map(r=>[r.label,r.crossings,r.finalError.toFixed(2)]));
