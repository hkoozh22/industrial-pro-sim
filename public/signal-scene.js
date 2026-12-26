/* Original instrument signal comparison bench; readings supplied by the existing workbench. */
(function(){
'use strict';
const engine=window.SA_PLANT_SCENE;if(!engine?.primitives)return;
const {V,add,sub,mul,dot,cross,unit,clamp,face,box,cyl,ellipsoid,pipe,flange}=engine.primitives;
const steel=[159,181,187],silver=[204,219,222],dark=[58,90,103],blue=[39,92,140],green=[36,114,97],brass=[184,152,71],black=[36,55,64],pad=[86,116,122],teal=[26,162,168];


const TAGS=[
 {id:'reference',tag:'REF',label:'Reference process value',at:V(-3.28,2.68,.35),ref:'a53',desc:'Enter a separately observed reference in the same engineering basis. Sample values are fictional, never a calibration certificate.',read:r=>fmt(r.ref)+' EU'},
 {id:'tx',tag:'TX-PV',label:'Transmitter digital process value',at:V(-1.55,2.82,.15),ref:'a22',desc:'Compare the digital transmitter indication with the independent reference before evaluating the analog signal.',read:r=>fmt(r.pv)+' EU'},
 {id:'expected',tag:'TX-OUT',label:'Expected transmitter current',at:V(-1.50,1.66,.65),ref:'a273',desc:'Expected current is calculated from the digital PV and the entered increasing transmitter endpoints.',read:r=>fmt(r.expected)+' mA'},
 {id:'measured',tag:'mA',label:'Measured analog output',at:V(-.10,1.12,.65),ref:'w6',desc:'The separately entered sample current is compared against the expected output; no real loop is connected.',read:r=>fmt(r.measured)+' mA'},
 {id:'ai',tag:'AI-01',label:'Raw input equivalent',at:V(1.25,2.75,.5),ref:'a138',desc:'Compare the supplied equivalent current at the simulated input with the separately entered field measurement.',read:r=>fmt(r.raw)+' mA'},
 {id:'scaled',tag:'SCALE',label:'Calculated DCS engineering value',at:V(1.42,1.55,.55),ref:'a138',desc:'Uses the entered DCS numerical endpoints, which may differ from the transmitter endpoints. A matching display alone does not prove matching ranges.',read:r=>fmt(r.scaled)+' EU'},
 {id:'hmi',tag:'HMI-PV',label:'Independently entered display PV',at:V(3.08,2.77,.55),ref:'a295',desc:'Compare the entered display with the calculated DCS equivalent and distinguish display residual from other stages.',read:r=>fmt(r.display)+' EU'},
 {id:'review',tag:'REVIEW',label:'Comparison stage summary',at:V(3.10,1.42,.65),ref:'a214',desc:'Count stages outside the user-entered illustrative threshold. Numeric endpoint comparison is separate; no field acceptance or diagnosis is inferred.',read:r=>Number.isFinite(r.review)?r.review+'/4 · '+(r.rangeEqual?'Ranges equal':'Ranges differ'):'—'}
];
const lessons=[
 ['initial','Worksheet example',[54,54,0,100,12.64,12.64,0,100,0,.5],'Follow the sample stages from independent reference to display; the display example intentionally differs.'],
 ['matched','Matching observation chain',[54,54,0,100,12.64,12.64,0,100,54,.5],'All entered observations align and the numerical endpoints match. This ideal example is not a device acceptance test.'],
 ['sensor','Reference versus digital PV',[54,62,0,100,13.92,13.92,0,100,62,.5],'Compare reference and transmitter PV first; the rest of the entered chain follows the different digital PV.'],
 ['output','Expected versus measured output',[54,54,0,100,12,12,0,100,50,.5],'The digital PV matches the reference, but measured current differs from the expected current.'],
 ['raw','Field measurement versus raw input',[54,54,0,100,12.64,12,0,100,50,.5],'The field current matches the expectation but the entered input equivalent differs.'],
 ['ranges','Different transmitter and DCS ranges',[54,54,0,100,12.64,12.64,0,200,108,.5],'The stage calculations can agree while numeric endpoints differ; inspect endpoint comparison rather than relying only on residual count.']
];
function fmt(v,n=2){return Number.isFinite(v)?Number(v.toFixed(n)).toString():'—';}
function geometry(){const f=[];
 // Generic workbench and individual device envelopes, not OEM components or wiring.
 box(f,0,.19,0,8.9,.29,2.85,dark);
 for(const x of [-3.4,-1.5,.65,2.9]){box(f,x,.43,0,.68,.20,.8,steel);}
 box(f,-3.35,1.25,0,1.15,1.45,.70,blue);box(f,-3.35,1.76,.39,.85,.62,.07,dark);box(f,-3.35,1.76,.44,.66,.40,.04,teal);
 for(let i=0;i<3;i++)box(f,-3.66+.3*i,.96,.39,.16,.10,.07,pad);
 cyl(f,V(-1.56,.53,0),V(-1.56,1.52,0),.18,steel,24);cyl(f,V(-1.56,1.52,0),V(-1.56,2.15,0),.31,blue,32);
 cyl(f,V(-1.56,2.15,0),V(-1.56,2.47,0),.38,blue,32);box(f,-1.56,2.28,.41,.42,.25,.08,dark);box(f,-1.56,2.28,.465,.32,.16,.035,teal);
 box(f,-.10,.91,.2,.69,.65,.48,brass);box(f,-.10,1.02,.47,.48,.25,.04,dark);box(f,-.10,1.02,.50,.34,.15,.035,green);
 // Open conceptual control cabinet with passive rack and illustrative module markers.
 box(f,1.24,1.45,-.35,1.43,2.42,.64,steel);box(f,1.24,1.45,.015,1.24,2.20,.06,dark);
 for(let j=0;j<3;j++){box(f,1.24,1.0+.48*j,.08,1.08,.08,.15,pad);for(let k=0;k<4;k++){box(f,.87+.25*k,1.16+.48*j,.16,.17,.32,.14,k===1?blue:green);box(f,.87+.25*k,1.21+.48*j,.25,.065,.06,.02,k===1?brass:teal);}}
 box(f,3.06,1.0,-.30,1.50,1.0,.75,dark);box(f,3.06,1.55,-.12,.24,.72,.28,steel);box(f,3.06,2.07,.03,1.68,1.08,.17,dark);box(f,3.06,2.07,.14,1.45,.87,.045,green);
 for(let j=0;j<3;j++)box(f,3.06,2.31-.24*j,.17,1.06,.1,.025,teal);
 // Short floating signal path strips are conceptual visual links only, not connection drawings.
 for(const [a,b] of [[V(-2.71,1.1,.4),V(-2.0,1.1,.4)],[V(-1.12,1.08,.4),V(-.50,1.08,.4)],[V(.3,1.08,.4),V(.7,1.08,.4)],[V(1.98,1.72,.4),V(2.34,1.72,.4)]])pipe(f,a,b,.035,teal);
 return f;
}
function mount(parent,ctx){
 const root=document.createElement('div');root.className='plantScene flowStationScene signalStationScene machineScene';parent.append(root);const toolbar=document.createElement('div');toolbar.className='plantSceneTools';root.append(toolbar);
 const btn=(p,label,aria,fn)=>{const b=document.createElement('button');b.type='button';b.className='chip';b.textContent=label;b.setAttribute('aria-label',aria);b.onclick=fn;p.append(b);return b;};
 let yaw=.50,pitch=.38,distance=13,frame=0,expanded=false,selected='reference',reading={};
 btn(toolbar,'↶','Orbit signal chain left',()=>{yaw-=.22;queue();});btn(toolbar,'↷','Orbit signal chain right',()=>{yaw+=.22;queue();});btn(toolbar,'−','Zoom signal chain out',()=>{distance=clamp(distance*1.12,7,23);queue();});btn(toolbar,'+','Zoom signal chain in',()=>{distance=clamp(distance*.88,7,23);queue();});btn(toolbar,'Reset view','Reset signal chain view',()=>{yaw=.50;pitch=.38;distance=13;queue();});
 const full=btn(toolbar,'Full view','Expand signal chain view',()=>{expanded=!expanded;root.classList.toggle('plantExpanded',expanded);full.textContent=expanded?'Close view':'Full view';full.setAttribute('aria-label',expanded?'Close signal chain view':'Expand signal chain view');queue();});
 const course=document.createElement('div');course.className='plantLessonSelector';root.append(course);const select=document.createElement('select');select.setAttribute('aria-label','Signal chain training lesson');for(const [id,title] of lessons){const opt=document.createElement('option');opt.value=id;opt.textContent=title;select.append(opt);}const bar=document.createElement('div');bar.className='plantLessonBar';bar.append(select);course.append(bar);const prompt=document.createElement('p');prompt.className='plantPIDTerms';prompt.textContent=lessons[0][3];course.append(prompt);
 select.onchange=()=>{const v=lessons.find(z=>z[0]===select.value);if(!v)return;prompt.textContent=v[3];ctx.setPreset(v[2]);};
 const scene=document.createElement('div');scene.className='plantViewport';root.append(scene);const cv=document.createElement('canvas');cv.className='plantCanvas';cv.setAttribute('role','img');cv.setAttribute('aria-label','Original conceptual instrument signal comparison bench; drag to orbit');scene.append(cv);
 const tagLayer=document.createElement('div');tagLayer.className='plantTags';scene.append(tagLayer);const tags=new Map();for(const t of TAGS){const b=btn(tagLayer,t.tag,'Inspect signal chain '+t.tag,()=>{selected=t.id;info();queue();});b.className='plantTag';const val=document.createElement('small');val.className='plantTagValue';b.append(val);tags.set(t.id,b);}
 const panel=document.createElement('div');panel.className='plantSceneInfo';root.append(panel);const inner=document.createElement('div');panel.append(inner);const title=document.createElement('h3'),value=document.createElement('strong'),desc=document.createElement('p');value.className='plantReadout';inner.append(title,value,desc);const ref=btn(panel,'Related reference','Open selected signal chain reference',()=>{stopMotion();const t=TAGS.find(x=>x.id===selected);ctx.openReference(t.ref);});
 const fieldHost=document.createElement('div');fieldHost.className='flowFieldHost machineFieldHost';root.append(fieldHost);const fieldBar=document.createElement('div');fieldBar.className='flowFieldBar';fieldHost.append(fieldBar);const status=document.createElement('span');status.className='flowCalcStatus';status.setAttribute('role','status');fieldBar.append(status);btn(fieldBar,'Calculate sample','Calculate signal sample',()=>ctx.calculate());btn(fieldBar,'Reset sample','Reset signal sample',()=>ctx.reset());const note=document.createElement('p');note.className='loopNote';note.textContent='Fictional observations, not real plant wiring, diagnostic instructions or calibration acceptance. Readings update when the worksheet is calculated.';root.append(note);
 const g=cv.getContext('2d'),faces=geometry();
 function stopMotion(){}
 function info(){const valid=Number.isFinite(reading.review)&&Number.isFinite(reading.expected);status.textContent=valid?(reading.advisory||'Calculated sample · canonical units'):'Awaiting valid calculation';status.dataset.valid=String(valid);status.dataset.review=String(Boolean(valid&&reading.advisory));const t=TAGS.find(z=>z.id===selected);title.textContent=t.tag+' · '+t.label;value.textContent=t.read(reading);desc.textContent=t.desc;tags.forEach((b,id)=>{const a=TAGS.find(z=>z.id===id);b.querySelector('.plantTagValue').textContent=a.read(reading);b.setAttribute('aria-pressed',String(id===selected));});}
 function draw(){frame=0;if(!root.isConnected){stopMotion();observer?.disconnect();return;}if(!g)return;const b=scene.getBoundingClientRect(),w=b.width,h=b.height;if(w<10||h<10)return;const dpi=Math.min(2,devicePixelRatio||1);if(cv.width!==Math.round(w*dpi)||cv.height!==Math.round(h*dpi)){cv.width=Math.round(w*dpi);cv.height=Math.round(h*dpi);}g.setTransform(dpi,0,0,dpi,0,0);const grad=g.createLinearGradient(0,0,0,h);grad.addColorStop(0,'#102833');grad.addColorStop(1,'#4d6b73');g.fillStyle=grad;g.fillRect(0,0,w,h);
 const cam=engine.camera(yaw,pitch,distance),P=p=>engine.project(p,cam,w,h);
 function poly(ps,fill){const a=ps.map(P);if(a.some(x=>!x))return;g.beginPath();a.forEach((p,i)=>i?g.lineTo(p.x,p.y):g.moveTo(p.x,p.y));g.closePath();g.fillStyle=fill;g.fill();}
 poly([V(-4.9,0,-2.4),V(4.9,0,-2.4),V(4.9,0,2.3),V(-4.9,0,2.3)],'#6d858a');
 for(let x=-4;x<=4;x++){const a=P(V(x,.005,-2.4)),b=P(V(x,.005,2.3));if(a&&b){g.beginPath();g.moveTo(a.x,a.y);g.lineTo(b.x,b.y);g.strokeStyle='#9ab4b62b';g.lineWidth=.7;g.stroke();}}
 const projected=[];for(const f of faces){const coords=f.points.map(P);if(coords.some(x=>!x))continue;projected.push({f,coords,z:coords.reduce((a,z)=>a+z.z,0)/coords.length});}projected.sort((a,b)=>b.z-a.z);
 const light=unit(V(-.4,.9,.55));for(const {f,coords} of projected){const center=f.points.reduce((a,b)=>add(a,b),V()).map(n=>n/f.points.length),view=unit(sub(cam.pos,center)),n=dot(f.normal,view)<0?mul(f.normal,-1):f.normal,half=unit(add(light,view));const shade=.62+.43*Math.max(0,dot(n,light)),spec=.23*Math.pow(Math.max(0,dot(n,half)),18),c=f.color.map(v=>Math.round(clamp(v*shade+spec*95,0,255)));g.beginPath();coords.forEach((p,i)=>i?g.lineTo(p.x,p.y):g.moveTo(p.x,p.y));g.closePath();g.fillStyle='rgb('+c.join(',')+')';g.fill();g.strokeStyle=g.fillStyle;g.lineWidth=.38;g.stroke();}
 const start=P(V(-2.71,1.34,.4)),end=P(V(-2.0,1.34,.4));if(start&&end&&Number.isFinite(reading.expected)){g.strokeStyle='#74e6e0';g.lineWidth=3;g.beginPath();g.moveTo(start.x,start.y);g.lineTo(end.x,end.y);g.stroke();g.fillStyle='#74e6e0';const a=Math.atan2(end.y-start.y,end.x-start.x);g.beginPath();g.moveTo(end.x,end.y);g.lineTo(end.x-10*Math.cos(a-.45),end.y-10*Math.sin(a-.45));g.lineTo(end.x-10*Math.cos(a+.45),end.y-10*Math.sin(a+.45));g.closePath();g.fill();}
 const used=[];for(const {t,p} of TAGS.map(t=>({t,p:P(t.at)})).filter(v=>v.p).sort((a,b)=>a.p.y-b.p.y)){const b=tags.get(t.id),bw=b.offsetWidth||65,bh=b.offsetHeight||26;let x=clamp(p.x-bw/2,3,w-bw-3),y=clamp(p.y-bh-10,3,h-bh-3);for(let j=0;j<7&&used.some(q=>x<q.x+q.w+4&&x+bw+4>q.x&&y<q.y+q.h+4&&y+bh+4>q.y);j++)y=clamp(y+bh+5,3,h-bh-3);used.push({x,y,w:bw,h:bh});b.style.left=x+'px';b.style.top=y+'px';g.strokeStyle=t.id===selected?'#dcf4af':'#c3e4e7a0';g.lineWidth=1;g.beginPath();g.moveTo(p.x,p.y);g.lineTo(x+bw/2,y+bh);g.stroke();}
 root.dataset.yaw=yaw.toFixed(3);root.dataset.signalFaces=String(projected.length);info();}
 function queue(){if(!frame)frame=requestAnimationFrame(draw);}
 const pt=new Map();let start=1,zoom=distance;cv.addEventListener('pointerdown',e=>{cv.setPointerCapture?.(e.pointerId);pt.set(e.pointerId,{x:e.clientX,y:e.clientY});if(pt.size===2){const [a,b]=[...pt.values()];start=Math.hypot(a.x-b.x,a.y-b.y)||1;zoom=distance;}});
 cv.addEventListener('pointermove',e=>{if(!pt.has(e.pointerId))return;const old=pt.get(e.pointerId);pt.set(e.pointerId,{x:e.clientX,y:e.clientY});if(pt.size===2){const [a,b]=[...pt.values()];distance=clamp(zoom*start/Math.max(1,Math.hypot(a.x-b.x,a.y-b.y)),7,23);}else{yaw-=(e.clientX-old.x)*.007;pitch=clamp(pitch+(e.clientY-old.y)*.006,.1,1.1);}queue();});
 for(const type of ['pointerup','pointercancel','lostpointercapture'])cv.addEventListener(type,e=>pt.delete(e.pointerId));cv.addEventListener('wheel',e=>{e.preventDefault();distance=clamp(distance*Math.exp(e.deltaY*.0012),7,23);queue();},{passive:false});
 const observer=typeof ResizeObserver==='function'?new ResizeObserver(queue):null;observer?.observe(scene);info();queue();return {fieldHost,resetLesson(){select.value="initial";prompt.textContent=lessons[0][3];},update(r){reading={...r};info();queue();},destroy(){stopMotion();observer?.disconnect();if(frame)cancelAnimationFrame(frame);}};
}
window.SA_SIGNAL_SCENE={mount,geometry,lessons};
})();