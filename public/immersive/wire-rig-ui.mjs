import {createWaterRig,endpoints,colors} from './wire-rig-core.mjs';
import {mountScadaPanel} from './scada-panel.mjs';
const NS='http://www.w3.org/2000/svg';
const add=(parent,tag,text,cls)=>{const e=document.createElement(tag);if(text!=null)e.textContent=text;if(cls)e.className=cls;parent.append(e);return e;};
const svg=(p,tag,attrs={})=>{const e=document.createElementNS(NS,tag);for(const [k,v] of Object.entries(attrs))e.setAttribute(k,v);p.append(e);return e;};
const label=(p,x,y,t,attrs={})=>{const e=svg(p,'text',{x,y,...attrs});e.textContent=t;return e;};
const btn=(p,t,aria,fn)=>{const b=add(p,'button',t);b.type='button';b.setAttribute('aria-label',aria);b.onclick=fn;return b;};
const val=n=>n==null?'NO DATA':String(n);
const coords=Object.fromEntries(endpoints.map((e,i)=>[e.id,{x:e.side==='field'?115:415,y:75+Math.floor(i/2)*62}]));
export function createRigWorkbench(host,rig=createWaterRig(),options={}){
 let door=false,wireMode=false,first=null,selected=null,confirm=false,color=colors[0],showWire=true,showTray=true,showTags=true,message='',meterPoint='input.level',lastSignature='';
 host.classList.add('wire-rig');host.replaceChildren();
 const toolbar=add(host,'div',null,'rig-toolbar');const head=add(toolbar,'div',null,'rig-heading');add(head,'small','SA ENGINEERING / ISOLATED WATER LOOP');add(head,'h1','Field → Controller → Process');
 const status=add(toolbar,'b','WIRE / SIGNAL INCOMPLETE','rig-status');
 const cols=add(host,'div',null,'rig-grid');
 const cabinet=add(cols,'section',null,'rig-card');add(cabinet,'h2','JB-701 / IO-701');add(cabinet,'p','Open the training cabinet and connect matching signal types.','rig-muted');
 const tools=add(cabinet,'div',null,'rig-actions');
 const doorButton=btn(tools,'Open cabinet','Open or close training cabinet',()=>toggleDoor());
 const wireButton=btn(tools,'Wire mode','Toggle wire mode',()=>toggleWireMode());
 const wireVisibility=btn(tools,'Wires','Show or hide wires',()=>{showWire=!showWire;drawCabinet();syncButtons();paint();});
 const trayVisibility=btn(tools,'Tray','Show or hide cable tray',()=>{showTray=!showTray;drawCabinet();syncButtons();paint();});
 const tagVisibility=btn(tools,'Tags','Show or hide terminal tags',()=>{showTags=!showTags;drawCabinet();syncButtons();paint();});
 const swatches=add(cabinet,'div',null,'rig-colors');add(swatches,'span','Wire colour');const colorNames=['Blue','Yellow','Orange','Green','Violet'];
 colors.forEach((c,i)=>{const b=btn(swatches,'',colorNames[i]+' wire',()=>{color=c;syncButtons();});b.dataset.color=c;b.style.background=c;});
 const diagram=svg(cabinet,'svg',{viewBox:'0 0 530 420',class:'rig-cabinet',role:'group','aria-label':'Interactive fictional cabinet and terminal connections'});
 const hint=add(cabinet,'div','Cabinet closed.','rig-hint');hint.setAttribute('role','status');
 const wireList=add(cabinet,'div',null,'rig-wire-list');
 const deleteArea=add(cabinet,'div',null,'rig-actions');
 const process=add(cols,'section',null,'rig-card');add(process,'h2','Water loop 701');add(process,'p','One shared synthetic state: controller output, pump feedback, valve travel and vessel inventory.','rig-muted');
 const flowSvg=svg(process,'svg',{viewBox:'0 0 440 280',class:'rig-process',role:'img','aria-label':'Live water loop with pump, valve and tank'});
 svg(flowSvg,'rect',{x:0,y:0,width:440,height:280,rx:12,fill:'#10252e'});
 svg(flowSvg,'path',{d:'M20 155 H75 M127 155 H175 M220 155 H285 V72 H310',class:'rig-pipe'});
 const flowPath=svg(flowSvg,'path',{d:'M20 155 H75 M127 155 H175 M220 155 H285 V72 H310',class:'rig-flow'});
 const imp=svg(flowSvg,'circle',{cx:101,cy:155,r:27,fill:'#1b3944',stroke:'#93b4c2','stroke-width':3});
 const rotor=svg(flowSvg,'g',{class:'rig-rotor'});svg(rotor,'path',{d:'M92 146 L112 155 L92 164 Z',fill:'#b7e9db'});svg(rotor,'circle',{cx:101,cy:155,r:3,fill:'#12313e'});
 label(flowSvg,101,113,'P-701',{'text-anchor':'middle',class:'rig-svg-tag'});
 const pumpText=label(flowSvg,101,201,'STOPPED',{'text-anchor':'middle',class:'rig-svg-value'});
 const valveShape=svg(flowSvg,'path',{d:'M175 140 L220 170 L220 140 L175 170 Z',fill:'#607481',stroke:'#a7c0c8','stroke-width':2});
 label(flowSvg,197,113,'LV-701',{'text-anchor':'middle',class:'rig-svg-tag'});
 const valveText=label(flowSvg,197,201,'0%',{'text-anchor':'middle',class:'rig-svg-value'});
 svg(flowSvg,'rect',{x:310,y:42,width:100,height:193,rx:10,fill:'#203e49',stroke:'#94b8c2','stroke-width':3});
 const tank=svg(flowSvg,'rect',{x:314,y:154,width:92,height:77,rx:4,fill:'#399eb0'});
 label(flowSvg,360,25,'V-701',{'text-anchor':'middle',class:'rig-svg-tag'});
 const tankText=label(flowSvg,360,122,'40.00%',{'text-anchor':'middle',class:'rig-svg-value'});
 const pvText=label(flowSvg,360,137,'PV: NO DATA',{'text-anchor':'middle',class:'rig-svg-tag'});
 const flowText=label(flowSvg,31,135,'0 u/s',{class:'rig-svg-value'});
 const pumpLed=svg(flowSvg,'circle',{cx:101,cy:223,r:6,fill:'#566973'});
 const valveLed=svg(flowSvg,'circle',{cx:197,cy:223,r:6,fill:'#566973'});
 const stateText=label(flowSvg,20,263,'COMMAND OFF',{class:'rig-svg-tag'});
 const control=add(process,'div',null,'rig-controls');
 const mode=add(control,'select');mode.setAttribute('aria-label','Control source');for(const [id,name] of [['local','Local station'],['remote','Remote SCADA']]){const o=add(mode,'option',name);o.value=id;}mode.onchange=()=>{rig.selectMode(mode.value);paint();};
 const action=add(control,'div',null,'rig-actions');
 btn(action,'Local START','Local start',()=>doCommand('local','start'));btn(action,'Local STOP','Local stop',()=>doCommand('local','stop'));
 btn(action,'SCADA START','Remote start',()=>doCommand('remote','start'));btn(action,'SCADA STOP','Remote stop',()=>doCommand('remote','stop'));
 btn(action,'Reset fault','Reset simulated fault',()=>{message=rig.resetFault()?'FAULT RESET':'RESET BLOCKED';paint();});
 btn(action,'+5 s','Advance water model five seconds',()=>{rig.advance(5);paint();});
 const faults=add(process,'div','No running fault.','rig-fault');faults.setAttribute('role','status');
 const diagnostic=add(cols,'section',null,'rig-card');add(diagnostic,'h2','Controller / I/O');const table=add(diagnostic,'div',null,'rig-io');
 const channels=['input.level','input.local','input.feedback','output.pump','output.valve'];
 const ioFields=Object.fromEntries(channels.map(id=>{const row=add(table,'div',null,'rig-row');add(row,'span',endpoints.find(e=>e.id===id).label);const n=add(row,'b','—');n.dataset.io=id;return [id,n];}));
 const logic=add(diagnostic,'div',null,'rig-logic');add(logic,'small','SYNTHETIC LOGIC TRACE');
 const blocks=Object.fromEntries(['Signal valid','Command selected','Fault clear','Output','Feedback'].map(n=>[n,add(logic,'span',n)]));
 const faultButtons=add(diagnostic,'div',null,'rig-actions');btn(faultButtons,'Lose level signal','Inject level signal loss',()=>{rig.setLevelValid(false);paint();});btn(faultButtons,'Restore signal','Restore level signal',()=>{rig.setLevelValid(true);paint();});
 const meter=add(diagnostic,'section',null,'rig-meter');add(meter,'h3','Virtual signal meter');const select=add(meter,'select');select.setAttribute('aria-label','Virtual meter terminal');endpoints.forEach(e=>{const o=add(select,'option',e.label);o.value=e.id;});select.value=meterPoint;select.onchange=()=>{meterPoint=select.value;paint();};const meterValue=add(meter,'b','NO DATA');meterValue.dataset.meter='true';add(meter,'small','Normalized training value (0–1), not a physical voltage.');
 const eventCard=add(cols,'section',null,'rig-card');add(eventCard,'h2','Sequence of events');const eventList=add(eventCard,'ol',null,'rig-events');
 const scadaRoot=add(host,'section',null,'rig-scada-root');scadaRoot.id='rigScadaPanel';const scada=mountScadaPanel(scadaRoot,rig,{onChange:()=>rebuild(),prepare:()=>{let added=0;for(const [a,b] of [['level.source','input.level'],['local.source','input.local'],['pump.command','output.pump'],['pump.feedback','input.feedback'],['valve.command','output.valve']]){if(!rig.snapshot().wires.some(w=>w.a===a&&w.b===b)){const r=rig.connect(a,b,colors[0]);if(!r.ok)return r;added++;}}return {ok:true,added};}});
 const foot=add(host,'p','Original low-energy fictional training model. No connection to plant equipment, live PLC, real electrical terminals or boiler operating procedure.','rig-note');
 function doCommand(source,action){const r=rig.command(source,action);message=r.ok?'COMMAND ACCEPTED':r.reason;paint();}
 function syncButtons(){
  doorButton.textContent=door?'Close cabinet':'Open cabinet';doorButton.setAttribute('aria-pressed',String(door));
  wireButton.disabled=!door;wireButton.setAttribute('aria-pressed',String(wireMode&&door));
  for(const [b,state] of [[wireVisibility,showWire],[trayVisibility,showTray],[tagVisibility,showTags]])b.setAttribute('aria-pressed',String(state));
  for(const b of swatches.querySelectorAll('button'))b.setAttribute('aria-pressed',String(color===b.dataset.color));
 }
 function toggleDoor(){door=!door;first=null;selected=null;confirm=false;if(!door)wireMode=false;rebuild();}
 function toggleWireMode(){if(!door)return;wireMode=!wireMode;first=null;selected=null;confirm=false;rebuild();}
 function onTerminal(id){if(!door||!wireMode)return;if(!first){first=id;message='SELECT SECOND TERMINAL';}
  else if(first===id){first=null;message='SELECTION CLEARED';}
  else{const r=rig.connect(first,id,color);message=r.ok?'CONNECTION CREATED':r.reason;first=null;}selected=null;confirm=false;rebuild();}
 function selectWire(id){selected=id;confirm=false;message='SELECTED '+id;rebuild();}
 function activate(element,fn){element.setAttribute('tabindex','0');element.setAttribute('role','button');element.addEventListener('click',fn);element.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();fn();}});}
 function drawCabinet(){
  diagram.replaceChildren();
  svg(diagram,'rect',{x:8,y:8,width:514,height:404,rx:14,fill:'#40545e',stroke:'#91a7b0','stroke-width':2});svg(diagram,'rect',{x:16,y:16,width:498,height:388,rx:10,fill:'#172d38',stroke:'#101b23','stroke-width':2});
  if(!door){svg(diagram,'rect',{x:20,y:20,width:490,height:380,rx:9,fill:'#62737b',stroke:'#a6bac0','stroke-width':3});svg(diagram,'rect',{x:54,y:52,width:300,height:112,rx:4,fill:'#1a3541',stroke:'#92a9b2','stroke-width':3});label(diagram,204,96,'SA / IO-701',{'text-anchor':'middle',class:'rig-svg-value'});label(diagram,204,128,'CABINET CLOSED',{'text-anchor':'middle',class:'rig-svg-tag'});svg(diagram,'rect',{x:454,y:175,width:15,height:75,rx:5,fill:'#1a2d36'});return;}
  label(diagram,115,43,'FIELD TERMINALS',{'text-anchor':'middle',class:'rig-svg-tag'});label(diagram,415,43,'CONTROLLER I/O',{'text-anchor':'middle',class:'rig-svg-tag'});
  if(showTray){svg(diagram,'rect',{x:209,y:51,width:110,height:331,rx:6,fill:'#435865',opacity:.8});for(let y=65;y<380;y+=20)svg(diagram,'path',{d:'M216 '+y+' H312',stroke:'#152d37','stroke-width':5});}
  if(showWire){for(const w of rig.snapshot().wires){const a=coords[w.a],b=coords[w.b],path='M'+a.x+' '+a.y+' C220 '+a.y+' 310 '+b.y+' '+b.x+' '+b.y;
   svg(diagram,'path',{d:path,stroke:'#0b1820','stroke-width':12,fill:'none','stroke-linecap':'round'});
   const line=svg(diagram,'path',{d:path,stroke:w.color,'stroke-width':selected===w.id?9:6,fill:'none','stroke-linecap':'round','aria-label':'Select wire '+w.id});
   line.classList.add('rig-wire');activate(line,()=>selectWire(w.id));
  }}
  for(const e of endpoints){const p=coords[e.id];const g=svg(diagram,'g',{'aria-label':'Terminal '+e.id,class:'rig-terminal'+(first===e.id?' selected':'')});
   svg(g,'rect',{x:p.x-52,y:p.y-23,width:104,height:46,rx:7,fill:'#223d49',stroke:first===e.id?'#fff0a0':'#667e8a','stroke-width':first===e.id?3:2});
   svg(g,'circle',{cx:p.x,cy:p.y,r:14,fill:'#c8aa6f',stroke:'#e9d6ab','stroke-width':2});
   svg(g,'path',{d:'M'+(p.x-7)+' '+p.y+' h14',stroke:'#3c3b34','stroke-width':3});
   if(showTags)label(g,p.x,p.y+35,e.label,{'text-anchor':'middle',class:'rig-svg-tag'});
   if(wireMode)activate(g,()=>onTerminal(e.id));
  }
 }
 function rebuild(){
  syncButtons();drawCabinet();wireList.replaceChildren();deleteArea.replaceChildren();
  const wires=rig.snapshot().wires;if(door){for(const w of wires){const b=btn(wireList,w.id+' · '+endpoints.find(e=>e.id===w.a).label+' ↔ '+endpoints.find(e=>e.id===w.b).label,'Select listed wire '+w.id,()=>selectWire(w.id));b.style.borderLeft='5px solid '+w.color;b.setAttribute('aria-pressed',String(w.id===selected));}}
  if(door&&selected){if(confirm){add(deleteArea,'span','Remove '+selected+'?');btn(deleteArea,'Confirm removal','Confirm wire removal',()=>{rig.disconnect(selected);selected=null;confirm=false;message='WIRE REMOVED';rebuild();});btn(deleteArea,'Cancel','Cancel wire removal',()=>{confirm=false;rebuild();});}
   else btn(deleteArea,'Remove wire','Remove selected wire',()=>{confirm=true;rebuild();});}
  paint();
 }
 function paint(){
  const s=rig.snapshot();host.dataset.rigReason=s.reason;host.dataset.rigPump=String(s.pump);host.dataset.rigFlow=String(s.flow);host.dataset.rigLevel=String(s.level);host.dataset.rigWires=String(s.wires.length);host.dataset.rigFault=String(s.latched);host.dataset.rigPv=val(s.levelPV);
  status.textContent=s.reason;status.classList.toggle('good',s.reason==='RUNNING'||s.reason==='READY');status.classList.toggle('bad',s.latched);
  mode.value=s.mode;hint.textContent=!door?'Cabinet closed.':message||(wireMode?'Select two matching terminals.':'Enable Wire mode to connect terminals.');
  tank.setAttribute('height',String(189*s.level/100));tank.setAttribute('y',String(231-189*s.level/100));tankText.textContent=s.level.toFixed(2)+'%';pvText.textContent='PV: '+(s.levelPV==null?'NO DATA':s.levelPV.toFixed(1)+'%');
  flowPath.classList.toggle('active',s.flow>0);rotor.classList.toggle('active',s.pump);imp.setAttribute('stroke',s.pump?'#8ff0cb':'#93b4c2');pumpText.textContent=s.pump?'RUNNING':'STOPPED';pumpLed.setAttribute('fill',s.pump?'#77e7b4':'#566973');valveShape.setAttribute('fill',s.valve>1?'#4eb694':'#607481');valveLed.setAttribute('fill',s.valve>1?'#77e7b4':'#566973');valveText.textContent=s.valve.toFixed(0)+'%';flowText.textContent=s.flow.toFixed(2)+' u/s';stateText.textContent=s.output?'COMMAND ON':'COMMAND OFF';
  faults.textContent=s.latched?'FAULT LATCHED · '+(s.faults.join(' · ')||'Signal restored; reset required'):s.faults.length?'OPEN · '+s.faults.join(' · '):'All virtual signal paths connected';
  faults.classList.toggle('bad',s.latched);
  for(const [id,node] of Object.entries(ioFields)){node.textContent=val(s.io[id]);node.classList.toggle('bad',s.io[id]==null);}
  for(const [label,on] of [['Signal valid',s.quality==='GOOD'],['Command selected',s.request],['Fault clear',!s.latched],['Output',s.output],['Feedback',s.feedback===true]])blocks[label].classList.toggle('on',on);
  meterValue.textContent=val(rig.signal(meterPoint));
  const sig=s.events.map(e=>e.tick+e.type+e.detail).join('|');if(sig!==lastSignature){lastSignature=sig;eventList.replaceChildren();for(const e of [...s.events].reverse().slice(0,12)){const l=add(eventList,'li');add(l,'small','SCAN '+e.tick+' / '+e.type);add(l,'b',e.detail);}}
  scada.paint();options.onChange?.(s,{door,wireMode,showWire,showTray,showTags,first,selected,message});
 }
 rebuild();
 return {paint,advance:seconds=>{rig.advance(seconds);paint();},rig,toggleDoor,toggleWireMode,pickTerminal:onTerminal,selectWire,clockEnabled:scada.clockEnabled,scada,view:()=>({door,wireMode,showWire,showTray,showTags,first,selected,message})};
}
