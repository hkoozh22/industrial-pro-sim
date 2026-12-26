/* Original four-stage educational signal network. The collapsed process core is private;
 * only end-to-end verified stage paths can connect its virtual I/O. No external I/O. */
import {createWaterRig,colors} from './wire-rig-core.mjs';
export const stages=Object.freeze([
 {id:'field',label:'Field equipment'},{id:'jb',label:'Junction box'},
 {id:'mc',label:'Marshalling'},{id:'sc',label:'System cabinet'},{id:'plc',label:'Virtual controller'}
].map(Object.freeze));
export const channels=Object.freeze([
 {id:'level',label:'LT-701 · Level',type:'AI',field:'level.source',plc:'input.level',tag:'A01',direction:'field-to-controller'},
 {id:'local',label:'LCS-701 · Command',type:'DI',field:'local.source',plc:'input.local',tag:'D01',direction:'field-to-controller'},
 {id:'feedback',label:'P-701 · Feedback',type:'DI',field:'pump.feedback',plc:'input.feedback',tag:'D02',direction:'field-to-controller'},
 {id:'pump',label:'P-701 · Output',type:'DO',field:'pump.command',plc:'output.pump',tag:'O01',direction:'controller-to-field'},
 {id:'valve',label:'LV-701 · Output',type:'DO',field:'valve.command',plc:'output.valve',tag:'O02',direction:'controller-to-field'}
].map(Object.freeze));
const terminalList=[],edgeList=[],internalList=[];
for(const c of channels){
 const id=(stage,side)=>stage+'.'+c.tag+'.'+side;
 const add=(id,stage,label,side)=>terminalList.push(Object.freeze({id,stage,label,side,channel:c.id,type:c.type}));
 add(c.field,'field',c.tag+' / FIELD','out');add(c.plc,'plc',c.tag+' / PLC','in');
 for(const s of ['jb','mc','sc']){add(id(s,'L'),s,c.tag+'-L','L');add(id(s,'R'),s,c.tag+'-R','R');internalList.push([id(s,'L'),id(s,'R')]);}
 for(const [idx,a,b] of [[0,c.field,id('jb','L')],[1,id('jb','R'),id('mc','L')],[2,id('mc','R'),id('sc','L')],[3,id('sc','R'),c.plc]])edgeList.push(Object.freeze({id:c.tag+'-'+(idx+1),a,b,channel:c.id,segment:idx}));
}
export const loopTerminals=Object.freeze(terminalList);
export const loopEdges=Object.freeze(edgeList);
export const loopInternal=Object.freeze(internalList.map(x=>Object.freeze(x)));
const terminalById=new Map(loopTerminals.map(t=>[t.id,t]));
const edgeByPair=new Map(loopEdges.map(e=>[[e.a,e.b].sort().join('|'),e]));
const edgeById=new Map(loopEdges.map(e=>[e.id,e]));
const validColor=c=>colors.includes(c);
export function createLoopNetwork(){
 const process=createWaterRig(); // private, never expose a direct bypass.
 let wires=new Map(),undo=[],serial=0,version=0;
 const logUndo=x=>{undo.push(x);if(undo.length>80)undo.shift();};
 const routeComplete=c=>loopEdges.filter(e=>e.channel===c).every(e=>wires.has(e.id));
 function refresh(){
  const p=process.snapshot(),current=new Map(p.wires.map(w=>[w.a+'|'+w.b,w]));
  for(const c of channels){const key=c.field+'|'+c.plc,have=current.get(key),complete=routeComplete(c.id);
   if(complete&&!have){const r=process.connect(c.field,c.plc,colors[0]);if(!r.ok)throw Error('internal route bridge invariant');}
   else if(!complete&&have){if(!process.disconnect(have.id))throw Error('internal route removal invariant');}
  }
  version++;
 }
 function connect(a,b,color=colors[0]){
  const e=edgeByPair.get([a,b].sort().join('|'));
  if(!e)return {ok:false,reason:'Only compatible adjacent training terminals can connect'};
  if(!validColor(color))return {ok:false,reason:'Invalid training wire colour'};
  if(wires.has(e.id))return {ok:false,reason:'Terminal segment already connected'};
  const w={id:'L'+(++serial),edge:e.id,a:e.a,b:e.b,color,channel:e.channel,segment:e.segment};
  wires.set(e.id,w);logUndo({kind:'add',wire:w});refresh();return {ok:true,id:w.id,edge:e.id};
 }
 function disconnect(id){
  const e=[...wires.values()].find(w=>w.id===id);
  if(!e)return false;wires.delete(e.edge);logUndo({kind:'remove',wire:e});refresh();return true;
 }
 function undoLast(){
  const change=undo.pop();if(!change)return false;const w=change.wire;
  if(change.kind==='add'){if(wires.get(w.edge)?.id!==w.id)return false;wires.delete(w.edge);}
  else{if(wires.has(w.edge))return false;wires.set(w.edge,w);}
  refresh();return true;
 }
 function reachable(source){
  const neighbors=new Map(),link=(a,b)=>{if(!neighbors.has(a))neighbors.set(a,[]);if(!neighbors.has(b))neighbors.set(b,[]);neighbors.get(a).push(b);neighbors.get(b).push(a);};
  for(const [a,b] of loopInternal)link(a,b);
  for(const w of wires.values())link(w.a,w.b);
  const seen=new Set([source]),stack=[source];while(stack.length){const n=stack.pop();for(const next of neighbors.get(n)||[])if(!seen.has(next)){seen.add(next);stack.push(next);}}return seen;
 }
 function read(id){
  const t=terminalById.get(id);if(!t)return {status:'INVALID_TERMINAL',value:null,unit:null};
  const c=channels.find(c=>c.id===t.channel),source=c.direction==='controller-to-field'?c.plc:c.field;
  if(!reachable(source).has(id))return {status:'OPEN_PATH',value:null,unit:c.type==='AI'?'mA':'state'};
  const n=process.signal(source);
  if(n==null)return {status:'NO_DATA',value:null,unit:c.type==='AI'?'mA':'state'};
  return {status:'GOOD',value:c.type==='AI'?Number((4+16*n).toFixed(2)):n,unit:c.type==='AI'?'mA':'state'};
 }
 function snapshot(){
  return {version,wires:[...wires.values()].map(w=>({...w})),canUndo:undo.length>0,
   channels:channels.map(c=>({...c,complete:routeComplete(c.id),segments:loopEdges.filter(e=>e.channel===c.id).map(e=>({...e,connected:wires.has(e.id)})),readings:Object.fromEntries(loopTerminals.filter(t=>t.channel===c.id).map(t=>[t.id,read(t.id)]))})),
   process:process.snapshot()};
 }
 function prepareCircuit(){let added=0;for(const e of loopEdges)if(!wires.has(e.id)){const r=connect(e.a,e.b,colors[0]);if(!r.ok)return r;added++;}return {ok:true,added};}
 return {connect,disconnect,undoLast,read,snapshot,prepareCircuit,command:(...args)=>process.command(...args),selectMode:v=>process.selectMode(v),setLevelValid:v=>process.setLevelValid(v),resetFault:()=>process.resetFault(),advance:s=>process.advance(s),selectControlMode:v=>process.selectControlMode(v),setSetpoint:v=>process.setSetpoint(v),setManualOutput:v=>process.setManualOutput(v),setDemand:v=>process.setDemand(v),acknowledgeAlarms:()=>process.acknowledgeAlarms()};
}
