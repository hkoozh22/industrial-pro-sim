"""Original fictional boiler visual sample for SA Engineering. Dimensions are illustrative geometry only; no real plant operating instructions or certified engineering design."""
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
for x in [fx-1.75,fx+1.60]:
 for y in [1.45,3.75]:
  box((x,y,fz+2.72),(.82,.88,.12),darksteel,"FURNACE",.035)
  box((x,y,fz+2.795),(.72,.78,.055),steel,"FURNACE",.02)
  for dx in [-.29,.29]:
   for dy in [-.32,.32]:cyl((x+dx,y+dy,fz+2.82),(x+dx,y+dy,fz+2.85),.022,bright,"FURNACE",vertices=6)
# Original visual burner casing and inspection port, no real combustion configuration.
bx,by,bz=fx,2.28,.60
cyl((bx,by,bz),(bx,by,bz+.42),.91,darksteel,"BURNER",vertices=64)
flange((bx,by,bz+.44),(0,0,1),1.02,"BURNER",12)
cyl((bx,by,bz+.43),(bx,by,bz+.87),.66,blue,"BURNER",vertices=56)
cyl((bx,by,bz+.86),(bx,by,bz+1.0),.46,steel,"BURNER",vertices=48)
cyl((bx,by,bz+.99),(bx,by,bz+1.03),.22,black,"BURNER")
box((bx+.74,by+.35,bz+.63),(.28,.36,.20),grey,"BURNER")
# Forced-draft fan on plinth, large volute and finned motor, guarded rotor.
fanx,fany,fanz=-10.3,1.35,2.55
box((fanx,.17,fanz),(4.8,.32,2.7),base,"FD_FAN",.05)
box((fanx,.38,fanz),(4.52,.11,2.47),darksteel,"FD_FAN")
sphere((fanx+.8,fany+.22,fanz),(.54,1.12,1.12),blue,"FD_FAN",48)
cyl((fanx+.71,fany+.22,fanz),(fanx+1.43,fany+.22,fanz),.70,blue,"FD_FAN")
flange((fanx+1.44,fany+.22,fanz),(1,0,0),.79,"FD_FAN",12)
# Inlet grille and visible virtual rotor blades.
torus((fanx+1.52,fany+.22,fanz),.59,.032,(1,0,0),steel,"FD_FAN")
for i in range(9):
 a=2*pi*i/9;pipe((fanx+1.53,fany+.22,fanz),(fanx+1.53,fany+.22+cos(a)*.58,fanz+sin(a)*.58),.019,"FD_FAN",steel)
# motor to the side
cyl((fanx-1.67,fany,fanz),(fanx-.15,fany,fanz),.53,teal,"FAN_MOTOR")
for i in range(28):
 a=2*pi*i/28;obj=box((fanx-.92,fany+cos(a)*.56,fanz+sin(a)*.56),(1.26,.10,.055),teal,"FAN_MOTOR",.008);obj.rotation_euler.x=-a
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
tube([(-3,8.68,-2.35),(-2.7,9.18,-2.35),(-1.85,9.22,-2.35),(5.65,9.22,-2.35),(6.38,8.65,-2.35),(6.38,3.05,-2.35)],.20,steel,"STEAM_LINE")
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
# Steam turbine and driven generator on own concrete skid.
tx,ty,tz=6.65,1.18,-1.65
box((tx+1.65,.25,tz),(7.5,.47,3.2),base,"TURBINE",.06)
box((tx+1.65,.51,tz),(7.0,.14,2.82),darksteel,"TURBINE")
sphere((tx,ty,tz),(1.44,.88,.88),teal,"TURBINE",56)
cyl((tx-1.23,ty,tz),(tx+1.23,ty,tz),.78,teal,"TURBINE",vertices=56)
for x in [tx-1.15,tx+1.15]:torus((x,ty,tz),.78,.042,(1,0,0),bright,"TURBINE")
box((tx,ty,tz),(2.65,.11,1.88),darksteel,"TURBINE",.025)
for i in range(9):
 for dz in [-.83,.83]:anchor((tx-1.12+i*.28,ty+.07,tz+dz),.027,"TURBINE")
pipe((tx,2.0,tz),(tx,3.0,tz),.33,"TURBINE")
flange((tx,2.31,tz),(0,1,0),.45,"TURBINE",12)
tube([(6.38,3.05,-2.35),(6.38,2.85,-2.35),(6.46,2.73,-1.84),(6.65,2.73,-1.65),(6.65,2.79,-1.65)],.20,steel,"STEAM_LINE")
# Drive housing, coupling guard, generator fins.
gx=10.0
cyl((tx+1.24,ty,tz),(tx+1.60,ty,tz),.25,bright,"TURBINE")
for xx in [tx+1.28,tx+1.78]:torus((xx,ty,tz),.43,.045,(1,0,0),yellow,"TURBINE")
for i in range(12):
 a=2*pi*i/12;pipe((tx+1.28,ty+.43*cos(a),tz+.43*sin(a)),(tx+1.78,ty+.43*cos(a),tz+.43*sin(a)),.015,"TURBINE",steel)
cyl((gx-.82,ty,tz),(gx+1.15,ty,tz),.69,blue,"GENERATOR",vertices=48)
for i in range(32):
 a=2*pi*i/32;o=box((gx+.12,ty+.72*cos(a),tz+.72*sin(a)),(1.74,.11,.056),blue,"GENERATOR",.008);o.rotation_euler.x=-a
sphere((gx+1.15,ty,tz),(.22,.72,.72),blue,"GENERATOR")
box((gx+.22,2.0,tz),(.76,.27,.49),blue,"GENERATOR")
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
 a=2*pi*i/24;o=box((px-.90,.83+.405*cos(a),pz+.405*sin(a)),(1.05,.085,.045),blue,"FEED_PUMP",.007);o.rotation_euler.x=-a
sphere((px+.51,.9,pz),(.43,.58,.55),teal,"FEED_PUMP")
pipe((px-.28,.83,pz),(px+.18,.83,pz),.12,"FEED_PUMP",bright)
flange((px+.92,.9,pz),(1,0,0),.36,"FEED_PUMP")
tube([(px+.9,.9,pz),(px+1.53,.9,pz),(px+1.80,1.4,pz),(px+1.8,1.6,3.80),(px+1.6,1.85,2.2),(-.8,1.85,2.2)],.16,teal,"FEED_LINE")
# Local transmitter station and cabinet, visual-only fittings.
ix,iy,iz=-1.7,1.67,2.63
box((ix,.12,iz),(.50,.14,.50),base,"LT")
pipe((ix,.24,iz),(ix,1.36,iz),.05,"LT",steel)
cyl((ix,iy,iz-.16),(ix,iy,iz+.17),.20,blue,"LT",vertices=64)
torus((ix,iy,iz+.17),.195,.018,(0,0,1),bright,"LT")
cyl((ix,iy,iz+.165),(ix,iy,iz+.188),.168,black,"LT",vertices=64)
box((ix,iy-.32,iz),(.31,.19,.23),steel,"LT",.025)
box((ix,iy-.48,iz),(.35,.13,.23),bright,"LT")
for xx in [ix-.13,ix+.13]:cyl((xx,iy-.48,iz+.08),(xx,iy-.48,iz+.16),.028,bright,"LT",vertices=6)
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
box((shx+.64,shy,shz),(.08,1.42,2.15),darksteel,"SUPERHEATER",.015)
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
 a=2*pi*i/20;o=box((ix2+.74,.93+.40*cos(a),iz2+.40*sin(a)),(.86,.075,.042),blue,"ID_FAN",.006);o.rotation_euler.x=-a
box((ix2-.48,1.94,iz2),(.82,.77,.83),steel,"ID_FAN")
box((ix2-.48,2.52,iz2-1.0),(.84,.72,2.2),steel,"ID_FAN",.04)
# Generic fictional fuel-service visual skid, not a real fuel train or sequence.
box((-2.15,.13,1.85),(2.46,.25,.52),base,"FUEL_VISUAL")
pipe((-3.25,.70,1.85),(-.98,.70,1.85),.061,"FUEL_VISUAL",yellow)
for xx in [-2.87,-2.25,-1.62]:
 for yy in [.70]:
  cyl((xx-.11,yy,1.85),(xx+.11,yy,1.85),.095,steel,"FUEL_VISUAL")
  flange((xx-.12,yy,1.85),(1,0,0),.12,"FUEL_VISUAL",6)
  flange((xx+.12,yy,1.85),(1,0,0),.12,"FUEL_VISUAL",6)
  box((xx,.86,1.85),(.19,.18,.17),darksteel,"FUEL_VISUAL")
for xx in [-3.1,-1.12]:pipe((xx,.24,1.85),(xx,.67,1.85),.028,"FUEL_VISUAL",steel)
# Connect visual steam-cycle condensate and feedwater sections so major equipment is not floating.
tube([(7.22,.91,-1.05),(7.22,.97,-.7),(7.22,1.12,.25),(6.8,1.1,1.0),(6.25,1.10,2.1),(6.35,1.10,2.55)],.24,steel,"CONDENSATE_LINE",3)
tube([(-.8,1.85,2.2),(-.45,1.85,1.62),(0.55,1.85,.68),(1.05,1.85,-1.69),(1.05,1.85,-1.92)],.16,teal,"FEED_LINE",3)
tube([(-5.1,2.66,1.62),(-4.95,2.35,1.65),(-4.7,2.28,1.6),(-4.45,2.28,1.6)],.33,steel,"AIR_DUCT",3)
# Additional generic field instrumentation, local display bodies and pipe positions.
for cat,x,y,z in [('PT_STEAM',-2.0,7.92,-1.47),('FT_AIR',-7.65,4.43,3.14),('BE_FLAME',-3.10,2.75,1.04)]:
 pipe((x,y-.24,z),(x,y-.08,z),.032,cat,bright)
 cyl((x,y,z-.07),(x,y,z+.075),.125,blue,cat,vertices=40)
 torus((x,y,z+.075),.119,.010,(0,0,1),bright,cat)
 cyl((x,y,z+.075),(x,y,z+.092),.098,black,cat,vertices=40)

# Join objects by component/material for efficient WebGL and original authoring metadata.
groups={}
for (cat,mn),os in objects.items():
 bpy.ops.object.select_all(action='DESELECT')
 for o in os:o.select_set(True)
 bpy.context.view_layer.objects.active=os[0]
 if len(os)>1:bpy.ops.object.join()
 o=bpy.context.object;o.name=cat+'__'+mn.replace(' ','_');bpy.ops.object.transform_apply(location=False,rotation=True,scale=True);groups.setdefault(cat,[]).append(o)
for cat,os in groups.items():
 root=bpy.data.objects.new(cat,None);bpy.context.collection.objects.link(root)
 if cat=="DOOR":root.location=v((jx-.345,jy,jz+.258))
 bpy.context.view_layer.update()
 for o in os:
  mx=o.matrix_world.copy();o.parent=root;o.matrix_world=mx
out=sys.argv[sys.argv.index('--')+1] if '--' in sys.argv else '/tmp/boiler-preview.glb'
bpy.ops.export_scene.gltf(filepath=out,export_format='GLB',export_apply=True,export_yup=True,export_materials='EXPORT',export_animations=False)
print('SA ORIGINAL BOILER SAMPLE',len(groups),'component groups',len(bpy.data.objects),'objects',out)

