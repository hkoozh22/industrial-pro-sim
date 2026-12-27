/* Independent educational experiment, not real industrial controller settings.
   Each run starts with the exact same fictional rig state and disturbance. */
import {createWaterRig,endpoints,colors} from '../wire-rig-core.mjs';
export const PID_CASES=Object.freeze([
 Object.freeze({label:'Balanced PI',color:'#70e4ba',tuning:Object.freeze({kp:2.1,ki:.48,kd:0})}),
 Object.freeze({label:'High integral',color:'#f0b76c',tuning:Object.freeze({kp:.4,ki:3,kd:0})}),
 Object.freeze({label:'Damped PID',color:'#b5a3ff',tuning:Object.freeze({kp:5,ki:.25,kd:3})})
]);
export function compareVirtualPid(){
 const setpoint=55,load=5,seconds=300;
 const runs=PID_CASES.map(def=>{
  const rig=createWaterRig();for(const e of endpoints.filter(e=>e.side==='field'))rig.connect(e.id,endpoints.find(x=>x.side==='controller'&&x.kind===e.kind).id,colors[0]);
  rig.command('local','start');rig.selectControlMode('auto');rig.setTuning(def.tuning);rig.setSetpoint(setpoint);rig.setDemand(load);
  let previous=rig.snapshot().level,crossings=0;
  const points=[{time:0,pv:previous,out:rig.snapshot().controllerOutput}];
  for(let t=1;t<=seconds;t++){rig.advance(1);const v=rig.snapshot();if((previous-setpoint)*(v.level-setpoint)<0)crossings++;previous=v.level;points.push({time:t,pv:v.level,out:v.controllerOutput});}
  const last=rig.snapshot(),peak=Math.max(...points.map(p=>p.pv));
  return {label:def.label,color:def.color,points,crossings,peak,finalPv:last.level,finalError:Math.abs(last.level-setpoint),latched:last.latched};
 });
 return {setpoint,load,seconds,runs};
}
