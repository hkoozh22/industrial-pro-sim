/* Original SA Engineering component inspector; reuses only our generated plant meshes.
   No OEM representation, external assets, live equipment or operational instructions. */
import * as THREE from 'three';

const variants={
 localLT:{name:'DP level observation assembly',tag:'LT-501-L',prefixes:['LOCAL_LT_DISPLAY'],kind:'transmitter',note:'Training example: electronics housing, process module and manifold. The display uses the same fictional LT signal as the plant.'},
 lt:{name:'Drum level transmitter',tag:'LT-501',prefixes:['LT501_DRUM'],kind:'transmitter',note:'An original generic differential level assembly. The manifold and mounting arrangement are conceptual.'},
 pt:{name:'Drum pressure transmitter',tag:'PT-501',prefixes:['PT501_DRUM'],kind:'transmitter',note:'Generic process pressure sensor module with a local display and serviceable electronics housing.'},
 feed:{name:'Feedwater flow transmitter',tag:'FT-501',prefixes:['BFW_FT501'],kind:'transmitter',note:'Generic transmitter housing and process sensing module; flow measurement is a fictional training observation.'},
 steam:{name:'Main steam flow transmitter',tag:'FT-502',prefixes:['MAIN_STEAM_FT502'],kind:'transmitter',note:'Generic differential measurement transmitter. No OEM or installed geometry is implied.'},
 cond:{name:'Condenser pressure transmitter',tag:'PT-502',prefixes:['CONDENSER_PT502'],kind:'transmitter',note:'The observed quantity is absolute pressure; housing geometry is a training representation.'},
 lube:{name:'Lubrication pressure transmitter',tag:'PT-504',prefixes:['LUBE_PT504'],kind:'transmitter',note:'Generic transmitter and sensing assembly with simulated pressure indication.'},
 lv:{name:'Pneumatic control valve',tag:'LV-501',prefixes:['BFW_LV501'],kind:'valve',note:'Conceptual globe-valve body, bonnet, yoke, actuator and positioner. Travel is the recorded model indication, not a real operating command.'},
 tv:{name:'Steam valve assembly',tag:'TV-501',prefixes:['STEAM_TV501'],kind:'valve',note:'Generic control-valve geometry. The training indication is not actual turbine admission logic.'},
 pump:{name:'Centrifugal pump & motor',tag:'P-501',prefixes:['BFW_P501'],kind:'pump',note:'Motor, coupling cover, volute, nozzles and base illustrate the arrangement of common centrifugal equipment.'},
 speed:{name:'Rotating machinery speed probe',tag:'ST-501',prefixes:['TURBINE_ST501'],kind:'probe',note:'Generic isolated probe and connector. Speed is a fictional recorded observation, not a trip setting.'},
 vib:{name:'Bearing vibration probe',tag:'VT-501',prefixes:['TURBINE_VT501'],kind:'probe',note:'Generic sensor and lead. No mounting specification, protection setting or diagnosis is implied.'},
 bearing:{name:'Bearing metal temperature probe',tag:'TT-503',prefixes:['TURBINE_TT503'],kind:'probe',note:'Original temperature sensor representation. The value is a fictional observation.'},
 fd:{name:'Forced draft fan & motor',tag:'F-501',prefixes:['FD_FAN_MOTOR','FAN_VOLUTE','FAN_SUCTION','FAN_DUCT','FAN_FOUNDATION'],kind:'fan',note:'Conceptual centrifugal fan, motor and duct. No burner or ignition procedure is taught.'},
 turbine:{name:'Steam turbine and generator',tag:'T-501',prefixes:['TURBINE_CASING','TURBINE_SPLIT_RING','TURBINE_CASTING_REINFORCEMENT','TURBINE_CAST_TRANSITION','TURBINE_SPLIT_FLANGE','TURBINE_SPLIT_STUD','CASING_HORIZONTAL_SPLIT','SPLIT_LINE_BOLT','BEARING_PEDESTAL','BEARING_HOUSING','TURBINE_SHAFT','COUPLING_GUARD','GENERATOR','TURBINE_BASEFRAME'],kind:'turbine',note:'Original conceptual turbine stages, casing joints, bearings and generator. Not an OEM sectional drawing or plant operating instruction.'}
};
const labels={
 body:['Process module','Sensing connection and housing: the observed process quantity is separate from the electrical indication.'],
 electronics:['Electronics housing','Protective generic electronics body and local display surface.'],
 bracket:['Mounting bracket','Mechanical mounting support, shown as a conceptual assembly.'],
 manifold:['Manifold assembly','Generic integrated manifold, shown for part recognition only.'],
 gland:['Cable glands','Generic protective entry hardware and terminal enclosure features.'],
 valveBody:['Valve body / flanges','Main process body and end connections; the training reading is recorded travel, not flow calibration.'],
 actuator:['Actuator & yoke','Actuator structure and stem travel geometry in this generic model.'],
 positioner:['Positioner','Local feedback and positioning enclosure; no field adjustment or operating instructions.'],
 motor:['Motor / enclosure','Motor casing, cooling fins, terminal cover and feet.'],
 pumpBody:['Casing / nozzles','Volute and nozzle geometry, original training representation.'],
 base:['Mounting base','Foundation and supporting skid geometry.'],
 guard:['Coupling / guard','Visible protective coupling enclosure, generic configuration.'],
 gauge:['Local gauge','Generic local indicator face; illustrative, not a calibrated instrument.'],
 probe:['Sensor body','Illustrative sensing body and mechanical interface.'],
 lead:['Connector / lead','Protective sensor connector and lead representation.'],
 casing:['Turbine casing','Generic cast stage envelope and casing joints.'],
 bearings:['Bearing housings','Conceptual bearing supports and enclosures.'],
 generator:['Generator','Generic cylindrical generator enclosure and cooling features.'],
 fanBody:['Fan casing / duct','Generic centrifugal casing and air duct components.']
};
function classify(name,kind){
 if(kind==='transmitter'){
   if(/manifold/i.test(name))return 'manifold';
   if(/gland|terminal/i.test(name))return 'gland';
   if(/bracket/i.test(name))return 'bracket';
   if(/electronics|cover|bezel|glass|lcd|display|data_plate|plate_rivet/i.test(name))return 'electronics';
   return 'body';
 }
 if(kind==='valve'){
   if(/positioner|pointer/i.test(name))return 'positioner';
   if(/stem|diaphragm|actuator|yoke/i.test(name))return 'actuator';
   return 'valveBody';
 }
 if(kind==='pump'||kind==='fan'){
   if(/motor/i.test(name))return 'motor';
   if(/foundation|concrete|skid|_foot/i.test(name))return 'base';
   if(/coupling|guard/i.test(name))return 'guard';
   if(/gauge|needle|dial/i.test(name))return 'gauge';
   return kind==='fan'?'fanBody':'pumpBody';
 }
 if(kind==='turbine'){
   if(/generator/i.test(name))return 'generator';
   if(/bearing/i.test(name))return 'bearings';
   if(/coupling|guard|shaft/i.test(name))return 'guard';
   if(/baseframe/i.test(name))return 'base';
   return 'casing';
 }
 return /lead|connector/i.test(name)?'lead':'probe';
}
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const make=(p,t,cl,txt)=>{const e=document.createElement(t);if(cl)e.className=cl;if(txt!==undefined)e.textContent=txt;p.append(e);return e;};
const button=(p,text,aria,handler)=>{const b=make(p,'button','',text);b.type='button';b.setAttribute('aria-label',aria);b.onclick=handler;return b;};
const get=(id)=>document.getElementById(id);
export function equipmentVariant(id){return variants[id]||null;}
export function equipmentCatalog(){return Object.entries(variants).filter(([id])=>['localLT','pt','feed','lv','pump','speed','fd','turbine'].includes(id));}
export function createEquipmentInspector({app,onExit,onDirty}){
 let root=null,modelId=null,config=null,scene=null,cam=null,groupRoot=null,centerGroup=null,groups=new Map(),display=null,radius=1,scale=1,explode=0,selected=null,azimuth=.38,elevation=.23,distance=4.6,readingFn=null,sharedEnvironment=null,stageBottom=-1.0;
 const surfaceMaps=new Map();
 const dock=get('equipmentDock'),partList=get('equipmentParts'),value=get('equipmentValue'),description=get('equipmentDescription'),slider=get('equipmentExplode'),partText=get('equipmentPartText'),count=get('equipmentCount');
 const mats=new Set(),ownedGeometry=new Set(),ownedTextures=new Set();
 function dispose(){
   for(const m of mats)m.dispose();for(const g of ownedGeometry)g.dispose();for(const t of ownedTextures)t.dispose();
   mats.clear();ownedGeometry.clear();ownedTextures.clear();surfaceMaps.clear();groups.clear();display=null;scene=null;cam=null;groupRoot=null;centerGroup=null;
 }
 function invalidate(){onDirty?.();}
 function camera(){
   if(!cam)return;const fit=distance*Math.max(1,.72/Math.max(.22,cam.aspect))*(1+.48*explode/100);
   cam.position.set(Math.sin(azimuth)*Math.cos(elevation)*fit,Math.sin(elevation)*fit,Math.cos(azimuth)*Math.cos(elevation)*fit);
   cam.lookAt(0,.06,0);cam.updateMatrixWorld();
   if(centerGroup){centerGroup.updateMatrixWorld(true);const b=new THREE.Box3().setFromObject(groupRoot);let inside=true;for(const x of [b.min.x,b.max.x])for(const y of [b.min.y,b.max.y])for(const z of [b.min.z,b.max.z]){const p=new THREE.Vector3(x,y,z).project(cam);inside=inside&&Math.abs(p.x)<=.99&&Math.abs(p.y)<=.99;}app.dataset.equipmentFrame=inside?'inside':'cropped';}
 }
 function reset(){azimuth=.38;elevation=.23;distance=4.6;explode=0;selected=null;slider.value='0';setExplode(0);select(null);camera();invalidate();}
 function materialSurface(mat){
   if(!mat.isMeshStandardMaterial)return;
   const name=mat.name||'';let kind=/STAINLESS|GALVANIZED/.test(name)?'metal':/CAST_IRON|DARK_IRON/.test(name)?'cast':/PAINT_|TRANSMITTER_BLUE/.test(name)?'paint':null;if(!kind)return;
   if(!surfaceMaps.has(kind)){
     const c=document.createElement('canvas');c.width=c.height=256;const g=c.getContext('2d'),im=g.createImageData(256,256);let seed=kind==='metal'?13789:kind==='cast'?3811:8541;
     const rand=()=>{seed=(Math.imul(seed,1664525)+1013904223)|0;return(seed>>>0)/4294967296;};
     for(let y=0;y<256;y++){let grain=kind==='metal'?18*(rand()-.5):0;for(let x=0;x<256;x++){const i=4*(y*256+x),n=kind==='cast'?92+rand()*90:kind==='metal'?145+grain+(rand()-.5)*24:142+(rand()-.5)*34;im.data[i]=im.data[i+1]=im.data[i+2]=Math.max(0,Math.min(255,n));im.data[i+3]=255;}}
     g.putImageData(im,0,0);
     if(kind==='metal'){g.strokeStyle='rgba(225,225,225,.14)';for(let i=0;i<38;i++){let y=rand()*256;g.beginPath();g.moveTo(rand()*100,y);g.lineTo(120+rand()*136,y+(rand()-.5)*2);g.stroke();}}
     const texture=new THREE.CanvasTexture(c);texture.wrapS=texture.wrapT=THREE.RepeatWrapping;texture.repeat.set(kind==='metal'?2:3,kind==='metal'?4:3);texture.colorSpace=THREE.NoColorSpace;ownedTextures.add(texture);surfaceMaps.set(kind,texture);
   }
   const texture=surfaceMaps.get(kind);mat.roughnessMap=texture;mat.bumpMap=texture;mat.bumpScale=kind==='cast'?.010:kind==='metal'?.0035:.007;mat.roughness=kind==='metal'?.57:kind==='cast'?.86:.68;mat.needsUpdate=true;
 }
 function setupLights(){
   scene.background=new THREE.Color(0x0d202b);
   scene.add(new THREE.HemisphereLight(0xcce3f4,0x65717c,1.3));
   const a=new THREE.DirectionalLight(0xffe1c1,2.6);a.position.set(4,5,4);scene.add(a);
   const b=new THREE.DirectionalLight(0x95cff4,1.35);b.position.set(-5,2,-4);scene.add(b);
   if(sharedEnvironment){scene.environment=sharedEnvironment;scene.environmentIntensity=.85;}
   const floor=new THREE.Mesh(new THREE.CircleGeometry(3.05,64),new THREE.MeshStandardMaterial({color:0x243b46,metalness:.15,roughness:.85}));ownedGeometry.add(floor.geometry);mats.add(floor.material);floor.rotation.x=-Math.PI/2;floor.position.y=stageBottom;scene.add(floor);
   const s=document.createElement('canvas');s.width=s.height=256;const sg=s.getContext('2d'),grad=sg.createRadialGradient(128,128,3,128,128,124);grad.addColorStop(0,'rgba(0,0,0,.46)');grad.addColorStop(.52,'rgba(0,0,0,.20)');grad.addColorStop(1,'rgba(0,0,0,0)');sg.fillStyle=grad;sg.fillRect(0,0,256,256);const tex=new THREE.CanvasTexture(s);ownedTextures.add(tex);const shadow=new THREE.Mesh(new THREE.PlaneGeometry(2.4,2.4),new THREE.MeshBasicMaterial({map:tex,transparent:true,depthWrite:false}));ownedGeometry.add(shadow.geometry);mats.add(shadow.material);shadow.rotation.x=-Math.PI/2;shadow.position.y=stageBottom+.003;scene.add(shadow);
 }
 function partFor(name){const prefix=config.kind==='transmitter'?config.prefixes.find(p=>name===p||name.startsWith(p+'_')||name.startsWith(p+'.')):null;const partName=prefix?name.slice(prefix.length):name;const k=classify(partName,config.kind);if(!groups.has(k)){const g=new THREE.Group();g.name=k;g.userData.materials=[];groups.set(k,g);groupRoot.add(g);}return groups.get(k);}
 function lcdFor(mesh,grp){
   if(display)return;const box=new THREE.Box3().setFromObject(mesh),dim=box.getSize(new THREE.Vector3()),p=box.getCenter(new THREE.Vector3());
   if(dim.x<=0||dim.y<=0)return;
   const c=document.createElement('canvas');c.width=384;c.height=176;const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;ownedTextures.add(t);
   const geo=new THREE.PlaneGeometry(dim.x*.94,dim.y*.88);ownedGeometry.add(geo);
   const mat=new THREE.MeshBasicMaterial({map:t,side:THREE.FrontSide});mats.add(mat);
   const plane=new THREE.Mesh(geo,mat);plane.position.set(p.x,p.y,box.max.z+.003);grp.add(plane);display={c,t};
 }
 function redraw(){
   if(!config||!readingFn)return;const v=readingFn(modelId);value.textContent=v;app.dataset.equipmentValue=v;
   if(display){const {c,t}=display,g=c.getContext('2d');g.fillStyle='#bcd0ad';g.fillRect(0,0,c.width,c.height);g.fillStyle='#152826';g.font='bold 30px monospace';g.fillText(config.tag,12,32);g.font='bold 56px monospace';g.fillText(v.length<14?v:'NO DATA',12,113);t.needsUpdate=true;}
   invalidate();
 }
 function select(key){
   selected=key||null;app.dataset.equipmentPart=selected||'all';
   for(const [k,g] of groups){for(const mat of g.userData.materials){if(mat.emissive){mat.emissive.set(k===selected?0x185b54:0x000000);mat.emissiveIntensity=k===selected?.7:0;}}}
   for(const b of partList.querySelectorAll('button[data-part]'))b.setAttribute('aria-pressed',String((b.dataset.part||null)===selected));
   partText.textContent=selected?labels[selected][1]:'Select a component to highlight it; separate shapes for recognition, not disassembly instructions.';
   invalidate();
 }
 function setExplode(v){
   explode=clamp(Number(v)||0,0,100);slider.value=String(explode);get('equipmentExplodeLabel').textContent=explode+'%';app.dataset.equipmentExplode=String(explode);
   for(const g of groups.values())g.position.copy(g.userData.offset||new THREE.Vector3()).multiplyScalar(explode/100);
   groupRoot?.updateMatrixWorld(true);camera();invalidate();
 }
 function open(source,id,read,env){
   if(!source||!variants[id])return false;dispose();root=source;modelId=id;config=variants[id];readingFn=read;sharedEnvironment=env;
   scene=new THREE.Scene();cam=new THREE.PerspectiveCamera(38,1,.075,30);groupRoot=new THREE.Group();centerGroup=new THREE.Group();centerGroup.add(groupRoot);scene.add(centerGroup);
   source.updateMatrixWorld(true);let total=0;
   source.traverse(o=>{if(!o.isMesh||!o.geometry||Array.isArray(o.material)||!config.prefixes.some(p=>o.name===p||o.name.startsWith(p+'_')||o.name.startsWith(p+'.')))return;
      total++;const grp=partFor(o.name),mat=o.material.clone();materialSurface(mat);mats.add(mat);grp.userData.materials.push(mat);const copy=new THREE.Mesh(o.geometry,mat);copy.matrix.copy(o.matrixWorld);copy.matrixAutoUpdate=false;copy.name=o.name;grp.add(copy);copy.updateMatrixWorld(true);if(config.kind==='transmitter'&&/_lcd(?:\.|$)/i.test(o.name))lcdFor(copy,grp);
   });
   if(!total){dispose();config=null;modelId=null;return false;}
   groupRoot.updateMatrixWorld(true);const box=new THREE.Box3().setFromObject(groupRoot),center=box.getCenter(new THREE.Vector3()),size=box.getSize(new THREE.Vector3());radius=Math.max(size.x,size.y,size.z,.035);scale=1.85/radius;stageBottom=-size.y*scale/2-.10;
   let idx=0;for(const g of groups.values()){const p=new THREE.Box3().setFromObject(g).getCenter(new THREE.Vector3()),dir=p.sub(center);if(dir.length()<radius*.10){const a=idx*2.399;dir.set(Math.cos(a),.35*Math.sin(a),Math.sin(a));}dir.normalize();g.userData.offset=dir.multiplyScalar(radius*.36);idx++;}
   groupRoot.position.copy(center).multiplyScalar(-1);centerGroup.scale.setScalar(scale);setupLights();
   get('equipmentTitle').textContent=config.name;get('equipmentTag').textContent=config.tag+' · ORIGINAL TRAINING MODEL';description.textContent=config.note;count.textContent=total+' geometric pieces · '+groups.size+' part groups';partList.replaceChildren();const all=button(partList,'All parts','Show all equipment parts',()=>select(null));all.dataset.part='';
   for(const k of groups.keys()){const b=button(partList,labels[k][0],'Highlight '+labels[k][0],()=>select(k));b.dataset.part=k;}
   app.dataset.inspection='true';app.dataset.equipment=id;app.dataset.equipmentGeometry=String(total);dock.hidden=false;reset();redraw();return true;
 }
 function close(){if(!config)return;dock.hidden=true;app.dataset.inspection='false';app.dataset.equipment='';dispose();root=null;readingFn=null;config=null;modelId=null;onExit?.();invalidate();}
 function resize(w,h){if(!cam||!w||!h)return;cam.aspect=w/h;cam.clearViewOffset();if(w>720){cam.setViewOffset(w,h,Math.round(w*.12),0,w,h);}else{cam.setViewOffset(w,h,0,Math.round(h*.20),w,h);}cam.updateProjectionMatrix();camera();}
 slider.oninput=e=>setExplode(e.target.value);
 get('equipmentClose').onclick=close;get('equipmentReset').onclick=reset;
 get('equipmentRotateLeft').onclick=()=>{azimuth-=.38;camera();invalidate()};
 get('equipmentRotateRight').onclick=()=>{azimuth+=.38;camera();invalidate()};
 get('equipmentZoomIn').onclick=()=>{distance=clamp(distance-.45,2.65,7);camera();invalidate()};
 get('equipmentZoomOut').onclick=()=>{distance=clamp(distance+.45,2.65,7);camera();invalidate()};
 return {open,close,resize,redraw,active:()=>!!config,render:r=>{if(cam&&scene)r.render(scene,cam);},drag:(dx,dy)=>{azimuth-=dx*.009;elevation=clamp(elevation+dy*.008,-1.05,1.10);camera();invalidate();},zoom:delta=>{distance=clamp(distance+delta*.004,2.65,7);camera();invalidate();},dispose};
}
