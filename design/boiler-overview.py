"""Original reduced-detail overview of the fictional boiler visual sample for SA Engineering. Dimensions are illustrative geometry only; no real plant operating instructions or certified engineering design."""
import bpy, math, sys, bmesh
from collections import defaultdict
from mathutils import Vector, Matrix
from math import sin,cos,pi
bpy.ops.object.select_all(action="SELECT");bpy.ops.object.delete(use_global=False)
for m in list(bpy.data.materials): bpy.data.materials.remove(m)
def rgb(h): return tuple(int(h[i:i+2],16)/255 for i in (0,2,4))
def mat(name,h,metal=0,rough=.48):
 m=bpy.data.materials.new(name);m.use_nodes=True;p=m.node_tree.nodes.get("Principled BSDF")
 p.inputs["Base Color"].default_value=(*rgb(h),1);p.inputs["Metallic"].default_value=metal;p.inputs["Roughness"].default_value=rough
 m.diffuse_color=(*rgb(h),1);return m
steel=mat("BRUSHED STEEL","8b9499",.78,.31);bright=mat("MACHINED STAINLESS","bfc7c8",.83,.28);darksteel=mat("STRUCTURAL STEEL","475761",.44,.43)
blue=mat("BLUE CAST PAINT","275e86",.24,.42);teal=mat("PUMP PAINT","176a45",.24,.36);grey=mat("CABINET PAINT","a7ada9",.15,.44);black=mat("RUBBER","181d20",.0,.66);glass=mat("LCD GLASS","728c75",.04,.22)
yellow=mat("SAFETY YELLOW","d5a332",.15,.43);red=mat("SIGNAL RED","a73a32",.12,.43);white=mat("LABEL WHITE","dce4de",.08,.55);concrete=mat("CONCRETE_FLOOR","9c9c91",0,.85);base=mat("CONCRETE_BASE","8e9089",0,.91);road=mat("ROAD ASPHALT","454a4b",0,.98);gravel=mat("YARD GRAVEL","a4a397",0,.96);copper=mat("BRASS","b38b4b",.78,.29);green=mat("LAMP GREEN","307f42",.12,.28)
# Batch original meshes by component/material without repeated Blender scene updates.
objects=defaultdict(list)
def v(p): return Vector((p[0],-p[2],p[1]))
def meshpart(bm,m,cat,transform,smooth=False,be=0,uvshape="box",radius=1):
 if False and be>0:
  try:bmesh.ops.bevel(bm,geom=list(bm.edges),offset=be,segments=2,affect='EDGES')
  except ValueError:pass
 bm.normal_update();bm.verts.ensure_lookup_table();bm.verts.index_update()
 coords=[q.co.copy() for q in bm.verts]
 faces=[tuple(q.index for q in f.verts) for f in bm.faces]
 flags=[];uvs=[]
 for face in bm.faces:
  axis=max(range(3),key=lambda ax:abs(face.normal[ax]));dims=[t for t in range(3) if t!=axis];pts=[coords[q.index] for q in face.verts]
  if uvshape=="cylinder" and abs(face.normal.z)<.8:
   angles=[math.atan2(p.y,p.x)/(2*pi)+.5 for p in pts]
   if max(angles)-min(angles)>.5:angles=[a+1 if a<.5 else a for a in angles]
   uv=[(a*2*pi*radius*.65,p.z*.65) for a,p in zip(angles,pts)]
  elif uvshape=="sphere":
   angles=[math.atan2(p.y,p.x)/(2*pi)+.5 for p in pts]
   if max(angles)-min(angles)>.5:angles=[a+1 if a<.5 else a for a in angles]
   uv=[(a*2*pi*radius*.65,(math.asin(max(-1,min(1,p.z)))+.5*pi)*radius*.65) for a,p in zip(angles,pts)]
  else:uv=[(p[dims[0]]*.65,p[dims[1]]*.65) for p in pts]
  flags.append(bool(smooth and not(uvshape=="cylinder" and abs(face.normal.z)>.92)));uvs.append(uv)
 verts=[tuple(transform@p) for p in coords]
 objects[(cat,m.name)].append((verts,faces,flags,uvs));bm.free()
def box(p,sz,m,cat="YARD",be=.015,rx=0):
 bm=bmesh.new();bmesh.ops.create_cube(bm,size=1)
 bm.transform(Matrix.Diagonal((sz[0],sz[2],sz[1],1)))
 meshpart(bm,m,cat,Matrix.Translation(v(p))@Matrix.Rotation(rx,4,"X"),False,0 if cat in ('BOILER_CONTEXT','PIPE_RACK') else min(be,min(sz)/4))
def cyl(a,b,r,m,cat="YARD",r2=None,vertices=40,be=.008):
 A,B=v(a),v(b);d=B-A
 if d.length < 1e-6:return
 bm=bmesh.new();n=min(vertices,8 if r<.07 else 12 if r<.18 else 24) if cat in ('BOILER_CONTEXT','PIPE_RACK') else min(vertices,16 if r<.08 else 32) if cat=='STEAM_LINE' else vertices
 n=min(n,6 if r<.07 else 10 if r<.16 else 16 if r<.6 else 20)
 bmesh.ops.create_cone(bm,cap_ends=True,cap_tris=False,segments=n,radius1=r,radius2=r if r2 is None else r2,depth=d.length)
 meshpart(bm,m,cat,Matrix.Translation((A+B)/2)@d.to_track_quat('Z','Y').to_matrix().to_4x4(),n>8, min(be,r*.12,d.length*.12) if r>.07 and cat not in ('BOILER_CONTEXT','PIPE_RACK') else 0, 'cylinder',r)
def sphere(p,scale,m,cat="YARD",seg=40):
 bm=bmesh.new();bmesh.ops.create_uvsphere(bm,u_segments=min(seg,16),v_segments=8,radius=1)
 meshpart(bm,m,cat,Matrix.Translation(v(p))@Matrix.Diagonal((scale[0],scale[2],scale[1],1)),True,0,'sphere',max(scale))
def tube(points,r,m,cat="YARD",res=4):
 pts=[v(x) for x in points]; path=[]
 for i in range(len(pts)-1):
  p0,p1,p2,p3=pts[max(0,i-1)],pts[i],pts[i+1],pts[min(i+2,len(pts)-1)]
  steps=3 if cat in ('BOILER_CONTEXT','PIPE_RACK') else 4
  for j in range(steps):
   t=j/steps;path.append(.5*((2*p1)+(-p0+p2)*t+(2*p0-5*p1+4*p2-p3)*t*t+(-p0+3*p1-3*p2+p3)*t*t*t))
 path.append(pts[-1]);n=6 if r<.10 else 10
 vs=[];fs=[]
 for i,p in enumerate(path):
  d=(path[min(len(path)-1,i+1)]-path[max(0,i-1)]).normalized()
  R=d.to_track_quat('Z','Y').to_matrix()
  for j in range(n):
   a=2*pi*j/n;vs.append(tuple(p+R@Vector((r*cos(a),r*sin(a),0))))
 for k in range(len(path)-1):
  for i in range(n):fs.append((k*n+i,k*n+(i+1)%n,(k+1)*n+(i+1)%n,(k+1)*n+i))
 fs.append(tuple(reversed(range(n))));fs.append(tuple((len(path)-1)*n+i for i in range(n)))
 objects[(cat,m.name)].append((vs,fs,True,None))
def torus(p,r,minor,axis,m,cat="YARD"):
 n=12 if cat in ('BOILER_CONTEXT','PIPE_RACK') else 18;k=5 if cat in ('BOILER_CONTEXT','PIPE_RACK') else 6
 R=v(axis).to_track_quat('Z','Y').to_matrix();P=v(p)
 vs=[tuple(P+R@Vector(((r+minor*cos(2*pi*j/k))*cos(2*pi*i/n),(r+minor*cos(2*pi*j/k))*sin(2*pi*i/n),minor*sin(2*pi*j/k)))) for i in range(n) for j in range(k)]
 fs=[(i*k+j,((i+1)%n)*k+j,((i+1)%n)*k+(j+1)%k,i*k+(j+1)%k) for i in range(n) for j in range(k)]
 objects[(cat,m.name)].append((vs,fs,True,None))
def add(a,b):return tuple(x+y for x,y in zip(a,b))
def mul(a,k):return tuple(x*k for x in a)
def flange(p,axis,r,cat,bolts=8):
 a=list(axis);A=Vector(axis);U=A.cross(Vector((0,1,0)) if abs(A.y)<.95 else Vector((1,0,0))).normalized();V=A.cross(U).normalized()
 # Plain turned flange surface; avoid a bevel-generated corrugated side silhouette.
 cyl(add(p,mul(a,-.07)),add(p,mul(a,.07)),r,bright,cat,vertices=48,be=0)
 cyl(add(p,mul(a,-.078)),add(p,mul(a,-.065)),r*.93,steel,cat,vertices=40,be=0)
 cyl(add(p,mul(a,.065)),add(p,mul(a,.078)),r*.93,steel,cat,vertices=40,be=0)
 torus(add(p,mul(a,.075)),r*.79,.008,a,black,cat)
 for i in range(bolts):
  angle=2*pi*i/bolts;pos=add(p,tuple((U*cos(angle)+V*sin(angle))*r*.82))
  cyl(add(pos,mul(a,-.115)),add(pos,mul(a,.115)),max(.012,r*.08),darksteel,cat,vertices=6,be=.003)
  cyl(add(pos,mul(a,.079)),add(pos,mul(a,.12)),max(.018,r*.10),steel,cat,vertices=6,be=.003)
def pipe(a,b,r,cat="PIPE",m=steel):return cyl(a,b,r,m,cat,vertices=40,be=0)
def anchor(p,r=.025,cat="YARD"):cyl(p,add(p,(0,.065,0)),r,bright,cat,vertices=6,be=.003)

# Fictitious open boiler yard. All dimensions are illustrative scene scales.
box((0,-.15,0),(31,.30,24),concrete,"GROUND",.04)
box((0,-.35,0),(100,.18,100),gravel,"YARD",0)
box((0,-.12,13.5),(42,.15,4),road,"ROAD",.02)
for x in range(-14,15,3):box((x,.008,10.8),(1.5,.015,.10),yellow,"YARD",0)
for x in [-15.2,15.2]:
 for z in [-10,-5,0,5,10]:
  box((x,.95,z),(.08,1.9,.08),darksteel,"YARD")
 for y in [.55,1.08]:pipe((x,y,-10),(x,y,10),.028,"YARD",steel)
# Boiler furnace proper: ribbed insulated/waterwall enclosure, steel structure, access panels.
fx,fy,fz=-4,3.35,-2.2
box((fx,.27,fz),(7.3,.48,6.5),base,"FURNACE",.07)
# Original shell panels with one educational side inspection cutaway,
# not a real furnace construction or maintenance opening.
box((fx,fy,fz+2.53),(5.8,5.50,.15),grey,"FURNACE",.045)
box((fx,fy,fz-2.53),(5.8,5.50,.15),grey,"FURNACE",.045)
box((fx+2.82,fy,fz),(.15,5.50,5.06),grey,"FURNACE",.045)
box((fx-2.82,fy,fz-1.86),(.15,5.50,1.33),grey,"FURNACE",.025)
box((fx-2.82,fy,fz+1.86),(.15,5.50,1.33),grey,"FURNACE",.025)
for y in [1.02,5.69]:box((fx-2.82,y,fz),(.15,.84,2.43),grey,"FURNACE",.025)
box((fx,6.06,fz),(5.8,.14,5.2),grey,"FURNACE",.03)
box((fx,0.68,fz),(5.8,.14,5.2),darksteel,"FURNACE",.03)
# Dark recessed lining and membrane tube demonstration in the visible side panel.
box((fx-2.52,3.30,fz),(.07,3.90,2.39),black,"WATER_WALL",.015)
for i in range(17):
 zz=fz-1.12+i*.14
 cyl((fx-2.70,1.43,zz),(fx-2.70,5.37,zz),.056,steel,"WATER_WALL",vertices=18)
 if i<16:box((fx-2.675,3.4,zz+.070),(.045,3.83,.038),darksteel,"WATER_WALL",.003)
for y in [1.40,5.39]:pipe((fx-2.70,y,fz-1.24),(fx-2.70,y,fz+1.24),.13,"WATER_WALL",steel)
for y in [1.28,5.52]:box((fx-2.94,y,fz),(.20,.14,2.55),darksteel,"WATER_WALL")
for x in [fx-2.87,fx+2.87]:
 for z in [fz-2.6,fz+2.6]:box((x,3.32,z),(.22,5.65,.23),darksteel,"FURNACE")
for y in [.80,3.25,6.04]:
 for z in [fz-2.62,fz+2.62]:box((fx,y,z),(5.9,.18,.20),darksteel,"FURNACE")
 for x in [fx-2.92,fx+2.92]:box((x,y,fz),(.19,.16,5.25),darksteel,"FURNACE")
for i in range(23):
 x=fx-2.75+i*.25;box((x,3.42,fz+2.624),(.045,5.1,.068),steel,"FURNACE",.004)
for z in [fz-2.4+i*.25 for i in range(20)]:
 if abs(z-fz)>1.25:box((fx-2.93,3.42,z),(.064,5.1,.045),steel,"FURNACE",.004)
# Original external inspection-panel castings and generic decorative hardware.
# These are non-operable visual specimens, not access or burner design instructions.
panelpaint=mat("ACCESS PANEL ENAMEL","75868c",.24,.44)
panelrim=mat("ACCESS PANEL RIM","bbc2c0",.49,.35)
for x in [fx-1.75,fx+1.60]:
 for y in [1.45,3.75]:
  box((x,y,fz+2.72),(.91,.96,.10),darksteel,"FURNACE",.018)
  box((x,y,fz+2.785),(.85,.90,.07),panelrim,"FURNACE",.025)
  box((x,y,fz+2.83),(.76,.81,.035),black,"FURNACE",.018)
  box((x,y,fz+2.87),(.71,.76,.075),panelpaint,"FURNACE",.025)
  for yy in [y-.24,y+.24]:
   box((x-.39,yy,fz+2.89),(.13,.12,.09),steel,"FURNACE",.012)
   cyl((x-.39,yy-.09,fz+2.94),(x-.39,yy+.09,fz+2.94),.032,bright,"FURNACE",vertices=12,be=0)
  box((x+.25,y,fz+2.93),(.13,.22,.075),darksteel,"FURNACE",.012)
  for yy in [y-.066,y+.066]:
   box((x+.25,yy,fz+2.98),(.08,.042,.075),steel,"FURNACE",.009)
  box((x+.25,y,fz+3.025),(.075,.16,.040),black,"FURNACE",.009)
  for dx in [-.39,.39]:
   for dy in [-.41,.41]:cyl((x+dx,y+dy,fz+2.825),(x+dx,y+dy,fz+2.86),.023,bright,"FURNACE",vertices=6)
  box((x-.04,y+.23,fz+2.919),(.25,.095,.014),bright,"FURNACE",.003)
# External visual burner head casing only: solid decorative face, no combustion geometry.
bx,by,bz=fx,2.28,.60
box((bx,by,bz-.02),(2.12,2.05,.16),panelpaint,"BURNER",.03)
for xx in [bx-.89,bx+.89]:
 for yy in [by-.86,by+.86]:cyl((xx,yy,bz+.065),(xx,yy,bz+.10),.047,bright,"BURNER",vertices=6,be=0)
cyl((bx,by,bz),(bx,by,bz+.42),.91,darksteel,"BURNER",vertices=64)
flange((bx,by,bz+.44),(0,0,1),1.02,"BURNER",12)
cyl((bx,by,bz+.43),(bx,by,bz+.87),.66,blue,"BURNER",vertices=56)
cyl((bx,by,bz+.86),(bx,by,bz+.94),.50,darksteel,"BURNER",vertices=40,be=0)
cyl((bx,by,bz+.94),(bx,by,bz+1.0),.46,steel,"BURNER",vertices=48)
for i in range(10):
 a=2*pi*i/10
 xx,yy=bx+.405*cos(a),by+.405*sin(a)
 cyl((xx,yy,bz+.998),(xx,yy,bz+1.027),.026,bright,"BURNER",vertices=6,be=0)
cyl((bx,by,bz+.99),(bx,by,bz+1.03),.22,black,"BURNER")
box((bx+.74,by+.35,bz+.63),(.28,.36,.20),grey,"BURNER")
box((bx+.74,by+.35,bz+.744),(.24,.31,.035),panelpaint,"BURNER",.006)
for xx in [bx+.65,bx+.83]:
 for yy in [by+.235,by+.465]:
  cyl((xx,yy,bz+.759),(xx,yy,bz+.782),.016,bright,"BURNER",vertices=6,be=0)
# Forced-draft fan on plinth, large volute and finned motor, guarded rotor.
fanx,fany,fanz=-10.3,1.35,2.55
box((fanx,.17,fanz),(4.8,.32,2.7),base,"FD_FAN",.05)
box((fanx,.38,fanz),(4.52,.11,2.47),darksteel,"FD_FAN")
# Generic visual centrifugal fan enclosure with an actually open inlet. Original artwork,
# not an aerodynamic design, plant specification, or operating procedure.
fanpaint=mat("FAN CAST ENAMEL","245774",.12,.53)
nfan=24
def shell_ring(x1,x2,y,z,rinner,outer,matl,side_mat):
 # Side sheet, front and rear annular surfaces keep the opening visually open.
 p=[]
 for xx in (x1,x2):
  for i in range(nfan):
   aa=2*pi*i/nfan;r=outer(aa);p.append(tuple(v((xx,y+r*cos(aa),z+r*sin(aa)))))
 fs=[(i,(i+1)%nfan,nfan+(i+1)%nfan,nfan+i) for i in range(nfan)]
 objects[("FD_FAN",side_mat.name)].append((p,fs,True,None))
 for xx,rev in [(x1,True),(x2,False)]:
  q=[]
  for inside in [False,True]:
   for i in range(nfan):
    aa=2*pi*i/nfan;r=rinner if inside else outer(aa);q.append(tuple(v((xx,y+r*cos(aa),z+r*sin(aa)))))
  faces=[(i,(i+1)%nfan,nfan+(i+1)%nfan,nfan+i) for i in range(nfan)]
  if rev:faces=[tuple(reversed(f)) for f in faces]
  objects[("FD_FAN",matl.name)].append((q,faces,False,None))
def inlet_tube(x1,x2,y,z,r,matl):
 q=[tuple(v((xx,y+r*cos(2*pi*i/nfan),z+r*sin(2*pi*i/nfan)))) for xx in (x1,x2) for i in range(nfan)]
 faces=[(i,nfan+i,nfan+(i+1)%nfan,(i+1)%nfan) for i in range(nfan)]
 objects[("FD_FAN",matl.name)].append((q,faces,True,None))
# Rounded asymmetric casing, side seam and open annular inspection face.
def visual_outline(aa):return .91+.10*(1+cos(aa))+.065*sin(aa)
shell_ring(fanx+.31,fanx+1.31,fany,fanz,.64,visual_outline,fanpaint,fanpaint)
inlet_tube(fanx+.31,fanx+1.31,fany,fanz,.64,darksteel)
# Rear cover is recessed behind the rotor and visually connects to the shaft.
cyl((fanx+.275,fany,fanz),(fanx+.315,fany,fanz),.67,darksteel,"FD_FAN",vertices=nfan,be=0)
shell_ring(fanx+1.30,fanx+1.51,fany,fanz,.59,lambda a:.73,fanpaint,fanpaint)
inlet_tube(fanx+1.30,fanx+1.51,fany,fanz,.59,darksteel)
torus((fanx+1.535,fany,fanz),.675,.035,(1,0,0),bright,"FD_FAN")
torus((fanx+1.55,fany,fanz),.586,.023,(1,0,0),darksteel,"FD_FAN")
for i in range(12):
 a=2*pi*i/12
 cyl((fanx+1.48,fany+.686*cos(a),fanz+.686*sin(a)),(fanx+1.55,fany+.686*cos(a),fanz+.686*sin(a)),.025,bright,"FD_FAN",vertices=6,be=0)
# Fixed guard mesh: spokes and concentric hoops, separate from moving illustration.
for rr in [.22,.40,.565]:torus((fanx+1.56,fany,fanz),rr,.010,(1,0,0),bright,"FD_FAN")
for i in range(8):
 a=2*pi*i/8
 pipe((fanx+1.56,fany,fanz),(fanx+1.56,fany+cos(a)*.565,fanz+sin(a)*.565),.014,"FD_FAN",bright)
# Reinforced lower support ribs and an original small inspection hatch.
for zz in [fanz-.57,fanz+.57]:
 box((fanx+.75,.53,zz),(.80,.25,.30),fanpaint,"FD_FAN",.015)
 box((fanx+.75,.42,zz),(.88,.07,.38),darksteel,"FD_FAN",.01)
box((fanx+.87,1.26,fanz+.92),(.46,.31,.065),fanpaint,"FD_FAN",.016)
for xx in [fanx+.68,fanx+1.06]:
 for yy in [1.14,1.38]:cyl((xx,yy,fanz+.95),(xx,yy,fanz+.983),.018,bright,"FD_FAN",vertices=6,be=0)
# motor to the side
cyl((fanx-1.67,fany,fanz),(fanx-.15,fany,fanz),.53,teal,"FAN_MOTOR")
for i in range(28):
 a=2*pi*i/28;box((fanx-.92,fany+cos(a)*.56,fanz+sin(a)*.56),(1.26,.10,.055),teal,"FAN_MOTOR",.008,rx=-a)
sphere((fanx-1.67,fany,fanz),(.18,.55,.55),teal,"FAN_MOTOR")
box((fanx-.92,fany+.64,fanz),(.67,.21,.39),teal,"FAN_MOTOR")
box((fanx-.92,fany+.77,fanz),(.72,.075,.43),teal,"FAN_MOTOR")
pipe((fanx-.16,fany,fanz),(fanx+.31,fany,fanz),.13,"FD_FAN",bright)
for x in [fanx-.14,fanx+.30]:torus((x,fany,fanz),.3,.023,(1,0,0),yellow,"FD_FAN")
for i in range(10):
 a=i*2*pi/10;pipe((fanx-.14,fany+.30*cos(a),fanz+.30*sin(a)),(fanx+.30,fany+.30*cos(a),fanz+.30*sin(a)),.016,"FD_FAN",steel)
# Large visual air duct rises from fan and routes to the furnace front.
box((fanx+.65,2.65,fanz),(.97,1.2,1.08),steel,"AIR_DUCT")
box((fanx+.65,3.40,fanz),(1.18,.15,1.29),bright,"AIR_DUCT")
box((-7.4,3.80,2.55),(5.0,1.02,1.10),steel,"AIR_DUCT",.06)
for xx in [-9.5,-7.4,-5.15]:box((xx,3.80,2.55),(.11,1.18,1.26),bright,"AIR_DUCT",.016)
box((-5.1,3.15,1.62),(1.08,1.35,1.02),steel,"AIR_DUCT",.06)
# Upper steam drum, saddles and visible access platform.
sx,sy,sz=-4,7.05,-2.35;sr=.87;sl=6.1
cyl((sx-sl/2,sy,sz),(sx+sl/2,sy,sz),sr,steel,"STEAM_DRUM",vertices=64)
for side in [-1,1]:
 x=sx+side*sl/2;sphere((x,sy,sz),(.48,sr,sr),steel,"STEAM_DRUM",64);torus((x,sy,sz),sr,.025,(1,0,0),bright,"STEAM_DRUM")
for x in [-6,-2]:
 box((x,6.38,sz),(.41,.43,1.65),darksteel,"STEAM_DRUM")
 torus((x,sy,sz),sr+.017,.024,(1,0,0),darksteel,"STEAM_DRUM")
# Original segmented insulation cladding with fine seams and restrained fastening.
for xx in [-6.62,-5.87,-5.12,-4.37,-3.62,-2.87,-2.12,-1.37]:
 torus((xx,sy,sz),sr+.004,.008,(1,0,0),darksteel,"STEAM_DRUM")
 for theta in [pi*.18,pi*.47,pi*.83]:
  yy=sy+sr*cos(theta);zz=sz+sr*sin(theta)
  cyl((xx,yy,zz),(xx+.012,yy,zz),.012,bright,"STEAM_DRUM",vertices=8,be=0)
for x in [-6.8,-1.2]:
 pipe((x,6.16,sz),(x,5.9,sz),.18,"STEAM_DRUM")
# Access platform and realistic handrails / stair silhouette.
box((fx,6.26,-.65),(6.62,.17,1.38),darksteel,"ACCESS")
for i in range(47):box((fx-3.2+i*.14,6.36,-.65),(.078,.021,1.38),steel,"ACCESS",.001)
for i in range(6):
 x=fx-3.3+i*1.30;pipe((x,6.37,.05),(x,7.45,.05),.035,"ACCESS",yellow)
for y in [6.92,7.45]:pipe((fx-3.3,y,.05),(fx+3.3,y,.05),.035,"ACCESS",yellow)
# Stair frame at left of furnace, ground to deck: visible steps, rail and steel stringers.
for i in range(23):
 y=.33+i*.26;z=3.8-i*.22;box((-7.23,y,z),(.88,.07,.26),steel,"ACCESS",.004)
for dx in [-.44,.44]:
 pipe((-7.23+dx,.20,4.05),(-7.23+dx,6.19,-1.18),.062,"ACCESS",darksteel)
 pipe((-7.23+dx,1.04,4.05),(-7.23+dx,7.02,-1.18),.033,"ACCESS",yellow)
# Feedwater and steam lines: stylized connected visual flow topology only.
pipe((-3.0,7.89,-2.35),(-3.0,8.70,-2.35),.20,"STEAM_LINE")
flange((-3.0,8.15,-2.35),(0,1,0),.31,"STEAM_LINE",8)
tube([(-3,8.68,-2.35),(-2.7,9.18,-2.35),(-1.85,9.22,-2.35),(5.65,9.22,-2.35),(6.38,8.9,-3.05),(6.38,8.9,-8.4)],.20,steel,"STEAM_LINE")
for x in [-1,2,5]:flange((x,9.22,-2.35),(1,0,0),.28,"STEAM_LINE",8)
# Economizer/rear flue-gas enclosure and distinct boiler flue stack.
ex,ez=1.05,-3.45
box((ex,.22,ez),(3.09,.36,3.65),base,"ECONOMIZER")
box((ex,2.75,ez),(2.55,4.9,3.08),grey,"ECONOMIZER",.06)
for i in range(11):box((ex-1.18+i*.23,2.75,ez+1.56),(.05,4.75,.06),steel,"ECONOMIZER")
box((ex,5.35,ez),(2.6,.50,3.12),steel,"ECONOMIZER")
box((-0.95,4.45,-3.45),(2.15,1.75,2.17),steel,"FLUE_DUCT",.07)
box((1.05,3.90,-6.0),(2.50,1.62,3.30),steel,"FLUE_DUCT",.05)
# Flue stack rises from supported base; ladder, banded cladding and platform.
kx,kz=2.15,-8.1
box((kx,.18,kz),(3.1,.36,3.1),base,"STACK",.09)
cyl((kx,.4,kz),(kx,12.65,kz),1.09,steel,"STACK",r2=.80,vertices=64)
for y in [1.1,3.58,6.33,9.06,12.55]:torus((kx,y,kz),1.08-.29*y/12.65,.024,(0,1,0),bright,"STACK")
for y in [5.25,10.7]:
 radius=1.35; cyl((kx,y-.07,kz),(kx,y+.07,kz),radius,darksteel,"STACK")
 torus((kx,y+.92,kz),radius-.04,.04,(0,1,0),yellow,"STACK")
 for i in range(11):
  a=2*pi*i/11;pipe((kx+cos(a)*(radius-.04),y,kz+sin(a)*(radius-.04)),(kx+cos(a)*(radius-.04),y+.92,kz+sin(a)*(radius-.04)),.025,"STACK",yellow)
# Stack top band and exterior ladder.
cyl((kx,11.15,kz),(kx,12.0,kz),.86,red,"STACK",vertices=48)
for dx in [-.23,.23]:pipe((kx+dx,.3,kz+1.16),(kx+dx,11.1,kz+1.16),.025,"STACK",yellow)
for i in range(34):pipe((kx-.23,.55+i*.31,kz+1.16),(kx+.23,.55+i*.31,kz+1.16),.018,"STACK",yellow)
# Standalone turbine/generator removed. A compact steam-drive turbine is adjacent to the FD fan and motor.
# This is illustrative equipment arrangement only; not an actual coupled drive design.
tx,ty,tz=-13.13,fany,fanz
box((tx,.18,tz),(2.16,.32,2.35),base,"FAN_TURBINE",.05)
box((tx,.39,tz),(2.08,.13,2.15),darksteel,"FAN_TURBINE")
sphere((tx,ty,tz),(.74,.58,.60),teal,"FAN_TURBINE",56)
cyl((tx-.54,ty,tz),(tx+.54,ty,tz),.53,teal,"FAN_TURBINE",vertices=56)
box((tx,ty,tz),(1.35,.11,1.32),darksteel,"FAN_TURBINE",.025)
for xx in [tx-.60,tx+.60]:
 flange((xx,ty,tz),(1,0,0),.46,"FAN_TURBINE",10)
for xx in [tx-.46,tx,tx+.46]:
 torus((xx,ty,tz),.56,.027,(1,0,0),teal,"FAN_TURBINE")
 for zz in [tz-.54,tz+.54]:anchor((xx,ty+.075,zz),.026,"FAN_TURBINE")
for xx in [tx-.42,tx+.42]:
 for zz in [tz-.47,tz+.47]:
  box((xx,.67,zz),(.34,.46,.30),teal,"FAN_TURBINE",.035)
  box((xx,.47,zz),(.41,.09,.37),darksteel,"FAN_TURBINE")
  anchor((xx,.54,zz),.025,"FAN_TURBINE")
pipe((tx,1.87,tz),(tx,2.75,tz),.19,"FAN_TURBINE")
flange((tx,2.14,tz),(0,1,0),.26,"FAN_TURBINE",8)
tube([(tx,2.75,tz),(tx,3.0,tz),(tx,3.36,tz-.32),(tx,3.36,tz-1.35)],.16,steel,"FAN_TURBINE",3)
cyl((tx+.64,ty,tz),(tx+.98,ty,tz),.12,bright,"FAN_TURBINE")
for xx in [tx+.63,tx+.98]:torus((xx,ty,tz),.28,.024,(1,0,0),yellow,"FAN_TURBINE")
for i in range(10):
 aa=2*pi*i/10;pipe((tx+.63,ty+.28*cos(aa),tz+.28*sin(aa)),(tx+.98,ty+.28*cos(aa),tz+.28*sin(aa)),.014,"FAN_TURBINE",steel)
# Condenser and feedwater skid visual equipment.
cx,cz=6.4,3.25
box((cx,.18,cz),(4.6,.31,2.65),base,"CONDENSER")
cyl((cx-1.75,1.10,cz),(cx+1.75,1.10,cz),.72,steel,"CONDENSER",vertices=48)
for side in [-1,1]:sphere((cx+side*1.75,1.10,cz),(.36,.72,.72),steel,"CONDENSER");flange((cx+side*1.95,1.10,cz),(1,0,0),.43,"CONDENSER")
# Feedwater pump and compact motor, valve and lines; original simplified depiction.
px,pz=-.9,5.4
box((px,.14,pz),(3.8,.28,1.8),base,"FEED_PUMP")
box((px,.34,pz),(3.45,.10,1.45),darksteel,"FEED_PUMP")
cyl((px-1.53,.83,pz),(px-.26,.83,pz),.39,blue,"FEED_PUMP")
for i in range(24):
 a=2*pi*i/24;box((px-.90,.83+.405*cos(a),pz+.405*sin(a)),(1.05,.085,.045),blue,"FEED_PUMP",.007,rx=-a)
sphere((px+.51,.9,pz),(.43,.58,.55),teal,"FEED_PUMP")
pipe((px-.28,.83,pz),(px+.18,.83,pz),.12,"FEED_PUMP",bright)
flange((px+.92,.9,pz),(1,0,0),.36,"FEED_PUMP")
tube([(px+.9,.9,pz),(.45,.9,pz),(1.7,.9,pz),(1.96,.95,pz-.25),(1.96,1.52,3.80),(1.1,1.85,2.2),(-.8,1.85,2.2)],.16,teal,"FEED_LINE")
# Local transmitter station and cabinet, visual-only fittings.
ix,iy,iz=-2.8,7.03,-.95
# Original instrument specimen on drum platform: cast housing, display cover, manifold, bracket and cable gland.
box((ix,6.43,iz),(.23,.035,.23),steel,"LT_MOUNT",.007)
for dx in [-.082,.082]:
 for dz in [-.082,.082]:anchor((ix+dx,6.445,iz+dz),.012,"LT_MOUNT")
box((ix,6.68,iz-.028),(.13,.23,.10),darksteel,"LT_MOUNT",.007)
pipe((ix,6.47,iz),(ix,6.81,iz),.035,"LT_MOUNT",steel)
box((ix,iy-.22,iz),(.30,.12,.20),steel,"LT",.012)
box((ix,iy-.31,iz),(.35,.10,.23),bright,"LT",.016)
cyl((ix,iy-.16,iz),(ix,iy-.075,iz),.067,bright,"LT",vertices=32)
ltblue=mat("TRANSMITTER ENAMEL","174e79",.17,.39)
sphere((ix,iy,iz-.035),(.153,.158,.119),ltblue,"LT",48)
cyl((ix,iy,iz-.165),(ix,iy,iz-.105),.124,ltblue,"LT",vertices=48,be=.008)
torus((ix,iy,iz-.155),.119,.009,(0,0,1),ltblue,"LT")
for a in [pi*.19,pi*.42,pi*.67,pi*.91,pi*1.16,pi*1.40,pi*1.65,pi*1.88]:
 xx=ix+.119*cos(a);yy=iy+.119*sin(a)
 cyl((xx,yy,iz-.169),(xx,yy,iz-.148),.009,ltblue,"LT",vertices=10,be=0)
box((ix,iy-.14,iz-.014),(.158,.095,.146),ltblue,"LT",.012)
# Cast sensor pressure capsule seam and fastener heads on the visual manifold assembly.
box((ix,iy-.245,iz),(.225,.145,.175),bright,"LT",.012)
for xx in [ix-.10,ix+.10]:
 for zz in [iz-.065,iz+.065]:
  cyl((xx,iy-.17,zz),(xx,iy-.155,zz),.013,darksteel,"LT",vertices=6,be=0)
for xx in [ix-.145,ix+.145]:
 cyl((xx,iy-.31,iz-.075),(xx,iy-.31,iz+.083),.026,steel,"LT",vertices=6,be=.001)
cyl((ix,iy,iz-.075),(ix,iy,iz+.15),.145,ltblue,"LT",vertices=64,be=0)
torus((ix,iy,iz+.15),.137,.013,(0,0,1),ltblue,"LT")
torus((ix,iy,iz-.09),.128,.009,(0,0,1),darksteel,"LT")
for aa in [0,pi/2,pi,1.5*pi]:
 xx=ix+.133*cos(aa);yy=iy+.133*sin(aa)
 cyl((xx,yy,iz+.132),(xx,yy,iz+.145),.007,bright,"LT",vertices=6,be=0)
# Compact cast manifold with three clearly distinct hand-valve silhouettes; visual training only.
for xx in [ix-.125,ix+.125]:
 cyl((xx,iy-.31,iz+.12),(xx,iy-.31,iz+.20),.014,bright,"LT",vertices=20,be=.002)
 box((xx,iy-.31,iz+.204),(.067,.016,.016),darksteel,"LT",.004)
 torus((xx,iy-.31,iz+.19),.026,.004,(0,0,1),bright,"LT")
cyl((ix,iy-.31,iz+.13),(ix,iy-.31,iz+.20),.014,bright,"LT",vertices=20,be=.002)
box((ix,iy-.31,iz+.204),(.056,.014,.014),darksteel,"LT",.003)

cyl((ix,iy,iz+.149),(ix,iy,iz+.165),.116,black,"LT",vertices=64)
for xx in [ix-.11,ix+.11]:
 cyl((xx,iy-.31,iz+.065),(xx,iy-.31,iz+.135),.023,bright,"LT",vertices=6)
 cyl((xx,iy-.31,iz+.11),(xx,iy-.31,iz+.155),.016,steel,"LT",vertices=20)
 box((xx,iy-.31,iz+.167),(.063,.011,.012),darksteel,"LT",.003)
cyl((ix,iy-.31,iz+.08),(ix,iy-.31,iz+.148),.021,bright,"LT",vertices=6)
box((ix,iy-.31,iz+.159),(.046,.012,.010),darksteel,"LT",.003)
cyl((ix+.14,iy,iz),(ix+.19,iy,iz),.043,ltblue,"LT",vertices=32,be=.004)
cyl((ix+.19,iy,iz),(ix+.218,iy,iz),.032,bright,"LT",vertices=6,be=.001)
cyl((ix+.218,iy,iz),(ix+.253,iy,iz),.022,darksteel,"LT",vertices=16,be=.002)
cyl((ix-.17,iy,iz),(ix-.142,iy,iz),.031,ltblue,"LT",vertices=6,be=.002)
tube([(ix+.253,iy,iz),(ix+.35,iy-.09,iz+.05),(ix+.43,6.66,iz+.13),(ix+.52,6.45,iz+.17)],.012,black,"LT_TUBING",2)
for xx,yy in [(ix-.43,7.53),(ix+.40,6.71)]:
 cyl((xx,yy,-1.60),(xx,yy,-1.44),.025,bright,"LT_TUBING",vertices=24)
 box((xx,yy+.035,-1.435),(.070,.012,.023),darksteel,"LT_TUBING",.004)
tube([(ix-.11,iy-.33,iz+.04),(ix-.20,6.62,iz+.10),(ix-.46,6.82,-1.04),(ix-.43,7.53,-1.44)],.010,bright,"LT_TUBING",2)
tube([(ix+.11,iy-.33,iz+.04),(ix+.29,6.56,iz+.03),(ix+.42,6.62,-1.12),(ix+.40,6.71,-1.44)],.010,bright,"LT_TUBING",2)
# Local JB cabinet and field pushbuttons.
jx,jy,jz=2.7,1.44,5.8
box((jx,.15,jz),(.58,.18,.58),base,"JB")
box((jx,.78,jz),(.09,1.32,.09),darksteel,"JB")
box((jx,jy,jz),(.66,.83,.25),grey,"JB",.03)
box((jx,jy,jz+.14),(.57,.73,.025),black,"JB")
box((jx,jy,jz+.16),(.52,.66,.017),grey,"JB")
for i in range(12):
 y=jy-.27+i*.049;box((jx,y,jz+.19),(.27,.042,.05),grey,"JB",.003)
 for xx in [jx-.08,jx+.08]:cyl((xx,y,jz+.21),(xx,y,jz+.24),.011,bright,"JB",vertices=12)
box((jx,jy,jz+.258),(.68,.84,.05),grey,"DOOR",.02)
for y in [jy-.28,jy+.28]:box((jx-.35,y,jz+.24),(.065,.14,.08),steel,"JB")
box((jx+.28,jy,jz+.295),(.065,.12,.032),black,"DOOR")
# Secondary separate distant flare marker, not the boiler's flue path. Visual context only.
flx,flz=12.5,-15.5
box((flx,.24,flz),(2.7,.47,2.7),base,"FLARE_CONTEXT")
cyl((flx,.5,flz),(flx,15.5,flz),.57,steel,"FLARE_CONTEXT",r2=.38,vertices=48)
for y,m in [(11,red),(12,white),(13,red),(14,white)]:cyl((flx,y,flz),(flx,y+.6,flz),.44,m,"FLARE_CONTEXT",vertices=40)
torus((flx,14.8,flz),.75,.035,(0,1,0),yellow,"FLARE_CONTEXT")

# Distinct illustrative steam-side superheater bank on upper furnace side.
shx,shy,shz=-.75,5.61,-2.25
for x in [shx-.62,shx+.62]:
 for z in [shz-1.03,shz+1.03]:box((x,shy,z),(.12,1.57,.12),darksteel,"SUPERHEATER")
for y in [shy-.71,shy+.71]:box((shx,y,shz),(1.49,.12,2.38),steel,"SUPERHEATER",.015)
for i in range(7):
 z=shz-.86+i*.285
 tube([(shx-.48,shy-.48,z),(shx-.48,shy+.25,z),(shx-.24,shy+.52,z),(shx+.24,shy+.52,z),(shx+.48,shy+.25,z),(shx+.48,shy-.48,z)],.055,bright,"SUPERHEATER",2)
for xx in [shx-.49,shx+.49]:pipe((xx,shy-.62,shz-1.05),(xx,shy-.62,shz+1.05),.13,"SUPERHEATER",steel)
# Open teaching-side frame keeps the visual tube bank visible; no representation of actual access.
for yy in [shy-.64,shy+.64]:box((shx+.64,yy,shz),(.08,.12,2.15),darksteel,"SUPERHEATER",.015)
for zz in [shz-1.02,shz+1.02]:box((shx+.64,shy,zz),(.08,1.42,.12),darksteel,"SUPERHEATER",.015)
# Visual external steam / water line dressing and support, not a certified piping design.
for zz in [-3.05,-1.52]:
 tube([(-6.72,6.9,zz),(-7.05,6.5,zz),(-7.17,5.9,zz),(-7.17,1.1,zz),(-6.85,.85,zz),(-6.55,.85,zz)],.14,steel,"STEAM_LINE",3)
 for y in [1.13,3.1,5.32]:flange((-7.17,y,zz),(0,1,0),.21,"STEAM_LINE",8)
# Air preheater housing and distinct induced-draft fan, separate from forced-draft fan.
ax,az=-8.9,-2.75
box((ax,.16,az),(2.70,.30,2.65),base,"AIR_PREHEATER")
box((ax,1.73,az),(2.10,2.90,2.12),grey,"AIR_PREHEATER",.08)
for i in range(9):box((ax-.94+i*.235,1.74,az+1.08),(.046,2.70,.06),steel,"AIR_PREHEATER",.006)
for y in [.54,2.94]:box((ax,y,az),(2.22,.14,2.25),steel,"AIR_PREHEATER")
box((ax,3.35,az),(1.40,.64,1.35),steel,"AIR_PREHEATER")
box((ax+.85,3.72,az+.85),(1.20,.81,.82),steel,"AIR_PREHEATER")
box((ax+1.60,3.72,az+1.35),(1.42,.82,.85),steel,"AIR_PREHEATER")
ix2,iz2=4.6,-5.4
box((ix2,.15,iz2),(3.20,.30,2.18),base,"ID_FAN")
box((ix2,.35,iz2),(3.0,.10,1.98),darksteel,"ID_FAN")
sphere((ix2-.45,1.15,iz2),(.40,.74,.77),darksteel,"ID_FAN",48)
cyl((ix2-.88,1.15,iz2),(ix2-.14,1.15,iz2),.49,steel,"ID_FAN",vertices=48)
flange((ix2-.89,1.15,iz2),(1,0,0),.55,"ID_FAN",10)
cyl((ix2+.20,.93,iz2),(ix2+1.23,.93,iz2),.38,blue,"ID_FAN")
for i in range(20):
 a=2*pi*i/20;box((ix2+.74,.93+.40*cos(a),iz2+.40*sin(a)),(.86,.075,.042),blue,"ID_FAN",.006,rx=-a)
box((ix2-.48,1.94,iz2),(.82,.77,.83),steel,"ID_FAN")
box((ix2-.48,2.52,iz2-1.0),(.84,.72,2.2),steel,"ID_FAN",.04)
# Distinct, recognizable educational valve bodies and observation instruments.
# Layout and dimensions are fictional visual examples, not approved fuel train or BMS design.
def control_valve(x,y,z,r,cat,paint):
 # Generic training specimen: distinct components, no real actuator or process setup.
 cyl((x-.28,y,z),(x-.18,y,z),r*1.04,paint,cat,vertices=40)
 cyl((x+.18,y,z),(x+.28,y,z),r*1.04,paint,cat,vertices=40)
 sphere((x,y,z),(.22,r*1.38,r*1.18),paint,cat,40)
 for xx in [x-.28,x+.28]:flange((xx,y,z),(1,0,0),r*1.45,cat,8)
 # Bonnet neck and bolted cover, exposed yoke and stem.
 cyl((x,y+r*.96,z),(x,y+r*1.54,z),r*.74,paint,cat,vertices=40)
 cyl((x,y+r*1.18,z),(x,y+r*1.36,z),r*.96,paint,cat,vertices=36)
 for i in range(6):
  aa=2*pi*i/6;anchor((x+r*.77*cos(aa),y+r*1.36,z+r*.77*sin(aa)),.011,cat)
 cyl((x,y+r*1.54,z),(x,y+r*1.70,z),r*.43,bright,cat,vertices=24)
 for sign in [-1,1]:
  tube([(x+sign*r*.52,y+r*1.50,z),(x+sign*r*.78,y+r*1.98,z),(x+sign*r*.68,y+r*2.65,z),(x+sign*r*.47,y+r*2.90,z)],r*.105,paint,cat,3)
 cyl((x,y+r*1.59,z),(x,y+r*2.88,z),r*.11,bright,cat,vertices=20)
 box((x-r*.46,y+r*2.12,z+.025),(r*.24,r*.61,.015),bright,cat,.002)
 box((x-r*.33,y+r*2.16,z+.038),(r*.20,.012,.014),red,cat,.001)
 cyl((x,y+r*2.78,z),(x,y+r*3.02,z),r*.58,paint,cat,vertices=30)
 # Two pressed shells meet at a rim with an original visual fastener pattern.
 cyl((x,y+r*2.94,z),(x,y+r*3.08,z),r*1.50,paint,cat,vertices=48)
 sphere((x,y+r*3.10,z),(r*1.48,r*.55,r*1.48),paint,cat,40)
 sphere((x,y+r*2.95,z),(r*1.45,r*.27,r*1.45),paint,cat,40)
 torus((x,y+r*3.015,z),r*1.50,.012,(0,1,0),darksteel,cat)
 for i in range(10):
  aa=2*pi*i/10;anchor((x+r*1.38*cos(aa),y+r*3.05,z+r*1.38*sin(aa)),.012,cat)
 cyl((x,y+r*3.60,z),(x,y+r*3.68,z),r*.24,bright,cat,vertices=20,be=.002)
 # Positioner mounted on bracket with two separate mock gauge faces and a thin cable/conduit.
 box((x+.18,y+r*2.21,z+.12),(.20,.24,.135),darksteel,cat,.016)
 box((x+.18,y+r*2.21,z+.194),(.164,.199,.012),black,cat,.006)
 box((x+.18,y+r*2.27,z+.202),(.094,.038,.006),glass,cat,.002)
 for dx in [-.071,.071]:
  for dy in [-.087,.087]:cyl((x+.18+dx,y+r*2.21+dy,z+.194),(x+.18+dx,y+r*2.21+dy,z+.207),.006,bright,cat,vertices=6,be=0)
 box((x+.303,y+r*2.21,z+.105),(.098,.19,.087),darksteel,cat,.009)
 for yy in [y+r*1.91,y+r*2.52]:
  cyl((x+.309,yy,z+.144),(x+.309,yy,z+.188),.036,bright,cat,vertices=24)
  torus((x+.309,yy,z+.188),.032,.003,(0,0,1),darksteel,cat)
 tube([(x+.30,y+r*2.61,z+.12),(x+.37,y+r*2.84,z+.09),(x+.30,y+r*3.35,z+.02),(x+.10,y+r*3.58,z+.03)],.009,bright,cat,2)
 tube([(x+.10,y+r*1.86,z+.16),(x+.04,y+r*1.44,z+.25),(x-.24,y+r*1.24,z+.25)],.009,black,cat,2)
def isolation_valve(x,y,z,r,cat,paint=red):
 # Generic visual valve and actuator specimen, without real state, ratings or setup.
 if cat=="PILOT_GAS":
  cyl((x-.15,y,z),(x+.15,y,z),r*.93,bright,cat,vertices=24,be=.003)
  for xx in [x-.146,x+.146]:
   cyl((xx-.035,y,z),(xx+.035,y,z),r*1.28,steel,cat,vertices=6,be=.001)
  box((x,y+.06,z),(.21,.13,.15),steel,cat,.012)
  cyl((x,y+.08,z),(x,y+.145,z),.050,bright,cat,vertices=24)
  box((x,y+.205,z),(.132,.145,.132),darksteel,cat,.012)
  box((x,y+.206,z+.078),(.094,.083,.030),black,cat,.006)
  cyl((x,y+.287,z),(x,y+.318,z),.041,red,cat,vertices=20)
  cyl((x+.045,y+.208,z+.093),(x+.045,y+.208,z+.133),.017,steel,cat,vertices=6)
  tube([(x+.045,y+.208,z+.133),(x+.12,y+.15,z+.19),(x+.22,y+.04,z+.18)],.008,black,cat,2)
  return
 # Cast round body, distinct center neck and flanged ends.
 cyl((x-.19,y,z),(x+.19,y,z),r*1.28,steel,cat,vertices=32)
 sphere((x,y,z),(.18,r*1.38,r*1.28),steel,cat,24)
 for xx in [x-.21,x+.21]:flange((xx,y,z),(1,0,0),r*1.62,cat,8)
 cyl((x,y+r*.97,z),(x,y+r*1.80,z),r*.52,bright,cat,vertices=24)
 box((x,y+r*1.85,z),(.17,.075,.15),darksteel,cat,.008)
 for xx in [x-.062,x+.062]:
  for zz in [z-.051,z+.051]:anchor((xx,y+r*2.14,zz),.012,cat)
 # Separate central actuator housing, red spring can and contrasting silver end cylinder.
 ay=y+r*2.60
 box((x,ay,z),(.22,.21,.19),darksteel,cat,.015)
 cyl((x+.105,ay,z),(x+.29,ay,z),r*.79,paint,cat,vertices=28,be=.006)
 cyl((x-.29,ay,z),(x-.106,ay,z),r*.78,bright,cat,vertices=28,be=.004)
 for xx in [x-.29,x+.29]:
  cyl((xx-.016,ay,z),(xx+.016,ay,z),r*.89,darksteel,cat,vertices=24,be=.002)
  for i in range(4):
   a=2*pi*i/4;yy=ay+r*.64*cos(a);zz=z+r*.64*sin(a)
   cyl((xx-.023,yy,zz),(xx+.023,yy,zz),.010,bright,cat,vertices=6,be=0)
 # Static local indicator specimen: a separate raised housing, no true process indication.
 cyl((x,ay+.106,z),(x,ay+.148,z),.038,bright,cat,vertices=20)
 box((x,ay+.200,z),(.166,.100,.123),darksteel,cat,.009)
 box((x-.045,ay+.2,z+.065),(.059,.059,.012),red,cat,.002)
 box((x+.026,ay+.2,z+.065),(.059,.059,.012),green,cat,.002)
 box((x,ay+.259,z),(.065,.018,.064),yellow,cat,.002)
 # Separate local accessory enclosure and visual cable gland, not a wiring diagram.
 box((x+.16,ay-.029,z+.123),(.112,.12,.093),darksteel,cat,.009)
 box((x+.16,ay-.029,z+.174),(.078,.081,.010),grey,cat,.002)
 cyl((x+.21,ay-.028,z+.17),(x+.21,ay-.028,z+.21),.017,bright,cat,vertices=6,be=0)
 tube([(x+.21,ay-.028,z+.21),(x+.32,ay-.11,z+.24),(x+.36,y+r*1.2,z+.16)],.009,black,cat,2)
# Water control valve and visible positioner along the illustrative feedwater equipment.
control_valve(1.04,.90,5.4,.16,"FEEDWATER_CONTROL",teal)
box((1.04,.15,5.4),(.75,.24,.57),base,"FEEDWATER_CONTROL")
for xx in [.65,1.47]:pipe((xx,.29,5.4),(xx,.77,5.4),.035,"FEEDWATER_CONTROL",steel)
# Gas service teaching skid. Individual devices are recognizable, not a prescribed process sequence.
box((-3.35,.13,2.05),(5.25,.24,.89),base,"FUEL_VISUAL")
pipe((-5.67,.85,2.05),(-.92,.85,2.05),.09,"FUEL_VISUAL",yellow)
for xx in [-5.42,-3.35,-1.12]:pipe((xx,.25,2.05),(xx,.75,2.05),.035,"FUEL_VISUAL",steel)
control_valve(-4.97,.85,2.05,.13,"GAS_CONTROL",teal)
for xx,cat in [(-3.90,"SDV_A"),(-2.98,"SDV_B")]:isolation_valve(xx,.85,2.05,.125,cat,red)
# Pilot hardware is shown separately as a compact educational component.
box((-1.85,.16,2.64),(1.30,.26,.64),base,"PILOT_GAS")
pipe((-2.37,.64,2.64),(-1.25,.64,2.64),.041,"PILOT_GAS",yellow)
isolation_valve(-1.85,.64,2.64,.065,"PILOT_GAS",red)
for xx in [-2.28,-1.38]:pipe((xx,.28,2.64),(xx,.60,2.64),.023,"PILOT_GAS",steel)
# Field flame-scanner housing, viewing head and protected cable visual.
scx,scy,scz=-3.10,2.75,1.04
# Stepped original scanner body, mounting neck, lens-shaped face and a separate sealed visual lead.
cyl((scx,scy,scz-.18),(scx,scy,scz+.075),.074,darksteel,"BE_FLAME",vertices=32)
flange((scx,scy,scz-.11),(0,0,1),.117,"BE_FLAME",6)
cyl((scx,scy,scz+.06),(scx,scy,scz+.125),.103,bright,"BE_FLAME",vertices=24,be=.003)
cyl((scx,scy,scz+.112),(scx,scy,scz+.31),.115,blue,"BE_FLAME",vertices=40)
torus((scx,scy,scz+.135),.111,.010,(0,0,1),darksteel,"BE_FLAME")
cyl((scx,scy,scz+.297),(scx,scy,scz+.348),.118,blue,"BE_FLAME",vertices=32,be=.005)
cyl((scx,scy,scz+.345),(scx,scy,scz+.354),.083,black,"BE_FLAME",vertices=36,be=0)
torus((scx,scy,scz+.352),.089,.006,(0,0,1),bright,"BE_FLAME")
box((scx+.055,scy+.102,scz+.228),(.094,.04,.105),darksteel,"BE_FLAME",.006)
cyl((scx+.105,scy+.08,scz+.25),(scx+.145,scy+.08,scz+.25),.027,bright,"BE_FLAME",vertices=6)
cyl((scx+.145,scy+.08,scz+.25),(scx+.174,scy+.08,scz+.25),.018,black,"BE_FLAME",vertices=16)
tube([(scx+.174,scy+.08,scz+.25),(scx+.29,scy+.14,scz+.30),(scx+.45,scy-.10,scz+.24),(scx+.46,scy-.27,scz+.21)],.010,black,"BE_FLAME",2)
# Field local control station face and standalone observation instruments (not real operating controls).
lcx,lcy,lcz=-6.15,1.43,3.48
box((lcx,.09,lcz),(.43,.14,.43),base,"LCS")
box((lcx,.72,lcz),(.08,1.34,.08),darksteel,"LCS")
box((lcx,lcy,lcz),(.39,.57,.18),blue,"LCS",.035)
box((lcx,lcy,lcz+.11),(.31,.49,.045),grey,"LCS",.014)
for yy,c in [(lcy+.13,green),(lcy-.04,red),(lcy-.19,yellow)]:
 cyl((lcx,yy,lcz+.135),(lcx,yy,lcz+.174),.056,c,"LCS",vertices=32)
# Original local instrument specimen family. Geometry is decorative; no real measurement or connections.
def observation_instrument(cat,x,y,z,style):
 # Shared cast housing, capped rear cover and separately modeled bezel with recessed screen.
 radius=.132 if style=='flow' else .107
 cyl((x,y,z-.105),(x,y,z-.072),radius*.94,blue,cat,vertices=32,be=0)
 cyl((x,y,z-.072),(x,y,z+.075),radius,blue,cat,vertices=40)
 cyl((x,y,z+.071),(x,y,z+.096),radius*.95,bright,cat,vertices=40,be=0)
 cyl((x,y,z+.094),(x,y,z+.104),radius*.79,black,cat,vertices=32,be=0)
 cyl((x,y-.142,z),(x,y-.075,z),.037,bright,cat,vertices=20)
 # Distinct cast pressure body / rectangular DP flow capsule.
 if style=='flow':
  box((x,y-.176,z),(.222,.114,.142),steel,cat,.014)
  box((x,y-.176,z+.077),(.182,.091,.030),bright,cat,.008)
  for xx in [x-.077,x+.077]:
   for yy in [y-.147,y-.203]:
    cyl((xx,yy,z+.091),(xx,yy,z+.109),.013,darksteel,cat,vertices=6,be=0)
  for xx in [x-.064,x+.064]:
   cyl((xx,y-.23,z),(xx,y-.272,z),.026,bright,cat,vertices=6,be=0)
   cyl((xx,y-.27,z),(xx,y-.288,z),.019,steel,cat,vertices=12,be=0)
  box((x,y-.20,z-.096),(.27,.026,.10),darksteel,cat,.004)
 else:
  cyl((x,y-.188,z),(x,y-.135,z),.060,steel,cat,vertices=24,be=0)
  cyl((x,y-.225,z),(x,y-.181,z),.053,bright,cat,vertices=6,be=0)
  cyl((x,y-.27,z),(x,y-.217,z),.031,steel,cat,vertices=12)
 # Compact decorative cable gland and short local lead; never part of an electrical circuit.
 cyl((x+radius*.88,y,z),(x+radius+.037,y,z),.033,bright,cat,vertices=6,be=0)
 cyl((x+radius+.031,y,z),(x+radius+.059,y,z),.024,black,cat,vertices=12,be=0)
 tube([(x+radius+.058,y,z),(x+radius+.108,y-.07,z-.025),(x+radius+.069,y-.19,z-.075),(x+radius*.42,y-.245,z-.102)],.009,black,cat,2)
 box((x+radius*.42,y-.245,z-.116),(.034,.039,.060),darksteel,cat,.004)
 box((x,y-.214,z-.118),(.20 if style=='flow' else .124,.18,.052),darksteel,cat,.007)
observation_instrument('FT_WATER',.25,1.33,5.4,'flow')
observation_instrument('PT_GAS',-1.35,1.28,2.05,'pressure')
# Distinct fixed analyzer enclosure and decorative closed probe housing, no sampling-system design.
ax,ay,az=3.03,3.05,-7.42
box((ax,ay,az),(.33,.39,.18),grey,"AT_STACK",.023)
box((ax,ay,az+.099),(.294,.347,.040),darksteel,"AT_STACK",.014)
box((ax,ay+.058,az+.122),(.247,.138,.016),black,"AT_STACK",.009)
for xx in [ax-.123,ax+.123]:
 for yy in [ay-.143,ay+.143]:
  cyl((xx,yy,az+.118),(xx,yy,az+.139),.012,bright,"AT_STACK",vertices=6,be=0)
for xx in [ax-.068,ax,ax+.068]:
 cyl((xx,ay-.076,az+.12),(xx,ay-.076,az+.136),.023,steel,"AT_STACK",vertices=16,be=0)
box((ax,ay-.145,az+.124),(.145,.033,.015),bright,"AT_STACK",.005)
cyl((ax,ay-.24,az),(ax,ay-.19,az),.037,bright,"AT_STACK",vertices=6,be=0)
cyl((ax,ay-.30,az),(ax,ay-.24,az),.027,steel,"AT_STACK",vertices=16,be=0)
# Connect visual steam-cycle condensate and feedwater sections so major equipment is not floating.
tube([(4.2,1.10,3.25),(3.85,1.1,3.25),(3.55,1.07,3.8),(3.55,.91,4.7),(3.05,.91,4.7)],.18,steel,"CONDENSATE_LINE",3)
tube([(-.8,1.85,2.2),(-.45,1.85,1.62),(0.55,1.85,.68),(1.05,1.85,-1.69),(1.05,1.85,-1.92)],.16,teal,"FEED_LINE",3)
tube([(-5.1,2.66,1.62),(-4.95,2.35,1.65),(-4.7,2.28,1.6),(-4.45,2.28,1.6)],.33,steel,"AIR_DUCT",3)
# Additional generic field instrumentation, local display bodies and pipe positions.
observation_instrument('PT_STEAM',-2.0,7.92,-1.47,'pressure')
observation_instrument('FT_AIR',-7.65,4.43,3.14,'flow')

# Original visual dressing for a lived-in industrial yard, isolated from any actual installation.
# The open rear rack provides industrial silhouette and recognizable steelwork, not a functional network.
for x in [-13,-8,-3,2,7,12]:
 for z in [-11.05,-13.05]:
  box((x,.09,z),(.54,.16,.52),base,"PIPE_RACK",.04)
  box((x,2.60,z),(.17,5.10,.19),darksteel,"PIPE_RACK",.02)
  box((x,5.13,z),(.34,.13,.31),steel,"PIPE_RACK")
 for y in [3.38,5.05]:box((x,y,-12.05),(.18,.23,2.32),darksteel,"PIPE_RACK")
for y in [3.38,5.05]:
 for z in [-11.05,-13.05]:box((-.5,y,z),(25.5,.18,.19),darksteel,"PIPE_RACK",.01)
for x in [-13,-3,7]:
 for z in [-13.05]:
  pipe((x,.45,z),(x+5,4.94,z),.055,"PIPE_RACK",darksteel)
  pipe((x,4.94,z),(x+5,.45,z),.055,"PIPE_RACK",darksteel)
for z,r,mm in [(-11.32,.19,steel),(-11.83,.26,steel),(-12.47,.15,teal),(-12.82,.10,steel)]:
 pipe((-14,3.62,z),(13.5,3.62,z),r,"PIPE_RACK",mm)
 for x in [-12.5,-8,-3,2,7,12]:torus((x,3.62,z),r+.007,.015,(1,0,0),bright,"PIPE_RACK")
for z,r in [(-11.48,.21),(-12.18,.15),(-12.73,.13)]:
 pipe((-14,5.32,z),(13.5,5.32,z),r,"PIPE_RACK")
 for x in [-11,-7,-2.5,2.3,8,12.5]:torus((x,5.32,z),r+.01,.011,(1,0,0),bright,"PIPE_RACK")
# Ground and access area markings are visible art, not safe-work instructions.
for x in [-13.7,-12.1,12.1,13.7]:
 for z in [8.55,10.25]:
  box((x,.004,z),(1.25,.013,.09),yellow,"YARD",0)
for i in range(7):box((.6+i*.33,.004,10.1),(.17,.013,1.0),white,"YARD",0)
for x,z in [(-7.8,8.5),(-3.8,8.5),(3.5,8.5),(11.9,7.0)]:
 cyl((x,.025,z),(x,.76,z),.065,yellow,"YARD",vertices=24)
 cyl((x,.44,z),(x,.56,z),.068,black,"YARD",vertices=24)
 box((x,.023,z),(.17,.04,.17),darksteel,"YARD",.008)
# Adjacent steam drive casing inspection detail.
for xx in [tx-.46,tx+.40]:
 box((xx,1.64,tz+.46),(.15,.14,.14),darksteel,"FAN_TURBINE",.018)
 cyl((xx,1.71,tz+.47),(xx,1.82,tz+.47),.036,bright,"FAN_TURBINE",vertices=24)
 tube([(xx,1.82,tz+.47),(xx,1.91,tz+.62),(xx,1.62,tz+.74),(xx,.48,tz+.74)],.014,black,"FAN_TURBINE",2)
# Fan external casting and flange fasteners, motor terminal housing and pedestal.
for x,z in [(fanx+.56,fanz-.55),(fanx+.56,fanz+.55)]:
 box((x,.54,z),(.72,.24,.38),blue,"FD_FAN",.045)
 for dx in [-.2,.2]:anchor((x+dx,.69,z),.028,"FD_FAN")
box((fanx-.88,1.89,fanz+.04),(.58,.24,.39),teal,"FAN_MOTOR",.04)
for dx in [-.19,.19]:
 for dz in [-.13,.13]:anchor((fanx-.88+dx,2.02,fanz+.04+dz),.022,"FAN_MOTOR")
# Cutaway-side tube-bank highlights: physical frame and original inspection labels are educational art.
for y in [1.65,4.95]:
 for z in [fz-1.15,fz+1.15]:cyl((fx-2.98,y,z),(fx-2.89,y,z),.035,bright,"WATER_WALL",vertices=6)

# Independent original surrounding process silhouettes. These are scenery only, not functional piping.
# Closer tall vertical vessels provide recognizable industrial depth without copying another scene.
for k,(xx,zz,h,rad) in enumerate([(-17.3,-20.6,18.5,1.13),(-10.5,-23.5,23.8,1.23),(-4.5,-20.8,17.8,1.06),(3.8,-25.1,25.5,1.30),(10.5,-20.6,20.8,1.16),(17.0,-23.4,17.3,.95)]):
 cat="BOILER_CONTEXT"
 box((xx,.11,zz),(rad*2.9,.20,rad*2.9),base,cat,.04)
 cyl((xx,.16,zz),(xx,1.35,zz),rad*1.06,darksteel,cat,vertices=40)
 cyl((xx,1.35,zz),(xx,h-.50,zz),rad,steel,cat,vertices=48,be=.012)
 sphere((xx,h-.50,zz),(rad,rad*.4,rad),bright,cat,32)
 for yy in [2.1,4.8,8.5,12.2,16.0,20.2]:
  if yy<h-.55:torus((xx,yy,zz),rad+.012,.016,(0,1,0),bright,cat)
 for yy in [5.0,10.7,15.5,20.0]:
  if yy>h-1.2:continue
  rr=rad+.39
  cyl((xx,yy-.055,zz),(xx,yy+.055,zz),rr,darksteel,cat,vertices=48)
  for level in [yy+.48,yy+.94]:torus((xx,level,zz),rr-.035,.024,(0,1,0),yellow,cat)
  for j in range(12):
   a=j*2*pi/12;pipe((xx+rr*cos(a),yy,zz+rr*sin(a)),(xx+rr*cos(a),yy+.96,zz+rr*sin(a)),.019,cat,yellow)
  for j in range(4):
   a=j*pi/2;pipe((xx+(rad-.02)*cos(a),yy-.64,zz+(rad-.02)*sin(a)),(xx+(rr-.03)*cos(a),yy,zz+(rr-.03)*sin(a)),.027,cat,darksteel)
 for dx in [-.18,.18]:pipe((xx+dx,.30,zz+rad+.15),(xx+dx,h-1.1,zz+rad+.15),.023,cat,yellow)
 for j in range(int((h-1.5)/.36)):
  yy=.65+j*.36;pipe((xx-.18,yy,zz+rad+.15),(xx+.18,yy,zz+rad+.15),.016,cat,yellow)
 # Original decorative insulated pipe stubs (no actual system topology).
 for yy in [3.7,7.3,12.0]:
  if yy<h-2:
   tube([(xx+rad,yy,zz),(xx+rad+.35,yy,zz),(xx+rad+.78,yy-.25,zz),(xx+rad+.80,yy-.90,zz)],.12,steel,cat,2)
 # Background perimeter supports and concrete yard wall.
for x in [-17.5,-13.5,-9.5,-5.5,-1.5,2.5,6.5,10.5,14.5,18.5]:
 box((x,1.0,-16.7),(.23,2.0,.30),base,"BOILER_CONTEXT",.025)
 if x<18:box((x+2.0,.85,-16.7),(3.82,1.70,.18),concrete,"BOILER_CONTEXT",.015)
# Distant original industrial service bay, open structural framing and neutral pipe silhouettes.
for xx in [-24.0,-19.5,-15.0]:
 for zz in [-10.8,-14.9]:
  box((xx,.17,zz),(.72,.32,.72),base,"BOILER_CONTEXT",.02)
  box((xx,3.75,zz),(.20,7.15,.21),darksteel,"BOILER_CONTEXT",.01)
  box((xx,7.32,zz),(.34,.22,.34),steel,"BOILER_CONTEXT",.015)
 for yy in [4.4,7.02]:
  box((xx,yy,-12.85),(.18,.22,4.25),darksteel,"BOILER_CONTEXT",.01)
for zz in [-10.8,-14.9]:
 for yy in [4.4,7.02]:
  box((-19.5,yy,zz),(9.1,.25,.20),darksteel,"BOILER_CONTEXT",.01)
 for yy in [7.5,8.02]:
  pipe((-24.6,yy,zz),(-14.4,yy,zz),.19,"BOILER_CONTEXT",steel)
for xx,zz in [(-21,-7.8),(-17.2,-5.0)]:
 box((xx,.10,zz),(3.30,.20,2.0),base,"BOILER_CONTEXT",.02)
 cyl((xx-1.3,1.35,zz),(xx+1.3,1.35,zz),.72,steel,"BOILER_CONTEXT",vertices=24,be=0)
 for sign in [-1,1]:
  sphere((xx+sign*1.3,1.35,zz),(.35,.72,.72),steel,"BOILER_CONTEXT",20)
  box((xx+sign*.80,.47,zz),(.18,.52,1.28),darksteel,"BOILER_CONTEXT",.01)
# Original visual yard extension gives the boiler an industrial neighborhood instead of an empty horizon.
# Scenery only. Separate open racks and a service building stand outside the observation unit.
cat="BOILER_CONTEXT"
# Concrete side boundary, pillars, cap and continuous utility corridor pavement.
box((-19.3,-.15,3.0),(7.5,.30,30),concrete,cat,0)
for zz in [-10.0,-6.0,-2.0,2.0,6.0,10.0,14.0]:
 box((-21.5,1.55,zz),(.34,3.10,.34),base,cat,0)
 if zz<14:
  box((-21.5,1.35,zz+2.0),(.18,2.70,3.82),concrete,cat,0)
  box((-21.5,2.73,zz+2.0),(.24,.09,3.90),steel,cat,0)
# Open parallel utility rack with two levels, foundation pads and diagonal members.
for zz in [-6.5,-1.5,3.5,8.5]:
 for xx in [-18.5,-16.5]:
  box((xx,.15,zz),(.53,.30,.53),base,cat,0)
  box((xx,3.0,zz),(.18,5.70,.21),darksteel,cat,0)
  box((xx,5.94,zz),(.29,.16,.28),steel,cat,0)
 for yy in [3.74,5.72]:box((-17.5,yy,zz),(2.22,.19,.18),darksteel,cat,0)
for xx in [-18.5,-16.5]:
 for yy in [3.74,5.72]:box((xx,yy,1.0),(.20,.20,15.35),darksteel,cat,0)
for zz in [-6.5,3.5]:
 for xx in [-18.5,-16.5]:
  pipe((xx,.65,zz),(xx,5.74,zz+5),.045,cat,darksteel)
  pipe((xx,5.74,zz),(xx,.65,zz+5),.045,cat,darksteel)
for xx,yy,rad,mt in [(-18.26,4.03,.19,steel),(-17.72,4.03,.15,teal),(-17.18,4.03,.12,steel),(-16.68,6.04,.19,steel),(-17.41,6.04,.17,steel),(-18.16,6.04,.12,blue)]:
 pipe((xx,yy,-7.2),(xx,yy,9.0),rad,cat,mt)
 for zz in [-6.5,-1.5,3.5,8.5]:box((xx,yy-rad-.04,zz+.15),(.37,.08,.22),steel,cat,0)
# A separate service-building façade behind the wall, intentionally unconnected.
box((-25.0,2.95,4.0),(5.3,5.9,13.3),grey,cat,0)
box((-25.0,6.04,4.0),(5.65,.28,13.7),darksteel,cat,0)
for zz in [-2.7,1.7,6.2,10.5]:
 box((-22.28,2.38,zz),(.13,2.15,2.05),darksteel,cat,0)
 for yy in [1.48,1.74,2.00,2.26,2.52,2.78,3.04,3.30]:
  box((-22.18,yy,zz),(.095,.08,1.91),steel,cat,0)
for zz in [-2.4,1.0,4.6,8.1,10.1]:
 box((-22.24,5.1,zz),(.11,.72,.12),steel,cat,0)
# Utility access lane and reflective painted bollards on the outside of the core yard.
box((-18.9,-.015,3.0),(2.55,.025,29.2),road,cat,0)
for zz in [-9,-5,-1,3,7,11]:
 box((-18.9,.006,zz),(.075,.013,1.7),white,cat,0)
for zz in [-7.6,-2.6,2.4,7.4,12.4]:
 cyl((-16.6,.01,zz),(-16.6,.92,zz),.062,yellow,cat,vertices=12,be=0)
 cyl((-16.6,.49,zz),(-16.6,.60,zz),.064,black,cat,vertices=12,be=0)
# Far side of plant: smaller visual storage drums and steel cross-frame behind the eastern edge.
for xx in [16.4,20.9,25.4]:
 for zz in [-8.6,-12.4]:
  box((xx,.16,zz),(.65,.28,.65),base,cat,0)
  box((xx,3.0,zz),(.19,5.7,.21),darksteel,cat,0)
 box((xx,5.72,-10.5),(.18,.27,4.1),darksteel,cat,0)
for zz in [-8.6,-12.4]:
 box((20.9,5.72,zz),(9.25,.22,.20),darksteel,cat,0)
 for yy in [5.99,6.53]:pipe((15.8,yy,zz),(26.0,yy,zz),.18,cat,steel)
for xx,zz in [(18.7,-6.9),(23.1,-5.9)]:
 box((xx,.14,zz),(2.6,.25,2.4),base,cat,0)
 cyl((xx,.27,zz),(xx,3.45,zz),.88,steel,cat,vertices=24,be=0)
 cyl((xx,3.45,zz),(xx,3.68,zz),.88,steel,cat,vertices=24,r2=.28,be=0)
 for yy in [.75,2.65]:cyl((xx,yy,zz),(xx,yy+.04,zz),.905,bright,cat,vertices=24,be=0)
# No installation procedure or process relation is implied by any of the above scenery.
# Original visual cable raceway beside the furnace and drum, not an electrical design.
for xx in [-6.5,-4.2,-1.2,1.9]:
 box((xx,.15,3.15),(.25,.25,.25),base,"CABLE_RACEWAY")
 box((xx,1.88,3.15),(.06,3.4,.06),steel,"CABLE_RACEWAY",.008)
 box((xx,3.58,3.15),(.40,.065,.15),steel,"CABLE_RACEWAY")
for z in [3.02,3.28]:box((-2.3,3.66,z),(8.7,.10,.045),steel,"CABLE_RACEWAY",.008)
for i in range(35):box((-6.5+i*.245,3.62,3.15),(.045,.035,.31),darksteel,"CABLE_RACEWAY",.003)
for z in [3.08,3.16,3.23]:pipe((-6.55,3.61,z),(1.97,3.61,z),.025,"CABLE_RACEWAY",black)
# Drum relief valve specimen pair and visible level indicator. Visual identification only; no ratings or operation.
for xx in [-5.65,-4.90]:
 y,z=8.05,-2.35
 pipe((xx,7.90,z),(xx,y+.22,z),.09,"PSV_DRUM",bright)
 flange((xx,y+.09,z),(0,1,0),.145,"PSV_DRUM",8)
 cyl((xx,y+.15,z),(xx,y+.38,z),.12,red,"PSV_DRUM",vertices=40)
 sphere((xx,y+.40,z),(.14,.14,.15),red,"PSV_DRUM",32)
 cyl((xx,y+.44,z),(xx,y+.78,z),.10,red,"PSV_DRUM",r2=.084,vertices=40)
 cyl((xx,y+.78,z),(xx,y+.86,z),.12,darksteel,"PSV_DRUM",vertices=32)
 pipe((xx,y+.37,z),(xx,y+.37,z+.22),.08,"PSV_DRUM",steel)
 flange((xx,y+.37,z+.21),(0,0,1),.12,"PSV_DRUM",6)
lgx,lgy,lgz=-5.20,7.03,-1.40
gx=lgx+.24
# Original visual gauge: separate black gasket, steel cover bars, glass-color inset, fixed synthetic liquid.
# No pressure class, operating steps or actual valve response is represented.
sight=mat("GAUGE SIGHT BLUE","4b91b4",.14,.28)
skyglass=mat("GAUGE SIGHT PALE","9fb4ba",.05,.24)
for yy in [lgy-.47,lgy+.47]:
 tube([(lgx,yy,lgz-.15),(lgx,yy,lgz+.05),(gx,yy,lgz+.05)],.033,steel,"LG_DRUM",2)
 cyl((gx,yy-.10,lgz+.05),(gx,yy+.10,lgz+.05),.068,steel,"LG_DRUM",vertices=24)
 cyl((gx,yy,lgz+.105),(gx,yy,lgz+.173),.043,bright,"LG_DRUM",vertices=24)
 cyl((gx,yy,lgz+.168),(gx,yy,lgz+.210),.023,steel,"LG_DRUM",vertices=18)
 # Visual red open-spoke handwheel, fixed orientation only.
 torus((gx,yy,lgz+.212),.080,.013,(0,0,1),red,"LG_DRUM")
 for i in range(3):
  aa=i*2*pi/3
  pipe((gx,yy,lgz+.212),(gx+.068*cos(aa),yy+.068*sin(aa),lgz+.212),.011,"LG_DRUM",red)
 cyl((gx,yy,lgz+.20),(gx,yy,lgz+.232),.026,red,"LG_DRUM",vertices=18)
box((gx,lgy,lgz+.049),(.195,.833,.119),darksteel,"LG_DRUM",.014)
box((gx,lgy,lgz+.112),(.152,.742,.022),black,"LG_DRUM",.008)
# Surround the slit with separate cover rails and a narrow stainless bevel.
for xx in [gx-.074,gx+.074]:
 box((xx,lgy,lgz+.133),(.044,.785,.041),steel,"LG_DRUM",.008)
for yy in [lgy-.373,lgy+.373]:
 box((gx,yy,lgz+.134),(.156,.041,.040),steel,"LG_DRUM",.006)
box((gx,lgy,lgz+.128),(.087,.698,.009),skyglass,"LG_DRUM",.003)
box((gx,lgy-.16752,lgz+.135),(.079,.36296,.008),sight,"LG_DRUM",.001)
box((gx,lgy+.01396,lgz+.141),(.079,.005,.002),bright,"LG_DRUM",0)
box((gx-.031,lgy,lgz+.141),(.004,.686,.002),white,"LG_DRUM",0)
for j in range(7):
 yy=lgy-.316+j*.10533
 for xx in [gx-.071,gx+.071]:
  cyl((xx,yy,lgz+.152),(xx,yy,lgz+.178),.012,bright,"LG_DRUM",vertices=6)
  cyl((xx,yy,lgz+.178),(xx,yy,lgz+.183),.006,steel,"LG_DRUM",vertices=12)

# One mesh per material and group; preserve editable component identities and door pivot.
groups={}
for (cat,mn),parts in objects.items():
 verts=[];faces=[];flags=[];faceuvs=[]
 pivot=v((jx-.345,jy,jz+.258)) if cat=="DOOR" else Vector((0,0,0))
 for vs,fs,smooth,uvs in parts:
  off=len(verts);verts.extend(tuple(Vector(q)-pivot) for q in vs)
  faces.extend(tuple(i+off for i in f) for f in fs);flags.extend(smooth if isinstance(smooth,list) else [smooth]*len(fs));faceuvs.extend(uvs if uvs else [None]*len(fs))
 name=cat+'__'+mn.replace(' ','_')
 mesh=bpy.data.meshes.new(name);mesh.from_pydata(verts,[],faces);mesh.update()
 for f,flag in zip(mesh.polygons,flags):f.use_smooth=flag
 mesh.materials.append(bpy.data.materials[mn])
 # Planar UVs support material layers; local projection preserves surface scale.
 uv=mesh.uv_layers.new(name='UVMap')
 for poly,coords in zip(mesh.polygons,faceuvs):
  ax=max(range(3),key=lambda t:abs(poly.normal[t]));dims=[t for t in range(3) if t!=ax]
  for i,li in enumerate(poly.loop_indices):
   p=mesh.vertices[mesh.loops[li].vertex_index].co;uv.data[li].uv=coords[i] if coords else (p[dims[0]]*.65,p[dims[1]]*.65)
 o=bpy.data.objects.new(name,mesh);bpy.context.collection.objects.link(o);groups.setdefault(cat,[]).append(o)
root_nodes={}
for cat,os in groups.items():
 root=bpy.data.objects.new(cat,None);bpy.context.collection.objects.link(root);root_nodes[cat]=root
 if cat=="DOOR":root.location=v((jx-.345,jy,jz+.258))
 for o in os:o.parent=root
pair=bpy.data.objects.new("MAIN_GAS_VALVES",None);bpy.context.collection.objects.link(pair)
root_nodes["SDV_A"].parent=pair;root_nodes["SDV_B"].parent=pair
out=sys.argv[sys.argv.index('--')+1] if '--' in sys.argv else '/tmp/boiler-preview.glb'
bpy.ops.export_scene.gltf(filepath=out,export_format='GLB',export_apply=True,export_yup=True,export_materials='EXPORT',export_animations=False)
print('SA ORIGINAL BOILER SAMPLE',len(groups),'component groups',len(bpy.data.objects),'objects',out)

