/* Original conceptual compressor/turbine measurement train, linked to native educational readings. */
(function(){
'use strict';
const engine=window.SA_PLANT_SCENE;if(!engine?.primitives)return;
const {V,add,sub,mul,dot,cross,unit,clamp,face,box,cyl,ellipsoid,pipe,flange}=engine.primitives;
const steel=[159,181,187],silver=[204,219,222],dark=[58,90,103],blue=[39,92,140],green=[36,114,97],brass=[184,152,71],black=[36,55,64],pad=[86,116,122],teal=[26,162,168];
const TAGS=[
 {id:'turbine',tag:'T-201',label:'Turbine rotor context',at:V(-2.05,2.57,.1),ref:'a247',desc:'Original exposed rotor stages illustrate a common shaft context. No turbine blade geometry or process design is reproduced.',read:r=>'Conceptual rotor'},
 {id:'compressor',tag:'K-201',label:'Compressor rotor context',at:V(2.4,2.43,.12),ref:'a246',desc:'Simplified rotor and casing context, not actual impeller geometry, performance or operating limits.',read:r=>'Conceptual rotor'},
 {id:'x',tag:'VT-X',label:'Radial X proximity',at:V(-3.18,2.71,.16),ref:'a242',desc:'The fictional radial X peak-to-peak amplitude is twice its sinusoidal peak; compare X and Y jointly.',read:r=>fmt(r.xp)+' µm pk-pk'},
 {id:'y',tag:'VT-Y',label:'Radial Y proximity',at:V(-3.14,1.62,.98),ref:'a244',desc:'A second radial observation is paired with X. Real orientation and calibration depend on the installed probe system.',read:r=>fmt(r.yp)+' µm pk-pk'},
 {id:'ref',tag:'ST-201',label:'Shaft speed and phase reference',at:V(.06,2.85,.18),ref:'a243',desc:'The once-per-turn reference and shaft speed support phase-synchronous observations. The sample frequency derives from RPM / 60.',read:r=>fmt(r.rpm,0)+' rpm · '+fmt(Number.isFinite(r.rpm)?r.rpm/60:NaN,1)+' Hz'},
 {id:'phase',tag:'XY φ',label:'Relative radial phase',at:V(-1.10,1.72,.91),ref:'a244',desc:'Relative phase and radial amplitudes shape the illustrative XY orbit. An orbit alone is not a machine diagnosis.',read:r=>fmt(r.phase,0)+'°'},
 {id:'axial',tag:'ZT-201',label:'Axial position observation',at:V(4.07,1.34,.1),ref:'a244',desc:'Compare a signed position relative to a documented datum; this sample does not define thrust protection.',read:r=>fmt(r.ax,2)+' mm'},
 {id:'temp',tag:'TT-201',label:'Bearing metal temperature',at:V(3.13,2.51,.03),ref:'a248',desc:'Bearing metal temperature is a distinct observation. Sample values are not alarm limits.',read:r=>fmt(r.temp,1)+' °C'}
];
const lessons=[
 ['speed','Shaft speed and reference frequency',[3600,40,30,90,.10,68],'Change the sample RPM and compare the shaft frequency. A once-per-turn basis gives Hz = RPM / 60.'],
 ['radial','Radial X/Y amplitude and orbit',[3600,70,35,90,.10,68],'Compare the two radial amplitudes and their peaks; inspect the normalized XY orbit below.'],
 ['phase','Relative phase and orbit shape',[3600,40,40,0,.10,68],'Compare the orbit with the quadrature case (90°). Phase is relative to X, not proof of a specific machine condition.'],
 ['axial','Signed axial position',[3600,40,30,90,-.35,68],'Read negative as signed displacement in the fictional coordinate system, not a trip condition.'],
 ['temperature','Bearing metal temperature observation',[3600,40,30,90,.10,82],'Compare this sample temperature with the default; no universal alarm or acceptance threshold.']
];
function fmt(v,n=1){return Number.isFinite(v)?Number(v.toFixed(n)).toString():'—';}
function shell(f,x0,x1,y,r,color){const n=22;for(let i=0;i<n;i++){const a=Math.PI+i*Math.PI/n,b=Math.PI+(i+1)*Math.PI/n;const p=(x,t)=>V(x,y+r*Math.sin(t),r*Math.cos(t));face(f,[p(x0,a),p(x1,a),p(x1,b),p(x0,b)],color);}for(const x of [x0,x1])cyl(f,V(x-.025,y,0),V(x+.025,y,0),r*.38,dark,22);}
function bearing(f,x){box(f,x,.4,0,.9,.50,1.3,dark);box(f,x,.73,0,.71,.20,1.08,steel);cyl(f,V(x-.39,1.30,0),V(x+.39,1.30,0),.48,green,28);cyl(f,V(x-.42,1.30,0),V(x-.36,1.30,0),.52,silver,28);cyl(f,V(x+.36,1.30,0),V(x+.42,1.30,0),.52,silver,28);for(const dz of [-.52,.52])for(const dx of [-.29,.29])cyl(f,V(x+dx,.70,dz),V(x+dx,.80,dz),.07,dark,8);}
function probe(f,head,tip,color=blue){const axis=unit(sub(tip,head)),neck=add(head,mul(axis,.26));cyl(f,head,neck,.12,color,16);cyl(f,neck,tip,.043,silver,12);cyl(f,add(head,mul(axis,-.04)),add(head,mul(axis,.04)),.16,dark,12);}
function geometry(){const f=[];
 box(f,0,.16,0,8.5,.25,3.0,dark);for(const x of [-3.5,0,3.5])for(const z of [-1.2,1.2])box(f,x,.05,z,.28,.1,.28,silver);
 const y=1.30;
 // Lower conceptual casings intentionally open to expose an illustrative shaft.
 shell(f,-2.85,-.48,y,1.04,blue);shell(f,.50,2.94,y,.98,green);
 for(const x of [-2.72,-.62,.62,2.8]){box(f,x,.42,0,.27,.35,1.9,pad);for(const z of [-.85,.85])box(f,x,.4,z,.4,.20,.36,steel);}
 cyl(f,V(-3.96,y,0),V(3.9,y,0),.14,silver,26);bearing(f,-3.17);bearing(f,3.17);
 // Rotor disk silhouettes and generic radial plates. Not engineered blade details.
 for(const [x,r] of [[-2.55,.56],[-2.07,.66],[-1.60,.75],[-1.12,.83],[.91,.78],[1.37,.70],[1.82,.60],[2.28,.52]]){
  cyl(f,V(x-.10,y,0),V(x+.10,y,0),r*.30,silver,24);
  cyl(f,V(x-.055,y,0),V(x+.055,y,0),r*.92,steel,32);
  cyl(f,V(x+.055,y,0),V(x+.087,y,0),r*.33,dark,20);
  // Radial features are conceptual blocks demonstrating stages, not blade geometry.
  for(let j=0;j<12;j++){const a=j*Math.PI/6,rr=r*.74;const a0=a-.055,a1=a+.055;const q=(xx,ang,rad)=>V(xx,y+rad*Math.sin(ang),rad*Math.cos(ang));face(f,[q(x+.06,a0,r*.48),q(x+.09,a1,r*.48),q(x+.09,a1,rr),q(x+.06,a0,rr)],j%2?silver:pad);}
 }
 for(const x of [-.15,.17])cyl(f,V(x-.14,y,0),V(x+.14,y,0),.34,dark,28);
 for(let j=0;j<8;j++){const t=j*Math.PI/4,z=.25*Math.cos(t),yy=y+.25*Math.sin(t);cyl(f,V(-.32,yy,z),V(.32,yy,z),.045,silver,10);}
 // Sensor mounting brackets and generic probes, not real geometry.
 box(f,-3.17,2.15,-.22,.42,.10,.51,dark);box(f,-3.17,1.78,.70,.30,.10,.24,dark);
 probe(f,V(-3.17,2.68,0),V(-3.17,1.78,0),blue);probe(f,V(-3.17,1.48,1.00),V(-3.17,1.48,.43),blue);
 box(f,-.03,2.26,0,.35,.10,.32,dark);probe(f,V(.03,2.76,0),V(.03,1.68,0),brass);
 probe(f,V(4.1,1.30,0),V(3.91,1.30,0),blue);box(f,3.98,.75,0,.12,.35,.40,dark);
 probe(f,V(3.16,2.46,0),V(3.16,1.75,0),brass);
 // Conceptual cable rail and monitor rack.
 for(const x of [-3.8,0,3.8])box(f,x,1.1,-1.65,.10,2.20,.10,pad);box(f,0,2.18,-1.65,7.7,.13,.14,pad);
 for(const [x,y0,z] of [[-3.17,2.55,0],[.03,2.7,0],[3.16,2.44,0]]){pipe(f,V(x,y0,z),V(x,y0,-1.65),.025,teal);pipe(f,V(x,y0,-1.65),V(x,2.18,-1.65),.025,teal);}
 return f;}
function mount(parent,ctx){
 const root=document.createElement('div');root.className='plantScene machineScene';parent.append(root);const toolbar=document.createElement('div');toolbar.className='plantSceneTools';root.append(toolbar);
 const btn=(p,label,aria,fn)=>{const b=document.createElement('button');b.type='button';b.className='chip';b.textContent=label;b.setAttribute('aria-label',aria);b.onclick=fn;p.append(b);return b;};
 let yaw=.50,pitch=.38,distance=13,frame=0,rotation=0,motion=null,expanded=false,selected='ref',reading={rpm:3600,xp:40,yp:30,phase:90,ax:.10,temp:68};
 btn(toolbar,'↶','Orbit machinery left',()=>{yaw-=.22;queue();});btn(toolbar,'↷','Orbit machinery right',()=>{yaw+=.22;queue();});btn(toolbar,'−','Zoom machinery out',()=>{distance=clamp(distance*1.12,7,23);queue();});btn(toolbar,'+','Zoom machinery in',()=>{distance=clamp(distance*.88,7,23);queue();});btn(toolbar,'Reset view','Reset machinery view',()=>{yaw=.50;pitch=.38;distance=13;queue();});
 const motionBtn=btn(toolbar,'Show sample rotation','Toggle illustrative rotor rotation',()=>{if(motion!==null){stopMotion();return;}if(reading.rpm<=0||!Number.isFinite(reading.rpm))return;motion=setInterval(()=>{if(!root.isConnected){stopMotion();return;}rotation+=.19;queue();},95);motionBtn.textContent='Pause rotation';motionBtn.setAttribute('aria-pressed','true');});motionBtn.setAttribute('aria-pressed','false');
 const full=btn(toolbar,'Full view','Expand machinery view',()=>{expanded=!expanded;root.classList.toggle('plantExpanded',expanded);full.textContent=expanded?'Close view':'Full view';full.setAttribute('aria-label',expanded?'Close machinery view':'Expand machinery view');queue();});
 const course=document.createElement('div');course.className='plantLessonSelector';root.append(course);const select=document.createElement('select');select.setAttribute('aria-label','Machinery training lesson');for(const [id,title] of lessons){const opt=document.createElement('option');opt.value=id;opt.textContent=title;select.append(opt);}const bar=document.createElement('div');bar.className='plantLessonBar';bar.append(select);course.append(bar);const prompt=document.createElement('p');prompt.className='plantPIDTerms';prompt.textContent=lessons[0][3];course.append(prompt);
 select.onchange=()=>{const v=lessons.find(z=>z[0]===select.value);if(!v)return;prompt.textContent=v[3];ctx.setPreset(v[2]);};
 const scene=document.createElement('div');scene.className='plantViewport';root.append(scene);const cv=document.createElement('canvas');cv.className='plantCanvas';cv.setAttribute('role','img');cv.setAttribute('aria-label','Original exposed compressor and turbine measurement train; drag to orbit');scene.append(cv);
 const tagLayer=document.createElement('div');tagLayer.className='plantTags';scene.append(tagLayer);const tags=new Map();for(const t of TAGS){const b=btn(tagLayer,t.tag,'Inspect machinery '+t.tag,()=>{selected=t.id;info();queue();});b.className='plantTag';const val=document.createElement('small');val.className='plantTagValue';b.append(val);tags.set(t.id,b);}
 const panel=document.createElement('div');panel.className='plantSceneInfo';root.append(panel);const inner=document.createElement('div');panel.append(inner);const title=document.createElement('h3'),value=document.createElement('strong'),desc=document.createElement('p');value.className='plantReadout';inner.append(title,value,desc);const ref=btn(panel,'Related reference','Open selected machinery reference',()=>{stopMotion();const t=TAGS.find(x=>x.id===selected);ctx.openReference(t.ref);});
 const fieldHost=document.createElement('div');fieldHost.className='machineFieldHost';root.append(fieldHost);const note=document.createElement('p');note.className='loopNote';note.textContent='Original conceptual rotor train, no OEM dimensions or trip settings. Orbit and zoom to inspect tags. Optional rotation is illustrative, not time-scale.';root.append(note);
 const g=cv.getContext('2d'),faces=geometry();
 function stopMotion(){if(motion!==null){clearInterval(motion);motion=null;}motionBtn.textContent='Show sample rotation';motionBtn.setAttribute('aria-pressed','false');}
 function info(){const t=TAGS.find(z=>z.id===selected);title.textContent=t.tag+' · '+t.label;value.textContent=t.read(reading);desc.textContent=t.desc;tags.forEach((b,id)=>{const a=TAGS.find(z=>z.id===id);b.querySelector('.plantTagValue').textContent=a.read(reading);b.setAttribute('aria-pressed',String(id===selected));});}
 function draw(){frame=0;if(!root.isConnected){stopMotion();observer?.disconnect();return;}if(!g)return;const b=scene.getBoundingClientRect(),w=b.width,h=b.height;if(w<10||h<10)return;const dpi=Math.min(2,devicePixelRatio||1);if(cv.width!==Math.round(w*dpi)||cv.height!==Math.round(h*dpi)){cv.width=Math.round(w*dpi);cv.height=Math.round(h*dpi);}g.setTransform(dpi,0,0,dpi,0,0);const grad=g.createLinearGradient(0,0,0,h);grad.addColorStop(0,'#102833');grad.addColorStop(1,'#4d6b73');g.fillStyle=grad;g.fillRect(0,0,w,h);
 const cam=engine.camera(yaw,pitch,distance),P=p=>engine.project(p,cam,w,h);
 function poly(ps,fill){const a=ps.map(P);if(a.some(x=>!x))return;g.beginPath();a.forEach((p,i)=>i?g.lineTo(p.x,p.y):g.moveTo(p.x,p.y));g.closePath();g.fillStyle=fill;g.fill();}
 poly([V(-4.9,0,-2.4),V(4.9,0,-2.4),V(4.9,0,2.3),V(-4.9,0,2.3)],'#6d858a');
 for(let x=-4;x<=4;x++){const a=P(V(x,.005,-2.4)),b=P(V(x,.005,2.3));if(a&&b){g.beginPath();g.moveTo(a.x,a.y);g.lineTo(b.x,b.y);g.strokeStyle='#9ab4b62b';g.lineWidth=.7;g.stroke();}}
 const projected=[];for(const f of faces){const coords=f.points.map(P);if(coords.some(x=>!x))continue;projected.push({f,coords,z:coords.reduce((a,z)=>a+z.z,0)/coords.length});}projected.sort((a,b)=>b.z-a.z);
 const light=unit(V(-.4,.9,.55));for(const {f,coords} of projected){const center=f.points.reduce((a,b)=>add(a,b),V()).map(n=>n/f.points.length),view=unit(sub(cam.pos,center)),n=dot(f.normal,view)<0?mul(f.normal,-1):f.normal,half=unit(add(light,view));const shade=.62+.43*Math.max(0,dot(n,light)),spec=.23*Math.pow(Math.max(0,dot(n,half)),18),c=f.color.map(v=>Math.round(clamp(v*shade+spec*95,0,255)));g.beginPath();coords.forEach((p,i)=>i?g.lineTo(p.x,p.y):g.moveTo(p.x,p.y));g.closePath();g.fillStyle='rgb('+c.join(',')+')';g.fill();g.strokeStyle=g.fillStyle;g.lineWidth=.38;g.stroke();}
 // Indexed rotor reference: illustrative slow normalised motion, not actual shaft speed.
 const a=P(V(.34,1.30,0)),q=P(V(.34,1.30+.31*Math.sin(rotation),.31*Math.cos(rotation)));
 if(a&&q){g.strokeStyle='#f7c969';g.lineWidth=3;g.beginPath();g.moveTo(a.x,a.y);g.lineTo(q.x,q.y);g.stroke();}
 const used=[];for(const {t,p} of TAGS.map(t=>({t,p:P(t.at)})).filter(v=>v.p).sort((a,b)=>a.p.y-b.p.y)){const b=tags.get(t.id),bw=b.offsetWidth||65,bh=b.offsetHeight||26;let x=clamp(p.x-bw/2,3,w-bw-3),y=clamp(p.y-bh-10,3,h-bh-3);for(let j=0;j<7&&used.some(q=>x<q.x+q.w+4&&x+bw+4>q.x&&y<q.y+q.h+4&&y+bh+4>q.y);j++)y=clamp(y+bh+5,3,h-bh-3);used.push({x,y,w:bw,h:bh});b.style.left=x+'px';b.style.top=y+'px';g.strokeStyle=t.id===selected?'#dcf4af':'#c3e4e7a0';g.lineWidth=1;g.beginPath();g.moveTo(p.x,p.y);g.lineTo(x+bw/2,y+bh);g.stroke();}
 root.dataset.yaw=yaw.toFixed(3);root.dataset.machFaces=String(projected.length);root.dataset.rotation=rotation.toFixed(2);info();}
 function queue(){if(!frame)frame=requestAnimationFrame(draw);}
 const pt=new Map();let start=1,zoom=distance;cv.addEventListener('pointerdown',e=>{cv.setPointerCapture?.(e.pointerId);pt.set(e.pointerId,{x:e.clientX,y:e.clientY});if(pt.size===2){const [a,b]=[...pt.values()];start=Math.hypot(a.x-b.x,a.y-b.y)||1;zoom=distance;}});
 cv.addEventListener('pointermove',e=>{if(!pt.has(e.pointerId))return;const old=pt.get(e.pointerId);pt.set(e.pointerId,{x:e.clientX,y:e.clientY});if(pt.size===2){const [a,b]=[...pt.values()];distance=clamp(zoom*start/Math.max(1,Math.hypot(a.x-b.x,a.y-b.y)),7,23);}else{yaw-=(e.clientX-old.x)*.007;pitch=clamp(pitch+(e.clientY-old.y)*.006,.1,1.1);}queue();});
 for(const type of ['pointerup','pointercancel','lostpointercapture'])cv.addEventListener(type,e=>pt.delete(e.pointerId));cv.addEventListener('wheel',e=>{e.preventDefault();distance=clamp(distance*Math.exp(e.deltaY*.0012),7,23);queue();},{passive:false});
 const observer=typeof ResizeObserver==='function'?new ResizeObserver(queue):null;observer?.observe(scene);info();queue();return {fieldHost,resetLesson(){select.value="speed";prompt.textContent=lessons[0][3];},update(r){reading={...reading,...r};if(!Number.isFinite(reading.rpm)||reading.rpm<=0)stopMotion();info();queue();},destroy(){stopMotion();observer?.disconnect();if(frame)cancelAnimationFrame(frame);}};
}
window.SA_MACHINE_SCENE={mount,geometry,lessons};
})();