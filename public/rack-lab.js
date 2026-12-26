/* Original educational channel explorer; no OEM geometry, configuration or live controls. */
(function(){
'use strict';
const modules=[{"key":"power","code":"3500/15","name":"Power supply","input":"Rack supply","measure":"Supports the rack electronics and connected measurement system.","note":"This is an architecture reference only. Supply ratings and redundant arrangements depend on the exact installed hardware.","source":"https://www.bakerhughes.com/bently-nevada/machinery-protection/3500-machinery-protection-systems","mode":"static","fields":[],"links":[]},{"key":"tdi","code":"3500/22M","name":"Transient data interface","input":"Compatible rack monitor data","measure":"Transfers steady-state and dynamic observations to compatible monitoring software.","note":"A communication interface is not itself a displacement or speed sensor. No live communication or configuration is simulated.","source":"https://dam.bakerhughes.com/m/3067f290d79c13de/original/3500-22M-Transient-Data-Interface-Module-Datasheet-161581-pdf.pdf","mode":"static","fields":[],"links":["a301"]},{"key":"phase","code":"3500/25","name":"Keyphasor","input":"Reference pulse from a compatible shaft target sensor","measure":"Rotational reference and timing for synchronous observations.","note":"Sample arithmetic assumes known equal pulses per turn. It does not specify target geometry, wiring or protection settings.","source":"https://dam.bakerhughes.com/m/22d0219c69acbaf5/original/3500-25-Enhanced-Keyphasor-Module-Datasheet-141532-pdf.pdf","mode":"pulse","fields":[["Observed pulse frequency","Hz",60,0.1,2000,0.1],["Verified pulses per revolution","pulse/rev",1,1,1000,1]],"links":["a243","w32","w40"]},{"key":"radial","code":"3500/42M","name":"Proximitor / seismic","input":"Compatible proximity or seismic transducer","measure":"Configured vibration or position quantities; this example is radial displacement only.","note":"Peak-to-peak, peak and RMS are different conventions. The RMS conversion below applies to a pure single-frequency sinusoid.","source":"https://dam.bakerhughes.com/asset/45a4a9cd-9bb1-4705-9c6a-a04ec1ccce98/3500-42M-Proximitor-Seismic-Monitor-Datasheet-143694-pdf.pdf","mode":"wave","fields":[["Illustrative displacement","µm pk-pk",40,0,300,1],["Single-frequency component","Hz",60,0.1,2000,0.1]],"links":["a242","a244","w30","w31","a284"]},{"key":"position","code":"3500/45","name":"Position monitor","input":"Configured compatible position-transducer system","measure":"Position applications include thrust, differential and case expansion.","note":"The example subtracts two signed displacements in one common coordinate system. It does not reproduce the OEM's specific probe geometry or conversion.","source":"https://cordanttraining.bakerhughes.com/courses/3500-monitoring-system-tsi-applications","mode":"compare","fields":[["Rotor displacement from common datum","mm",0.6,-10,10,0.01],["Case displacement from same datum","mm",0.2,-10,10,0.01]],"links":["a299","a244"]},{"key":"speed","code":"3500/50M","name":"Tachometer","input":"Compatible speed pickup or proximity signal","measure":"Shaft rotational speed from the configured pulse mapping.","note":"This is a calculation from fictional input values, not an overspeed protection system or configuration procedure.","source":"https://www.bakerhughes.com/bently-nevada/monitoring-systems/machinery-protection/3500-machinery-protection-systems","mode":"pulse","fields":[["Observed pulse frequency","Hz",300,0.1,2000,0.1],["Verified pulses per revolution","pulse/rev",5,1,1000,1]],"links":["a243","w32"]},{"key":"temp","code":"3500/60","name":"Temperature monitor","input":"Compatible RTD or thermocouple channel","measure":"Bearing-metal or other configured temperature measurements.","note":"The difference is a comparison of two fictional observations. It is not an inferred fault or allowable limit.","source":"https://www.bakerhughes.com/bently-nevada/monitoring-systems/machinery-protection/3500-machinery-protection-systems","mode":"bars","fields":[["Bearing A temperature","°C",64,-20,200,1],["Bearing B temperature","°C",68,-20,200,1]],"links":["a248","a300","w10"]},{"key":"rod","code":"3500/72M","name":"Recip rod position","input":"Compatible proximity-probe measurement system","measure":"Reciprocating rod-position and rod-drop related measurement functions.","note":"The example displays a sample gap and peak-to-peak motion. Actual rod-drop calculation depends on measured geometry, reference and the approved method.","source":"https://dam.bakerhughes.com/m/413305eb29940c20/original/3500-72M-Recip-Rod-Position-Monitor-Datasheet-146478-pdf.pdf","mode":"rod","fields":[["Illustrative average gap","mm",1.2,0,5,0.01],["Illustrative rod motion","µm pk-pk",60,0,300,1]],"links":["a298","w30"]},{"key":"pressure","code":"3500/77M","name":"Recip cylinder pressure","input":"Approved cylinder-pressure transducer","measure":"Cyclic pressure measurements and derived pressure quantities such as the compression ratio.","note":"Example uses positive absolute suction and discharge readings. It is not a real pressure-volume trace, setpoint or operating assessment.","source":"https://dam.bakerhughes.com/m/680bd64090d064f4/original/3500-77M-Recip-Cylinder-Pressure-Monitor-Datasheet-147485-pdf.pdf","mode":"pressure","fields":[["Suction pressure","bar absolute",2,0.000001,500,0.1],["Discharge pressure","bar absolute",7,0.000001,500,0.1]],"links":["a298","a246","w39"]}];
const ns='http://www.w3.org/2000/svg';
function el(tag,className,text){const n=document.createElement(tag);if(className)n.className=className;if(text!==undefined)n.textContent=text;return n}
function add(p,tag,cls,text){const n=el(tag,cls,text);p.append(n);return n}
function svgNode(s,tag,attrs,text){const n=document.createElementNS(ns,tag);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,String(v));if(text!==undefined)n.textContent=text;s.append(n);return n}
const format=n=>Number(n.toFixed(6)).toString();
function read(m,v){
 if(v.length!==m.fields.length||v.some((n,i)=>!Number.isFinite(n)||n<m.fields[i][3]||n>m.fields[i][4]))throw Error('Enter values inside the displayed sample range.');
 if(m.mode==='pulse'){if(!Number.isInteger(v[1]))throw Error('Pulses per revolution must be a whole number.');return [['Shaft speed',60*v[0]/v[1],'rpm'],['Shaft frequency',v[0]/v[1],'Hz'],['Pulse frequency',v[0],'Hz']]}
 if(m.mode==='wave')return [['Displacement peak-to-peak',v[0],'µm'],['Displacement peak',v[0]/2,'µm'],['Displacement RMS (sinusoid)',v[0]/(2*Math.SQRT2),'µm']];
 if(m.mode==='compare')return [['Rotor displacement',v[0],'mm'],['Case displacement',v[1],'mm'],['Rotor minus case',v[0]-v[1],'mm']];
 if(m.mode==='bars')return [['Bearing A',v[0],'°C'],['Bearing B',v[1],'°C'],['B minus A',v[1]-v[0],'°C']];
 if(m.mode==='rod')return [['Sample average gap',v[0],'mm'],['Sample rod motion',v[1],'µm pk-pk']];
 if(m.mode==='pressure')return [['Absolute ratio',v[1]/v[0],':1'],['Pressure difference',v[1]-v[0],'bar']];
 return [];
}
function draw(svg,m,v){
 svg.replaceChildren();
 svgNode(svg,'rect',{x:1,y:1,width:498,height:218,rx:8,fill:'#102b3a',stroke:'#4d7c87'});
 for(let x=25;x<500;x+=25)svgNode(svg,'path',{d:'M'+x+' 15V205',stroke:'#294f5e','stroke-width':1});
 for(let y=25;y<220;y+=25)svgNode(svg,'path',{d:'M15 '+y+'H485',stroke:'#294f5e','stroke-width':1});
 const label=(x,y,txt,color='#dceff0')=>svgNode(svg,'text',{x,y,fill:color,'font-size':14,'font-family':'system-ui','text-anchor':'middle'},txt);
 const stroke=(d,color='#7dd0d5')=>svgNode(svg,'path',{d,fill:'none',stroke:color,'stroke-width':3,'stroke-linecap':'round','stroke-linejoin':'round'});
 if(!v){label(250,112,'Invalid or incomplete sample','#efc879');return}
 if(m.mode==='static'){label(250,112,'Architecture role · no measured channel');return}
 if(m.mode==='pulse'){stroke('M30 160H78V59H111V160H196V59H229V160H314V59H347V160H468');label(250,190,'Illustrative pulse signal—not a timed capture');return}
 if(m.mode==='wave'||m.mode==='rod'){
  const a=m.mode==='wave'?v[0]/2:v[1]/2;const pts=Array.from({length:121},(_,i)=>[30+i/120*440,110-(a?65:0)*Math.sin(i/120*2*Math.PI)]);
  svgNode(svg,'path',{d:'M30 110H470',stroke:'#8ea3a9','stroke-dasharray':'4 4'});
  svgNode(svg,'polyline',{points:pts.map(([x,y])=>x.toFixed(2)+','+y.toFixed(2)).join(' '),fill:'none',stroke:'#7dd0d5','stroke-width':3});
  label(250,190,m.mode==='wave'?'Normalized single-frequency example':'Illustrative motion only—not a rod-position trace');return
 }
 const names=m.mode==='compare'?['Rotor','Case']:m.mode==='bars'?['Bearing A','Bearing B']:['Suction','Discharge'];
 const scale=Math.max(1,...v.map(Math.abs));
 svgNode(svg,'path',{d:'M250 30V180',stroke:'#81a5ad','stroke-dasharray':'6 4'});
 for(let i=0;i<2;i++){
  const start=250+190*Math.min(0,v[i]/scale);const width=190*Math.abs(v[i]/scale);const y=55+i*77;
  svgNode(svg,'rect',{x:start,y,width,height:28,rx:4,fill:i?'#d4a963':'#7dd0d5'});
  label(80,y+20,names[i]);label(410,y+20,format(v[i]),'#e4f5f5');
 }
 label(250,200,'Normalized comparison of sample values');
}
function mount(parent,{openReference,findReference}={}){
 const root=add(parent,'section','rackLab panel');const top=add(root,'div','rackLabTop');
 add(top,'h2','','Machinery monitoring channel explorer');add(top,'span','rmBadge','EDUCATIONAL REFERENCE');
 add(root,'p','note','Select a module to explore its purpose and sample measurement. Original conceptual layout, not physical slot order or a configuration interface.');
 const rack=add(root,'div','rackModuleGrid');rack.setAttribute('role','group');rack.setAttribute('aria-label','Select an example module');
 const stage=add(root,'div','rackWorkspace');const detail=add(stage,'div','rackDetail');
 const view=add(stage,'div','rackSignal');const heading=add(view,'h3','','Illustrative signal or comparison');const svg=document.createElementNS(ns,'svg');svg.setAttribute('viewBox','0 0 500 220');svg.setAttribute('role','img');svg.setAttribute('aria-label','Fictional example signal or measurement comparison');view.append(svg);const metrics=add(view,'div','rackMetrics'),alert=add(view,'p','note');alert.setAttribute('aria-live','polite');
 const buttons=[];let selected='phase';let current=modules[2];let inputs=[];const states=Object.fromEntries(modules.map(m=>[m.key,m.fields.map(f=>String(f[2]))]));
 function recalc(){const raw=inputs.map(i=>i.value);states[current.key]=raw.slice();metrics.replaceChildren();if(raw.some(v=>v.trim()==='')){alert.textContent='Complete the sample values.';draw(svg,current,null);return}try{const v=raw.map(Number),rows=read(current,v);for(const [name,val,unit] of rows){const m=add(metrics,'div','rackMetric');add(m,'small','',name);add(m,'strong','',format(val));add(m,'span','',unit)}alert.textContent=rows.length?'Fictional reference calculation only.':'No numeric channel for this architecture role.';draw(svg,current,v)}catch(e){alert.textContent=e.message;draw(svg,current,null)}}
 function select(key){current=modules.find(m=>m.key===key);selected=key;buttons.forEach((b,i)=>b.setAttribute('aria-pressed',String(modules[i].key===key)));detail.replaceChildren();add(detail,'h3','rackModuleTitle',current.code+' · '+current.name);
 const trace=add(detail,'div','rackTrace');const a=add(trace,'div');add(a,'small','','INPUT');add(a,'strong','',current.input);const b=add(trace,'div');add(b,'small','','CHANNEL PURPOSE');add(b,'strong','',current.measure);
 add(detail,'p','note',current.note);const controls=add(detail,'div','rackInputs');inputs=current.fields.map((f,i)=>{const box=add(controls,'div','field'),label=add(box,'label','',f[0]+' ('+f[1]+')'),input=add(box,'input');input.id='rack-input-'+i;label.htmlFor=input.id;input.type='number';input.min=f[3];input.max=f[4];input.step=f[5];input.value=states[key][i];input.addEventListener('input',recalc);return input});
 if(inputs.length){const reset=add(detail,'button','chip','Reset sample');reset.type='button';reset.onclick=()=>{inputs.forEach((x,i)=>x.value=current.fields[i][2]);recalc()};}
 const refs=add(detail,'div','chips rackLinks');for(const id of current.links){const label=findReference?.(id);if(!label)continue;const b=add(refs,'button','chip',label);b.type='button';b.onclick=()=>openReference?.(id)}
 const source=add(detail,'a','ref','Manufacturer technical reference ↗');source.href=current.source;source.target='_blank';source.rel='noopener noreferrer';recalc();}
 for(const m of modules){const b=add(rack,'button','rackModule');b.type='button';b.dataset.module=m.key;add(b,'span','rackCode',m.code);add(b,'span','rackName',m.name);add(b,'span','rackMark',m.fields.length?'SAMPLE':'ARCHITECTURE');b.onclick=()=>select(m.key);buttons.push(b);}
 select(selected);return root;
}
window.SA_RACK_LAB={mount};
})();