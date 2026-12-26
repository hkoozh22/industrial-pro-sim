/* Original, fictional process-control training model. No plant connections or OEM configuration. */
(function(){
'use strict';
const clamp=(n,lo,hi)=>Math.min(hi,Math.max(lo,n));
const DT=5, CAPACITY=1000, MAX_INFLOW=90, KP=3, KI=.035;
const defaults=()=>({setpoint:50,outflow:45,mode:'auto',manual:50,scenario:'healthy',scale:100,pump:true});
const initial=()=>({time:0,level:50,valve:50,command:50,integral:50,limited:false});
function validConfig(c){return c&&Number.isFinite(c.setpoint)&&c.setpoint>=5&&c.setpoint<=95&&Number.isFinite(c.outflow)&&c.outflow>=0&&c.outflow<=90&&['auto','manual'].includes(c.mode)&&Number.isFinite(c.manual)&&c.manual>=0&&c.manual<=100&&['healthy','bias','open'].includes(c.scenario)&&[80,100,120].includes(c.scale)&&typeof c.pump==='boolean';}
function measure(s,c){
 if(!validConfig(c)||!s||!Number.isFinite(s.level))return null;
 if(c.scenario==='open')return {field:null,current:0,raw:null,pv:null,quality:'BAD',delta:null};
 const field=clamp(s.level+(c.scenario==='bias'?10:0),0,100);
 const current=4+16*field/100,raw=Math.round(10000*(current-4)/16),pv=raw/10000*c.scale;
 return {field,current,raw,pv,quality:'GOOD',delta:pv-s.level};
}
const flow=(s,c)=>c.pump?MAX_INFLOW*s.valve/100:0;
function rates(s,c){const inlet=flow(s,c),inventory=clamp(s.level,0,100)*CAPACITY/100,availableRate=inventory*60/DT+inlet,outlet=clamp(c.outflow,0,availableRate),capacityRate=(CAPACITY-inventory)*60/DT,excess=Math.max(0,inlet-outlet-capacityRate);return {inlet,outlet,excess};}
function advance(s,c){
 if(!validConfig(c)||!s||![s.time,s.level,s.valve,s.command,s.integral].every(Number.isFinite))return null;
 const read=measure(s,c);let command=s.command,integral=s.integral;
 if(c.mode==='manual'){command=c.manual;if(read.pv!==null)integral=clamp(command-KP*(c.setpoint-read.pv),0,100);}
 else if(read.pv!==null){
  const error=c.setpoint-read.pv,proposed=integral+KI*DT*error,trial=KP*error+proposed;
  if((trial>=100&&error>0)||(trial<=0&&error<0))integral=clamp(integral,0,100);
  else integral=clamp(proposed,0,100);
  command=clamp(KP*error+integral,0,100);
 }
 const valve=clamp(s.valve+.35*(command-s.valve),0,100),r=rates({level:s.level,valve},c);
 const rawLevel=s.level+(r.inlet-r.outlet-r.excess)*(DT/60)/CAPACITY*100;
 return {time:s.time+DT,level:clamp(rawLevel,0,100),valve,command,integral,limited:r.outlet<c.outflow||r.excess>0,excess:r.excess};
}
const el=(p,tag,cls,txt)=>{const x=document.createElement(tag);if(cls)x.className=cls;if(txt!==undefined)x.textContent=txt;p.append(x);return x;};
const fmt=(v,d=1)=>Number.isFinite(v)?v.toFixed(d):'—';
const sourceLinks=[['Emerson — level transmitter reference','https://www.emerson.com/en/measurement-instrumentation/products/rosemount-3408-level-transmitter-non-contacting-radar'],['Rockwell Automation — process PID overview','https://www.rockwellautomation.com/en-us/docs/factorytalk-design-workbench/1-00-00/ftdw-help-ditamap/micro800-controller/micro800-instruction-set/process-control-instructions/pid-instruction/what-is-pid-control.html']];
function mount(parent,ctx){
 const root=el(parent,'section','loopTrainer');root.setAttribute('aria-label','Integrated level-control loop simulator');
 const heading=el(root,'div','loopHeader');const hc=el(heading,'div');el(hc,'small','loopKicker','PROCESS CONTROL · LIVE TRAINING MODEL');el(hc,'h2','','Integrated level-control loop');el(hc,'p','','Follow the measured level from the vessel to the analog signal, input scaling, controller and final element. All values are fictional and disconnected from plant equipment.');
 const runState=el(heading,'span','loopState','PAUSED · TRAINING');
 const layout=el(root,'div','loopLayout'),pid=el(layout,'section','loopDiagram');el(pid,'h3','','Process and signal path');
 const viewBar=el(pid,'div','loopViewTabs');const sceneButton=el(viewBar,'button','chip','3D plant view');sceneButton.type='button';const pidButton=el(viewBar,'button','chip','P&ID view');pidButton.type='button';let scene=null,viewMode='diagram';
 const draw=el(pid,'div','loopPlant');
 const svg=`<svg viewBox="0 0 900 360" role="img" aria-label="Fictional tank level-control loop with inlet valve, level transmitter, analog input and controller"><defs><linearGradient id="loopTankFill" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#197d85" stop-opacity=".86"/><stop offset="1" stop-color="#24bec1" stop-opacity=".36"/></linearGradient><clipPath id="loopTankClip"><rect x="60" y="115" width="200" height="210" rx="22"/></clipPath><marker id="loopArrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse"><path d="M0 0L10 5L0 10Z" fill="#358c92"/></marker></defs><g vector-effect="non-scaling-stroke"><path d="M160 22V115" class="loopPipe"/><path d="M160 325V342H290" class="loopPipe" marker-end="url(#loopArrow)"/><path d="M160 14V22" class="loopPipe"/><rect x="60" y="115" width="200" height="210" rx="22" class="loopVessel"/><g clip-path="url(#loopTankClip)"><rect id="loop-liquid" x="60" y="220" width="200" height="105" fill="url(#loopTankFill)"/><path id="loop-liquid-line" d="M60 220H260" stroke="#42d2d0" stroke-width="3"/></g><path d="M79 150h14m-14 35h14m-14 35h14m-14 35h14m-14 35h14" class="loopTick"/><text x="160" y="150" text-anchor="middle" class="loopSvgTag">V-101</text><text x="160" y="203" text-anchor="middle" id="loop-svg-level" class="loopSvgReading">50.0%</text><text x="160" y="221" text-anchor="middle" class="loopSvgTiny">TRUE INVENTORY</text><path d="M142 57L178 79V57L142 79Z" class="loopValve"/><rect x="180" y="47" width="30" height="21" rx="4" class="loopDevice"/><path d="M180 57H166" class="loopLink"/><text x="100" y="57" class="loopSvgTag">LV-101</text><text x="210" y="27" class="loopSvgTiny">INLET</text><text x="225" y="341" id="loop-svg-outlet" class="loopSvgTiny">OUTLET 45.0 L/min</text><path d="M260 160H295" class="loopPipe thin"/><circle cx="322" cy="160" r="27" class="loopDevice"/><text x="322" y="165" text-anchor="middle" class="loopSvgTag">LT</text><text x="322" y="204" text-anchor="middle" class="loopSvgTiny">101</text><path id="loop-signal-path" d="M349 160H392" class="loopSignal"/><rect x="392" y="112" rx="8" width="140" height="95" class="loopDevice"/><text x="462" y="139" text-anchor="middle" class="loopSvgTag">AI-01</text><text x="462" y="158" text-anchor="middle" class="loopSvgTiny">0–10000 SAMPLE</text><text x="462" y="185" text-anchor="middle" id="loop-svg-raw" class="loopSvgReading">5000</text><path d="M532 160H582" class="loopSignal"/><rect x="582" y="90" width="220" height="145" rx="8" class="loopDevice"/><text x="692" y="119" text-anchor="middle" class="loopSvgTag">LIC-101</text><text x="610" y="150" class="loopSvgTiny">PV</text><text x="772" y="150" text-anchor="end" id="loop-svg-pv" class="loopSvgReading">50.0%</text><text x="610" y="188" class="loopSvgTiny">MV</text><text x="772" y="188" text-anchor="end" id="loop-svg-mv" class="loopSvgReading">50.0%</text><path d="M692 90V58H210" class="loopSignal" marker-end="url(#loopArrow)"/><text x="456" y="49" text-anchor="middle" class="loopSvgTiny">SIMULATED OUTPUT COMMAND</text><text x="369" y="145" text-anchor="middle" id="loop-svg-ma" class="loopSvgTiny">12.00 mA</text></g></svg>`;
 draw.innerHTML=svg;
 const note=el(pid,'p','loopNote','Solid pipes: fictional fluid flow. Dashed links: conceptual signal path, not terminal wiring or vendor configuration.');
 const sceneHost=el(pid,'div','loopSceneHost');sceneHost.hidden=true;
 function showView(wanted){if(wanted==='scene'&&!window.SA_PLANT_SCENE)wanted='diagram';if(wanted==='scene'&&!scene){sceneHost.hidden=false;scene=window.SA_PLANT_SCENE.mount(sceneHost,{openReference:id=>{pause();ctx.openReference(id);},setControl:(k,v)=>{if(!fields[k])return;fields[k].value=String(v);readControls();},toggleRun:()=>run.click(),advance:()=>one.click(),reset:()=>reset.click()});if(!scene.available)wanted='diagram';}
 viewMode=wanted;draw.hidden=note.hidden=wanted==='scene';sceneHost.hidden=wanted!=='scene';layout.classList.toggle('sceneActive',wanted==='scene');sceneButton.setAttribute('aria-pressed',String(wanted==='scene'));pidButton.setAttribute('aria-pressed',String(wanted==='diagram'));if(wanted==='scene')scene?.render();}
 sceneButton.onclick=()=>{showView('scene');paint();};pidButton.onclick=()=>showView('diagram');if(!window.SA_PLANT_SCENE)sceneButton.disabled=true;
 const obs=el(layout,'section','loopFace');el(obs,'h3','','Controller faceplate');const status=el(obs,'div','loopBadge','SIGNAL GOOD');status.setAttribute('role','status');
 const faceGrid=el(obs,'div','loopFaceGrid');const values={};
 const metric=(p,key,label,unit)=>{const b=el(p,'div','loopMetric');b.dataset.loopMetric=key;el(b,'small','',label);const z=el(b,'strong','','—');if(unit)el(b,'span','',unit);values[key]=z;};
 metric(faceGrid,'sp','SP','%');metric(faceGrid,'pv','PV','%');metric(faceGrid,'mv','MV command','%');metric(faceGrid,'valve','Valve feedback','%');metric(faceGrid,'error','SP − PV','pp');metric(faceGrid,'diff','PV − reference','pp');
 let config=defaults(),state=initial(),history=[],timer=null;
 const stage=el(root,'div','loopStages');
 const st=(name,caption)=>{const b=el(stage,'section','loopStage');el(b,'small','loopKicker',caption);el(b,'h3','',name);return b;};
 const process=st('Vessel V-101','01 · PROCESS');metric(process,'level','True level','%');metric(process,'inflow','Actual inlet','L/min');metric(process,'outflow','Actual outlet','L/min');metric(process,'outflowDemand','Outlet demand','L/min');metric(process,'volume','Inventory','L');
 const tx=st('LT-101','02 · TRANSMITTER');metric(tx,'field','Sensed level','%');metric(tx,'ma','Loop current','mA');
 const ai=st('AI-01','03 · INPUT SCALING');metric(ai,'raw','Raw sample','count');metric(ai,'scaled','Scaled PV','%');
 const fin=st('LV-101','04 · FINAL ELEMENT');metric(fin,'demand','Demand','%');metric(fin,'actual','Measured travel','%');metric(fin,'pump','Pump sample state','');metric(fin,'valveState','Valve sample state','');
 const controls=el(root,'section','loopControls');el(controls,'h3','','Training inputs and observations');
 const controlGrid=el(controls,'div','loopControlGrid'),fields={};
 function input(label,key,type,items,min,max){
  const field=el(controlGrid,'label','loopField');el(field,'span','',label);let control;
  if(type==='select'){control=el(field,'select');for(const [value,txt] of items){const o=el(control,'option','',txt);o.value=value;}}
  else{control=el(field,'input');control.type='number';control.min=String(min);control.max=String(max);control.step='1';}
  control.id='loop-control-'+key;field.htmlFor=control.id;control.value=String(config[key]);fields[key]=control;
  control.addEventListener(type==='select'?'change':'input',readControls);
 }
 input('Setpoint (%)','setpoint','number',null,5,95);
 input('Outlet demand (L/min)','outflow','number',null,0,90);
 input('Controller mode','mode','select',[['auto','AUTO · illustrative PI'],['manual','MANUAL · sample only']]);
 input('Manual command (%)','manual','number',null,0,100);
 input('Measurement condition','scenario','select',[['healthy','Healthy sample'],['bias','Sensor bias +10 pp'],['open','Open signal · no PV']]);
 input('AI upper span (%)','scale','select',[['100','0–100 · matched'],['80','0–80 · mismatch'],['120','0–120 · mismatch']]);
 input('Pump sample state','pump','select',[['true','RUNNING'],['false','STOPPED']]);
 const actions=el(controls,'div','loopActions');const run=el(actions,'button','primary','Run simulation');run.type='button';
 const one=el(actions,'button','chip','Advance 5 s');one.type='button';
 const reset=el(actions,'button','chip','Reset training sample');reset.type='button';
 const clock=el(actions,'small','loopClock','Simulation time · 0 s');const validation=el(controls,'p','loopValidation','');
 const observation=el(root,'section','loopObservation');el(observation,'small','loopKicker','MEASUREMENT EVIDENCE');const ot=el(observation,'h3','','');const od=el(observation,'p','','');od.setAttribute('aria-live','polite');
 const trend=el(root,'section','loopTrend');el(trend,'h3','','Recent simulated trend');const legend=el(trend,'div','loopLegend');
 for(const [c,label] of [['#199eaa','Reference level'],['#f3a350','PV'],['#6d92d9','SP'],['#b29fea','Valve travel']]){const x=el(legend,'span','','');const sw=el(x,'i');sw.style.background=c;el(x,'span','',label);}
 const plot=el(trend,'div','loopPlot');el(trend,'p','loopNote','One sample per 5 simulated seconds. A gap in the PV trace means no verified measurement.');
 const info=el(root,'details','loopBasis');el(info,'summary','','Model basis and limitations');el(info,'p','','Fictional well-mixed vessel: 1000 L capacity; maximum inlet 90 L/min; modeled pump permits inlet flow proportional to valve travel when running, zero inlet flow when stopped; level integrates inlet minus actual inventory-limited outlet at each 5 s step; any capacity excess is excluded from vessel inventory and explicitly marked as an unmodeled boundary. Fixed illustrative PI coefficients and valve lag are not tuning advice. On an invalid simulated signal, AUTO holds its previous numerical command solely to demonstrate the missing-data state, not to represent any real fail action.');
 const links=el(root,'div','loopSources');for(const [label,url] of sourceLinks){const a=el(links,'a','ref',label+' ↗');a.href=url;a.target='_blank';a.rel='noopener noreferrer';}
 for(const id of ['a29','a138','w37','w4','w35','w26','a304']){
  if(id==='a304')continue;const title=ctx.findReference(id);if(title){const b=el(links,'button','chip',title);b.type='button';b.onclick=()=>{pause();ctx.openReference(id);};}
 }
 function readControls(){
  const value=k=>fields[k].value;const number=k=>value(k).trim()===''?NaN:Number(value(k));
  const c={setpoint:number('setpoint'),outflow:number('outflow'),mode:value('mode'),manual:number('manual'),scenario:value('scenario'),scale:Number(value('scale')),pump:value('pump')==='true'};
  if(!validConfig(c)){validation.textContent='Enter a valid training value within the displayed range.';pause();one.disabled=true;run.disabled=true;return false;}
  validation.textContent='';one.disabled=false;run.disabled=false;
  if(config.mode==='manual'&&c.mode==='auto'){const r=measure(state,c);if(r.pv!==null)state.integral=clamp(state.command-KP*(c.setpoint-r.pv),0,100);}
  config=c;fields.manual.disabled=config.mode!=='manual';paint();return true;
 }
 function pause(){if(timer!==null){clearInterval(timer);timer=null;}run.textContent='Run simulation';runState.textContent='PAUSED · TRAINING';if(scene?.available)scene.update({running:false});}
 function step(){if(!root.isConnected){pause();return;}const next=advance(state,config);if(!next)return;state=next;record();paint();}
 function record(){const r=measure(state,config);history.push({t:state.time,level:state.level,pv:r.pv,sp:config.setpoint,valve:state.valve});if(history.length>60)history.shift();}
 function trendPath(key){const left=43,top=14,h=114,w=610;const first=history[0]?.t??0,last=history.at(-1)?.t??0;let path='',lastValid=false;for(const r of history){if(!Number.isFinite(r[key])){lastValid=false;continue;}const x=left+w*(last===first?0:(r.t-first)/(last-first)),y=top+h*(1-clamp(r[key],0,120)/120);path+=(lastValid?'L':'M')+x.toFixed(2)+' '+y.toFixed(2)+' ';lastValid=true;}return path;}
 function paint(){
  const r=measure(state,config);if(!r)return;
  const flows=rates(state,config);const map={sp:config.setpoint,pv:r.pv,mv:state.command,valve:state.valve,error:r.pv===null?null:config.setpoint-r.pv,diff:r.delta,level:state.level,inflow:flows.inlet,outflow:flows.outlet,outflowDemand:config.outflow,volume:CAPACITY*state.level/100,field:r.field,ma:r.current,raw:r.raw,scaled:r.pv,demand:state.command,actual:state.valve};
  const valveState=state.valve<.05?'CLOSED':state.valve>99.95?'OPEN':'PART OPEN';
  if(scene?.available)scene.update({level:state.level,ma:r.current,valve:state.valve,valveState,inflow:flows.inlet,outflow:flows.outlet,outflowDemand:config.outflow,excess:flows.excess,volume:CAPACITY*state.level/100,raw:r.raw,pv:r.pv,pump:config.pump,command:state.command,setpoint:config.setpoint,mode:config.mode,manual:config.manual,scenario:config.scenario,time:state.time,running:timer!==null});
  for(const [k,z] of Object.entries(values))z.textContent=k==='pump'?(config.pump?'RUNNING':'STOPPED'):k==='valveState'?valveState:fmt(map[k],k==='ma'?2:k==='raw'?0:1);
  const h=210*state.level/100,y=325-h;draw.querySelector('#loop-liquid').setAttribute('y',String(y));draw.querySelector('#loop-liquid').setAttribute('height',String(h));draw.querySelector('#loop-liquid-line').setAttribute('d','M60 '+y+'H260');
  draw.querySelector('#loop-svg-level').textContent=fmt(state.level)+'%';draw.querySelector('#loop-svg-outlet').textContent='OUTLET '+fmt(flows.outlet)+' L/min';draw.querySelector('#loop-svg-ma').textContent=r.quality==='BAD'?'0 mA · BAD':fmt(r.current,2)+' mA';draw.querySelector('#loop-svg-raw').textContent=fmt(r.raw,0);draw.querySelector('#loop-svg-pv').textContent=r.pv===null?'BAD':fmt(r.pv)+'%';draw.querySelector('#loop-svg-mv').textContent=fmt(state.command)+'%';draw.querySelector('#loop-signal-path').classList.toggle('bad',r.quality==='BAD');
  status.textContent=r.quality==='BAD'?'SIGNAL BAD · PV MISSING':config.scale!==100?'SIGNAL PRESENT · SCALING MISMATCH':config.scenario==='bias'?'SIGNAL PRESENT · MEASUREMENT BIAS':'SIGNAL GOOD · SAMPLE';status.classList.toggle('bad',r.quality==='BAD');status.classList.toggle('warn',r.quality==='GOOD'&&(config.scale!==100||config.scenario==='bias'));
  clock.textContent='Simulation time · '+state.time+' s';
  if(r.quality==='BAD'){ot.textContent='Current is absent; the controller PV is unverified.';od.textContent='The fictional open signal reads 0 mA. The PV and raw sample are unavailable; AUTO holds its previous value only in this teaching model.';}
  else if(config.scenario==='bias'){ot.textContent='The transmitter differs from the reference.';od.textContent='The signal can remain inside 4–20 mA even when the sensed level is biased. Compare the independent reference, sensed value and scaled PV separately.';}
  else if(config.scale!==100){ot.textContent='Current and field level agree; input scaling does not.';od.textContent='The same raw sample is converted using a mismatched upper span. The controller sees a different PV even with a valid current.';}
  else{ot.textContent='The reference, transmitter and controller agree within rounding.';od.textContent='Change setpoint or outlet demand, then advance the simulation to compare measured level, controller output and actual valve travel.';}
  if(state.limited||flows.outlet<config.outflow||flows.excess>0)od.textContent+=' The sample is bounded by available inventory/capacity; any unmet outlet demand or excess inflow is a model boundary, not a real operating prediction.';
  const first=history[0]?.t??0,last=history.at(-1)?.t??0;
  plot.innerHTML='<svg viewBox="0 0 680 160" role="img" aria-label="Simulated process level, PV, setpoint and valve travel over time"><g class="loopTrendGrid"><path d="M43 14H653M43 52H653M43 90H653M43 128H653"/><text x="6" y="17">120</text><text x="13" y="55">80</text><text x="13" y="93">40</text><text x="20" y="131">0</text><text x="43" y="150">'+first+' s</text><text x="653" y="150" text-anchor="end">'+last+' s</text></g>'+[['level','#199eaa'],['pv','#f3a350'],['sp','#6d92d9'],['valve','#b29fea']].map(([k,c])=>'<path d="'+trendPath(k)+'" fill="none" stroke="'+c+'" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>').join('')+'</svg>';
 }
 run.onclick=()=>{if(timer!==null){pause();return;}if(!readControls())return;timer=setInterval(step,800);run.textContent='Pause simulation';runState.textContent='RUNNING · TRAINING';paint();};
 one.onclick=()=>{pause();if(readControls())step();};reset.onclick=()=>{pause();config=defaults();state=initial();history=[];for(const k of Object.keys(fields))fields[k].value=String(config[k]);record();readControls();};
 showView(window.SA_PLANT_SCENE?'scene':'diagram');record();readControls();
}
 window.SA_LOOP_LAB={mount,model:Object.freeze({defaults,initial,measure,advance,validConfig,flow,rates})};
})();