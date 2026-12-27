import test from 'node:test';import assert from 'node:assert/strict';import {createLevelLoop} from './lt-loop-core.mjs';import {createMissionTracker,MISSIONS} from './lt-mission-core.mjs';
test('sustained isolated work orders require observed fault, inspection, diagnosis and restored shared state',()=>{
 for(const m of MISSIONS.filter(x=>!x.intermittent)){const loop=createLevelLoop(),t=createMissionTracker(loop);t.start(m.id);
  assert.equal(loop.snapshot().complete,false);assert.equal(loop.snapshot().level,m.source);
  assert.equal(t.verify().completed,false);
  t.observe();t.visit(m.inspect);t.diagnose(m.link==='s1'?'s2':'s1');
  assert.equal(t.verify().completed,false);t.diagnose(m.link);
  assert.equal(t.verify().completed,false);loop.setSegment(m.link,true);
  assert.equal(t.verify().completed,true);assert.equal(t.state().attempts,2);
 }
});
test('intermittent pattern repeats with steady virtual source, temporary recovery and ACK are not repair',()=>{
 const loop=createLevelLoop(),t=createMissionTracker(loop);t.start('wo2');t.observe();
 const samples=[];for(let i=0;i<6;i++){const s=loop.advanceIntermittent();samples.push([s.level,s.commandMa,s.plcLevel]);t.observe(s);}
 assert.deepEqual(samples,[[75,16,75],[75,16,null],[75,16,null],[75,16,75],[75,16,75],[75,16,null]]);
 assert.equal(t.state().observed,true);assert.equal(t.state().losses,2);assert.equal(t.state().recoveries,1);
 loop.setLevel(12);assert.equal(loop.snapshot().level,75);
 t.visit('mc');t.diagnose('s2');assert.equal(t.state().diagnosed,false);t.trace('jb');t.trace('mc');t.diagnose('s1');assert.equal(t.verify().completed,false);t.diagnose('s2');
 for(let i=0;i<2;i++)t.observe(loop.advanceIntermittent());assert.equal(loop.snapshot().complete,true);
 assert.equal(t.verify().completed,false);assert.equal(t.state().restored,false);
 for(let i=0;i<2;i++)t.observe(loop.advanceIntermittent());
 t.observe(loop.setSegment('s2',true));assert.equal(t.state().restored,true);
 assert.equal(t.verify().completed,false);
 for(let i=0;i<7;i++)t.observe(loop.advanceIntermittent());
 assert.equal(t.state().stable,7);assert.equal(t.verify().completed,false);
 t.observe(loop.advanceIntermittent());assert.equal(t.state().stable,8);assert.equal(t.verify().completed,true);assert.equal(t.state().attempts,2);
 t.end();assert.equal(loop.snapshot().exercise,null);assert.equal(loop.setLevel(52).plcLevel,52);
});
test('early repair and skipped observation window cannot complete the intermittent task',()=>{
 let loop=createLevelLoop(),t=createMissionTracker(loop);t.start('wo2');loop.setSegment('s2',true);t.observe();t.visit('mc');t.diagnose('s2');for(let i=0;i<8;i++)t.observe(loop.advanceIntermittent());assert.equal(t.verify().completed,false);assert.equal(t.state().observed,false);
 t.start('wo2');t.observe();for(let i=0;i<6;i++)t.observe(loop.advanceIntermittent());t.visit('mc');t.trace('jb');t.trace('mc');t.diagnose('s2');loop.setSegment('s2',true);t.observe();for(let i=0;i<8;i++)loop.advanceIntermittent();t.observe();assert.equal(t.state().stable,0);assert.equal(t.verify().completed,false);
});
test('a new loss during post-repair observation resets continuous evidence',()=>{
 const loop=createLevelLoop(),t=createMissionTracker(loop);t.start('wo2');t.observe();for(let i=0;i<6;i++)t.observe(loop.advanceIntermittent());t.visit('mc');t.trace('jb');t.trace('mc');t.diagnose('s2');t.observe(loop.setSegment('s2',true));for(let i=0;i<4;i++)t.observe(loop.advanceIntermittent());assert.equal(t.state().stable,4);t.observe(loop.setSegment('s1',false));assert.equal(t.state().stable,0);t.observe(loop.setSegment('s1',true));for(let i=0;i<7;i++)t.observe(loop.advanceIntermittent());assert.equal(t.verify().completed,false);t.observe(loop.advanceIntermittent());assert.equal(t.verify().completed,true);
});
test('new work order resets prior shared open paths and assessment state',()=>{const loop=createLevelLoop(),t=createMissionTracker(loop);t.start('wo1');t.observe();t.diagnose('s1');t.start('wo3');assert.deepEqual(loop.snapshot().segments.map(x=>x.connected),[true,true,false]);assert.equal(t.state().observed,false);assert.equal(t.state().attempts,0);t.end();assert.equal(t.state().active,false);});
