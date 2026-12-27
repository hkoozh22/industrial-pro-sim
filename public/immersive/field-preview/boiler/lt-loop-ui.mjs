import {createLevelLoop,LT_STAGES} from './lt-loop-core.mjs';
export function createLevelTrainer({onUpdate,onInspect,onScada,onTrace,onCalibration}){
 const loop=createLevelLoop(),dialog=document.getElementById('ltLoop'),q=id=>document.getElementById(id);
 let probe='plc';
 const format=(n,unit,digits=2)=>n===null?'NO DATA':n.toFixed(digits)+' '+unit;
 function render(){
  const s=loop.snapshot(),m=loop.measure(probe);
  q('ltSource').textContent=format(s.level,'%',1);q('ltCommand').textContent=format(s.commandMa,'mA');
  q('ltPlc').textContent=format(s.plcLevel,'%',1);q('ltPlcMa').textContent=format(s.plcMa,'mA');
  q('ltQuality').textContent=s.quality;q('ltQuality').dataset.good=String(s.complete);dialog.dataset.quality=s.complete?'good':'open-path';
  q('ltValue').disabled=!!s.exercise;q('ltReset').disabled=!!s.exercise;q('ltValue').value=String(s.level);q('ltValueOut').textContent=s.level.toFixed(1)+'%';
  const segments=q('ltSegments');segments.replaceChildren();
  s.segments.forEach((seg,index)=>{
   const item=document.createElement('div');item.className='lt-route-row';item.dataset.connected=String(seg.connected);
   const before=document.createElement('span');before.className='lt-stage';before.textContent=LT_STAGES[index].label;
   const after=document.createElement('span');after.className='lt-stage';after.textContent=LT_STAGES[index+1].label;
   const b=document.createElement('button');b.type='button';b.className='lt-link';b.textContent=seg.connected?'Connected':'Open path';b.setAttribute('aria-label',(seg.connected?'Disconnect ':'Restore ')+seg.label);b.setAttribute('aria-pressed',String(seg.connected));
   b.onclick=()=>{loop.setSegment(seg.id,!seg.connected);render();q('ltSegments').querySelectorAll('button')[index]?.focus();};
   item.append(before,b,after);segments.append(item);
  });
  q('ltMeterPoint').value=probe;q('ltMeter').textContent=format(m.value,'mA');q('ltMeterStatus').textContent=m.status;
  const ev=q('ltEvents');ev.replaceChildren();for(const e of s.events){const li=document.createElement('li');li.textContent=e.sequence+' · '+e.text;ev.append(li);}
  if(!s.events.length){const li=document.createElement('li');li.textContent='No changes yet.';ev.append(li);}
  onUpdate?.(s);
 }
 q('ltValue').addEventListener('input',e=>{loop.setLevel(Number(e.target.value));render();});
 q('ltMeterPoint').onchange=e=>{probe=e.target.value;render();};
 q('ltReset').onclick=()=>{loop.reset();probe='plc';render();};
 q('ltClose').onclick=()=>dialog.close();
 q('ltInspectField').onclick=()=>{dialog.close();onInspect?.('level');};
 q('ltInspectJB').onclick=()=>{dialog.close();onInspect?.('box');};
 q('ltInspectMC').onclick=()=>{dialog.close();onInspect?.('mc');};
 q('ltInspectPLC').onclick=()=>{dialog.close();onInspect?.('plc');};
 q('ltSCADA').onclick=()=>{dialog.close();onScada?.();};
 q('ltTrace').onclick=()=>{dialog.close();onTrace?.(probe);};
 q('ltCalibration').onclick=()=>{dialog.close();onCalibration?.();};
 return {snapshot:loop.snapshot,setLevel(value){const s=loop.setLevel(value);render();return s;},setSegment(id,connected){const s=loop.setSegment(id,connected);render();return s;},startIntermittent(id){const s=loop.startIntermittent(id);render();return s;},advanceIntermittent(){const s=loop.advanceIntermittent();render();return s;},clearIntermittent(){const s=loop.clearIntermittent();render();return s;},open(){render();if(!dialog.open)dialog.showModal();},refresh:render};
}
