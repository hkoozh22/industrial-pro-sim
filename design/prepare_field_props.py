"""Prepare local CC0 Poly Haven prop GLBs from official 1K downloads.
Input directory contains asset API metadata <asset>.json and downloaded files in asset subdirectories.
Only visual props; no real engineering design. Output retains authored geometry and downsamples RGB JPEG maps.
"""
from pathlib import Path
from PIL import Image
import hashlib,io,json,struct,sys
src=Path(sys.argv[1]);dst=Path(sys.argv[2]);dst.mkdir(parents=True,exist_ok=True)
authors={'modular_industrial_pipes_01':'Jorge Camacho','power_box_01':'Rico Cilliers (model and textures); Yann Kervran (rigging)'}
manifest={'license':'CC0','license_url':'https://polyhaven.com/en/license','note':'Visual props only. No reference-site assets or real plant engineering data. Original CC0 meshes preserved; texture JPEGs resized to 768 pixels, packed into local GLB.','models':[]}
for name,author in authors.items():
 meta=json.loads((src/(name+'.json')).read_text())['gltf']['1k']['gltf']; root=src/name
 sources=[(name+'.gltf',meta)]+list(meta['include'].items()); verified=[]
 for p,m in sources:
  data=(root/p).read_bytes();assert len(data)==m['size'] and hashlib.md5(data).hexdigest()==m['md5']
  verified.append({'file':p,'url':m['url'],'md5':m['md5'],'bytes':m['size']})
 doc=json.loads((root/(name+'.gltf')).read_text());assert len(doc['buffers'])==1
 binary=bytearray((root/doc['buffers'][0]['uri']).read_bytes())
 for im in doc['images']:
  p=root/im['uri']; jpg=Image.open(p).convert('RGB');jpg.thumbnail((768,768),Image.Resampling.LANCZOS)
  out=io.BytesIO();jpg.save(out,format='JPEG',quality=89 if 'nor_gl' in p.name else 86,subsampling=0,optimize=True)
  data=out.getvalue();binary.extend(b'\x00'*((-len(binary))%4));off=len(binary);binary.extend(data)
  doc['bufferViews'].append({'buffer':0,'byteOffset':off,'byteLength':len(data)})
  im.pop('uri');im['bufferView']=len(doc['bufferViews'])-1;im['mimeType']='image/jpeg'
 binary.extend(b'\x00'*((-len(binary))%4));doc['buffers']=[{'byteLength':len(binary)}]
 js=json.dumps(doc,separators=(',',':')).encode();js+=b' '*((-len(js))%4)
 raw=struct.pack('<III',0x46546C67,2,12+8+len(js)+8+len(binary))+struct.pack('<II',len(js),0x4E4F534A)+js+struct.pack('<II',len(binary),0x004E4942)+binary
 file=dst/(name+'.glb');file.write_bytes(raw)
 manifest['models'].append({'asset':name,'author':author,'page':'https://polyhaven.com/a/'+name,'source_api':'https://api.polyhaven.com/files/'+name,'sources':verified,'file':file.name,'bytes':len(raw),'sha256':hashlib.sha256(raw).hexdigest(),'meshes':len(doc['meshes']),'nodes':len(doc['nodes'])})
 print(name,len(raw),hashlib.sha256(raw).hexdigest())
(dst/'sources.json').write_text(json.dumps(manifest,indent=2)+'\n')
