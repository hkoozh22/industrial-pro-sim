/* Read-only logical reachability of a fictional signal graph. This is not a
   real multimeter hookup, live terminal measurement or electrical diagnosis. */
import {LT_STAGES,LT_SEGMENTS} from './lt-loop-core.mjs';
export function traceObservation(snapshot,point){
 const index=LT_STAGES.findIndex(s=>s.id===point);
 if(index<0)throw new RangeError('Unknown virtual trace point');
 const complete=LT_SEGMENTS.every(seg=>snapshot.segments.find(s=>s.id===seg.id)?.connected===true);
 const reachable=LT_SEGMENTS.slice(0,index).every(seg=>snapshot.segments.find(s=>s.id===seg.id)?.connected===true);
 return {point,label:LT_STAGES[index].label,reachable,route:reachable?'SOURCE ROUTE REACHED':'SOURCE ROUTE INTERRUPTED',loopMa:complete?snapshot.commandMa:null,sourceMa:snapshot.commandMa,complete};
}
export function createProbeTracker(){
 let station='lt',attached=false,observations=new Map(),pickCount=0;
 return {
  select(point){if(!LT_STAGES.some(s=>s.id===point))throw new RangeError('Unknown virtual trace point');station=point;attached=false;},
  observe(snapshot,point){if(point!==station)return false;attached=true;pickCount++;const r=traceObservation(snapshot,point);observations.set(point,r);return true;},
  snapshot(source){const result=attached?traceObservation(source,station):null;if(result)observations.set(station,result);return {station,attached,result,pickCount,observations:[...observations.values()].map(o=>({...o}))};},
  reset(){station='lt';attached=false;observations.clear();pickCount=0;}
 };
}
