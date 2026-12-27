/* Original SCADA workbench for an isolated virtual water loop. Never a real plant controller. */
const NS='http://www.w3.org/2000/svg';
const add=(p,t,v,c)=>{const e=document.createElement(t);if(v!=null)e.textContent=v;if(c)e.className=c;p.append(e);return e;};
const svg=(p,t,a={})=>{const e=document.createElementNS(NS,t);for(const [k,v] of Object.entries(a))e.setAttribute(k,v);p.append(e);return e;};
const text=(p,x,y,v,a={})=>{const e=svg(p,'text',{x,y,...a});e.textContent=v;return e;};
const btn=(p,t,aria,fn)=>{const b=add(p,'button',t);b.type='button';b.setAttribute('aria-label',aria);b.onclick=fn;return b;};
const round=(n,d=1)=>Number.isFinite(n)?n.toFixed(d):'NO DATA';
const alarmNames={PV_BAD:'Level signal unavailable',OPEN_PATH:'Signal path incomplete',HIGH_INVENTORY:'Training inventory high',FAULT_LATCH:'Virtual interlock latched',VALVE_TRACKING:'Virtual valve travel deviation'};
// Normalize the same two-decimal virtual level before one-decimal display.
export const virtualLevelPercent=v=>Number.isFinite(v)?Number((v*100).toFixed(2)).toFixed(1):'NO DATA';
// Read-only fictional signal monitor. Named training channels, not real PLC addresses.
export function virtualIoRows(p){
 const io=p.io??{};
 const analog=v=>Number.isFinite(v)?virtualLevelPercent(v)+' %':'NO DATA';
 const milli=v=>Number.isFinite(v)?(4+16*v).toFixed(2)+' mA':'NO DATA';
 const digital=v=>v===null||v===undefined?'NO DATA':v===1?'ON':'OFF';
 const row=(id,tag,name,type,a,b,detail)=>({id,tag,name,type,source:a,received:b,detail,quality:b==='NO DATA'?'BAD':'GOOD'});
 const level=io['level.source'],input=io['input.level'];
 return [
 row('level','LT-701','Field signal → virtual input','AI',analog(level),analog(input),'Field '+milli(level)+' · Input '+milli(input)),
 row('local','LCS-701','Local request → virtual input','DI',digital(io['local.source']),digital(io['input.local']),p.mode==='local'?'Local source selected':'Remote source selected'),
 row('feedback','P-701','Pump feedback → virtual input','DI',digital(io['pump.feedback']),digital(io['input.feedback']),p.pump?'Pump running':'Pump stopped'),
 row('pump','P-701','Virtual output → pump command','DO',digital(io['output.pump']),digital(io['pump.command']),p.pump?'Pump running':'Pump stopped'),
 row('valve','LV-701','Virtual output → valve enable','DO',digital(io['output.valve']),digital(io['valve.command']),'Requested '+round(p.controllerOutput,1)+' % · Actual '+round(p.valve,1)+' %')
 ];
}
export function mountScadaPanel(host,source,options={}){
 let tab='overview',clockOverride=null,feedback='',lastEventSignature='',fixedView=null;
 const ioEnabled=options.virtualIo===true;
 const tuningEnabled=options.trainingTuning===true&&typeof source.setTuning==='function';
 const valveEnabled=options.valveExercise===true&&typeof source.setValveCondition==='function';
 host.classList.add('sa-scada');host.replaceChildren();
 const read=()=>{const a=source.snapshot();return a.process??a;};
 const effectiveClock=(p=read())=>clockOverride===null?Boolean(p.pump||p.valve>0):clockOverride;
 const dispatch=(fn,ok='Command accepted',fail='Command blocked')=>{const result=fn();feedback=typeof result==='object'&&result!==null?'ok'in result?(result.ok?ok:result.reason??fail):ok:result===false?fail:ok;paint();options.onChange?.();return result;};
 const header=add(host,'header',null,'scada-head');const title=add(header,'div');add(title,'small','SA ENGINEERING / WATER LOOP 701');add(title,'h2','Virtual SCADA');const runStatus=add(header,'b','STOPPED','scada-status');
 const controlBar=add(host,'div',null,'scada-actionbar');
 const sourceSelect=add(controlBar,'select');sourceSelect.setAttribute('aria-label','SCADA command source');for(const [id,label] of [['local','Local station'],['remote','SCADA remote']]){const o=add(sourceSelect,'option',label);o.value=id;}
 sourceSelect.onchange=()=>dispatch(()=>source.selectMode(sourceSelect.value),'Command source selected');
 const startBtn=btn(controlBar,'START','SCADA start',()=>dispatch(()=>source.command('remote','start'),'Remote start accepted'));
 const stopBtn=btn(controlBar,'STOP','SCADA stop',()=>dispatch(()=>source.command('remote','stop'),'Remote stop accepted'));
 const resetBtn=btn(controlBar,'RESET','SCADA reset fault',()=>dispatch(()=>source.resetFault(),'Fault reset','Reset blocked: restore the signal paths'));
 const ackBtn=btn(controlBar,'ACK alarms','SCADA acknowledge alarms',()=>dispatch(()=>source.acknowledgeAlarms(),'Alarms acknowledged'));
 const clockBtn=btn(controlBar,'Run clock','Toggle simulation clock',()=>{clockOverride=!effectiveClock();paint();options.onChange?.();});
 const alarmBar=add(host,'div','No active alarms','scada-alarm-strip');alarmBar.setAttribute('role','status');
 const tabs=add(host,'nav',null,'scada-tabbar');const tabButtons={};const tabDefs=[['overview','Overview'],['trends','Trends'],['events','Events (SOE)'],['cause','Cause & effect']];if(tuningEnabled){tabDefs.push(['tuning','PID lab']);host.dataset.tuningEnabled='true';}if(valveEnabled){tabDefs.push(['valve','Valve lab']);host.dataset.valveEnabled='true';}if(ioEnabled){tabDefs.splice(1,0,['io','Live I/O']);host.dataset.ioEnabled='true';}for(const [id,label] of tabDefs)tabButtons[id]=btn(tabs,label,'SCADA '+label,()=>setTab(id));
 const body=add(host,'div',null,'scada-body');
 const sections={};for(const [id] of tabDefs){const s=add(body,'section',null,'scada-view');s.dataset.view=id;sections[id]=s;}
 const overview=sections.overview;const syn=add(overview,'div',null,'scada-synoptic');
 const d=svg(syn,'svg',{viewBox:'0 0 700 330',role:'img','aria-label':'Original live water-loop process synoptic'});
 svg(d,'rect',{x:0,y:0,width:700,height:330,rx:12,fill:'#10252d'});
 const pipeBase=svg(d,'g',{stroke:'#5e7781','stroke-width':10,fill:'none','stroke-linecap':'round','stroke-linejoin':'round'});
 svg(pipeBase,'path',{d:'M28 180 H105 M175 180 H280 M350 180 H430 V88 H495'});
 svg(pipeBase,'path',{d:'M560 265 V297 H665'});
 const flowLine=svg(d,'path',{d:'M28 180 H105 M175 180 H280 M350 180 H430 V88 H495',class:'scada-flow','stroke-dasharray':'8 14'});
 const outletLine=svg(d,'path',{d:'M560 265 V297 H665',class:'scada-flow outlet','stroke-dasharray':'8 14'});
 const pump=svg(d,'circle',{cx:140,cy:180,r:36,fill:'#203b47',stroke:'#96b3bc','stroke-width':3});
 const rotor=svg(d,'g',{class:'scada-pump-rotor'});svg(rotor,'path',{d:'M128 164 L155 180 L128 196 Z',fill:'#b0d9d0'});svg(rotor,'circle',{cx:140,cy:180,r:4,fill:'#102a36'});
 const valve=svg(d,'path',{d:'M280 161 L350 199 L350 161 L280 199 Z',fill:'#667980',stroke:'#aac0c7','stroke-width':2.5});svg(d,'line',{x1:315,y1:159,x2:315,y2:128,stroke:'#a9c1c7','stroke-width':4});svg(d,'rect',{x:296,y:112,width:38,height:16,rx:5,fill:'#355966',stroke:'#abc4cc'});
 const tank=svg(d,'rect',{x:495,y:48,width:130,height:217,rx:12,fill:'#203b46',stroke:'#a6c1c8','stroke-width':3});
 const water=svg(d,'rect',{x:499,y:180,width:122,height:81,rx:5,fill:'#37a7b6'});
 for(const y of [90,134,178,222])svg(d,'line',{x1:617,y1:y,x2:626,y2:y,stroke:'#b8d2d5','stroke-width':1.4});
 const lt=text(d,560,38,'LT-701 · VIRTUAL LEVEL',{'text-anchor':'middle',class:'scada-svg-tag'});
 const level=text(d,560,145,'—',{'text-anchor':'middle',class:'scada-svg-value'});
 const pv=text(d,560,165,'PV —',{'text-anchor':'middle',class:'scada-svg-tag'});
 const inlet=text(d,207,166,'FT-701 · —',{'text-anchor':'middle',class:'scada-svg-value'});
 text(d,140,127,'P-701',{'text-anchor':'middle',class:'scada-svg-tag'});const pumpState=text(d,140,237,'STOPPED',{'text-anchor':'middle',class:'scada-svg-value'});
 text(d,315,83,'LV-701',{'text-anchor':'middle',class:'scada-svg-tag'});const valvePos=text(d,315,237,'0 %',{'text-anchor':'middle',class:'scada-svg-value'});
 text(d,28,158,'SUPPLY',{'text-anchor':'start',class:'scada-svg-tag'});const demand=text(d,642,282,'—',{'text-anchor':'middle',class:'scada-svg-value'});text(d,642,318,'VIRTUAL LOAD',{'text-anchor':'middle',class:'scada-svg-tag'});
 const output=text(d,28,45,'Q PUMP 0',{'text-anchor':'start',class:'scada-svg-value'}),qual=text(d,28,66,'INPUT NO DATA',{'text-anchor':'start',class:'scada-svg-tag'});
 const face=add(overview,'section',null,'scada-faceplate');add(face,'h3','LIC-701 · Virtual level control');const faceModes=add(face,'div',null,'scada-modebar');const fm={};for(const [id,l] of [['fixed','Demo'],['auto','Auto'],['manual','Manual']])fm[id]=btn(faceModes,l,'SCADA controller '+id,()=>dispatch(()=>source.selectControlMode(id),'Controller '+l+' selected'));
 const values=add(face,'div',null,'scada-face-values');const fv={};for(const [id,l] of [['pv','PV'],['sp','SP'],['out','OUT']]){const b=add(values,'div');add(b,'small',l);fv[id]=add(b,'b','—');}
 const inputs=add(face,'div',null,'scada-face-inputs');
 const spRow=add(inputs,'label','Setpoint (%)','scada-input');const sp=add(spRow,'input');sp.type='number';sp.min='10';sp.max='85';sp.step='1';sp.value='55';sp.setAttribute('aria-label','SCADA level setpoint');btn(spRow,'Apply','SCADA apply setpoint',()=>dispatch(()=>source.setSetpoint(Number(sp.value)),'Setpoint updated','Setpoint outside virtual model range'));
 const manRow=add(inputs,'label','Manual output (%)','scada-input');const man=add(manRow,'input');man.type='range';man.min='0';man.max='100';man.step='1';man.value='72';man.setAttribute('aria-label','SCADA manual output');const manVal=add(manRow,'b','72 %');man.oninput=()=>{manVal.textContent=man.value+' %';};man.onchange=()=>dispatch(()=>source.setManualOutput(Number(man.value)),'Manual output updated');
 const disturbance=add(overview,'section',null,'scada-faceplate');add(disturbance,'h3','Demand disturbance');const dist=add(disturbance,'label','Virtual outlet load (u/s)','scada-input');const ds=add(dist,'input');ds.type='range';ds.min='0';ds.max='12';ds.step='.5';ds.value='2';ds.setAttribute('aria-label','SCADA load disturbance');const dv=add(dist,'b','2 u/s');ds.oninput=()=>{dv.textContent=ds.value+' u/s';};ds.onchange=()=>dispatch(()=>source.setDemand(Number(ds.value)),'Outlet load updated');btn(disturbance,'Step disturbance','SCADA step disturbance',()=>dispatch(()=>source.setDemand(Math.min(12,read().demand+3)),'Step disturbance applied'));
 const exercises=add(overview,'div',null,'scada-actionbar');if(options.prepare)btn(exercises,'Prepare intact circuit','SCADA prepare training circuit',()=>dispatch(()=>options.prepare(),'Training circuit prepared; start manually'));btn(exercises,'+5 s','SCADA advance five seconds',()=>dispatch(()=>source.advance(5),'Advanced five simulated seconds'));btn(exercises,'Lose PV','SCADA inject level signal loss',()=>dispatch(()=>source.setLevelValid(false),'Virtual level signal lost'));btn(exercises,'Restore PV','SCADA restore level signal',()=>dispatch(()=>source.setLevelValid(true),'Virtual level signal restored'));
 const charts=sections.trends;const chartDefs=[{name:'Inventory / measured PV / SP (%)',max:100,series:[['level','#7aa8d9','Inventory'],['pv','#77ebbc','PV'],['sp','#f3ca78','SP']]},{name:'Controller output / valve position (%)',max:100,series:[['controllerOutput','#f3ca78','OUT'],['valve','#77ebbc','Valve']]},{name:'Inlet flow / load (u/s)',max:12,series:[['flow','#77ebbc','Flow'],['demand','#e7a18d','Demand']]}];const chartNodes=chartDefs.map(def=>{const card=add(charts,'div',null,'scada-trend-card');add(card,'h3',def.name);const legend=add(card,'div',null,'scada-legend');for(const [,color,label] of def.series){const n=add(legend,'span',label);n.style.borderLeft='3px solid '+color;}const chart=svg(card,'svg',{viewBox:'0 0 600 160',role:'img','aria-label':def.name});return {...def,chart};});
 const events=sections.events;add(events,'p','Newest first. Time is the simulated scan timestamp, not a real-world event clock.','scada-muted');const eventTable=add(events,'table',null,'scada-event-table');const er=add(eventTable,'thead');const eh=add(er,'tr');for(const h of ['Time','Scan','Event','Detail'])add(eh,'th',h);const eb=add(eventTable,'tbody');
 const causes=sections.cause;add(causes,'h3','Current training cause & effect');add(causes,'p','Acknowledging an alarm does not restore a signal, clear a latch or start equipment.','scada-muted');const causeGrid=add(causes,'div',null,'scada-cause-grid');
 let tuningFields=null,tuningStatus=null,tuningMode=null,tuningPV=null,tuningSP=null,tuningOut=null;
 if(tuningEnabled){
  const page=sections.tuning,card=add(page,'section',null,'scada-faceplate scada-tuning-settings');add(card,'h3','LIC-701 · Virtual PID tuning lab');
  add(card,'p','Change normalized constants only in this fictional water model. Compare response to the same setpoint or outlet-load change; these values are not industrial tuning recommendations.','scada-muted');
  const values=add(card,'div',null,'scada-face-values');
  for(const [label,key] of [['PV','pv'],['SP','sp'],['OUT','out']]){const c=add(values,'div');add(c,'small',label);const b=add(c,'b','—');if(key==='pv')tuningPV=b;else if(key==='sp')tuningSP=b;else tuningOut=b;}
  tuningMode=add(card,'p','Controller mode','scada-muted');tuningFields={};
  for(const [key,label,max] of [['kp','Proportional Kp',12],['ki','Integral Ki',4],['kd','Derivative Kd',8]]){const row=add(card,'label',label,'scada-input');const inp=add(row,'input');inp.type='number';inp.min='0';inp.max=String(max);inp.step='.05';inp.setAttribute('aria-label','Virtual '+key+' tuning');tuningFields[key]=inp;}
  let draftDirty=false;for(const inp of Object.values(tuningFields))inp.oninput=()=>{draftDirty=true;};const apply=values=>{draftDirty=false;return dispatch(()=>source.setTuning(values),'Virtual tuning applied','Invalid virtual tuning constants');};
  const actions=add(card,'div',null,'scada-actionbar');btn(actions,'Apply settings','Apply virtual PID tuning',()=>apply(Object.fromEntries(['kp','ki','kd'].map(k=>[k,tuningFields[k].value===''?NaN:Number(tuningFields[k].value)]))));btn(actions,'Select AUTO','Select auto for tuning',()=>dispatch(()=>source.selectControlMode('auto'),'Auto selected'));
  const lab=add(page,'section',null,'scada-faceplate scada-tuning-exercise');add(lab,'h3','Compare example responses');add(lab,'p','Balanced PI, higher integral action (more repeated setpoint crossings in this synthetic model), and PID with derivative damping. Apply a preset, change the same setpoint or load, then inspect Trends.','scada-muted');
  const presets=add(lab,'div',null,'scada-actionbar scada-tuning-presets');for(const [label,preset] of [['Balanced PI',{kp:2.1,ki:.48,kd:0}],['High integral',{kp:.4,ki:3,kd:0}],['Damped PID',{kp:5,ki:.25,kd:3}]])btn(presets,label,'Tuning preset '+label,()=>apply(preset));
  add(lab,'h3','Observe the response');tuningStatus=add(lab,'p','','scada-muted');const act=add(lab,'div',null,'scada-actionbar');btn(act,'+30 s','Advance tuning simulation thirty seconds',()=>dispatch(()=>source.advance(30),'Advanced thirty simulated seconds'));btn(act,'View trends','Tuning response trends',()=>setTab('trends'));btn(act,'Setpoint / load','Tuning overview controls',()=>setTab('overview'));
  if(typeof options.compareTuning==='function'){
   let comparisonReport=null;const compareBtn=btn(act,'Compare all presets','Compare virtual PID presets',()=>{comparison.hidden=false;if(comparisonReport){drawComparison(comparisonReport);return;}compareBtn.disabled=true;comparisonSummary.textContent='Calculating three independent synthetic traces…';setTimeout(()=>{try{comparisonReport=options.compareTuning();drawComparison(comparisonReport);}catch(e){comparisonSummary.textContent='Comparison unavailable. Try again.';}finally{compareBtn.disabled=false;}},20);});
   const comparison=add(page,'section',null,'scada-faceplate scada-comparison');comparison.hidden=true;
   add(comparison,'h3','Independent preset comparison');add(comparison,'p','Same synthetic initial inventory, setpoint and load. Does not change the active workshop.','scada-muted');
   const comparisonSummary=add(comparison,'p','','scada-muted'),legend=add(comparison,'div',null,'scada-legend');
   const chart=svg(comparison,'svg',{viewBox:'0 0 600 220',role:'img','aria-label':'Comparison of three simulated PID process responses'});
   const table=add(comparison,'table',null,'scada-event-table scada-compare-metrics');const tr=add(add(table,'thead'),'tr');for(const v of ['Preset','Peak PV','Crossings','Final error'])add(tr,'th',v);const results=add(table,'tbody');
   function drawComparison(report){
    chart.replaceChildren();legend.replaceChildren();results.replaceChildren();comparisonSummary.textContent='Initial inventory '+report.runs[0].points[0].pv+'% · SP '+report.setpoint+'% · load '+report.load+' synthetic u/s · '+report.seconds+' s';
    svg(chart,'rect',{x:0,y:0,width:600,height:220,rx:7,fill:'#102a35'});
    const ymin=Math.max(0,Math.floor(Math.min(...report.runs.flatMap(r=>r.points.map(p=>p.pv)))/10)*10-5),ymax=Math.min(100,Math.ceil(Math.max(...report.runs.flatMap(r=>r.points.map(p=>p.pv)))/10)*10+5);
    const y=v=>195-(v-ymin)/(ymax-ymin)*175;
    for(let i=0;i<=5;i++){const value=ymin+(ymax-ymin)*i/5;svg(chart,'path',{d:'M38 '+y(value)+' H587',stroke:'#33525e','stroke-width':1});text(chart,30,y(value)+3,round(value,0)+'%',{'text-anchor':'end',class:'scada-axis'});}
    svg(chart,'path',{d:'M38 '+y(report.setpoint)+' H587',stroke:'#e9e9e1','stroke-width':1.6,'stroke-dasharray':'4 4'});
    for(const r of report.runs){const n=add(legend,'span',r.label);n.style.borderLeft='3px solid '+r.color;const d=r.points.map((v,i)=>(i?'L':'M')+(38+v.time/report.seconds*549).toFixed(1)+' '+y(v.pv).toFixed(1)).join(' ');svg(chart,'path',{d,stroke:r.color,'stroke-width':2.6,fill:'none','data-preset':r.label});
     const row=add(results,'tr');for(const value of [r.label,round(r.peak,1)+'%',String(r.crossings),round(r.finalError,2)+'%'])add(row,'td',value);}
    const sp=add(legend,'span','Setpoint');sp.style.borderLeft='3px solid #e9e9e1';
    for(let i=0;i<=5;i++)text(chart,38+i/5*549,213,round(report.seconds*i/5,0)+'s',{'text-anchor':i===0?'start':i===5?'end':'middle',class:'scada-axis'});
    host.dataset.comparisonRuns=String(report.runs.length);host.dataset.comparisonCrossings=report.runs.map(r=>r.crossings).join(',');
   }
  }
  tuningFields.update=values=>{if(draftDirty)return;for(const key of ['kp','ki','kd'])if(document.activeElement!==tuningFields[key])tuningFields[key].value=String(values[key]);};
 }
 let valveLab=null;
 if(valveEnabled){
  const page=sections.valve;const readCard=add(page,'section',null,'scada-faceplate valve-travel-card');add(readCard,'h3','LV-701 · Virtual valve travel');
  add(readCard,'p','Compare requested travel with the actual position. This fictional water-loop exercise is not a real valve setup or protection standard.','scada-muted');
  const vals=add(readCard,'div',null,'scada-face-values');const metrics={};
  for(const [k,label] of [['command','Command'],['actual','Travel'],['delta','Deviation']]){const m=add(vals,'div');add(m,'small',label);metrics[k]=add(m,'b','—');}
  const gauges={};for(const [k,label] of [['command','Requested travel'],['actual','Actual travel']]){const r=add(readCard,'div',null,'valve-travel-row');add(r,'small',label);const meter=add(r,'div',null,'valve-travel-track');gauges[k]=add(meter,'div',null,'valve-travel-fill '+k);}
  const flow=add(readCard,'p','—','valve-travel-flow'),warning=add(readCard,'p','—','valve-travel-warning');
  const exercise=add(page,'section',null,'scada-faceplate valve-travel-exercise');add(exercise,'h3','Simulated response condition');
  const cases=add(exercise,'div',null,'scada-actionbar valve-condition-buttons');const caseButtons={};for(const [id,label] of [['normal','Normal'],['limited','Limited travel'],['slow','Slow travel']])caseButtons[id]=btn(cases,label,'Virtual valve condition '+id,()=>dispatch(()=>source.setValveCondition(id),'Virtual valve condition: '+label));
  add(exercise,'p','Limited travel caps the synthetic response; slow travel changes only its response speed. Flow follows actual travel. A persistent deviation is an exercise warning, not a real trip.','scada-muted');
  const controls=add(exercise,'div',null,'scada-actionbar');btn(controls,'Select Manual','Valve lab select manual',()=>dispatch(()=>source.selectControlMode('manual'),'Manual mode selected'));
  const commands=add(exercise,'div',null,'scada-actionbar valve-command-buttons');const commandButtons=[];for(const value of [0,25,50,80])commandButtons.push(btn(commands,value+'%','Virtual valve request '+value+' percent',()=>dispatch(()=>source.setManualOutput(value),'Virtual command updated')));
  const actions=add(exercise,'div',null,'scada-actionbar');btn(actions,'+5 s','Valve lab advance five seconds',()=>dispatch(()=>source.advance(5),'Advanced five simulated seconds'));btn(actions,'View trends','Valve lab view trends',()=>setTab('trends'));
  valveLab={metrics,gauges,flow,warning,caseButtons,commandButtons};
 }
 let ioView=null;
 if(ioEnabled){
  const page=sections.io;add(page,'h3','Virtual PLC · Live signal monitor');
  add(page,'p','Read-only named training channels. Compare the field source with the received value; NO DATA is not OFF or zero.','scada-muted');
  const summary=add(page,'div',null,'scada-io-summary');const counters={};
  for(const [id,label] of [['scan','Scan'],['good','Valid channels'],['flow','FT-701 · Inlet flow']]){const card=add(summary,'div');add(card,'small',label);counters[id]=add(card,'b','—');}
  const list=add(page,'div',null,'scada-io-list'),rows={};
  for(const model of virtualIoRows(read())){
   const card=add(list,'article',null,'scada-io-card');card.dataset.channel=model.id;
   const head=add(card,'div',null,'scada-io-cardhead');add(head,'b',model.tag+' · '+model.type);const quality=add(head,'span','—','scada-io-quality');
   add(card,'small',model.name,'scada-io-name');const pair=add(card,'div',null,'scada-io-pair');
   const from=add(pair,'div');add(from,'small','SOURCE');const sourceValue=add(from,'b','—');const to=add(pair,'div');add(to,'small','RECEIVED');const received=add(to,'b','—');
   const detail=add(card,'p','—','scada-io-detail');rows[model.id]={card,quality,sourceValue,received,detail};
  }
  ioView={counters,rows};
 }
 const message=add(host,'p','','scada-command-message');message.setAttribute('role','status');add(host,'small','Isolated educational process values. No connection to live plant equipment or real protection systems.','scada-muted');
 function setTab(id){if(!sections[id])return;tab=id;for(const k of Object.keys(sections)){sections[k].hidden=k!==id;tabButtons[k].setAttribute('aria-selected',String(k===id));}host.dataset.scadaTab=id;paint();}
 function drawCharts(p){for(const def of chartNodes){const g=def.chart;g.replaceChildren();svg(g,'rect',{x:0,y:0,width:600,height:160,rx:7,fill:'#102a35'});for(let i=0;i<5;i++){const y=14+i*32;svg(g,'path',{d:'M35 '+y+' H587',stroke:'#33525e','stroke-width':1});text(g,30,y+4,round(def.max*(1-i/4),0),{'text-anchor':'end',class:'scada-axis'});}
  const h=p.history||[],begin=h[0]?.time??0,end=Math.max(begin+1,h.at(-1)?.time??1);for(const [key,color] of def.series){let d='',valid=false;for(const point of h){const n=point[key];if(!Number.isFinite(n)){valid=false;continue;}const x=35+(point.time-begin)/(end-begin)*552,y=142-Math.max(0,Math.min(1,n/def.max))*128;d+=(valid?' L':' M')+x.toFixed(1)+' '+y.toFixed(1);valid=true;}if(d)svg(g,'path',{d,stroke:color,'stroke-width':2.7,fill:'none'});}
  text(g,35,155,round(begin,1)+' s',{class:'scada-axis'});text(g,587,155,round(end,1)+' s',{'text-anchor':'end',class:'scada-axis'});}}
 function drawEvents(p){const key=p.events.map(e=>e.tick+e.type+e.detail).join('|');if(key===lastEventSignature)return;lastEventSignature=key;eb.replaceChildren();for(const e of [...p.events].reverse().slice(0,45)){const row=add(eb,'tr');if(e.type==='FAULT'||e.type==='ALARM_ACTIVE')row.className='alarm';for(const val of [round(e.time,3)+' s',String(e.tick),e.type,e.detail])add(row,'td',val);}}
 function drawCauses(p){const rows=[['Signal path incomplete','Virtual output inhibited',p.faults.some(x=>x.startsWith('OPEN'))],['Level signal unavailable','PV invalid; start inhibited',p.quality==='BAD'],['Synthetic inventory high','Virtual request inhibited',p.level>=94],['Virtual latch','Pump stays stopped until explicit reset',p.latched],['Controller output active','Pump and valve commanded by synthetic logic',p.output],['Alarm acknowledged','Observation recorded only',p.alarms.some(a=>a.acknowledged)]];const key=JSON.stringify(rows);if(fixedView===key)return;fixedView=key;causeGrid.replaceChildren();for(const [cause,effect,on] of rows){const row=add(causeGrid,'div',null,'scada-cause');add(row,'b',cause);add(row,'span',on?'ACTIVE':'CLEAR',on?'active':'clear');add(row,'small',effect);}}
 function paint(){
  const p=read();host.dataset.scadaMode=p.controlMode;host.dataset.scadaPv=String(p.levelPV??'NO_DATA');host.dataset.scadaOutput=String(p.controllerOutput);host.dataset.scadaFlow=String(p.flow);host.dataset.scadaPump=String(p.pump);host.dataset.scadaFault=String(p.latched);host.dataset.scadaDemand=String(p.demand);host.dataset.scadaValve=String(p.valve);host.dataset.scadaSimTime=String(p.simTime);host.dataset.scadaSetpoint=String(p.setpoint);host.dataset.scadaClock=String(effectiveClock(p));host.dataset.scadaHistoryLen=String(p.history.length);host.dataset.scadaAlarmCount=String(p.alarms.length);host.dataset.scadaUnacked=String(p.alarms.filter(a=>!a.acknowledged).length);
  runStatus.textContent=p.reason;runStatus.classList.toggle('good',p.pump||p.reason==='READY');runStatus.classList.toggle('bad',p.latched);
  sourceSelect.value=p.mode;startBtn.disabled=p.mode!=='remote'||p.pump||p.latched||p.faults.length>0;stopBtn.disabled=p.mode!=='remote'||!p.pump;resetBtn.disabled=!p.latched||p.faults.length>0;ackBtn.disabled=!p.alarms.some(a=>!a.acknowledged);
  clockBtn.textContent=effectiveClock(p)?'Pause clock':'Run clock';clockBtn.setAttribute('aria-pressed',String(effectiveClock(p)));
  alarmBar.textContent=p.alarms.length?p.alarms.map(a=>(alarmNames[a.id]??a.id)+(a.acknowledged?' · ACK':' · ACTIVE')).join(' / '):'No active training alarms';alarmBar.classList.toggle('active',p.alarms.some(a=>!a.acknowledged));
  const fill=209*p.level/100;water.setAttribute('height',String(fill));water.setAttribute('y',String(261-fill));level.textContent=round(p.level)+' %';pv.textContent='PV '+(p.levelPV==null?'NO DATA':round(p.levelPV)+' %');pumpState.textContent=p.pump?'RUNNING':'STOPPED';pump.setAttribute('stroke',p.pump?'#79e9bc':'#96b3bc');rotor.classList.toggle('active',p.pump);valvePos.textContent=round(p.valve,0)+' %';valve.setAttribute('fill',p.valve>1?'#4eb68e':'#667980');inlet.textContent=round(p.flow,2)+' u/s';demand.textContent=round(p.level>0?p.demand:0,1)+' u/s';flowLine.classList.toggle('active',p.flow>0);outletLine.classList.toggle('active',p.level>0&&p.demand>0);output.textContent='Q PUMP '+(p.output?'1':'0');qual.textContent='INPUT '+p.quality;
  for(const [k,b] of Object.entries(fm))b.setAttribute('aria-pressed',String(k===p.controlMode));fv.pv.textContent=p.levelPV==null?'NO DATA':round(p.levelPV)+' %';fv.sp.textContent=round(p.setpoint)+' %';fv.out.textContent=round(p.controllerOutput)+' %';
  if(document.activeElement!==sp)sp.value=String(p.setpoint);man.disabled=p.controlMode!=='manual';if(document.activeElement!==man)man.value=String(p.manualOutput);manVal.textContent=round(p.manualOutput,0)+' %';if(document.activeElement!==ds)ds.value=String(p.demand);dv.textContent=round(p.demand,1)+' u/s';
  if(valveLab){const c=p.controllerOutput,v=p.valve,d=p.travelError;host.dataset.valveCondition=p.valveCondition;host.dataset.valveDeviation=String(d);valveLab.metrics.command.textContent=round(c)+'%';valveLab.metrics.actual.textContent=round(v)+'%';valveLab.metrics.delta.textContent=round(d)+' pp';valveLab.gauges.command.style.width=c+'%';valveLab.gauges.actual.style.width=v+'%';valveLab.flow.textContent='Inlet flow '+round(p.flow,2)+' synthetic u/s · Pump '+(p.pump?'RUNNING':'STOPPED');const active=p.alarms.some(a=>a.id==='VALVE_TRACKING');valveLab.warning.textContent=active?'TRAINING WARNING · TRAVEL DEVIATION':Math.abs(d)>12?'TRAVEL CHANGING':'TRAVEL TRACKING';valveLab.warning.classList.toggle('active',active);for(const [k,b] of Object.entries(valveLab.caseButtons))b.setAttribute('aria-pressed',String(k===p.valveCondition));for(const b of valveLab.commandButtons)b.disabled=p.controlMode!=='manual';}if(tuningEnabled&&p.tuning){host.dataset.tuningKp=String(p.tuning.kp);host.dataset.tuningKi=String(p.tuning.ki);host.dataset.tuningKd=String(p.tuning.kd);tuningFields.update(p.tuning);tuningMode.textContent='Controller: '+p.controlMode.toUpperCase();tuningPV.textContent=p.levelPV===null?'NO DATA':round(p.levelPV)+' %';tuningSP.textContent=round(p.setpoint)+' %';tuningOut.textContent=round(p.controllerOutput)+' %';tuningStatus.textContent='Synthetic time '+round(p.simTime)+' s · outlet load '+round(p.demand)+' u/s · signal '+p.quality;}if(ioView){
   const rows=virtualIoRows(p);
   ioView.counters.scan.textContent=String(p.tick);
   ioView.counters.good.textContent=rows.filter(r=>r.quality==='GOOD').length+'/'+rows.length;
   ioView.counters.flow.textContent=round(p.flow,2)+' u/s';
   for(const model of rows){const n=ioView.rows[model.id];n.card.dataset.quality=model.quality;n.card.dataset.source=model.source;n.card.dataset.received=model.received;n.quality.textContent=model.quality;n.sourceValue.textContent=model.source;n.received.textContent=model.received;n.detail.textContent=model.detail;}
  }
  if(tab==='trends')drawCharts(p);if(tab==='events')drawEvents(p);if(tab==='cause')drawCauses(p);message.textContent=feedback;
 }
 setTab('overview');
 return {paint,setTab,clockEnabled:()=>effectiveClock()};
}
