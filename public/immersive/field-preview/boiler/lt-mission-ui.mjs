import {createMissionTracker} from './lt-mission-core.mjs';
export function createMissionView({trainer,onScada,onLoop}){
 const t=createMissionTracker(trainer),q=id=>document.getElementById(id),dialog=q('missionDialog');
 function render(){const s=t.state();dialog.dataset.active=String(s.active);dialog.dataset.completed=String(s.completed);q('missionActive').hidden=!s.active;q('missionTitle').textContent=s.number+' · '+s.title;q('missionStatus').textContent=s.completed?'COMPLETE':s.active?'IN PROGRESS':'READY';q('missionFeedback').textContent=s.message;q('missionAttempts').textContent=String(s.attempts);
  q('missionReport').textContent=s.intermittent?'Operator report: PLC level quality drops briefly and returns; the virtual source remains stable. Observe the pattern, locate the affected route, and verify the repair.':'Operator report: the simulated PLC level indication is unavailable. Locate the affected virtual link and restore a matching reading.';
  q('missionObserveLabel').textContent=s.intermittent?'Observe recurring quality loss and recovery':'Observe signal loss in SCADA';
  q('missionTraceRow').hidden=!s.intermittent;q('missionTrace').textContent=s.traced?'DONE':'PENDING';q('missionTrace').dataset.done=String(s.traced);q('missionStableRow').hidden=!s.intermittent;q('missionStable').textContent=Math.min(s.stable,s.window)+' / '+s.window+' s';q('missionStable').dataset.done=String(s.stable>=s.window);
  for(const [id,ok] of [['missionObserve',s.observed],['missionInspect',s.inspected],['missionDiagnosed',s.diagnosed],['missionRestored',s.restored]]){const el=q(id);el.textContent=ok?'DONE':'PENDING';el.dataset.done=String(ok);}
  q('missionVerify').disabled=s.completed;q('missionDiagnose').disabled=s.completed;q('missionChoice').disabled=s.completed;q('missionStart').textContent=s.active?'Start new work order':'Start work order';}
 q('missionStart').onclick=()=>{t.start(q('missionSelect').value);q('missionChoice').value='';render();};
 q('missionDiagnose').onclick=()=>{if(q('missionChoice').value)t.diagnose(q('missionChoice').value);render();};
 q('missionVerify').onclick=()=>{t.verify();render();};q('missionClose').onclick=()=>dialog.close();
 q('missionEnd').onclick=()=>{t.end();render();};
 q('missionSCADA').onclick=()=>{dialog.close();onScada();};q('missionLoop').onclick=()=>{dialog.close();onLoop();};
 return {end(){t.end();render();},open(){render();dialog.showModal();},observe(s){t.observe(s);if(dialog.open)render();},visit(k){t.visit(k);if(dialog.open)render();},trace(point,s){t.trace(point,s);if(dialog.open)render();},refresh(){if(dialog.open)render();}};
}
