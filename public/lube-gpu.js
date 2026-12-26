/* SA Engineering original GPU preview for the oil-circulation lab.
 * Rendering only: same original mesh and independent sample observations.
 * Uses a pinned local MIT three.js release. No external texture/model fetches.
 */
import * as THREE from './vendor/three-r185/three.module.min.js';
export const revision=THREE.REVISION;

const palettes=new Map([
 ['154,179,186',[0.80,0.35]],['209,223,224',[0.86,0.29]],
 ['48,74,84',[0.34,0.52]],['48,99,128',[0.22,0.37]],
 ['37,121,103',[0.24,0.42]],['190,145,54',[0.45,0.36]],
 ['223,174,63',[0.12,0.48]],['37,158,158',[0.20,0.36]],
 ['90,112,119',[0.42,0.52]],
 ['154,174,182',[.80,.35]],['196,211,214',[.86,.29]],['145,163,168',[.68,.36]],['80,102,112',[.34,.52]],
 ['44,110,92',[.24,.42]],['20,121,143',[.20,.39]],['28,100,150',[.22,.37]],['186,167,79',[.45,.40]],
 ['119,140,150',[.35,.48]],['206,220,223',[.55,.34]],['32,165,169',[.10,.33]],['110,179,185',[.2,.25]],['48,59,66',[.03,.75]],['48,63,70',[.18,.58]]
]);

// Procedural reflection studio, not a downloaded photograph.
// Broad light sources provide visible metal reflections without external files.
function reflectionEnvironment(renderer){
 const studio=new THREE.Scene();studio.background=new THREE.Color(0x849ba6);
 const panels=[];
 const panel=(w,h,x,y,z,color,intensity=1)=>{
  const mat=new THREE.MeshBasicMaterial({color,side:THREE.DoubleSide,toneMapped:false});
  mat.color.multiplyScalar(intensity);
  const mesh=new THREE.Mesh(new THREE.PlaneGeometry(w,h),mat);
  mesh.position.set(x,y,z);mesh.lookAt(0,0,0);studio.add(mesh);panels.push(mesh);
 };
 panel(11,7,-7,3,5,0xe9f5ff,2.3);
 panel(8,7,6,4,-6,0xd9e4ff,1.9);
 panel(8,10,0,9,0,0xffffff,2.0);
 panel(9,4,0,-4,6,0x728d9e,.65);
 let generator=new THREE.PMREMGenerator(renderer);
 try{return generator.fromScene(studio,.09,.1,40,{size:128});}
 finally{generator.dispose();for(const p of panels){p.geometry.dispose();p.material.dispose();}}
}

// Match the existing original engineering projection, including its centering offset.
export function configureCamera(camera,frame,w,h,dx,dy){
 if(!(w>0&&h>0))throw new Error('invalid viewport');
 const focal=Math.min(w,h)*1.65;
 camera.aspect=w/h;camera.fov=2*Math.atan(h/(2*focal))*180/Math.PI;
 camera.near=.08;camera.far=100;
 camera.position.set(...frame.pos);camera.up.set(...frame.up);
 camera.lookAt(new THREE.Vector3(...frame.pos).add(new THREE.Vector3(...frame.forward)));
 camera.updateProjectionMatrix();
 // Classic projection maps to (w/2+dx, 0.53h+dy) rather than the default center.
 const sx=2*dx/w,sy=2*(h*.03+dy)/h;
 camera.projectionMatrix.elements[8]=-sx;
 camera.projectionMatrix.elements[9]=sy;
 camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
 camera.updateMatrixWorld(true);
 return camera;
}

// Average only adjacent normals within a 35° crease threshold; hard edges remain sharp.
export function blendFaceNormal(base,neighbors,cutoff=Math.cos(35*Math.PI/180)){
 const sum=[0,0,0];let count=0;
 for(const n of neighbors){if(n[0]*base[0]+n[1]*base[1]+n[2]*base[2]>=cutoff){
  sum[0]+=n[0];sum[1]+=n[1];sum[2]+=n[2];count++;
 }}
 const len=Math.hypot(...sum);
 return count&&len>1e-9?sum.map(x=>x/len):base;
}
function vertexKey(v,key){return key+'|'+v.map(n=>Math.round(n*100000)).join(',');}
function originalConcrete(){
 const size=128,data=new Uint8Array(size*size*4);
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  const h=((x*374761393)^(y*668265263))>>>0;
  const noise=((h^(h>>>13))*1274126177)>>>0;
  const seam=(x===0||y===0||x===64||y===64)?11:0;
  const v=195+(noise%23)-seam,i=(y*size+x)*4;
  data[i]=v;data[i+1]=v;data[i+2]=v;data[i+3]=255;
 }
 const tex=new THREE.DataTexture(data,size,size,THREE.RGBAFormat);
 tex.colorSpace=THREE.SRGBColorSpace;tex.wrapS=tex.wrapT=THREE.RepeatWrapping;
 tex.repeat.set(3,2);tex.generateMipmaps=true;tex.minFilter=THREE.LinearMipmapLinearFilter;
 tex.magFilter=THREE.LinearFilter;tex.needsUpdate=true;return tex;
}
function groupFaces(faces,materials){
 const grouped=new Map(),buckets=new Map();
 for(const f of faces){if(!Array.isArray(f.points)||!Array.isArray(f.normal)||!Array.isArray(f.color))continue;const key=f.color.join(',');for(const v of f.points){const id=vertexKey(v,key);let list=buckets.get(id);if(!list){list=[];buckets.set(id,list);}list.push(f.normal);}}
 for(const f of faces){
  if(!Array.isArray(f.points)||f.points.length<3||!Array.isArray(f.color))continue;
  const key=f.color.join(',');
  let group=grouped.get(key);
  if(!group){group={positions:[],normals:[]};grouped.set(key,group);}
  for(let n=1;n<f.points.length-1;n++){
   for(const v of [f.points[0],f.points[n],f.points[n+1]]){
    group.positions.push(...v);group.normals.push(...blendFaceNormal(f.normal,buckets.get(vertexKey(v,key))||[f.normal]));
   }
  }
 }
 const result=new THREE.Group();
 for(const [key,group] of grouped){
  let material=materials.get(key);
  if(!material){
   const rgb=key.split(',').map(Number),[metalness,roughness]=palettes.get(key)||[.22,.52];
   const color=new THREE.Color().setRGB(rgb[0]/255,rgb[1]/255,rgb[2]/255,THREE.SRGBColorSpace);
   const lamp=['83,226,153','218,66,65','244,190,84'].includes(key);
   material=new THREE.MeshStandardMaterial({color,metalness,roughness,side:THREE.DoubleSide,
    ...(lamp?{emissive:color.clone(),emissiveIntensity:.60}: {})
   });materials.set(key,material);
  }
  const geom=new THREE.BufferGeometry();
  geom.setAttribute('position',new THREE.Float32BufferAttribute(group.positions,3));
  geom.setAttribute('normal',new THREE.Float32BufferAttribute(group.normals,3));
  geom.computeBoundingSphere();
  const mesh=new THREE.Mesh(geom,material);mesh.castShadow=true;mesh.receiveShadow=true;result.add(mesh);
 }
 return result;
}
function destroyGeometry(group){if(group)group.traverse(o=>{if(o.isMesh&&o.geometry)o.geometry.dispose();});}

export function createOilRenderer(canvas,baseFaces,{onLost=()=>{},profile='oil'}={}){
 // An actual WebGL2 context must initialize before the UI can claim enhanced rendering.
 let renderer,scene,environment,base,dynamic,floor,floorTexture,key,disposed=false;
 const materials=new Map(),camera=new THREE.PerspectiveCamera();
 const lost=e=>{e.preventDefault();if(!disposed)onLost();};
 canvas.addEventListener('webglcontextlost',lost);
 function dispose(){
  if(disposed)return;disposed=true;canvas.removeEventListener('webglcontextlost',lost);
  destroyGeometry(base);destroyGeometry(dynamic);
  for(const m of materials.values())m.dispose();materials.clear();
  floor?.geometry.dispose();floor?.material.dispose();floorTexture?.dispose();key?.shadow?.dispose?.();
  environment?.dispose();scene?.clear();renderer?.dispose();
  try{renderer?.forceContextLoss();}catch{}
 }
 try{
  renderer=new THREE.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'high-performance'});
  renderer.outputColorSpace=THREE.SRGBColorSpace;
  renderer.toneMapping=THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure=1.04;
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap??THREE.PCFShadowMap;
  scene=new THREE.Scene();scene.background=new THREE.Color(0x152e3a);
  try{environment=reflectionEnvironment(renderer);scene.environment=environment.texture;scene.environmentIntensity=.75;}
  catch{/* direct lights remain valid if the reflection target cannot initialize */}
  const ambient=new THREE.HemisphereLight(0xd5eaf2,0x60746c,1.65);scene.add(ambient);
  key=new THREE.DirectionalLight(0xfff2de,2.40);key.position.set(-4.5,9,5.5);
  key.target.position.set(0,0,0);key.castShadow=true;key.shadow.mapSize.set(1024,1024);
  key.shadow.camera.left=profile==='boiler'?-9:-7;key.shadow.camera.right=profile==='boiler'?9:7;key.shadow.camera.top=profile==='boiler'?8:6;key.shadow.camera.bottom=profile==='boiler'?-8:-6;
  key.shadow.camera.near=.2;key.shadow.camera.far=24;key.shadow.bias=-.00025;key.shadow.normalBias=.025;key.shadow.radius=2.0;
  scene.add(key,key.target);
  const fill=new THREE.DirectionalLight(0xa5d6fc,1.0);fill.position.set(5,3.8,-5.5);scene.add(fill);
  const rim=new THREE.DirectionalLight(0xffffff,.65);rim.position.set(.5,6,-6);scene.add(rim);
  floorTexture=originalConcrete();floor=new THREE.Mesh(new THREE.PlaneGeometry(profile==='boiler'?15:profile==='plant'?10:11,profile==='boiler'?9:profile==='plant'?7.8:6),new THREE.MeshStandardMaterial({
   color:0x52626b,map:floorTexture,metalness:.04,roughness:.90
  }));floor.rotation.x=-Math.PI/2;floor.position.y=-.025;floor.receiveShadow=true;scene.add(floor);
  base=groupFaces(baseFaces,materials);scene.add(base);
 }catch(err){dispose();throw err;}
 let lastDynamic='',lastW=0,lastH=0,lastDpr=0;
 function render({frame,w,h,dx,dy,dynamicFaces,pixelRatio}){
  if(disposed||renderer.getContext().isContextLost())throw new Error('WebGL context unavailable');
  const pr=Math.min(1.75,Math.max(1,pixelRatio||1));
  if(lastW!==w||lastH!==h||lastDpr!==pr){
   renderer.setPixelRatio(pr);renderer.setSize(w,h,false);lastW=w;lastH=h;lastDpr=pr;
  }
  const signature=JSON.stringify(dynamicFaces);
  if(signature!==lastDynamic){
   if(dynamic){scene.remove(dynamic);destroyGeometry(dynamic);}
   dynamic=groupFaces(dynamicFaces,materials);scene.add(dynamic);lastDynamic=signature;
  }
  configureCamera(camera,frame,w,h,dx,dy);
  renderer.render(scene,camera);
  if(renderer.getContext().isContextLost())throw new Error('WebGL context lost');
  return {triangles:renderer.info.render.triangles,calls:renderer.info.render.calls,
          environment:!!environment,revision,rendered:true};
 }
 return {render,dispose,revision};
}

export function createPlantRenderer(canvas,baseFaces,options={}){return createOilRenderer(canvas,baseFaces,{...options,profile:'plant'});}
