/* Original CC0 photographed material upgrade. These are local optimized maps, not competitor assets. */
import * as THREE from 'three';
const directory='./materials/';
const profiles={
 'BRUSHED STEEL':{key:'galvanized_sheet_metal',tint:0xbec6c9,repeat:[2,2],roughness:.85,metalness:.9,normal:.32},
 'MACHINED STAINLESS':{key:'galvanized_sheet_metal',tint:0xe6e9e9,repeat:[1,1],roughness:.66,metalness:.94,normal:.16},
 'STRUCTURAL STEEL':{key:'rusty_metal_sheet',tint:0x68777e,repeat:[2,2],roughness:.93,metalness:.49,normal:.30},
 'BLUE CAST PAINT':{key:'blue_metal_plate',tint:0xeef5ff,repeat:[1,1],roughness:.96,metalness:.28,normal:.30},
 'PUMP PAINT':{key:'green_metal_rust',tint:0xe8f8e9,repeat:[1,1],roughness:.94,metalness:.24,normal:.29},
 'CABINET PAINT':{key:'galvanized_sheet_metal',tint:0xbccbd1,repeat:[1,1],roughness:.94,metalness:.28,normal:.15},
};
export async function applyIndustrialPhotography(renderer,materials,software=false){
 const load=new THREE.TextureLoader(),anisotropy=Math.min(renderer.capabilities.getMaxAnisotropy(),8),owned=[];
 const names=[...new Set(Object.values(profiles).map(p=>p.key))];
 // Load all local maps before replacing the previous procedural material. A missing map leaves an intact fallback.
 const files=await Promise.all(names.flatMap(key=>['color','normal','arm'].map(async role=>{
  const t=await load.loadAsync(directory+key+'-'+role+'.webp');
  t.colorSpace=role==='color'?THREE.SRGBColorSpace:THREE.NoColorSpace;t.wrapS=t.wrapT=THREE.RepeatWrapping;
  t.anisotropy=anisotropy;t.flipY=false;t.needsUpdate=true;owned.push(t);return [key+':'+role,t];
 })));
 const textures=new Map(files);
 function get(key,role,repeat){const t=textures.get(key+':'+role).clone();t.repeat.set(...repeat);t.needsUpdate=true;owned.push(t);return t;}
 let applied=0;
 for(const material of materials){
  if(!material.isMeshStandardMaterial)continue;
  const p=profiles[material.name];if(!p)continue;
  material.color.set(p.tint);material.map=get(p.key,'color',p.repeat);
  const arm=get(p.key,'arm',p.repeat);material.roughnessMap=arm;material.metalnessMap=arm;material.aoMap=arm;material.aoMapIntensity=.45;
  // Full normal shading is used on capable GPUs. SwiftShader retains the photographed colors and packed maps.
  material.bumpMap=null;material.normalMap=software?null:get(p.key,'normal',p.repeat);
  material.normalScale.set(p.normal,p.normal);material.roughness=p.roughness;material.metalness=p.metalness;material.needsUpdate=true;applied++;
 }
 return {applied,sourceCount:names.length,mapCount:files.length,dispose(){for(const t of owned)t.dispose();}};
}
