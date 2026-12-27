import test from 'node:test';import assert from 'node:assert/strict';import {createLevelLoop} from './lt-loop-core.mjs';import {createMissionTracker,MISSIONS} from './lt-mission-core.mjs';
test('each isolated work order requires observed fault, inspection, diagnosis and actual restored shared state',()=>{
 for(const m of MISSIONS){const loop=createLevelLoop(),t=createMissionTracker(loop);t.start(m.id);
  assert.equal(loop.snapshot().complete,false);assert.equal(loop.snapshot().level,m.source);
  assert.equal(t.verify().completed,false);
  t.observe();t.visit(m.inspect);t.diagnose(m.link==='s1'?'s2':'s1');
  assert.equal(t.verify().completed,false);t.diagnose(m.link);
  assert.equal(t.verify().completed,false);loop.setSegment(m.link,true);
  assert.equal(t.verify().completed,true);assert.equal(t.state().attempts,2);
 }
});
test('restoration alone and ACK-style observation after restoration cannot complete',()=>{const loop=createLevelLoop(),t=createMissionTracker(loop);t.start('wo2');loop.setSegment('s2',true);t.observe();t.visit('mc');t.diagnose('s2');assert.equal(t.verify().completed,false);assert.equal(t.state().observed,false);});
test('new work order resets prior shared open paths and assessment state',()=>{const loop=createLevelLoop(),t=createMissionTracker(loop);t.start('wo1');t.observe();t.diagnose('s1');t.start('wo3');assert.deepEqual(loop.snapshot().segments.map(x=>x.connected),[true,true,false]);assert.equal(t.state().observed,false);assert.equal(t.state().attempts,0);t.end();assert.equal(t.state().active,false);});
