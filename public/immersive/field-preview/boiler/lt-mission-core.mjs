/* Fictional work-order assessment, isolated from actual industrial equipment. */
import {traceObservation} from './lt-probe.mjs';
export const MISSIONS=Object.freeze([
 Object.freeze({id:'wo1',number:'WO-SIM-01',title:'Missing level indication',source:64,link:'s1',inspect:'box'}),
 Object.freeze({id:'wo2',number:'WO-SIM-02',title:'Intermittent signal report',source:75,link:'s2',inspect:'mc',intermittent:true}),
 Object.freeze({id:'wo3',number:'WO-SIM-03',title:'Analog input unavailable',source:36,link:'s3',inspect:'plc'})
]);
const OBSERVATION_WINDOW=8;
export function createMissionTracker(trainer){
 let active=null,observed=false,visited=new Set(),diagnosed=false,attempts=0,completed=false,message='',losses=0,recoveries=0,lastObserved=null,stable=0,traceEvidence=new Map();
 function state(){
  const s=trainer.snapshot(),intermittent=!!active?.intermittent;
  const restored=!!active&&(completed||(s.complete&&s.plcLevel===s.level&&s.plcMa===s.commandMa&&(!intermittent||(s.exercise&&s.exercise.repairedAt!==null))));
  return {active:!!active,number:active?.number??'',title:active?.title??'',intermittent,observed,losses,recoveries,stable,traced:!intermittent||(traceEvidence.get('jb')===true&&traceEvidence.get('mc')===false),window:OBSERVATION_WINDOW,visited:[...visited],inspected:!!active&&visited.has(active.inspect),diagnosed,attempts,completed,restored,message};
 }
 function start(id){
  const m=MISSIONS.find(x=>x.id===id);if(!m)throw new RangeError('Unknown training work order');
  active=m;observed=false;visited=new Set();diagnosed=false;attempts=0;completed=false;losses=0;recoveries=0;lastObserved=null;stable=0;traceEvidence=new Map();
  message=m.intermittent?'Observe repeated loss and recovery in SCADA using the synthetic clock. The source remains fixed.':'Review the missing indication in SCADA before tracing the virtual signal route.';
  trainer.clearIntermittent?.();
  for(const x of trainer.snapshot().segments)if(!x.connected)trainer.setSegment(x.id,true);
  trainer.setLevel(m.source);
  if(m.intermittent)trainer.startIntermittent(m.link);else trainer.setSegment(m.link,false);
  return state();
 }
 return {state,start,observe(s=trainer.snapshot()){
  if(!active||completed)return state();
  if(!active.intermittent){if(!s.complete){observed=true;message='Signal loss observed. Inspect the 3D stations and identify the open virtual link.';}return state();}
  const e=s.exercise;if(!e)return state();
  if(lastObserved?.time===e.time&&lastObserved.good===s.complete&&lastObserved.repairedAt===e.repairedAt)return state();
  if(e.repairedAt===null){
   if(!s.complete&&lastObserved?.good!==false)losses++;
   if(s.complete&&lastObserved?.good===false)recoveries++;
   observed=losses>=2&&recoveries>=1;
   message=observed?'Repeated quality loss observed. Inspect the virtual route and record a diagnosis.':'Continue observing the synthetic signal; a temporary return does not resolve this work order.';
   stable=0;
  }else{
   if(!s.complete||s.plcLevel!==s.level||s.plcMa!==s.commandMa)stable=0;
   else if(lastObserved?.good&&lastObserved.repairedAt===e.repairedAt&&e.time===lastObserved.time+1)stable++;
   else stable=0;
   message=stable>=OBSERVATION_WINDOW?'Observation window complete. Verify the work order.':'Repair recorded. Observe a full eight synthetic seconds without a new quality loss.';
  }
  lastObserved={time:e.time,good:s.complete,repairedAt:e.repairedAt};
  return state();
 },
  visit(k){if(active&&!completed)visited.add(k);return state();},
  trace(point,s=trainer.snapshot()){if(active?.intermittent&&!completed&&!s.complete&&s.exercise?.repairedAt===null){const r=traceObservation(s,point);traceEvidence.set(point,r.reachable);}return state();},
  diagnose(id){if(!active||completed)return state();if(!trainer.snapshot().segments.some(x=>x.id===id))throw new RangeError('Unknown virtual link');if(active.intermittent&&!state().traced){message='Collect virtual trace observations while quality is BAD before recording a diagnosis.';return state();}attempts++;diagnosed=id===active.link;message=diagnosed?'Diagnosis recorded. Restore the virtual link, then verify the reading.':'Not the affected link. Review the simulated signal path and inspect its stations.';return state();},
  verify(){if(!active||completed)return state();const s=state();completed=s.observed&&s.inspected&&s.traced&&s.diagnosed&&s.restored&&(!s.intermittent||s.stable>=OBSERVATION_WINDOW);
   message=completed?'Work order complete. Virtual PLC indication matches the source.':!s.observed?'Observe the reported signal symptom in SCADA first.':!s.inspected?'Inspect the relevant 3D station.':!s.traced?'Trace the virtual route during a quality loss.':!s.diagnosed?'Record the correct diagnosis.':!s.restored?'Restore the virtual link and verify the source and PLC match.':'Observe eight consecutive synthetic seconds after the repair.';return state();},
  end(){active=null;message='';trainer.clearIntermittent?.();return state();}
 };
}
