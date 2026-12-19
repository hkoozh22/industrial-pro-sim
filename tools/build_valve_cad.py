"""Original conceptual pneumatic globe-valve CAD. Not OEM or manufacturing data."""
import json, pathlib, math, hashlib
import cadquery as cq
import numpy as np
import trimesh
from trimesh.visual.material import PBRMaterial
from trimesh.visual import TextureVisuals

OUT=pathlib.Path("cad-output")
OUT.mkdir(exist_ok=True)
V=cq.Vector
parts={}
def add(part,name,shape,mat):
    if isinstance(shape,cq.Workplane): shape=shape.val()
    assert shape.isValid() and shape.Volume()>0, (part,name,"invalid solid")
    parts.setdefault(part,[]).append((name,shape,mat))
def cyl(r,h,p=(0,0,0),d=(0,1,0)):
    return cq.Solid.makeCylinder(r,h,V(*p),V(*d))
def ring(ro,ri,h,p=(0,0,0),d=(0,1,0)):
    return cyl(ro,h,p,d).cut(cyl(ri,h+2,tuple(p[i]-d[i] for i in range(3)),d))
def box(w,h,d,p):
    return cq.Workplane("XY").box(w,h,d).translate(p).val()
def rev(profile):
    return cq.Workplane("XY").polyline(profile).close().revolve(360,(0,0),(0,1)).val()
def bolt(part,name,x,y,z,r=6,h=8,axis=(0,1,0)):
    # Hexagonal head, actual prism rather than a painted mark.
    a=cq.Workplane("XZ").polygon(6,r*2).extrude(h).val()
    # XZ normal is -Y. Rotate into requested axis before translating.
    if axis==(1,0,0): a=a.rotate((0,0,0),(0,0,1),90)
    a=a.translate((x,y,z))
    add(part,name,a,"dark")
def tube(part,name,points,r,mat="steel"):
    # Individual swept cylinders and round elbows; no engineering routing claim.
    solid=None
    for a,b in zip(points,points[1:]):
        u=V(*b)-V(*a)
        s=cq.Solid.makeCylinder(r,u.Length,V(*a),u.normalized())
        solid=s if solid is None else solid.fuse(s)
    for a in points[1:-1]:
        solid=solid.fuse(cq.Solid.makeSphere(r,V(*a),angleDegrees1=-90,angleDegrees2=90))
    add(part,name,solid,mat)

# Body: cast chamber, drilled flanges, genuinely hollow separated passages.
body=rev([(0,-135),(38,-135),(58,-128),(77,-112),(94,-89),(102,-61),(101,-30),(91,-5),(75,15),(58,27),(0,27)])
body=body.fuse(cyl(52,113,(-187,-65,0),(1,0,0)),cyl(52,113,(74,-65,0),(1,0,0)),cyl(71,28,(0,22,0)))
# Each flange has eight open bolt holes and a raised sealing face.
for side in (-1,1):
    x=side*175-12
    flange=cyl(88,24,(x,-65,0),(1,0,0))
    for i in range(8):
        t=(i+.5)*math.tau/8
        flange=flange.cut(cyl(8,30,(x-3,-65+69*math.cos(t),69*math.sin(t)),(1,0,0)))
    body=body.fuse(flange)
    add("body",f"flange_face_{side}",ring(63,34,3,(side*187-1.5,-65,0),(1,0,0)),"steel")
# The internal web is a simplified training abstraction; ports are open.
body=body.cut(cyl(34,160,(-190,-65,0),(1,0,0)),
              cyl(34,160,(30,-65,0),(1,0,0)),
              cyl(42,83,(0,-34,0)),
              cyl(27,65,(0,-102,0)))
add("body","cast_body",body,"paint")
add("body","bonnet_gasket",ring(66,43,3,(0,50,0)),"rubber")
add("body","nameplate",box(45,22,2,(0,-54,101)),"steel")

# Separate replaceable seating and trim, bonnet and yoke.
add("seat","seat_insert",ring(40,23,12,(0,-34,0)),"bronze")
add("seat","sealing_lip",ring(31,22,3,(0,-22,0)),"steel")
bonnet=rev([(18,53),(68,53),(68,70),(54,76),(42,90),(34,112),(33,132),(40,136),(40,144),(18,144)])
add("bonnet","bonnet_casting",bonnet,"steel")
for i in range(8):
    t=math.tau*i/8
    bolt("bonnet",f"bonnet_bolt_{i}",58*math.cos(t),76,58*math.sin(t),7,10)
for x in (-48,48):
    add("bonnet",f"yoke_{x}",box(18,104,24,(x,197,0)),"paint")
    add("bonnet",f"yoke_foot_{x}",box(33,12,38,(x,148,0)),"steel")
add("bonnet","yoke_top",ring(57,20,14,(0,244,0)),"steel")
add("bonnet","packing_gland",ring(25,10,11,(0,144,0)),"steel")
add("stem","polished_stem",cyl(8.5,272,(0,-10,0)),"steel")
add("stem","plug",rev([(0,-24),(19,-24),(28,-15),(29,-3),(23,9),(11,19),(0,19)]),"steel")
add("stem","connector",ring(16,8.5,19,(0,215,0)),"dark")

# Hollow actuator shells, diaphragm and spring in separate logical groups.
lower=rev([(20,258),(48,258),(82,268),(107,280),(112,288),(112,293),(106,293),(105,285),(78,274),(46,264),(20,264)])
upper=rev([(112,299),(112,307),(105,318),(90,330),(70,339),(36,347),(16,347),(16,341),(34,341),(68,333),(87,324),(100,314),(106,306),(106,299)])
add("housing","lower_shell",lower,"paint")
add("housing","upper_shell",upper,"paint")
add("housing","flange_upper",ring(116,106,5,(0,294,0)),"steel")
for i in range(16):
    t=math.tau*i/16
    bolt("housing",f"housing_bolt_{i}",111*math.cos(t),304,111*math.sin(t),5.2,10)
add("housing","air_connection",ring(14,5,10,(0,347,0)),"steel")
add("diaphragm","membrane",rev([(0,286),(35,286),(65,281),(91,286),(108,292),(108,296),(91,290),(65,285),(35,290),(0,290)]),"rubber")
add("diaphragm","pressure_plate",cyl(58,4,(0,290,0)),"steel")
add("diaphragm","spring_seat",ring(39,10,5,(0,331,0)),"steel")
# A true helical wire sweep, with end clearance.
helix=cq.Wire.makeHelix(10,40,29)
spring=cq.Workplane("XZ").center(29,0).circle(3.5).sweep(helix,isFrenet=True).val()
spring=spring.rotate((0,0,0),(1,0,0),-90).translate((0,293,0))
add("diaphragm","compression_spring",spring,"dark")

# Independent digital positioner and feedback linkage; purely illustrative.
add("positioner","enclosure",box(62,77,44,(108,192,0)),"paint")
add("positioner","cover",box(55,68,5,(108,192,24)),"dark")
add("positioner","display",box(43,28,2,(108,204,27)),"glass")
for x in (86,130):
    add("positioner",f"gauge_case_{x}",cyl(13,11,(x,233,0),(0,0,1)),"steel")
    add("positioner",f"gauge_face_{x}",cyl(10.5,1,(x,233,11),(0,0,1)),"ivory")
    add("positioner",f"gauge_needle_{x}",box(1,8,.8,(x,236,12.4)),"dark")
tube("positioner","air_tube",[(129,231,-9),(151,231,-9),(151,319,-9),(30,319,-9),(30,350,-9),(0,350,-9)],2.4)
add("feedback","sensor",box(34,34,27,(-76,186,0)),"dark")
add("feedback","lever",box(62,7,7,(-48,187,18)),"steel")
add("feedback","pivot",cyl(7,8,(-76,187,19),(0,0,1)),"bronze")

colors={"paint":([.028,.105,.165,1],.10,.54),"steel":([.60,.64,.66,1],.86,.29),
        "dark":([.14,.16,.17,1],.55,.57),"rubber":([.055,.06,.065,1],.0,.82),
        "bronze":([.58,.31,.11,1],.80,.38),"glass":([.04,.13,.17,1],.15,.22),
        "ivory":([.86,.84,.74,1],.03,.65)}
scene=trimesh.Scene()
assembly=cq.Assembly(name="PLANT_X_CONCEPT_VALVE")
manifest={}
triangles=0
for part,items in parts.items():
    manifest[part]=[]
    for name,solid,kind in items:
        key=f"{part}__{name}"
        assembly.add(solid,name=key)
        # Keep B-rep face seams split. Welding across flange edges and bores
        # averages incompatible surface normals and produces false dents.
        points, indices, normals = [], [], []
        for face in solid.Faces():
            vs, fs = face.tessellate(.18,.10)
            if not fs: continue
            pv=np.array([v.toTuple() for v in vs],dtype=float)
            fi=np.asarray(fs,dtype=np.int64)
            cross=np.cross(pv[fi[:,1]]-pv[fi[:,0]],pv[fi[:,2]]-pv[fi[:,0]])
            valid=np.linalg.norm(cross,axis=1)>1e-12
            fi,cross=fi[valid],cross[valid]
            if not len(fi): continue
            geometric=np.zeros_like(pv)
            for k in range(3): np.add.at(geometric,fi[:,k],cross)
            ns=[]
            for i,v in enumerate(vs):
                try: n=np.array(face.normalAt(v).toTuple(),dtype=float)
                except Exception: n=geometric[i]
                length=np.linalg.norm(n)
                if not np.isfinite(length) or length<1e-12:
                    n=geometric[i];length=np.linalg.norm(n)
                ns.append(n/length if length>1e-12 else np.array([0.,1.,0.]))
            ns=np.array(ns)
            # Confirm local face winding is compatible with the analytic normals.
            dot=np.einsum('ij,ij->i',cross,ns[fi].mean(axis=1))
            flip=dot<0
            fi[flip]=fi[flip][:,[0,2,1]]
            indices.extend((fi+len(points)).tolist())
            points.extend((pv/100).tolist()); normals.extend(ns.tolist())
        mesh=trimesh.Trimesh(vertices=np.asarray(points),faces=np.asarray(indices),
                             vertex_normals=np.asarray(normals),process=False)
        assert np.isfinite(mesh.vertex_normals).all(),key
        assert np.allclose(np.linalg.norm(mesh.vertex_normals,axis=1),1,atol=1e-5),key
        assert len(mesh.faces)>0 and np.isfinite(mesh.vertices).all(),key
        color,metal,rough=colors[kind]
        mesh.visual=TextureVisuals(material=PBRMaterial(name=kind,baseColorFactor=color,metallicFactor=metal,roughnessFactor=rough,doubleSided=True))
        scene.add_geometry(mesh,node_name=key,geom_name=key)
        manifest[part].append(key)
        triangles+=len(mesh.faces)
assert set(manifest)=={"body","seat","bonnet","stem","housing","diaphragm","positioner","feedback"}
assembly.save(str(OUT/"control-valve.step"))
glb=scene.export(file_type="glb",include_normals=True)
# Verify explicit NORMAL attributes survive GLB export.
import struct
json_size=struct.unpack_from("<I",glb,12)[0]
doc=json.loads(glb[20:20+json_size])
assert all("NORMAL" in p["attributes"] for m in doc["meshes"] for p in m["primitives"])
(OUT/"control-valve-cad.glb").write_bytes(glb)
check=trimesh.load(OUT/"control-valve-cad.glb",force="scene")
assert len(check.geometry)==sum(map(len,manifest.values()))
report={"type":"Original conceptual B-rep CAD, not OEM certified","units":"mm STEP; GLB 1 unit = 100 mm","parts":manifest,"solid_count":sum(map(len,manifest.values())),"triangles":triangles,"glb_bytes":len(glb),"sha256":hashlib.sha256(glb).hexdigest(),"bounds":check.bounds.tolist()}
(OUT/"manifest.json").write_text(json.dumps(report,indent=2))
print(json.dumps(report,indent=2))
