/* Original DP flow measurement bench; calculated readings supplied by the existing workbench. */
(function(){
'use strict';
const engine=window.SA_PLANT_SCENE;if(!engine?.primitives)return;
const {V,add,sub,mul,dot,cross,unit,clamp,face,box,cyl,ellipsoid,pipe,flange}=engine.primitives;
const steel=[159,181,187],silver=[204,219,222],dark=[58,90,103],blue=[39,92,140],green=[36,114,97],brass=[184,152,71],black=[36,55,64],pad=[86,116,122],teal=[26,162,168];

const TAGS=[
 {id:'pipe',tag:'FLOW',label:'Density-corrected volume flow',at:V(-2.55,1.25,.35),ref:'a33',desc:'The displayed volume comes from the design reference, measured DP and density ratio. The bench assumes fixed geometry.',read:r=>fmt(r.volume)+' m³/h'},
 {id:'plate',tag:'FE-301',label:'Conceptual restriction element',at:V(-.4,1.83,.02),ref:'a33',desc:'A restriction creates a differential pressure. This cutaway is a training symbol, not a measurement installation or sizing drawing.',read:r=>fmt(r.dp)+' kPa ΔP'},
 {id:'tx',tag:'FT-301',label:'Linear DP transmitter output',at:V(-.65,3.26,.38),ref:'a22',desc:'On the assumed linear DP scale, 25% of DP span corresponds to 8 mA.',read:r=>fmt(r.linear)+' mA'},
 {id:'sqrt',tag:'FY-301',label:'Square-root conversion',at:V(1.13,2.38,.42),ref:'c32',desc:'The ideal square-root flow relation applies at the design density. Density compensation is calculated independently.',read:r=>fmt(r.sqrt)+' mA eq.'},
 {id:'dcs',tag:'FI-301',label:'Calculated flow indication',at:V(2.9,2.68,.54),ref:'c34',desc:'Displays the existing workbench result derived from the canonical inputs, not an independent field reference.',read:r=>fmt(r.volume)+' m³/h'},
 {id:'rho',tag:'ρ',label:'Entered fluid density',at:V(2.37,1.21,.3),ref:'w20',desc:'Density is an entered sample value, not a simulated density transmitter; compare the density-corrected and design-density results.',read:r=>fmt(r.density)+' kg/m³'}
];
const lessons=[
 ['example','Worksheet example',[100,25,200,800,900],'Review the initial worksheet sample and compare the linear DP signal, equivalent square-root current and density-corrected volume.'],
 ['quarter','Linear DP versus square-root flow',[100,25,200,800,800],'25% of the DP span produces 8 mA linear and 12 mA equivalent square-root output; compare the flow with the design range.'],
 ['half','Half-scale differential pressure',[100,50,200,800,800],'At 50% DP, normalized flow is approximately 70.7%, not 50%.'],
 ['density','Density compensation',[100,25,200,800,1000],'Keep measured DP fixed while increasing actual density; compare corrected volume with the design-density flow.'],
 ['zero','Zero-flow ideal reference',[100,0,200,800,800],'With ideal zero DP the model produces zero flow and 4 mA; real readings can have offset or noise.'],
 ['span','Full-scale design reference',[100,100,200,800,800],'At design DP and design density, the model gives the design volume and 20 mA equivalent output.']
];
function fmt(v,n=1){return Number.isFinite(v)?Number(v.toFixed(n)).toString():'—';}
function geometry(){const f=[];
 box(f,0,.1,0,8.6,.15,2.8,dark);
 for(const x of [-3.2,-1.1,1.4,3.4]){box(f,x,.60,0,.27,.95,.55,dark);box(f,x,.22,0,.58,.11,.74,steel);}
 for(const [a,b] of [[-4.1,-.60],[-.22,4.1]])cyl(f,V(a,1.20,0),V(b,1.20,0),.34,steel,36);
 for(const x of [-3.8,-.68,-.22,3.8]){cyl(f,V(x-.065,1.20,0),V(x+.065,1.20,0),.49,dark,36);for(let i=0;i<8;i++){let t=i*Math.PI/4;cyl(f,V(x-.10,1.20+.414*Math.cos(t),.414*Math.sin(t)),V(x+.10,1.20+.414*Math.cos(t),.414*Math.sin(t)),.042,silver,8);}}
 cyl(f,V(-.60,1.20,0),V(-.22,1.20,0),.31,silver,28);box(f,-.41,1.77,0,.08,.41,.17,brass);
 for(const [x,z,dx] of [[-1.05,.2,-.93],[.25,.2,-.34]]){pipe(f,V(x,1.46,z),V(x,2.39,z),.047,brass);pipe(f,V(x,2.39,z),V(dx,2.39,.32),.047,brass);pipe(f,V(dx,2.39,.32),V(dx,2.68,.32),.047,brass);}
 box(f,-.64,2.65,.30,1.0,.16,.45,dark);cyl(f,V(-.65,2.75,.30),V(-.65,3.08,.30),.29,blue,30);cyl(f,V(-.65,3.07,.30),V(-.65,3.32,.30),.34,blue,30);
 box(f,-.65,3.16,.61,.42,.25,.05,dark);box(f,-.65,3.16,.64,.32,.15,.02,teal);
 box(f,1.14,2.08,.21,.70,.72,.35,dark);box(f,1.14,2.28,.40,.45,.14,.04,green);
 box(f,2.85,1.37,-.47,1.42,2.38,.65,steel);box(f,2.85,2.35,-.09,1.12,.68,.10,dark);box(f,2.85,2.35,-.03,.93,.48,.04,teal);
 for(const [a,b] of [[V(-.36,3.15,.04),V(1.13,3.15,-.13)],[V(1.13,3.15,-.13),V(1.13,2.45,-.13)],[V(1.45,2.15,.03),V(2.16,2.15,.03)]])pipe(f,a,b,.033,teal);
 return f;
}
function mount(parent,ctx){
 const root=document.createElement('div');root.className='plantScene flowStationScene machineScene';parent.append(root);const toolbar=document.createElement('div');toolbar.className='plantSceneTools';root.append(toolbar);
 const btn=(p,label,aria,fn)=>{const b=document.createElement('button');b.type='button';b.className='chip';b.textContent=label;b.setAttribute('aria-label',aria);b.onclick=fn;p.append(b);return b;};
 let yaw=.50,pitch=.38,distance=13,frame=0,expanded=false,selected='tx',reading={};
 btn(toolbar,'↶','Orbit flow measurement left',()=>{yaw-=.22;queue();});btn(toolbar,'↷','Orbit flow measurement right',()=>{yaw+=.22;queue();});btn(toolbar,'−','Zoom flow measurement out',()=>{distance=clamp(distance*1.12,7,23);queue();});btn(toolbar,'+','Zoom flow measurement in',()=>{distance=clamp(distance*.88,7,23);queue();});btn(toolbar,'Reset view','Reset flow measurement view',()=>{yaw=.50;pitch=.38;distance=13;queue();});
 const full=btn(toolbar,'Full view','Expand flow measurement view',()=>{expanded=!expanded;root.classList.toggle('plantExpanded',expanded);full.textContent=expanded?'Close view':'Full view';full.setAttribute('aria-label',expanded?'Close flow measurement view':'Expand flow measurement view');queue();});
 const course=document.createElement('div');course.className='plantLessonSelector';root.append(course);const select=document.createElement('select');select.setAttribute('aria-label','Flow measurement training lesson');for(const [id,title] of lessons){const opt=document.createElement('option');opt.value=id;opt.textContent=title;select.append(opt);}const bar=document.createElement('div');bar.className='plantLessonBar';bar.append(select);course.append(bar);const prompt=document.createElement('p');prompt.className='plantPIDTerms';prompt.textContent=lessons[0][3];course.append(prompt);
 select.onchange=()=>{const v=lessons.find(z=>z[0]===select.value);if(!v)return;prompt.textContent=v[3];ctx.setPreset(v[2]);};
 const scene=document.createElement('div');scene.className='plantViewport';root.append(scene);const cv=document.createElement('canvas');cv.className='plantCanvas';cv.setAttribute('role','img');cv.setAttribute('aria-label','Original conceptual differential pressure flow bench; drag to orbit');scene.append(cv);
 const tagLayer=document.createElement('div');tagLayer.className='plantTags';scene.append(tagLayer);const tags=new Map();for(const t of TAGS){const b=btn(tagLayer,t.tag,'Inspect flow measurement '+t.tag,()=>{selected=t.id;info();queue();});b.className='plantTag';const val=document.createElement('small');val.className='plantTagValue';b.append(val);tags.set(t.id,b);}
 const panel=document.createElement('div');panel.className='plantSceneInfo';root.append(panel);const inner=document.createElement('div');panel.append(inner);const title=document.createElement('h3'),value=document.createElement('strong'),desc=document.createElement('p');value.className='plantReadout';inner.append(title,value,desc);const ref=btn(panel,'Related reference','Open selected flow measurement reference',()=>{stopMotion();const t=TAGS.find(x=>x.id===selected);ctx.openReference(t.ref);});
 const fieldHost=document.createElement('div');fieldHost.className='flowFieldHost machineFieldHost';root.append(fieldHost);const fieldBar=document.createElement('div');fieldBar.className='flowFieldBar';fieldHost.append(fieldBar);const status=document.createElement('span');status.className='flowCalcStatus';status.setAttribute('role','status');fieldBar.append(status);btn(fieldBar,'Calculate sample','Calculate flow sample',()=>ctx.calculate());btn(fieldBar,'Reset sample','Reset flow sample',()=>ctx.reset());const note=document.createElement('p');note.className='loopNote';note.textContent='Ideal reference model only. No real installation layout or calibration settings. Readings update when the worksheet is calculated.';root.append(note);
 const g=cv.getContext('2d'),faces=geometry();
 function stopMotion(){}
 function info(){const valid=Number.isFinite(reading.dp)&&Number.isFinite(reading.volume);status.textContent=valid?(reading.advisory||'Calculated sample · canonical units'):'Awaiting valid calculation';status.dataset.valid=String(valid);status.dataset.review=String(Boolean(valid&&reading.advisory));const t=TAGS.find(z=>z.id===selected);title.textContent=t.tag+' · '+t.label;value.textContent=t.read(reading);desc.textContent=t.desc;tags.forEach((b,id)=>{const a=TAGS.find(z=>z.id===id);b.querySelector('.plantTagValue').textContent=a.read(reading);b.setAttribute('aria-pressed',String(id===selected));});}
 function draw(){frame=0;if(!root.isConnected){stopMotion();observer?.disconnect();return;}if(!g)return;const b=scene.getBoundingClientRect(),w=b.width,h=b.height;if(w<10||h<10)return;const dpi=Math.min(2,devicePixelRatio||1);if(cv.width!==Math.round(w*dpi)||cv.height!==Math.round(h*dpi)){cv.width=Math.round(w*dpi);cv.height=Math.round(h*dpi);}g.setTransform(dpi,0,0,dpi,0,0);const grad=g.createLinearGradient(0,0,0,h);grad.addColorStop(0,'#102833');grad.addColorStop(1,'#4d6b73');g.fillStyle=grad;g.fillRect(0,0,w,h);
 const cam=engine.camera(yaw,pitch,distance),P=p=>engine.project(p,cam,w,h);
 function poly(ps,fill){const a=ps.map(P);if(a.some(x=>!x))return;g.beginPath();a.forEach((p,i)=>i?g.lineTo(p.x,p.y):g.moveTo(p.x,p.y));g.closePath();g.fillStyle=fill;g.fill();}
 poly([V(-4.9,0,-2.4),V(4.9,0,-2.4),V(4.9,0,2.3),V(-4.9,0,2.3)],'#6d858a');
 for(let x=-4;x<=4;x++){const a=P(V(x,.005,-2.4)),b=P(V(x,.005,2.3));if(a&&b){g.beginPath();g.moveTo(a.x,a.y);g.lineTo(b.x,b.y);g.strokeStyle='#9ab4b62b';g.lineWidth=.7;g.stroke();}}
 const projected=[];for(const f of faces){const coords=f.points.map(P);if(coords.some(x=>!x))continue;projected.push({f,coords,z:coords.reduce((a,z)=>a+z.z,0)/coords.length});}projected.sort((a,b)=>b.z-a.z);
 const light=unit(V(-.4,.9,.55));for(const {f,coords} of projected){const center=f.points.reduce((a,b)=>add(a,b),V()).map(n=>n/f.points.length),view=unit(sub(cam.pos,center)),n=dot(f.normal,view)<0?mul(f.normal,-1):f.normal,half=unit(add(light,view));const shade=.62+.43*Math.max(0,dot(n,light)),spec=.23*Math.pow(Math.max(0,dot(n,half)),18),c=f.color.map(v=>Math.round(clamp(v*shade+spec*95,0,255)));g.beginPath();coords.forEach((p,i)=>i?g.lineTo(p.x,p.y):g.moveTo(p.x,p.y));g.closePath();g.fillStyle='rgb('+c.join(',')+')';g.fill();g.strokeStyle=g.fillStyle;g.lineWidth=.38;g.stroke();}
 const start=P(V(-3.2,1.64,.05)),end=P(V(-2.2,1.64,.05));if(start&&end&&Number.isFinite(reading.volume)&&reading.volume>0){g.strokeStyle='#74e6e0';g.lineWidth=3;g.beginPath();g.moveTo(start.x,start.y);g.lineTo(end.x,end.y);g.stroke();g.fillStyle='#74e6e0';const a=Math.atan2(end.y-start.y,end.x-start.x);g.beginPath();g.moveTo(end.x,end.y);g.lineTo(end.x-10*Math.cos(a-.45),end.y-10*Math.sin(a-.45));g.lineTo(end.x-10*Math.cos(a+.45),end.y-10*Math.sin(a+.45));g.closePath();g.fill();}
 const used=[];for(const {t,p} of TAGS.map(t=>({t,p:P(t.at)})).filter(v=>v.p).sort((a,b)=>a.p.y-b.p.y)){const b=tags.get(t.id),bw=b.offsetWidth||65,bh=b.offsetHeight||26;let x=clamp(p.x-bw/2,3,w-bw-3),y=clamp(p.y-bh-10,3,h-bh-3);for(let j=0;j<7&&used.some(q=>x<q.x+q.w+4&&x+bw+4>q.x&&y<q.y+q.h+4&&y+bh+4>q.y);j++)y=clamp(y+bh+5,3,h-bh-3);used.push({x,y,w:bw,h:bh});b.style.left=x+'px';b.style.top=y+'px';g.strokeStyle=t.id===selected?'#dcf4af':'#c3e4e7a0';g.lineWidth=1;g.beginPath();g.moveTo(p.x,p.y);g.lineTo(x+bw/2,y+bh);g.stroke();}
 root.dataset.yaw=yaw.toFixed(3);root.dataset.flowFaces=String(projected.length);info();}
 function queue(){if(!frame)frame=requestAnimationFrame(draw);}
 const pt=new Map();let start=1,zoom=distance;cv.addEventListener('pointerdown',e=>{cv.setPointerCapture?.(e.pointerId);pt.set(e.pointerId,{x:e.clientX,y:e.clientY});if(pt.size===2){const [a,b]=[...pt.values()];start=Math.hypot(a.x-b.x,a.y-b.y)||1;zoom=distance;}});
 cv.addEventListener('pointermove',e=>{if(!pt.has(e.pointerId))return;const old=pt.get(e.pointerId);pt.set(e.pointerId,{x:e.clientX,y:e.clientY});if(pt.size===2){const [a,b]=[...pt.values()];distance=clamp(zoom*start/Math.max(1,Math.hypot(a.x-b.x,a.y-b.y)),7,23);}else{yaw-=(e.clientX-old.x)*.007;pitch=clamp(pitch+(e.clientY-old.y)*.006,.1,1.1);}queue();});
 for(const type of ['pointerup','pointercancel','lostpointercapture'])cv.addEventListener(type,e=>pt.delete(e.pointerId));cv.addEventListener('wheel',e=>{e.preventDefault();distance=clamp(distance*Math.exp(e.deltaY*.0012),7,23);queue();},{passive:false});
 const observer=typeof ResizeObserver==='function'?new ResizeObserver(queue):null;observer?.observe(scene);info();queue();return {fieldHost,resetLesson(){select.value="example";prompt.textContent=lessons[0][3];},update(r){reading={...r};info();queue();},destroy(){stopMotion();observer?.disconnect();if(frame)cancelAnimationFrame(frame);}};
}
window.SA_FLOW_SCENE={mount,geometry,lessons};
})();