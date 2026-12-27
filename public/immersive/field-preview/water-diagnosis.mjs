// Fictional water-loop assessment, independent of real electrical procedures.
const valid=s=>Number.isFinite(s.io?.['level.source']);
const absent=s=>s.levelPV===null&&s.quality==='BAD';
const stopped=s=>s.pump===false&&s.flow===0&&s.latched===true;
const linked=s=>s.wires.some(w=>w.a==='level.source'&&w.b==='input.level');
export function createWaterDiagnosis(){
 let stage='idle',evidence={},note='';
 function snapshot(){return {stage,evidence:{...evidence},note};}
 function begin(s){if(!valid(s)||!linked(s)||!s.pump||s.quality!=='GOOD'||s.mode!=='local'){note='Start with a healthy running virtual loop in local mode.';return false;}stage='investigate';evidence={};note='A fictional signal-path fault has stopped the loop. Collect observations.';return true;}
 function record(kind,s,context={}){
  if(stage==='investigate'){
   if(kind==='station'&&stopped(s))evidence.station='Local fault lamp, pump stopped, zero flow';
   else if(kind==='input'&&valid(s)&&absent(s)&&stopped(s))evidence.input='Field signal present, PLC input NO DATA';
   else if(kind==='junction'&&context.coverOpen===true&&!linked(s)&&valid(s)&&absent(s))evidence.junction='Virtual level link open with source present';
   else {note='No matching evidence in this view. Inspect the current simulated state.';return false;}
   note='Observation recorded.';return true;
  }
  if(stage==='repair'&&kind==='input'&&linked(s)&&valid(s)&&s.quality==='GOOD'&&s.levelPV!==null&&stopped(s)){
   evidence.restored='PLC PV restored; pump remains stopped and latched';stage='restart';note='Restored signal verified. The fictional loop has not restarted.';return true;
  }
  if(stage==='restart'&&kind==='flow'&&linked(s)&&s.quality==='GOOD'&&!s.latched&&s.pump&&s.flow>0&&evidence.localStart){
   evidence.flow='Flow returned after explicit local command';stage='complete';note='Work order complete: observed, diagnosed and verified.';return true;
  }
  note='This observation does not yet satisfy the work order.';return false;
 }
 function diagnose(choice,s){if(stage!=='investigate'||!evidence.station||!evidence.input||!evidence.junction||!valid(s)||!absent(s)||linked(s)){note='Collect all three observations before diagnosis, while the fault is present.';return false;}if(choice!=='link'){note='Diagnosis does not match the observed evidence. Recheck the observations.';return false;}evidence.diagnosis='Open virtual signal path';stage='repair';note='Diagnosis supported. Restore the abstract virtual link, then verify Live I/O.';return true;}
 function localStart(s){if(stage==='restart'&&s.mode==='local'&&s.pump&&!s.latched&&s.quality==='GOOD'){evidence.localStart='Explicit virtual local start accepted';return true;}return false;}
 function end(){stage='idle';evidence={};note='';}
 return {snapshot,begin,record,diagnose,localStart,end};
}
