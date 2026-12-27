// Read-only fictional signal observation; never an electrical measurement procedure.
import {virtualLevelPercent} from './scada-panel.mjs';
const points={source:{tag:'LT-701',label:'Field source',key:'level.source'},receiver:{tag:'PLC-SIM',label:'Received virtual input',key:'input.level'}};
export function probeReading(s,id){
 const p=points[id];if(!p)throw new RangeError('Unknown virtual observation point');const value=s.io?.[p.key];const good=Number.isFinite(value);
 return {id,tag:p.tag,label:p.label,scan:s.tick,time:s.simTime,quality:good?'GOOD':'NO DATA',percent:good?virtualLevelPercent(value):'—',current:good?(4+16*value).toFixed(2):'—'};
}
export function createProbeLog(){
 let items=[];
 function capture(s,id){const reading=probeReading(s,id);items=[reading,...items].slice(0,8);return reading;}
 function snapshot(){
  const source=items.find(x=>x.id==='source'),receiver=items.find(x=>x.id==='receiver');let comparison='Capture one reading at each observation point.';
  if(source&&receiver){if(source.scan!==receiver.scan)comparison='Different scans: values are historical observations, not a simultaneous comparison.';
   else if(source.quality==='GOOD'&&receiver.quality==='GOOD')comparison=source.percent===receiver.percent&&source.current===receiver.current?'Same-scan readings agree.':'Same-scan readings differ.';
   else if(source.quality==='GOOD')comparison='Same scan: field source present; receiving signal unavailable.';
   else comparison='Same scan: source unavailable; receiver '+(receiver.quality==='GOOD'?'present.':'unavailable.');}
  return {items:items.map(x=>({...x})),comparison};
 }
 return {capture,snapshot,clear(){items=[];}};
}
