import {createLoopNetwork,stages,channels,loopTerminals,loopEdges,loopInternal} from './loop-network.mjs';
import {colors} from './wire-rig-core.mjs';
import {mountScadaPanel} from './scada-panel.mjs';
const NS='http://www.w3.org/2000/svg';
const el=(p,tag,text,cls)=>{let e=document.createElement(tag);if(text!=null)e.textContent=text;if(cls)e.className=cls;p.append(e);return e;};
const svg=(p,tag,attrs={})=>{let e=document.createElementNS(NS,tag);for(const [k,v] of Object.entries(attrs))e.setAttribute(k,v);p.append(e);return e;};
const txt=(p,x,y,text,attrs={})=>{let e=svg(p,'text',{x,y,...attrs});e.textContent=text;return e;};
const button=(p,t,aria,fn)=>{let b=el(p,'button',t);b.type='button';b.setAttribute('aria-label',aria);b.onclick=fn;return b;};
const action=(g,fn)=>{g.setAttribute('role','button');g.setAttribute('tabindex','0');g.addEventListener('click',fn);g.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();fn();}});};
export function mountLoopLab(host,network=createLoopNetwork(),options={}){
 let selectedChannel='level',tool='navigate',first=null,selected=null,selectedWire=null,confirm=false,color=colors[0],zoom=1,fit=false,message='Choose a terminal to inspect its signal.';
 host.classList.add('loop-lab');host.replaceChildren();
 const header=el(host,'header',null,'loop-header');const identity=el(header,'div');el(identity,'small','SA ENGINEERING / UNIT 701');el(identity,'h1','Signal path workshop');const status=el(header,'b','OPEN PATHS','loop-status');
 const main=el(host,'div',null,'loop-grid');const sceneCard=el(main,'section',null,'loop-card loop-scene');const canvasWrap=el(sceneCard,'div',null,'loop-scene-canvas');const canvas=el(canvasWrap,'canvas');canvas.setAttribute('aria-label','Interactive virtual field and cabinet 3D view');canvas.tabIndex=0;const fallback=el(canvasWrap,'div','3D unavailable. The full functional loop diagram remains available.','loop-scene-fallback');fallback.hidden=true;
 const sceneNav=el(sceneCard,'div',null,'loop-scene-nav');const overview=button(sceneNav,'Overview','Show loop bay overview',()=>options.onStage?.('overview'));const stageButtons=stages.map(s=>button(sceneNav,s.label,'Focus '+s.label,()=>{options.onStage?.(s.id);}));
 const selCard=el(main,'section',null,'loop-card loop-diagram');const heading=el(selCard,'div',null,'loop-diagram-head');el(heading,'h2','Signal path diagram');
 const types=el(selCard,'div',null,'loop-types');let activeType='AI';
 const typeButtons={};for(const [id,label] of [['AI','4–20 mA'],['DI','Digital input'],['DO','Digital output']])typeButtons[id]=button(types,label,'Show '+label+' channels',()=>{activeType=id;chooseChannel(channels.find(c=>c.type===id).id);});
 const channelList=el(selCard,'div',null,'loop-channels');const diagramTools=el(selCard,'div',null,'loop-actionbar');
 const toolButtons={};for(const [id,label] of [['navigate','Inspect'],['wire','Wire'],['meter','Meter']])toolButtons[id]=button(diagramTools,label,'Select '+id+' tool',()=>{tool=id;first=null;selectedWire=null;confirm=false;message=id==='wire'?'Select two adjacent compatible terminals.':id==='meter'?'Select a terminal to measure.':'Select a terminal to focus its 3D position.';draw();});
 button(diagramTools,'−','Zoom out loop diagram',()=>{fit=false;zoom=Math.max(.60,zoom-.2);draw();});button(diagramTools,'＋','Zoom in loop diagram',()=>{fit=false;zoom=Math.min(2.2,zoom+.2);draw();});
 button(diagramTools,'Fit','Fit full loop diagram',()=>{fit=true;draw();});button(diagramTools,'Print','Print loop diagram',()=>window.print());
 const swatches=el(selCard,'div',null,'loop-colors');el(swatches,'span','Wire colour');for(let i=0;i<colors.length;i++){const b=button(swatches,'',['Blue','Yellow','Orange','Green','Violet'][i]+' loop wire',()=>{color=colors[i];draw();});b.style.background=colors[i];b.dataset.color=colors[i];}
 const scroll=el(selCard,'div',null,'loop-scroll');const diagram=svg(scroll,'svg',{viewBox:'0 0 980 240',role:'group','aria-label':'Interactive multi-stage signal path diagram'});const hint=el(selCard,'p',message,'loop-hint');hint.setAttribute('role','status');const wireList=el(selCard,'div',null,'loop-wire-list');const removal=el(selCard,'div',null,'loop-actionbar');
 const info=el(main,'section',null,'loop-card');el(info,'h2','Virtual measurement');let current=el(info,'b','No terminal selected','loop-reading');current.dataset.meter='true';let currentLabel=el(info,'small','Select a terminal in the field or on the diagram.');const stageReadings=el(info,'div',null,'loop-stage-data');
 const proc=el(main,'section',null,'loop-card');el(proc,'h2','Water-loop controller');const processFields={};for(const k of ['Status','Pump','Flow','Level','Valve','PV','Complete paths']){const row=el(proc,'div',null,'loop-row');el(row,'span',k);processFields[k]=el(row,'b','—');}
 const src=el(proc,'select');src.setAttribute('aria-label','Loop command source');for(const [id,l] of [['local','Local station'],['remote','SCADA']]){const o=el(src,'option',l);o.value=id;}src.onchange=()=>{network.selectMode(src.value);draw();};
 const ctr=el(proc,'div',null,'loop-actionbar');for(const [s,a,l] of [['local','start','Local start'],['local','stop','Local stop'],['remote','start','Remote start'],['remote','stop','Remote stop']])button(ctr,l,'Loop '+l,()=>{const r=network.command(s,a);message=r.ok?'Command accepted':r.reason;draw();});
 button(ctr,'+5 s','Advance loop model five seconds',()=>{network.advance(5);paint();});button(ctr,'Reset','Reset loop fault',()=>{message=network.resetFault()?'Fault reset':'Reset blocked until signal paths restored';draw();});button(ctr,'Lose PV','Inject loop level loss',()=>{network.setLevelValid(false);draw();});button(ctr,'Restore PV','Restore loop level signal',()=>{network.setLevelValid(true);draw();});
 const scadaRoot=el(main,'section',null,'loop-scada-full');scadaRoot.id='scada';const scada=mountScadaPanel(scadaRoot,network,{onChange:()=>draw(),prepare:()=>network.prepareCircuit()});
 const note=el(host,'p','Original isolated educational network. Colours and terminal IDs are fictional. No live PLC, real wiring or plant operating procedure.','loop-note');
 function chooseChannel(id){const c=channels.find(x=>x.id===id);if(!c)return;selectedChannel=id;activeType=c.type;first=null;selected=null;selectedWire=null;confirm=false;message='Selected '+c.label;draw();}
 function selectTerminal(id){
  const t=loopTerminals.find(x=>x.id===id);if(!t)return;const c=channels.find(x=>x.id===t.channel);
  if(c.id!==selectedChannel){selectedChannel=c.id;activeType=c.type;first=null;}
  selected=id;selectedWire=null;confirm=false;options.onFocusTerminal?.(id,{tool});
  if(tool==='wire'){if(!first){first=id;message='Select second compatible terminal';}else if(first===id){first=null;message='Selection cleared';}else{const r=network.connect(first,id,color);message=r.ok?'Connected '+r.edge:r.reason;first=null;}}
  else message=tool==='meter'?'Measuring '+t.label:'Focused '+t.label;
  draw();
 }
 function selectWire(id){selectedWire=id;first=null;confirm=false;message='Selected '+id;draw();}
 function draw(){
  const s=network.snapshot(),c=s.channels.find(x=>x.id===selectedChannel);
  for(const [id,b] of Object.entries(typeButtons))b.setAttribute('aria-pressed',String(id===activeType));for(const [id,b] of Object.entries(toolButtons))b.setAttribute('aria-pressed',String(id===tool));
  for(const b of swatches.querySelectorAll('button'))b.setAttribute('aria-pressed',String(b.dataset.color===color));
  channelList.replaceChildren();for(const item of channels.filter(x=>x.type===activeType)){const b=button(channelList,item.label,'Select '+item.label,()=>chooseChannel(item.id));b.setAttribute('aria-pressed',String(item.id===c.id));}
  diagram.replaceChildren();diagram.style.width=fit?'100%':(100*zoom)+'%';diagram.style.minWidth=fit?'0':Math.round(840*zoom)+'px';const coords={};
  const stageX={field:74,jb:280,mc:490,sc:700,plc:906};
  for(const stage of stages){const x=stageX[stage.id];svg(diagram,'rect',{x:x-64,y:18,width:128,height:202,rx:9,fill:'#213845',stroke:'#54717c','stroke-width':1.5});txt(diagram,x,39,stage.label,{'text-anchor':'middle',class:'loop-svg-stage'});}
  for(const t of loopTerminals.filter(t=>t.channel===c.id)){let x=stageX[t.stage];if(t.side==='L')x-=33;if(t.side==='R')x+=33;coords[t.id]={x,y:116};}
  for(const [a,b] of loopInternal){if(!coords[a])continue;svg(diagram,'line',{x1:coords[a].x,y1:116,x2:coords[b].x,y2:116,stroke:'#b8c4be','stroke-width':4});}
  for(const edge of c.segments){const a=coords[edge.a],b=coords[edge.b];const wire=s.wires.find(w=>w.edge===edge.id);const line=svg(diagram,'line',{x1:a.x,y1:a.y,x2:b.x,y2:b.y,stroke:wire?wire.color:'#71818a','stroke-width':wire?selectedWire===wire.id?8:5:3,'stroke-dasharray':wire?'none':'7 7','aria-label':wire?'Select diagram wire '+wire.id:'Unconnected '+edge.id});if(wire)action(line,()=>selectWire(wire.id));txt(diagram,(a.x+b.x)/2,94,edge.id,{'text-anchor':'middle',class:'loop-svg-tag'});}
  for(const t of loopTerminals.filter(t=>t.channel===c.id)){const a=coords[t.id],r=network.read(t.id),g=svg(diagram,'g',{'aria-label':'Inspect terminal '+t.id,class:'loop-terminal'+(selected===t.id||first===t.id?' active':'')});svg(g,'rect',{x:a.x-18,y:a.y-25,width:36,height:50,rx:7,fill:'#345362',stroke:first===t.id?'#f9df85':selected===t.id?'#6ee7d6':'#9faeae','stroke-width':selected===t.id||first===t.id?3:1.5});svg(g,'circle',{cx:a.x,cy:a.y,r:10,fill:'#c1aa77',stroke:'#e3d3aa'});svg(g,'path',{d:'M'+(a.x-6)+' '+a.y+' h12',stroke:'#26373d','stroke-width':2});txt(g,a.x,157,t.stage==='field'||t.stage==='plc'?t.label:c.tag+'-'+t.side,{'text-anchor':'middle',class:'loop-svg-tag'});txt(g,a.x,181,r.value==null?'—':r.value+(c.type==='AI'&&['field','plc'].includes(t.stage)?' mA':''),{'text-anchor':'middle',class:'loop-svg-value','data-terminal-reading':t.id});action(g,()=>selectTerminal(t.id));}
  txt(diagram,490,207,(c.direction==='field-to-controller'?'FIELD → CONTROLLER':'FIELD ← CONTROLLER')+(c.type==='AI'?' · CURRENT (mA)':' · DIGITAL STATE'),{'text-anchor':'middle',class:'loop-svg-direction'});
  wireList.replaceChildren();for(const x of s.wires.filter(w=>w.channel===c.id)){const b=button(wireList,x.edge+' · '+x.id,'Select loop wire '+x.id,()=>selectWire(x.id));b.style.borderLeft='5px solid '+x.color;b.setAttribute('aria-pressed',String(x.id===selectedWire));}
  removal.replaceChildren();if(selectedWire){if(confirm){el(removal,'span','Remove '+selectedWire+'?');button(removal,'Confirm','Confirm loop wire removal',()=>{network.disconnect(selectedWire);selectedWire=null;confirm=false;message='Wire removed';draw();});button(removal,'Cancel','Cancel loop wire removal',()=>{confirm=false;draw();});}else button(removal,'Remove','Remove selected loop wire',()=>{confirm=true;draw();});}const undo=button(removal,'Undo','Undo last loop connection change',()=>{message=network.undoLast()?'Last wiring change undone':'No change to undo';selectedWire=null;confirm=false;draw();});undo.disabled=!s.canUndo;
  paint();
 }
 function paint(){
  const s=network.snapshot(),c=s.channels.find(x=>x.id===selectedChannel),p=s.process;host.dataset.loopPaths=String(s.channels.filter(x=>x.complete).length);host.dataset.loopWires=String(s.wires.length);host.dataset.loopPump=String(p.pump);host.dataset.loopFault=String(p.latched);host.dataset.loopFlow=String(p.flow);host.dataset.loopSelected=selected??'';host.dataset.loopChannel=c.id;
  status.textContent=p.reason;status.classList.toggle('bad',p.latched);status.classList.toggle('good',p.pump||p.reason==='READY');hint.textContent=message;
  const reading=selected?network.read(selected):null;current.textContent=reading?reading.value==null?reading.status:reading.value+(reading.unit==='mA'?' mA':' state'):'No terminal selected';currentLabel.textContent=selected?loopTerminals.find(t=>t.id===selected)?.label+' · '+reading.status:'Select a terminal in the field or on the diagram.';
  for(const node of diagram.querySelectorAll('[data-terminal-reading]')){const r=network.read(node.getAttribute('data-terminal-reading'));node.textContent=r.value==null?'—':r.value+(r.unit==='mA'&&['field','plc'].includes(loopTerminals.find(t=>t.id===node.getAttribute('data-terminal-reading'))?.stage)?' mA':'');}
  stageReadings.replaceChildren();for(const stage of stages){const terminals=loopTerminals.filter(t=>t.stage===stage.id&&t.channel===c.id);const row=el(stageReadings,'div',null,'loop-row');el(row,'span',stage.label);el(row,'b',terminals.map(t=>{const r=network.read(t.id);return r.value==null?'—':r.value+(r.unit==='mA'?' mA':'');}).join(' / '));}
  const values={'Status':p.reason,'Pump':p.pump?'RUNNING':'STOPPED','Flow':p.flow.toFixed(2)+' u/s','Level':p.level.toFixed(1)+' %','Valve':p.valve.toFixed(0)+' %','PV':p.levelPV==null?'NO DATA':p.levelPV.toFixed(1)+' %','Complete paths':s.channels.filter(x=>x.complete).length+'/5'};
  for(const [k,node] of Object.entries(processFields))node.textContent=values[k];src.value=p.mode;
  scada.paint();options.onChange?.(s,{channel:c.id,selected,first,tool,selectedWire});
 }
 draw();
 return {network,canvas,fallback,draw,paint,selectTerminal,chooseChannel,selectWire,scada,clockEnabled:scada.clockEnabled,advance:seconds=>{network.advance(seconds);paint();}};
}
