import assert from 'node:assert/strict';
import {createLoopNetwork,loopEdges,loopTerminals,channels} from '../public/immersive/loop-network.mjs';
const c=createLoopNetwork();assert.equal(loopEdges.length,20);assert.equal(loopTerminals.length,40);
const e=loopEdges.filter(x=>x.channel==='level');assert.equal(c.read('level.source').status,'GOOD');assert.equal(c.read('input.level').status,'OPEN_PATH');
assert.equal(c.connect(e[0].a,e[1].b).ok,false);const r=c.connect(e[0].a,e[0].b);assert.ok(r.ok);assert.equal(c.read(e[0].b).status,'GOOD');assert.equal(c.read(e[1].a).status,'GOOD');assert.equal(c.read(e[1].b).status,'OPEN_PATH');
assert.equal(c.connect(e[0].b,e[0].a).ok,false);assert.equal(c.command('local','start').ok,false);
for(const x of loopEdges.slice(1))assert.ok(c.connect(x.a,x.b).ok);
let s=c.snapshot();assert.equal(s.wires.length,20);assert.ok(s.channels.every(x=>x.complete));assert.equal(c.read('input.level').status,'GOOD');assert.equal(c.read('input.level').value,c.read('level.source').value);
assert.ok(c.command('local','start').ok);c.advance(5);s=c.snapshot();assert.ok(s.process.flow>8&&s.process.level>40&&s.process.pump);
const lost=s.wires.find(w=>w.edge===e[2].id);assert.ok(c.disconnect(lost.id));s=c.snapshot();assert.ok(s.process.latched&&!s.process.pump&&s.process.flow===0);
assert.equal(c.read(e[2].a).status,'GOOD');assert.equal(c.read(e[2].b).status,'OPEN_PATH');assert.equal(c.read('input.level').status,'OPEN_PATH');
assert.equal(c.resetFault(),false);assert.equal(c.undoLast(),true);assert.equal(c.snapshot().wires.length,20);assert.equal(c.snapshot().process.pump,false);assert.equal(c.command('local','start').ok,false);assert.ok(c.resetFault());assert.ok(c.command('local','start').ok);c.advance(2);
const out=loopEdges.filter(x=>x.channel==='pump');const broken=c.snapshot().wires.find(w=>w.edge===out[1].id);assert.ok(c.disconnect(broken.id));assert.equal(c.read(out[1].b).status,'GOOD');assert.equal(c.read(out[1].a).status,'OPEN_PATH');assert.ok(c.snapshot().process.latched);
assert.equal(c.undoLast(),true);assert.equal(c.snapshot().process.pump,false);
c.setLevelValid(false);assert.equal(c.read('input.level').status,'NO_DATA');
assert.equal(c.read('nonexistent').status,'INVALID_TERMINAL');
for(const x of loopEdges){const m=createLoopNetwork();for(const a of loopEdges)m.connect(a.a,a.b);assert.ok(m.command('local','start').ok);const id=m.snapshot().wires.find(w=>w.edge===x.id).id;m.disconnect(id);assert.equal(m.snapshot().process.latched,true);assert.equal(m.snapshot().process.pump,false);assert.equal(m.snapshot().process.flow,0);}
console.log('PASS: 20 distinct faults, 40 terminals, 5 complete multi-stage routes, analog continuity, reverse digital output direction, undo without automatic restart.');
