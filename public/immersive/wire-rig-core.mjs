/* Original isolated fictional water-loop trainer. No live I/O or real wiring standards. */
const endpoints=Object.freeze([
 {id:'level.source',label:'Level signal',side:'field',kind:'level'},
 {id:'input.level',label:'I · LEVEL',side:'controller',kind:'level'},
 {id:'local.source',label:'Local command',side:'field',kind:'command'},
 {id:'input.local',label:'I · LOCAL',side:'controller',kind:'command'},
 {id:'output.pump',label:'Q · PUMP',side:'controller',kind:'pump'},
 {id:'pump.command',label:'Pump command',side:'field',kind:'pump'},
 {id:'pump.feedback',label:'Pump feedback',side:'field',kind:'feedback'},
 {id:'input.feedback',label:'I · FEEDBACK',side:'controller',kind:'feedback'},
 {id:'output.valve',label:'Q · VALVE',side:'controller',kind:'valve'},
 {id:'valve.command',label:'Valve command',side:'field',kind:'valve'}
].map(Object.freeze));
const colors=Object.freeze(['#44c8f0','#eec55d','#e88b71','#95dfaa','#d7b4f2']);
const terminal=id=>endpoints.find(e=>e.id===id);
const clamp=(x,lo,hi)=>Math.max(lo,Math.min(hi,x));
const round=(v,d=2)=>Number(v.toFixed(d));
const REQUIRED=['level','command','pump','feedback','valve'];
export {endpoints,colors};
export function createWaterRig(){
 let wires=[],serial=0,tick=0,mode='local',request=false,latched=false,levelValid=true,level=40,pump=false,valve=0,flow=0,output=false,events=[],reason='READY TO WIRE';
 let simTime=0,controlMode='fixed',setpoint=55,manualOutput=72,controllerOutput=0,demand=2,integral=0;
 let valveCondition='normal',trackingSeconds=0;
 const tuning={kp:2.1,ki:.48,kd:0};let previousLevel=level,rate=0;const history=[],alarms=new Map();
 const log=(type,detail)=>{events.push({tick,time:round(simTime,3),type,detail});if(events.length>80)events.shift();};
 const connected=kind=>wires.some(w=>terminal(w.a).kind===kind&&terminal(w.b).kind===kind);
 function connect(a,b,color=colors[0]){
  const x=terminal(a),y=terminal(b);
  if(!x||!y||a===b||x.side===y.side||x.kind!==y.kind)return {ok:false,reason:'INCOMPATIBLE TRAINING TERMINALS'};
  if(!colors.includes(color))return {ok:false,reason:'INVALID COLOUR'};
  if(wires.some(w=>w.a===a||w.b===a||w.a===b||w.b===b))return {ok:false,reason:'TERMINAL ALREADY CONNECTED'};
  const wire={id:'W'+(++serial),a:x.side==='field'?a:b,b:x.side==='field'?b:a,color};
  wires.push(wire);log('WIRE_ADD',wire.id);scan(0);return {ok:true,id:wire.id};
 }
 function disconnect(id){const i=wires.findIndex(w=>w.id===id);if(i<0)return false;wires.splice(i,1);log('WIRE_REMOVE',id);scan(0);return true;}
 function quality(){return levelValid&&connected('level')?'GOOD':'BAD';}
 function faults(){const f=REQUIRED.filter(k=>!connected(k)).map(k=>'OPEN '+k.toUpperCase());if(!levelValid)f.push('LEVEL SIGNAL INVALID');return f;}
 function scan(dt=0){
  if(!Number.isFinite(dt)||dt<0||dt>1)throw new RangeError('rig tick is 0–1 synthetic seconds');
  tick++;simTime+=dt;
  if(dt>0){const raw=(level-previousLevel)/dt;rate+=(raw-rate)*Math.min(1,dt/.75);previousLevel=level;}
  const missing=faults(),ready=missing.length===0&&level<94;
  if((request||output||pump)&&!ready){if(!latched)log('FAULT',missing.join(', ')||'INVENTORY HIGH');latched=true;request=false;}
  output=request&&ready&&!latched;
  const previous=pump;pump=output&&connected('pump');
  if(pump!==previous)log('FEEDBACK',pump?'PUMP RUNNING':'PUMP STOPPED');
  let desired=0;
  if(output&&connected('valve')){
   if(controlMode==='fixed')desired=72;
   else if(controlMode==='manual')desired=manualOutput;
   else{const error=setpoint-level,base=18,{kp,ki,kd}=tuning;let proposed=base+kp*error+integral-kd*rate;if(dt>0&&((proposed>0&&proposed<100)||(proposed<=0&&error>0)||(proposed>=100&&error<0)))integral=clamp(integral+ki*error*dt,-100,100);desired=clamp(base+kp*error+integral-kd*rate,0,100);}
  }
  controllerOutput=desired;const target=valveCondition==='limited'?Math.min(45,controllerOutput):controllerOutput;
  const openingRate=valveCondition==='slow'?5:35,closingRate=valveCondition==='slow'?5:55;
  if(dt>0){valve=clamp(valve+clamp(target-valve,-closingRate*dt,openingRate*dt),0,100);flow=pump?12*valve/100:0;level=clamp(level+(flow-(level>0?demand:0))*dt*.06,0,100);}
  else flow=pump?12*valve/100:0;
  // Fictional diagnostic observation only; no actual protection or trip recommendation.
  if(valveCondition!=='normal'&&output&&Math.abs(controllerOutput-valve)>12){trackingSeconds+=dt;}else trackingSeconds=0;
  reason=latched?'FAULT LATCHED':!ready?(missing.length?'WIRE / SIGNAL INCOMPLETE':'INVENTORY HIGH'):output?'RUNNING':'READY';
  evalAlarms();if(dt>0){history.push({time:round(simTime,3),level:round(level),pv:quality()==='GOOD'?round(level):null,sp:setpoint,controllerOutput:round(controllerOutput),valve:round(valve),flow:round(flow),demand,pump});if(history.length>240)history.shift();}
  return snapshot();
 }
 function evalAlarms(){
  const conditions={'PV_BAD':quality()!=='GOOD','OPEN_PATH':REQUIRED.some(k=>!connected(k)),'HIGH_INVENTORY':level>=94,'FAULT_LATCH':latched,'VALVE_TRACKING':trackingSeconds>=3};
  for(const [id,on] of Object.entries(conditions)){const prev=alarms.get(id);if(on&&!prev){alarms.set(id,{id,active:true,acknowledged:false,firstTick:tick,firstTime:round(simTime,3)});log('ALARM_ACTIVE',id);}else if(!on&&prev){alarms.delete(id);log('ALARM_CLEAR',id);}}
 }
 function acknowledgeAlarms(){let n=0;for(const a of alarms.values())if(!a.acknowledged){a.acknowledged=true;n++;log('ALARM_ACK',a.id);}return n;}
 function selectControlMode(value){
  if(!['fixed','manual','auto'].includes(value))return false;if(value===controlMode)return true;
  if(value==='manual')manualOutput=output?controllerOutput:manualOutput;
  if(value==='auto')integral=output?clamp(controllerOutput-18-tuning.kp*(setpoint-level)+tuning.kd*rate,-100,100):0;
  controlMode=value;log('CONTROLLER_MODE',value.toUpperCase());scan(0);return true;
 }
 // Fictional normalized tuning constants for this local educational plant model only.
 function setTuning(values){
  const {kp,ki,kd}=values||{};if(![kp,ki,kd].every(Number.isFinite)||kp<0||kp>12||ki<0||ki>4||kd<0||kd>8)return false;
  if(controlMode==='auto'&&output)integral=clamp(controllerOutput-18-kp*(setpoint-level)+kd*rate,-100,100);
  Object.assign(tuning,{kp,ki,kd});log('TUNING','Virtual Kp '+kp+' / Ki '+ki+' / Kd '+kd);scan(0);return true;
 }
 function setSetpoint(value){if(!Number.isFinite(value)||value<10||value>85)return false;setpoint=value;log('SETPOINT',String(value));scan(0);return true;}
 function setManualOutput(value){if(controlMode!=='manual'||!Number.isFinite(value)||value<0||value>100)return false;manualOutput=value;log('MANUAL_OUTPUT',String(value));scan(0);return true;}
 function setValveCondition(value){if(!['normal','limited','slow'].includes(value))return false;if(value===valveCondition)return true;valveCondition=value;trackingSeconds=0;log('VALVE_EXERCISE',value.toUpperCase());scan(0);return true;}
 function setDemand(value){if(!Number.isFinite(value)||value<0||value>12)return false;demand=value;log('LOAD',String(value));scan(0);return true;}
 function command(source,action){
  if(!['local','remote'].includes(source)||!['start','stop'].includes(action))return {ok:false,reason:'INVALID COMMAND'};
  if(source!==mode){log('COMMAND_BLOCKED',source.toUpperCase()+' not selected');return {ok:false,reason:'SOURCE NOT SELECTED'};}
  if(action==='stop'){request=false;log('COMMAND','STOP '+source);scan(0);return {ok:true};}
  if(latched||faults().length||level>=94){log('COMMAND_BLOCKED','START conditions incomplete');return {ok:false,reason:latched?'RESET REQUIRED':'PERMISSIVE INCOMPLETE'};}
  request=true;log('COMMAND','START '+source);scan(0);return {ok:true};
 }
 function selectMode(value){if(!['local','remote'].includes(value))return false;if(value===mode)return true;request=false;mode=value;log('MODE',value.toUpperCase());scan(0);return true;}
 function setLevelValid(value){levelValid=Boolean(value);log('SIGNAL',levelValid?'LEVEL RESTORED':'LEVEL INVALID');scan(0);}
 function resetFault(){if(faults().length||level>=94||request||pump)return false;latched=false;log('RESET','Manual simulated reset');scan(0);return true;}
 function advance(seconds){if(!Number.isFinite(seconds)||seconds<0||seconds>60)throw new RangeError('advance 0–60 simulated seconds');for(let remain=seconds;remain>1e-8;){const dt=Math.min(.25,remain);scan(dt);remain-=dt;}return snapshot();}
 function signal(id){
  const e=terminal(id);if(!e)return null;
  if(e.kind==='level'){if(!levelValid||e.side==='controller'&&!connected('level'))return null;return round(level/100,4);}
  if(e.kind==='command'){if(e.side==='controller'&&!connected('command'))return null;return Number(mode==='local'&&request);}
  if(e.kind==='feedback'){if(e.side==='controller'&&!connected('feedback'))return null;return Number(pump);}
  if(e.kind==='pump'){if(e.side==='field'&&!connected('pump'))return null;return Number(output);}
  if(e.kind==='valve'){if(e.side==='field'&&!connected('valve'))return null;return Number(output);}
  return null;
 }
 function snapshot(){return {tick,simTime:round(simTime,3),controlMode,tuning:{...tuning},setpoint,manualOutput:round(manualOutput),controllerOutput:round(controllerOutput),demand,alarms:[...alarms.values()].map(a=>({...a})),history:history.map(h=>({...h})),mode,request,latched,level:round(level),levelPV:quality()==='GOOD'?round(level):null,quality:quality(),pump,feedback:connected('feedback')?pump:null,valve:round(valve),valveCondition,travelError:round(controllerOutput-valve),trackingSeconds:round(trackingSeconds),flow:round(flow),output,reason,faults:faults(),wires:wires.map(w=>({...w})),io:Object.fromEntries(endpoints.map(e=>[e.id,signal(e.id)])),events:events.map(e=>({...e}))};}
 scan(0);
 return {connect,disconnect,command,selectMode,setLevelValid,resetFault,advance,snapshot,signal,selectControlMode,setSetpoint,setManualOutput,setDemand,acknowledgeAlarms,setTuning,setValveCondition};
}
