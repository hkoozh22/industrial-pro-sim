import assert from 'node:assert/strict';
import {createWaterRig,endpoints,colors} from '../public/immersive/wire-rig-core.mjs';
import {virtualIoRows,virtualLevelPercent} from '../public/immersive/scada-panel.mjs';
const rig=createWaterRig();
const get=id=>virtualIoRows(rig.snapshot()).find(r=>r.id===id);
assert.equal(get('level').quality,'BAD');
for(const e of endpoints.filter(e=>e.side==='field'))rig.connect(e.id,endpoints.find(x=>x.side==='controller'&&x.kind===e.kind).id,colors[0]);
rig.command('local','start');rig.advance(4);
assert.equal(virtualIoRows(rig.snapshot()).filter(r=>r.quality==='GOOD').length,5);
assert.equal(get('level').source,get('level').received);assert.match(get('level').detail,/Field \d+\.\d+ mA · Input \d+\.\d+ mA/);
assert.equal(get('pump').source,'ON');assert.equal(get('pump').received,'ON');assert.equal(get('feedback').received,'ON');
const w=rig.snapshot().wires.find(w=>w.a==='level.source');rig.disconnect(w.id);
assert.notEqual(get('level').source,'NO DATA');assert.equal(get('level').received,'NO DATA');assert.equal(get('level').quality,'BAD');
assert.equal(get('pump').received,'OFF');assert.equal(get('pump').quality,'GOOD');assert.equal(get('feedback').received,'OFF');assert.equal(rig.snapshot().flow,0);
rig.acknowledgeAlarms();assert.equal(get('level').received,'NO DATA');
rig.connect('level.source','input.level',colors[0]);assert.equal(get('level').received,get('level').source);assert.equal(get('pump').received,'OFF');assert.equal(rig.snapshot().latched,true);
rig.resetFault();assert.equal(get('pump').received,'OFF');rig.command('local','start');rig.advance(4);assert.equal(get('feedback').received,'ON');
rig.setLevelValid(false);assert.equal(get('level').source,'NO DATA');assert.equal(get('level').received,'NO DATA');
assert.equal(get('level').detail,'Field NO DATA · Input NO DATA');
assert.equal(get('pump').received,'OFF');
console.log('PASS named virtual I/O, missing input vs valid source, no auto restart, invalid source, OFF not BAD');

// A binary floating-point half-tenth must not make a valid field signal disagree with PLC PV.
for(let cents=0;cents<=10000;cents++){const value=cents/100;assert.equal(virtualLevelPercent(value/100),value.toFixed(1));}
assert.equal(virtualLevelPercent(null),'NO DATA');
for(let i=0;i<240;i++){rig.setLevelValid(true);rig.advance(.25);const state=rig.snapshot();if(state.levelPV!==null)assert.equal(Number((state.io['level.source']*100).toFixed(2)),state.levelPV);}
console.log('PASS all 10001 centi-percent display boundaries; shared quantized signal basis');
