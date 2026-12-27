/* Original, isolated educational signal model. No plant connection, real circuit
   topology or safety logic. This is an abstract virtual 4–20 mA observation path. */
export const LT_STAGES=Object.freeze([
 Object.freeze({id:'lt',label:'LT-501',role:'Field transmitter'}),
 Object.freeze({id:'jb',label:'JB-501',role:'Junction box'}),
 Object.freeze({id:'mc',label:'MC-SIM',role:'Virtual marshalling'}),
 Object.freeze({id:'plc',label:'PLC-SIM',role:'Virtual analog input'})
]);
export const LT_SEGMENTS=Object.freeze([
 Object.freeze({id:'s1',from:'lt',to:'jb',label:'Field → JB'}),
 Object.freeze({id:'s2',from:'jb',to:'mc',label:'JB → Marshalling'}),
 Object.freeze({id:'s3',from:'mc',to:'plc',label:'Marshalling → PLC'})
]);
const ids=new Set(LT_SEGMENTS.map(s=>s.id)),points=new Set(LT_STAGES.map(s=>s.id));
export function levelToMa(percent){
 if(typeof percent!=='number'||!Number.isFinite(percent)||percent<0||percent>100)throw new RangeError('Simulated level must be 0–100%');
 return Math.round((4+16*percent/100)*100)/100;
}
export function createLevelLoop(){
 let level=52,links=new Map(LT_SEGMENTS.map(s=>[s.id,true])),events=[],sequence=0;
 const record=(text)=>{events.unshift({sequence:++sequence,text});events=events.slice(0,8);};
 const snapshot=()=>{
  const complete=LT_SEGMENTS.every(s=>links.get(s.id)),commandMa=levelToMa(level);
  return {level,commandMa,complete,quality:complete?'GOOD':'BAD / OPEN PATH',plcMa:complete?commandMa:null,plcLevel:complete?level:null,
   segments:LT_SEGMENTS.map(s=>({...s,connected:links.get(s.id)})),events:events.map(e=>({...e}))};
 };
 return {snapshot,setLevel(value){levelToMa(value);if(value!==level){level=value;record('Virtual source set to '+level.toFixed(1)+'%');}return snapshot();},
 setSegment(id,connected){if(!ids.has(id)||typeof connected!=='boolean')throw new TypeError('Invalid virtual link');if(links.get(id)!==connected){links.set(id,connected);record(LT_SEGMENTS.find(s=>s.id===id).label+(connected?' restored':' disconnected'));}return snapshot();},
 measure(id){if(!points.has(id))throw new RangeError('Unknown virtual observation point');const s=snapshot();return {point:id,status:s.complete?'GOOD':'OPEN PATH',value:s.complete?s.commandMa:null,unit:'mA'};},
 reset(){level=52;links=new Map(LT_SEGMENTS.map(s=>[s.id,true]));events=[];sequence=0;return snapshot();}};
}
