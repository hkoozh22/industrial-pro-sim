"""SA Engineering: original fictional field training skid, metre scale.
No third-party equipment geometry or real wiring layout. Blender 4.3 source.
Run: blender -b -P design/field-preview.py -- /tmp/field-raw.glb
Then use design/field-preview-compress.mjs with pinned glTF-Transform 4.2.1 / Draco 1.5.7.
"""
import bpy, math, sys
from collections import defaultdict
from mathutils import Vector
from math import sin,cos,pi
bpy.ops.object.select_all(action="SELECT");bpy.ops.object.delete(use_global=False)
for m in list(bpy.data.materials): bpy.data.materials.remove(m)
def rgb(h): return tuple(int(h[i:i+2],16)/255 for i in (0,2,4))
def mat(name,h,metal=0,rough=.48):
 m=bpy.data.materials.new(name);m.use_nodes=True;p=m.node_tree.nodes.get("Principled BSDF")
 p.inputs["Base Color"].default_value=(*rgb(h),1);p.inputs["Metallic"].default_value=metal;p.inputs["Roughness"].default_value=rough
 m.diffuse_color=(*rgb(h),1);return m
steel=mat("BRUSHED STEEL","8b9499",.78,.31);bright=mat("MACHINED STAINLESS","bfc7c8",.83,.28);darksteel=mat("STRUCTURAL STEEL","475761",.44,.43)
blue=mat("BLUE CAST PAINT","275e86",.24,.42);teal=mat("PUMP PAINT","176c63",.28,.42);grey=mat("CABINET PAINT","a7ada9",.15,.44);black=mat("RUBBER","181d20",.0,.66);glass=mat("LCD GLASS","728c75",.04,.22)
yellow=mat("SAFETY YELLOW","d5a332",.15,.43);red=mat("SIGNAL RED","a73a32",.12,.43);white=mat("LABEL WHITE","dce4de",.08,.55);concrete=mat("CONCRETE_FLOOR","9c9c91",0,.85);base=mat("CONCRETE_BASE","8e9089",0,.91);road=mat("ROAD ASPHALT","454a4b",0,.98);gravel=mat("YARD GRAVEL","a4a397",0,.96);copper=mat("BRASS","b38b4b",.78,.29);green=mat("LAMP GREEN","307f42",.12,.28)
objects=defaultdict(list)
def v(p): return Vector((p[0],-p[2],p[1]))
def assign(o,m,cat,name=None,smooth=False):
 o.name=name or cat+"_" + m.name;o.data.materials.append(m)
 if smooth:
  for poly in o.data.polygons:poly.use_smooth=True
 objects[(cat,m.name)].append(o);return o
def bevel(o,b=.015,seg=3):
 if b<=0:return
 mod=o.modifiers.new("Machined edge","BEVEL");mod.width=b;mod.segments=seg;mod.limit_method='ANGLE'
 bpy.context.view_layer.objects.active=o;bpy.ops.object.modifier_apply(modifier=mod.name)
 mod=o.modifiers.new("Weighted normals","WEIGHTED_NORMAL");mod.keep_sharp=True
 bpy.ops.object.modifier_apply(modifier=mod.name)
def box(p,sz,m,cat="YARD",be=.015):
 bpy.ops.mesh.primitive_cube_add(size=1,location=v(p));o=bpy.context.object;o.dimensions=(sz[0],sz[2],sz[1]);bpy.ops.object.transform_apply(location=False,rotation=False,scale=True);bevel(o,min(be,min(sz)/4));return assign(o,m,cat)
def cyl(a,b,r,m,cat="YARD",r2=None,vertices=40,be=.008):
 A,B=v(a),v(b);d=B-A
 bpy.ops.mesh.primitive_cone_add(vertices=vertices,radius1=r,radius2=r if r2 is None else r2,depth=d.length,location=(A+B)/2)
 o=bpy.context.object;o.rotation_mode='QUATERNION';o.rotation_quaternion=d.to_track_quat('Z','Y');bevel(o,be);return assign(o,m,cat,smooth=True)
def sphere(p,scale,m,cat="YARD",seg=40):
 bpy.ops.mesh.primitive_uv_sphere_add(segments=seg,ring_count=24,location=v(p));o=bpy.context.object;o.scale=(scale[0],scale[2],scale[1]);bpy.ops.object.transform_apply(location=False,rotation=False,scale=True);return assign(o,m,cat,smooth=True)
def tube(points,r,m,cat="YARD",res=4):
 c=bpy.data.curves.new(cat+" pipe","CURVE");c.dimensions="3D";c.resolution_u=16;c.bevel_depth=r;c.bevel_resolution=res
 sp=c.splines.new("BEZIER");sp.bezier_points.add(len(points)-1)
 for p,b in zip(points,sp.bezier_points):b.co=v(p);b.handle_left_type='AUTO';b.handle_right_type='AUTO'
 o=bpy.data.objects.new(cat+" pipe",c);bpy.context.collection.objects.link(o);bpy.context.view_layer.objects.active=o;o.select_set(True);bpy.ops.object.convert(target='MESH');o=bpy.context.object;o.select_set(False);return assign(o,m,cat,smooth=True)
def torus(p,r,minor,axis,m,cat="YARD"):
 bpy.ops.mesh.primitive_torus_add(major_segments=48,minor_segments=10,location=v(p),major_radius=r,minor_radius=minor)
 o=bpy.context.object;o.rotation_mode='QUATERNION';o.rotation_quaternion=v(axis).to_track_quat('Z','Y');return assign(o,m,cat,smooth=True)
def add(a,b):return tuple(x+y for x,y in zip(a,b))
def mul(a,k):return tuple(x*k for x in a)
def flange(p,axis,r,cat,bolts=8):
 a=list(axis);A=Vector(axis);U=A.cross(Vector((0,1,0)) if abs(A.y)<.95 else Vector((1,0,0))).normalized();V=A.cross(U).normalized()
 cyl(add(p,mul(a,-.07)),add(p,mul(a,.07)),r,bright,cat,be=.019)
 torus(add(p,mul(a,.075)),r*.79,.008,a,black,cat)
 for i in range(bolts):
  angle=2*pi*i/bolts;pos=add(p,tuple((U*cos(angle)+V*sin(angle))*r*.82))
  cyl(add(pos,mul(a,-.115)),add(pos,mul(a,.115)),max(.012,r*.08),darksteel,cat,vertices=6,be=.003)
  cyl(add(pos,mul(a,.079)),add(pos,mul(a,.12)),max(.018,r*.10),steel,cat,vertices=6,be=.003)
def pipe(a,b,r,cat="PIPE",m=steel):return cyl(a,b,r,m,cat,vertices=40,be=0)
def anchor(p,r=.025,cat="YARD"):cyl(p,add(p,(0,.065,0)),r,bright,cat,vertices=6,be=.003)
# Original concrete field bay, asphalt, foundations and service strip.
box((0,-.16,0),(19,.31,16),concrete,"GROUND",.04);box((0,-.35,0),(100,.18,100),gravel,"YARD",0)
box((0,-.10,9.6),(32,.15,3.3),road,"ROAD",.02)
for z in [-7.85,7.85]:
 box((0,.08,z),(19,.18,.25),base,be=.025)
for x in [-9.4,9.4]:box((x,.08,0),(.25,.18,15.5),base,be=.025)
for x in range(-8,9,2):box((x,.003,6.85),(1.15,.012,.12),yellow,be=0)
for x in [-6.7,-1.2,4.3,7.2]:
 box((x,.02,-.1),(.012,.015,14.8),darksteel,be=0) # low contrast expansion joint
# Steel service posts, perimeter guards and lower cable rack.
for x in [-8.6,8.6]:
 for z in [-6.5,-1.5,3.5,6.8]:
  box((x,1.02,z),(.085,1.9,.085),darksteel)
  box((x,.10,z),(.22,.06,.22),steel)
  for dx in [-.07,.07]:
   for dz in [-.07,.07]:anchor((x+dx,.14,z+dz),.012)
 for y in [.55,1.1,1.94]:pipe((x,y,-6.5),(x,y,6.8),.022,"FENCE",steel)
# Yellow protective bollards at the ends of the process bay.
for x,z in [(-7,5.5),(-3.2,5.5),(1.2,5.8),(5.9,5.8),(7.6,1.1)]:
 cyl((x,.06,z),(x,1.06,z),.075,yellow,"YARD");sphere((x,1.065,z),(.075,.06,.075),yellow)
 for y in [.28,.64]:cyl((x,y,z),(x,y+.145,z),.078,black)
 box((x,.04,z),(.26,.065,.26),steel)
# Horizontal vessel. Rounded ends, weld seams, band clamps and saddle supports.
T=(-3.3,2.36,-2.25);R=1.13;L=5.45;cx,cy,cz=T
cyl((cx-L/2,cy,cz),(cx+L/2,cy,cz),R,steel,"VESSEL",vertices=64)
for side in [-1,1]:
 x=cx+side*L/2;sphere((x,cy,cz),(.51,R,R),steel,"VESSEL",64)
 torus((x,cy,cz),R-.004,.025,(1,0,0),bright,"VESSEL")
 for x2 in [cx+side*1.6]:torus((x2,cy,cz),R+.004,.012,(1,0,0),bright,"VESSEL")
for x in [-5.1,-1.5]:
 box((x,.13,cz),(.78,.26,2.5),base,"VESSEL",.045)
 box((x,.46,cz),(.6,.38,1.86),darksteel,"VESSEL",.024)
 box((x,.69,cz),(.28,.12,1.94),steel,"VESSEL")
 for dz in [-.8,.8]:
  anchor((x-.25,.29,cz+dz),.036,"VESSEL");anchor((x+.25,.29,cz+dz),.036,"VESSEL")
 # curved saddle support forged from a toroidal arc represented by a split band
 torus((x,cy,cz),R+.018,.035,(1,0,0),darksteel,"VESSEL")
# Side inspection neck & bolted cover, nozzle at top, foot piping.
cyl((-3.65,2.32,-1.13),(-3.65,2.32,-.87),.31,steel,"VESSEL")
flange((-3.65,2.32,-.86),(0,0,1),.365,"VESSEL",12)
cyl((-3.65,2.32,-.83),(-3.65,2.32,-.78),.32,bright,"VESSEL")
box((-3.65,2.32,-.748),(.31,.09,.028),darksteel,"VESSEL")
pipe((-2.3,3.43,cz),(-2.3,4.15,cz),.18,"PIPE");flange((-2.3,3.68,cz),(0,1,0),.29,"PIPE")
tube([(-2.3,4.05,cz),(-2.3,4.6,cz),(-1.8,4.85,cz),(5.3,4.85,cz)],.16,steel,"PIPE")
# Upper walkway behind vessel; open and accessible in visual only.
for x in [-6.25,-.4]:
 for z in [-4.1,-3.1]:box((x,1.8,z),(.14,3.55,.14),darksteel,"PLATFORM")
box((-3.35,3.62,-3.64),(6.15,.16,1.15),darksteel,"PLATFORM")
for k in range(41):box((-6.3+k*.146,3.718,-3.64),(.075,.018,1.15),steel,"PLATFORM",.001)
for x in [-6.35,-4.8,-3.3,-1.8,-.38]:
 for z in [-4.23]:pipe((x,3.65,z),(x,4.66,z),.035,"PLATFORM",yellow)
for y in [4.12,4.66]:pipe((-6.35,y,-4.23),(-.38,y,-4.23),.035,"PLATFORM",yellow)
for x in [-6.35,-.38]:pipe((x,4.66,-4.23),(x,4.66,-3.09),.035,"PLATFORM",yellow)
# Original compact pump skid: base & cast volute / finned motor.
px,py,pz=-3.05,.85,3.0
box((-3.05,.15,3.0),(4.25,.3,1.75),base,"PUMP",.045)
box((-3.05,.34,3.0),(3.95,.11,1.42),darksteel,"PUMP",.022)
for x in [-4.8,-1.4]:
 for z in [2.45,3.53]:anchor((x,.43,z),.028,"PUMP")
# Motor with multiple cooling fins and front/rear endbells.
motor=(-4.12,py,pz)
cyl((-4.9,py,pz),(-3.47,py,pz),.38,blue,"PUMP",vertices=48)
for i in range(24):
 a=2*pi*i/24;yy=py+cos(a)*.395;zz=pz+sin(a)*.395
 end=box((-4.18,yy,zz),(1.18,.11,.055),blue,"PUMP",.007)
 end.rotation_euler.x=-a
sphere((-4.9,py,pz),(.16,.40,.40),blue,"PUMP")
cyl((-3.48,py,pz),(-3.31,py,pz),.35,bright,"PUMP")
torus((-4.99,py,pz),.34,.038,(1,0,0),blue,"PUMP")
# Stand supporting motor, terminal box and mounting feet.
for x in [-4.68,-3.71]:
 for z in [2.74,3.26]:box((x,.51,z),(.36,.18,.27),blue,"PUMP")
box((-4.18,1.27,3.03),(.67,.20,.40),blue,"PUMP")
box((-4.18,1.40,3.03),(.74,.075,.46),blue,"PUMP")
for x in [-4.49,-3.87]:
 for z in [2.86,3.20]:anchor((x,1.445,z),.02,"PUMP")
# Shaft and mesh guard, with separate actual rotating coupling indicator.
pipe((-3.34,py,pz),(-2.98,py,pz),.115,"PUMP",bright)
cyl((-3.30,py,pz),(-3.06,py,pz),.20,yellow,"ROTOR",vertices=36)
for a in range(8):
 t=2*pi*a/8;cyl((-3.31,py+cos(t)*.175,pz+sin(t)*.175),(-3.05,py+cos(t)*.175,pz+sin(t)*.175),.024,black,"ROTOR",vertices=12)
for x in [-3.40,-2.98]:torus((x,py,pz),.25,.018,(1,0,0),darksteel,"PUMP")
for k in range(11):
 t=2*pi*k/11;pipe((-3.4,py+.25*cos(t),pz+.25*sin(t)),(-2.98,py+.25*cos(t),pz+.25*sin(t)),.010,"PUMP",steel)
# Rounded pump volute, central suction flange and discharge easy to identify.
sphere((-2.75,.94,3.0),(.38,.53,.54),teal,"PUMP",48)
cyl((-3.07,.94,3.0),(-2.15,.94,3.0),.30,teal,"PUMP")
flange((-2.14,.94,3.0),(1,0,0),.37,"PUMP",8)
pipe((-2.05,.94,3.0),(-.90,.94,3.0),.19,"PIPE",teal)
tube([(-.9,.94,3.0),(-.49,.94,3.0),(-.28,1.31,3.0),(-.28,1.8,3.0)],.19,steel,"PIPE")
# discharge neck and smooth fictional recirculation pipe to rear.
pipe((-2.75,1.18,3.0),(-2.75,1.84,3.0),.18,"PIPE",teal);flange((-2.75,1.66,3.0),(0,1,0),.29,"PIPE")
tube([(-2.75,1.84,3.0),(-2.75,2.08,2.89),(-2.75,2.22,2.52),(-2.75,2.22,.45),(-2.30,2.22,-.15),(-.99,2.22,-.15)],.165,steel,"PIPE")
for z in [.5,1.8]:torus((-2.75,2.22,z),.168,.013,(0,0,1),bright,"PIPE")
# Control valve with opposed flange joints, cast globe body, stem bonnet, actuator and I/P housing.
vx,vy,vz=-.28,1.80,3.0
sphere((vx,vy,vz),(.30,.32,.26),teal,"VALVE")
for y in [1.38,2.12]:flange((vx,y,vz),(0,1,0),.28,"VALVE",8)
pipe((vx,2.1,vz),(vx,2.67,vz),.18,"PIPE")
tube([(vx,2.67,vz),(vx,2.86,2.9),(vx,2.86,2.48),(vx,2.86,-.25),(vx,2.65,-.65),(vx,2.2,-.84)],.19,steel,"PIPE")
cyl((vx,vy,vz+.17),(vx,vy,vz+.49),.15,bright,"VALVE")
for x in [vx-.15,vx+.15]:pipe((x,vy,vz+.43),(x,vy,vz+.88),.035,"VALVE",bright)
pipe((vx,vy,vz+.42),(vx,vy,vz+.83),.04,"VALVE",bright)
sphere((vx,vy,vz+.91),(.35,.35,.13),teal,"VALVE")
cyl((vx,vy,vz+.87),(vx,vy,vz+.96),.36,teal,"VALVE")
torus((vx,vy,vz+.955),.35,.018,(0,0,1),bright,"VALVE")
for i in range(10):
 a=2*pi*i/10;xx=vx+cos(a)*.32;yy=vy+sin(a)*.32
 cyl((xx,yy,vz+.94),(xx,yy,vz+.99),.024,bright,"VALVE",vertices=6)
box((vx+.37,vy+.18,vz+.50),(.23,.31,.22),darksteel,"VALVE",.03)
for y in [vy+.12,vy+.24]:cyl((vx+.49,y,vz+.50),(vx+.55,y,vz+.50),.056,bright,"VALVE")
# Realistic original DP level transmitter, stand, manifold and small bore tube dressing.
tx,ty,tz=2.0,1.61,3.10
box((tx,.13,tz-.08),(.43,.12,.53),base,"LT")
box((tx,.24,tz-.08),(.27,.08,.30),darksteel,"LT")
for x in [tx-.082,tx+.082]:
 for z in [tz-.18,tz+.02]:anchor((x,.27,z),.018,"LT")
pipe((tx,.29,tz-.13),(tx,1.51,tz-.13),.046,"LT",bright)
box((tx,1.33,tz-.08),(.28,.16,.13),darksteel,"LT")
# horizontal cast housing front (+Z) and terminal cap in rear.
cyl((tx,ty,tz-.15),(tx,ty,tz+.16),.185,blue,"LT",vertices=64,be=.024)
sphere((tx,ty,tz-.135),(.185,.185,.092),blue,"LT",48)
cyl((tx,ty,tz+.10),(tx,ty,tz+.205),.195,blue,"LT",vertices=64,be=.017)
torus((tx,ty,tz+.185),.186,.016,(0,0,1),bright,"LT")
cyl((tx,ty,tz+.194),(tx,ty,tz+.212),.168,black,"LT",vertices=64)
cyl((tx,ty,tz+.206),(tx,ty,tz+.219),.151,glass,"LT",vertices=64)
# front bezel fasteners and side cable gland.
for i in range(8):
 a=2*pi*i/8;x=tx+cos(a)*.172;y=ty+sin(a)*.172
 cyl((x,y,tz+.205),(x,y,tz+.225),.010,bright,"LT",vertices=12,be=.002)
for x,r in [(tx+.174,.062),(tx+.224,.072),(tx+.278,.044)]:
 cyl((x,ty,tz-.015),(x+.053,ty,tz-.015),r,bright if x<tx+.26 else black,"LT",vertices=6 if x<tx+.26 else 24,be=.006)
# process sensor lower block and bolted manifolds.
cyl((tx,ty-.16,tz),(tx,ty-.27,tz),.067,bright,"LT")
box((tx,ty-.36,tz),(.29,.17,.20),steel,"LT",.022)
box((tx,ty-.49,tz),(.36,.12,.19),bright,"LT",.019)
for x in [tx-.135,tx+.135]:
 for z in [tz-.07,tz+.07]:cyl((x,ty-.42,z),(x,ty-.32,z),.021,darksteel,"LT",vertices=6,be=.005)
for x in [tx-.14,tx+.14]:
 cyl((x,ty-.49,tz+.09),(x,ty-.49,tz+.17),.035,bright,"LT",vertices=6)
 cyl((x,ty-.49,tz+.16),(x,ty-.49,tz+.21),.022,darksteel,"LT",vertices=24)
 for xx in [x-.035,x+.035]:pipe((xx,ty-.49,tz+.18),(xx,ty-.49,tz+.22),.006,"LT",bright)
# Display area on LCD draws in browser (not fixed digits).
box((tx,ty+.005,tz+.224),(.224,.096,.01),darksteel,"LT",.005)
# Dedicated junction enclosure, fixed box, hinges and removable/animated cover pivot.
jx,jy,jz=4.7,1.44,2.68
box((jx,.13,jz-.15),(.56,.14,.56),base,"JB")
box((jx,.75,jz-.15),(.09,1.15,.09),darksteel,"JB")
box((jx,jy,jz),(.68,.78,.27),grey,"JB",.036)
box((jx,jy,jz+.145),(.59,.69,.025),black,"JB",.012)
box((jx,jy,jz+.168),(.54,.64,.024),grey,"JB",.012)
for i in range(10):
 yy=jy-.26+i*.052
 box((jx,yy,jz+.195),(.27,.041,.055),grey,"JB",.003)
 for xx in [jx-.085,jx+.085]:cyl((xx,yy,jz+.21),(xx,yy,jz+.245),.014,bright,"JB",vertices=12,be=.001)
box((jx,jy,jz+.26),(.69,.79,.052),grey,"DOOR",.026)
for yy in [jy-.26,jy+.26]:box((jx-.356,yy,jz+.245),(.06,.14,.08),steel,"JB")
box((jx+.285,jy,jz+.30),(.050,.14,.035),black,"DOOR")
# Generic visible cable dressing (not a real field wiring diagram).
tube([(tx+.32,ty,tz-.015),(tx+.54,1.49,tz-.015),(tx+.61,.75,tz-.06),(tx+.7,.52,tz-.13),(4.27,.49,2.68),(4.52,.78,2.68),(4.52,1.02,2.68)],.017,black,"CABLE")
for x in [tx-.115,tx+.115]:
 tube([(x,ty-.55,tz+.075),(x,.99,tz+.07),(x-.10,.77,tz-.04),(x-.32,.71,tz-.29),(x-.48,.75,tz-.55)],.012,bright,"LT")
for x in [jx-.18,jx+.18]:
 cyl((x,1.00,jz),(x,1.08,jz),.042,bright,"JB",vertices=6)
# Pipe support / control station.
for x,z in [(-.28,2.1),(-2.75,1.0),(2.8,-.7)]:
 box((x,.10,z),(.43,.18,.43),base,"YARD");box((x,.75,z),(.10,1.3,.10),darksteel,"YARD")
 box((x,1.43,z),(.40,.12,.20),darksteel,"YARD")
# Local station on post (fictional switch only).
box((5.7,.12,4.0),(.34,.1,.34),base,"LCS");box((5.7,.78,4.0),(.075,1.33,.075),steel,"LCS")
box((5.7,1.36,4.0),(.31,.40,.15),grey,"LCS",.03)
for y,m in [(1.43,green),(1.30,red)]:
 cyl((5.7,y,4.078),(5.7,y,4.119),.044,black,"LCS")
 cyl((5.7,y,4.105),(5.7,y,4.142),.031,m,"LCS")
# Industrial context out of training area, visible through perspective, no navigable geometry.
for x,z,w,h,d in [(-11,-9,8,5.2,4.5),(9,-8.8,8.4,6.4,4.8)]:
 box((x,h/2-.14,z),(w,h,d),grey,"BACKGROUND",.04)
 for i in range(int(w/.25)+1):
  xx=x-w/2+i*.25;box((xx,h/2,z+d/2+.018),(.045,h,.065),steel,"BACKGROUND",.005)
 box((x,h,z),(w+.5,.16,d+.48),darksteel,"BACKGROUND",.02)
 for xx in [x-w/2+.7,x+w/2-.7]:
  box((xx,1.3,z+d/2+.045),(.8,2.58,.07),darksteel,"BACKGROUND",.02)
for x,z,h,r in [(-10,-15,10,1.25),(-4,-15.5,14,1.05),(1.6,-17,11.5,1.32),(7,-17,15,.92),(13,-15,10.8,1.2)]:
 cyl((x,0,z),(x,h,z),r,steel,"BACKGROUND",vertices=40)
 sphere((x,h,z),(r,.38,r),steel,"BACKGROUND",40)
 for y in [h*.38,h*.72]:torus((x,y,z),r+.13,.06,(0,1,0),bright,"BACKGROUND")
 for y in [h*.72]:
  cyl((x,y-.06,z),(x,y+.06,z),r+.47,steel,"BACKGROUND",vertices=40)
  torus((x,y+.75,z),r+.42,.028,(0,1,0),yellow,"BACKGROUND")
  for k in range(10):a=k*2*pi/10;pipe((x+(r+.42)*cos(a),y,z+(r+.42)*sin(a)),(x+(r+.42)*cos(a),y+.78,z+(r+.42)*sin(a)),.018,"BACKGROUND",yellow)
# Original background pipe rack with parallel piping, profiles and bracing.
for x in range(-18,19,6):
 for z in [-10.0,-12.5]:
  box((x,2.4,z),(.23,4.8,.23),darksteel,"BACKGROUND",.008)
 box((x,4.55,-11.25),(.25,.31,3.0),darksteel,"BACKGROUND",.005)
for z in [-10.25,-11.0,-11.75,-12.45]:pipe((-19,4.72,z),(19,4.72,z),.14,"BACKGROUND")
# Join geometry by fictional component and material, retaining dynamic door/coupling pivots.
groups={}
for (cat,mn),os in objects.items():
 bpy.ops.object.select_all(action='DESELECT')
 for o in os:o.select_set(True)
 bpy.context.view_layer.objects.active=os[0]
 if len(os)>1:bpy.ops.object.join()
 o=bpy.context.object;o.name=cat+"__"+mn.replace(" ","_")
 bpy.ops.object.transform_apply(location=False,rotation=True,scale=True)
 groups.setdefault(cat,[]).append(o)
for cat,os in groups.items():
 root=bpy.data.objects.new(cat,None);bpy.context.collection.objects.link(root)
 if cat=="DOOR":root.location=v((jx-.345,jy,jz+.26))
 elif cat=="ROTOR":root.location=v((-3.18,py,pz))
 bpy.context.view_layer.update()
 for o in os:
  mx=o.matrix_world.copy();o.parent=root;o.matrix_world=mx
out=sys.argv[sys.argv.index('--')+1] if '--' in sys.argv else '/tmp/field.glb'
bpy.ops.export_scene.gltf(filepath=out,export_format='GLB',export_apply=True,export_yup=True,export_materials='EXPORT',export_animations=False)
print('SA ORIGINAL FIELD PREVIEW',len(groups),'component groups',len(bpy.data.objects),'objects',out)
