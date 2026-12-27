import {createSignalMonitor} from './lt-scada-core.mjs';
export function createScadaView({onInspect,onLoop,onSource,onAdvance,canInspect=()=>true}){
 const $=id=>document.getElementById(id),d=$('scadaView'),monitor=createSignalMonitor();
 const fmt=(n,u,digits=1)=>n===null?'NO DATA':n.toFixed(digits)+u;
 const ns='http://www.w3.org/2000/svg';
 function svg(name,attrs){const e=document.createElementNS(ns,name);for(const [k,v] of Object.entries(attrs))e.setAttribute(k,v);return e;}
 function renderTrend(s){
  const el=$('scadaTrend');el.replaceChildren();const xs=s.samples;const first=xs[0]?.time??0,last=xs.at(-1)?.time??0;const x=i=>48+400*(s.exercise?(xs[i].time-first)/Math.max(1,last-first):i/Math.max(1,xs.length-1)),y=v=>204-1.7*v;
  for(const v of [0,25,50,75,100]){el.append(svg('line',{x1:48,y1:y(v),x2:448,y2:y(v),class:'sc-grid'}));const t=svg('text',{x:40,y:y(v)+4,'text-anchor':'end',class:'sc-axis'});t.textContent=v+'%';el.append(t);}
  for(const [key,cls] of [['source','sc-source-line'],['pv','sc-pv-line']]){
   let p='';let started=false;for(let i=0;i<xs.length;i++){const v=xs[i][key];if(v===null){started=false;continue;}p+=(started?' L':' M')+x(i).toFixed(1)+' '+y(v).toFixed(1);started=true;el.append(svg('circle',{cx:x(i),cy:y(v),r:3,class:cls}));}
   el.prepend(svg('path',{d:p.trim(),class:cls,fill:'none'}));
  }
  // Mark missing PV samples distinctly without inventing a measured value.
  for(let i=0;i<xs.length;i++)if(xs[i].pv===null){el.append(svg('line',{x1:x(i),y1:34,x2:x(i),y2:204,class:'sc-gap'}));}
  const a=svg('text',{x:48,y:225,class:'sc-axis'});a.textContent=s.exercise?first+' s':'Sample '+(xs[0]?.seq??'—');el.append(a);
  const b=svg('text',{x:448,y:225,class:'sc-axis','text-anchor':'end'});b.textContent=s.exercise?last+' s':'Sample '+(xs.at(-1)?.seq??'—');el.append(b);
  $('scadaTrendCount').textContent=String(xs.length)+' recorded sample'+(xs.length===1?'':'s');$('scadaTrendNote').textContent=s.exercise?'Synthetic clock samples. Missing PLC values are gaps, not zero.':'Samples represent simulator state changes, not a real historian or PLC scan timestamp.';
 }
 function render(s){
  $('scadaSource').textContent=fmt(s.input,'%');$('scadaPV').textContent=fmt(s.pv,'%');$('scadaCurrent').textContent=fmt(s.ma,' mA',2);$('scadaQuality').textContent=s.quality;
  $('scadaExerciseClock').hidden=!s.exercise;$('scadaExerciseTime').textContent=String(s.exercise?.time??0)+' s';$('scadaSourceCommand').textContent=fmt(s.sourceMa,' mA',2);$('scadaSourceInput').disabled=!!s.exercise;$('scadaSourceSection').hidden=!!s.exercise;$('scadaExerciseHelp').textContent=s.exercise?.repairedAt!==null&&s.exercise?'Observe a full eight synthetic seconds of steady recovery.':'Advance time to observe intermittent PLC quality.';$('scadaClearHistory').disabled=!!s.exercise;
  $('scadaSourceInput').value=String(s.input??52);$('scadaSourceValue').textContent=fmt(s.input,'%');
  d.dataset.quality=s.alarm.active?'bad':'good';$('scadaAlarm').hidden=!s.alarm.active;
  $('scadaAlarmText').textContent=s.alarm.acknowledged?'LT-501 · Signal invalid — acknowledged':'LT-501 · Signal invalid — unacknowledged';
  $('scadaAck').disabled=!s.alarm.active||s.alarm.acknowledged;$('scadaAck').textContent=s.alarm.acknowledged?'ACKED':'ACK alarm';
  $('scada3DNote').textContent=s.exercise?'Assessment: route status is not identified in SCADA. Inspect the virtual stations directly.':canInspect()?'Inspect each station directly in 3D. This is a virtual signal path, not a real boiler process or control system.':'2D mode: the signal route is interactive through the Loop trainer. 3D inspection is unavailable.';const route=$('scadaRoute');route.replaceChildren();
  const stages=[['LT-501','Field','level'],['JB-501','Junction','box'],['MC-SIM','Marshalling','mc'],['PLC-SIM','Analog input','plc']];
  for(let i=0;i<stages.length;i++){
   let [tag,label,key]=stages[i];let b=document.createElement('button');b.type='button';b.className='sc-node';b.setAttribute('aria-label','Inspect '+tag+' in 3D');let title=document.createElement('strong');title.textContent=tag;let sub=document.createElement('small');sub.textContent=label;b.append(title,sub);b.disabled=!canInspect();b.onclick=()=>{if(canInspect()){d.close();onInspect(key);}};route.append(b);
   if(i<s.segments.length){let l=s.segments[i];let line=document.createElement('div');line.className='sc-edge';line.dataset.connected=s.exercise?'unknown':String(l.connected);line.setAttribute('aria-label',s.exercise?l.label+' status not assessed':l.label+(l.connected?' connected':' open'));let label=document.createElement('small');label.textContent=s.exercise?'?':l.connected?'LINK':'OPEN';line.append(label);route.append(line);}
  }
  $('scadaLevelFill').style.height=(s.input??0)+'%';$('scadaLevelLabel').textContent=fmt(s.input,'%');
  $('scadaReceiver').textContent=fmt(s.pv,'%');$('scadaReceiver').dataset.good=String(!s.alarm.active);
  $('scadaEventTime').textContent=s.exercise?'t (s)':'Seq.';const ev=$('scadaEvents');ev.replaceChildren();for(const e of s.events){const tr=document.createElement('tr');tr.dataset.kind=e.type;for(const v of [s.exercise?(e.time??'—'):e.seq,e.type,e.text]){let td=document.createElement('td');td.textContent=v;tr.append(td);}ev.append(tr);}
  const causes=$('scadaCauses');causes.replaceChildren();if(s.exercise){const tr=document.createElement('tr');for(const v of ['PLC-SIM input',s.pv===null?'Quality BAD':'Quality GOOD','Location not determined in assessment']){let td=document.createElement('td');td.textContent=v;tr.append(td);}causes.append(tr);}else for(const l of s.segments){const tr=document.createElement('tr');for(const v of [l.label,l.connected?'Connected':'Open path',l.connected?'No fault at link':'Virtual PLC input invalid']){let td=document.createElement('td');td.textContent=v;tr.append(td);}tr.dataset.connected=String(l.connected);causes.append(tr);}
  renderTrend(s);
 }
 function tab(name){for(const b of d.querySelectorAll('[data-sc-tab]'))b.setAttribute('aria-selected',String(b.dataset.scTab===name));for(const a of d.querySelectorAll('[data-sc-page]'))a.hidden=a.dataset.scPage!==name;d.dataset.tab=name;}
 for(const b of d.querySelectorAll('[data-sc-tab]'))b.onclick=()=>tab(b.dataset.scTab);
 $('scadaClose').onclick=()=>d.close();$('scadaOpenLoop').onclick=()=>{d.close();onLoop();};$('scadaAck').onclick=()=>render(monitor.acknowledge());
 $('scadaSourceInput').oninput=e=>onSource(Number(e.target.value));
 $('scadaClearHistory').onclick=()=>render(monitor.clearHistory());
 $('scadaAdvanceOne').onclick=()=>onAdvance?.(1);$('scadaAdvanceWindow').onclick=()=>onAdvance?.(8);
 tab('overview');
 return {observe(s){const state=monitor.observe(s);if(d.open)render(state);},open(s){render(monitor.observe(s));if(!d.open)d.showModal();}};
}
