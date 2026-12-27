/* Fictional work-order assessment, isolated from actual industrial equipment. */
export const MISSIONS=Object.freeze([
 Object.freeze({id:'wo1',number:'WO-SIM-01',title:'Missing level indication',source:64,link:'s1',inspect:'box'}),
 Object.freeze({id:'wo2',number:'WO-SIM-02',title:'Intermittent signal report',source:75,link:'s2',inspect:'mc'}),
 Object.freeze({id:'wo3',number:'WO-SIM-03',title:'Analog input unavailable',source:36,link:'s3',inspect:'plc'})
]);
export function createMissionTracker(trainer){
 let active=null,observed=false,visited=new Set(),diagnosed=false,attempts=0,completed=false,message='';
 function state(){
  const s=trainer.snapshot();return {active:!!active,number:active?.number??'',title:active?.title??'',observed,visited:[...visited],inspected:!!active&&visited.has(active.inspect),diagnosed,attempts,completed,restored:!!active&&(completed||(s.complete&&s.plcLevel===s.level&&s.plcMa===s.commandMa)),message};
 }
 function start(id){
  const m=MISSIONS.find(x=>x.id===id);if(!m)throw new RangeError('Unknown training work order');
  active=m;observed=false;visited=new Set();diagnosed=false;attempts=0;completed=false;message='Review the missing indication in SCADA before tracing the virtual signal route.';
  for(const x of trainer.snapshot().segments)if(!x.connected)trainer.setSegment(x.id,true);
  trainer.setLevel(m.source);trainer.setSegment(m.link,false);
  return state();
 }
 return {state,start,observe(s=trainer.snapshot()){if(active&&!completed&&!s.complete){observed=true;message='Signal loss observed. Inspect the 3D stations and identify the open virtual link.';}return state();},
  visit(k){if(active&&!completed)visited.add(k);return state();},
  diagnose(id){if(!active||completed)return state();if(!trainer.snapshot().segments.some(x=>x.id===id))throw new RangeError('Unknown virtual link');attempts++;diagnosed=id===active.link;message=diagnosed?'Diagnosis recorded. Restore the virtual link, then verify the reading.':'Not the affected link. Review the simulated signal path and inspect its stations.';return state();},
  verify(){if(!active||completed)return state();const s=state();completed=s.observed&&s.inspected&&s.diagnosed&&s.restored;
   message=completed?'Work order complete. Virtual PLC indication matches the source.':!s.observed?'Observe the missing reading in SCADA first.':!s.inspected?'Inspect the relevant 3D station.':!s.diagnosed?'Record the correct diagnosis.':'Restore the virtual link and verify the source and PLC match.';return state();},
  end(){active=null;message='';return state();}
 };
}
