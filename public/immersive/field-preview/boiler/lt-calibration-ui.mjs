import {CAL_CASES,createCalibrationExercise} from './lt-calibration.mjs';
export function createCalibrationLab({onReturn}){
 const $=id=>document.getElementById(id),d=$('calDialog'),model=createCalibrationExercise();
 const format=(n,digits=2)=>n===null?'—':n.toFixed(digits);
 const ns='http://www.w3.org/2000/svg';
 function svg(el,name,attrs,content){const n=document.createElementNS(ns,name);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,v);if(content!=null)n.textContent=content;el.append(n);return n;}
 function graph(s){const el=$('calPlot');el.replaceChildren();const max=Math.max(1,Math.ceil(Math.max(s.foundSummary.maxError||0,s.leftSummary.maxError||0)));const x=v=>48+v*3.72,y=v=>93-v/max*73;
  svg(el,'rect',{x:48,y:y(s.tolerance),width:372,height:y(-s.tolerance)-y(s.tolerance),rx:3,fill:'#d5ede1'});
  for(const v of [-max,-max/2,0,max/2,max]){svg(el,'line',{x1:48,x2:420,y1:y(v),y2:y(v),stroke:v===0?'#527d78':'#cbddd8','stroke-dasharray':v===0?'4 3':'none'});svg(el,'text',{x:42,y:y(v)+4,'text-anchor':'end',fill:'#4a676b','font-size':10},v.toFixed(1)+'%');}
  for(const v of [0,25,50,75,100])svg(el,'text',{x:x(v),y:188,'text-anchor':'middle',fill:'#4a676b','font-size':10},v+'%');
  for(const [rows,color,label] of [[s.found,'#d17d2c','Found'],[s.left,'#27816a','Left']])for(const dir of ['up','down']){const points=rows.filter(r=>r.direction===dir);if(!points.length)continue;const d=points.map((r,i)=>(i?'L':'M')+x(r.reference)+' '+y(r.errorPct)).join(' ');svg(el,'path',{d,stroke:color,fill:'none','stroke-width':2.3,'stroke-dasharray':dir==='down'?'5 3':'none','data-phase':label,'data-direction':dir});for(const r of points)svg(el,'circle',{cx:x(r.reference),cy:y(r.errorPct),r:3,fill:color});}
  svg(el,'text',{x:234,y:205,'text-anchor':'middle',fill:'#4a676b','font-size':10},'Virtual reference (%)');
 }

 function render(){
  const s=model.snapshot(),p=s.current;d.dataset.phase=s.phase;d.dataset.foundCount=String(s.found.length);d.dataset.leftCount=String(s.left.length);d.dataset.leftPass=String(s.leftSummary.pass);
  $('calPhase').textContent=s.phase==='as-found'?'As-found':'As-left';$('calReference').textContent=p?format(p.reference,0)+'%':'Complete';$('calDirection').textContent=p?p.direction.toUpperCase():'—';
  $('calExpected').textContent=p?format(p.expectedMa,3)+' mA':'—';$('calMeasured').textContent=p?format(p.measuredMa,3)+' mA':'—';$('calError').textContent=p?format(p.errorPct)+'% span':'—';
  $('calCapture').disabled=!p;$('calProgress').textContent=(s.phase==='as-found'?s.found.length:s.left.length)+' / 10 recorded points';
  const trimReady=s.phase==='as-found'&&s.found.length===10;$('calApply').disabled=!trimReady;for(const id of ['calOffset','calSpan'])$(id).disabled=!trimReady;
  $('calFoundMax').textContent=s.foundSummary.maxError===null?'—':format(s.foundSummary.maxError)+'%';$('calLeftMax').textContent=s.leftSummary.maxError===null?'—':format(s.leftSummary.maxError)+'%';
  $('calFoundResult').textContent=s.foundSummary.count===10?(s.foundSummary.pass?'PASS':'OUTSIDE EXERCISE TOLERANCE'):'NOT COMPLETE';
  $('calLeftResult').textContent=s.leftSummary.count===10?(s.leftSummary.pass?'PASS':'OUTSIDE EXERCISE TOLERANCE'):'NOT COMPLETE';
  $('calLeftResult').dataset.pass=String(s.leftSummary.pass);
  graph(s);const rows=$('calRows');rows.replaceChildren();const filter=$('calFilter').value;for(const [phase,rs] of [['Found',s.found],['Left',s.left]])for(const r of rs){const tr=document.createElement('tr');tr.dataset.within=String(r.within);tr.hidden=filter!=='both'&&filter!==phase;for(const v of [phase,r.direction==='up'?'↑':'↓',r.reference+'%',format(r.expectedMa,3),format(r.measuredMa,3),format(r.errorPct)+'%']){const td=document.createElement('td');td.textContent=v;tr.append(td);}rows.append(tr);}
 }
 $('calFilter').onchange=render;$('calCapture').onclick=()=>{model.capture();render();};$('calStart').onclick=()=>{model.reset($('calCase').value);$('calFilter').value='both';$('calOffset').value='0';$('calSpan').value='0';$('calMessage').textContent='New independent virtual exercise.';render();};
 $('calApply').onclick=()=>{const raw=['calOffset','calSpan'].map(id=>$(id).value.trim());const ok=model.beginAsLeft({offset:raw[0]?Number(raw[0]):NaN,span:raw[1]?Number(raw[1]):NaN});$('calMessage').textContent=ok?'Virtual correction recorded. Capture all as-left points.':'Enter valid fictional corrections between −5 and +5.';if(ok)$('calFilter').value='Left';render();};
 $('calClose').onclick=()=>d.close();$('calBack').onclick=()=>{d.close();onReturn?.();};
 for(const [id,v] of Object.entries(CAL_CASES)){const o=document.createElement('option');o.value=id;o.textContent=v.label;$('calCase').append(o);}
 return {open(){render();if(!d.open)d.showModal();}};
}
