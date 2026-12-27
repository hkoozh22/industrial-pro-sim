/* Fictional training game only. No real boiler operating procedures, permissive
   thresholds, fuel/ignition logic, physical wiring or plant connection. */
export const READY_ITEMS=Object.freeze([
 {id:'brief',label:'Training brief reviewed'},
 {id:'field',label:'Virtual field observation recorded'},
 {id:'signal',label:'Simulated signal available'}
]);
export const GAME_SEQUENCE=Object.freeze(['Validate training readiness','Synchronize virtual indicators','Enable simulated motion']);
const faultLink='s2';
export function createTripGame(trainer){
 let phase='idle',clock=0,seq=-1,seqTicks=0,runTicks=0,restart=false,checks={},evidence={},events=[],samples=[],attempts=0,blocked=0,acked=false,diagnosis=false,completed=false,notice='';
 const log=(text,kind='event')=>{events.push({time:clock,kind,text});};
 const snapshot=()=>trainer.snapshot();
 const record=()=>{const x=snapshot();samples.push({time:clock,source:x.level,pv:x.complete?x.plcLevel:null});if(samples.length>100)samples.shift();};
 const ready=()=>READY_ITEMS.every(x=>checks[x.id])&&snapshot().complete;
 function state(){
  const x=snapshot();return {phase,active:phase!=='idle',clock,seq,restart,checks:{...checks,signal:!!checks.signal&&x.complete},ready:ready(),evidence:{...evidence},attempts,blocked,acked,diagnosis,completed,notice,events:events.map(e=>({...e})),samples:samples.map(e=>({...e})),source:x.level,receiver:x.complete?x.plcLevel:null,current:x.complete?x.plcMa:null,sourceMa:x.commandMa,quality:x.complete?'GOOD':'NO DATA',running:phase==='running'||phase==='complete',alarm:phase==='trip'||phase==='diagnosed',score:completed?Math.max(0,100-10*Math.max(0,attempts-1)-5*blocked):null};
 }
 function fail(message){blocked++;notice=message;return false;}
 function begin(){
  phase='stopped';clock=0;seq=-1;seqTicks=0;runTicks=0;restart=false;checks={};evidence={};events=[];samples=[];attempts=blocked=0;acked=diagnosis=completed=false;notice='Review the training readiness and inspect the virtual field device.';
  trainer.clearIntermittent();for(const s of snapshot().segments)trainer.setSegment(s.id,true);trainer.setLevel(52);log('Mission loaded — simulated unit stopped');record();return state();
 }
 function confirmBrief(){if(phase!=='stopped')return false;checks.brief=true;log('Training brief reviewed');return true;}
 function observeField(point){
  const x=snapshot();
  if(phase==='stopped'&&point==='level'&&x.complete){if(!checks.field)log('Virtual LT field reading observed');checks.field=true;notice='Field observation recorded.';return true;}
  if(phase==='trip'&&!x.complete&&point==='level'){if(!evidence.source)log('Field source remains available');evidence.source=true;notice='Source reading recorded.';return true;}
  if(phase==='trip'&&!x.complete&&point==='mc'){if(!evidence.receiver)log('Virtual receiver observation: NO DATA');evidence.receiver=true;notice='Receiver observation recorded.';return true;}
  return false;
 }
 function checkSignal(){if(phase!=='stopped')return false;if(!snapshot().complete)return fail('The fictional signal check is not available.');checks.signal=true;log('Virtual signal check passed');return true;}
 function start(){
  if(phase!=='stopped')return fail('The mission must be stopped and ready before starting.');
  if(!ready())return fail('Readiness incomplete. Review the outstanding checks.');
  phase='sequence';seq=0;seqTicks=0;notice='Training sequence active.';log((restart?'Restart':'Start')+' requested');log(GAME_SEQUENCE[seq]);return true;
 }
 function trip(){
  phase='trip';acked=false;notice='Unexpected stop. Review DCS and gather evidence.';
  trainer.setSegment(faultLink,false);record();log('Unexpected simulated stop — indication unavailable','alarm');
 }
 function tick(){
  if(phase==='idle'||phase==='complete')return state();
  clock++;
  if(phase==='sequence'){
   if(!ready()){phase='stopped';seq=-1;notice='Readiness lost. Sequence stopped.';log(notice,'alarm');}
   else if(++seqTicks>=2){seqTicks=0;seq++;if(seq===GAME_SEQUENCE.length){phase=restart?'complete':'running';completed=restart;runTicks=0;notice=restart?'Mission complete. Simulated running state restored.':'Simulated running state established.';log(notice);}else log(GAME_SEQUENCE[seq]);}
  }else if(phase==='running'){
   if(!snapshot().complete||++runTicks>=30)trip();
  }
  record();return state();
 }
 function observeDcs(){if(phase==='trip'&&!snapshot().complete){if(!evidence.dcs)log('DCS loss of indication observed');evidence.dcs=true;return true;}return false;}
 function acknowledge(){if(phase!=='trip'&&phase!=='diagnosed')return false;if(!acked)log('Alarm acknowledged; unit remains stopped');acked=true;return true;}
 function diagnose(choice){
  if(phase!=='trip'||!evidence.dcs||!evidence.source||!evidence.receiver)return fail('Collect DCS, field source and receiver observations first.');
  attempts++;if(choice!=='virtual-route'){notice='Diagnosis does not match the evidence.';log('Diagnosis rejected');return false;}
  diagnosis=true;phase='diagnosed';notice='Diagnosis accepted. Visit the virtual receiver station for correction.';log('Diagnosis accepted: interrupted virtual indication route');return true;
 }
 function repair(point){
  if(phase!=='diagnosed'||point!=='mc'||!diagnosis||snapshot().complete)return fail('A verified diagnosis and affected virtual station are required.');
  trainer.setSegment(faultLink,true);if(!snapshot().complete)return fail('Virtual signal remains unavailable.');
  phase='repaired';notice='Signal restored; the simulated unit remains stopped. Verify the receiver.';log('Virtual route restored — still stopped');record();return true;
 }
 function verify(){
  const s=snapshot();if(phase!=='repaired'||!s.complete||s.plcLevel!==s.level)return fail('Matching restored virtual indication is required.');
  evidence.restored=true;restart=true;checks={brief:true};phase='stopped';seq=-1;notice='Repair verified. Repeat virtual field and signal checks, then restart.';log('Repair verified; restart readiness reset');return true;
 }
 function end(){phase='idle';trainer.clearIntermittent();for(const s of snapshot().segments)trainer.setSegment(s.id,true);trainer.setLevel(52);return state();}
 return {state,begin,confirmBrief,observeField,checkSignal,start,tick,observeDcs,acknowledge,diagnose,repair,verify,end};
}
