import assert from 'node:assert/strict';
import {createLevelLoop} from './lt-loop-core.mjs';
import {traceObservation,createProbeTracker} from './lt-probe.mjs';
const l=createLevelLoop();l.setLevel(75);
for(const point of ['lt','jb','mc','plc']){const t=traceObservation(l.snapshot(),point);assert.equal(t.loopMa,16);assert.equal(t.reachable,true);}
for(const [fault,expected] of [['s1',[true,false,false,false]],['s2',[true,true,false,false]],['s3',[true,true,true,false]]]){
 l.reset();l.setLevel(75);l.setSegment(fault,false);const s=l.snapshot();for(const [i,point] of ['lt','jb','mc','plc'].entries()){const t=traceObservation(s,point);assert.equal(t.reachable,expected[i]);assert.equal(t.loopMa,null);assert.equal(t.sourceMa,16);}
}
const p=createProbeTracker();p.select('jb');assert.equal(p.observe(l.snapshot(),'plc'),false);assert.equal(p.snapshot(l.snapshot()).result,null);assert.equal(p.observe(l.snapshot(),'jb'),true);assert.equal(p.snapshot(l.snapshot()).result.reachable,true);p.select('plc');assert.equal(p.snapshot(l.snapshot()).result,null);assert.equal(p.observe(l.snapshot(),'plc'),true);assert.equal(p.snapshot(l.snapshot()).result.reachable,false);l.setSegment('s3',true);assert.equal(p.snapshot(l.snapshot()).result.loopMa,16);assert.equal(p.snapshot(l.snapshot()).pickCount,2);assert.equal(p.snapshot(l.snapshot()).observations.length,2);p.reset();assert.equal(p.snapshot(l.snapshot()).observations.length,0);assert.throws(()=>traceObservation(l.snapshot(),'bad'));console.log('PASS read-only fictional signal trace, all three faults, no fabricated loop current, actual observation and reset');
