"""SA Engineering original Open Steam Plant 01 — Blender 4.3 asset generator.
Metre-scale fictional training environment; not as-built CAD, not a plant design.
No imported competitor models, textures, maps or source. Open-air process yard without a roof. All meshes authored below.
Run: blender -b -t 2 --python generate_boiler_hall.py -- output.glb
"""
import bpy, math, sys, os
from mathutils import Vector, Quaternion
from math import pi, sin, cos
bpy.ops.object.select_all(action='SELECT')
bpy.ops.object.delete(use_global=False)
for mat in list(bpy.data.materials):
    bpy.data.materials.remove(mat)

# World coords: x east, y up, z south. Blender is z-up.
def v(p): return Vector((p[0],-p[2],p[1]))
def world(p): return Vector(p)
def material(name,color,metal=0.,rough=.5):
    mat=bpy.data.materials.new(name);mat.use_nodes=True
    bs=mat.node_tree.nodes.get('Principled BSDF')
    bs.inputs['Base Color'].default_value=(*color,1);bs.inputs['Metallic'].default_value=metal;bs.inputs['Roughness'].default_value=rough
    mat.diffuse_color=(*color,1);return mat
M={}
for n,col,met,rough in [
    ('CONCRETE_FLOOR',(.31,.32,.30),.03,.88),('CONCRETE_BASE',(.38,.39,.36),.04,.80),
    ('STEEL_STRUCTURE',(.17,.20,.21),.65,.43),('GALVANIZED',(.52,.57,.59),.82,.32),
    ('STAINLESS',(.70,.73,.73),.88,.27),('PIPE_INSULATION',(.47,.50,.51),.65,.38),
    ('DARK_IRON',(.16,.18,.19),.48,.51),('PAINT_BLUE',(.075,.18,.28),.15,.44),
    ('PAINT_GREEN',(.065,.24,.21),.20,.42),('SAFETY_YELLOW',(.82,.58,.085),.12,.53),
    ('STRIPE_BLACK',(.055,.06,.055),.05,.75),('WALL_PANEL',(.58,.62,.63),.18,.58),
    ('GLAZING',(.60,.78,.84),.15,.25),('WALL_DARK',(.29,.34,.35),.35,.57),
    ('FURNACE_CLADDING',(.43,.48,.49),.38,.54),('BURNER_BODY',(.24,.25,.25),.56,.44),
    ('FUEL_MARK',(.68,.44,.10),.22,.46),('WATER_MARK',(.10,.42,.54),.20,.43),
    ('CABINET',(.66,.71,.74),.23,.48),('DISPLAY',(.028,.075,.085),.13,.31),
    ('BUTTON_GREEN',(.07,.54,.23),.05,.40),('BUTTON_RED',(.66,.09,.075),.05,.40),
    ('CABLE',(.055,.07,.085),.15,.68),('RUBBER',(.08,.09,.085),.04,.72),
    ('ROOF_PANEL',(.45,.50,.50),.22,.62),('PAINT_WHITE',(.77,.80,.79),.05,.51),('TRANSMITTER_BLUE',(.043,.20,.33),.20,.37),('INSTRUMENT_GLASS',(.075,.14,.17),.28,.22),('INSTRUMENT_FACE',(.79,.84,.81),.03,.48),('CAST_IRON',(.14,.19,.21),.44,.64),('GASKET',(.085,.10,.11),.05,.75),('PAINT_ORANGE',(.73,.26,.055),.15,.45)
]:
    M[n]=material(n,col,met,rough)

meshes={}
# Reusable linked unit meshes, preserving all individual transforms in glTF.
def template(kind,mat):
    key=(kind,mat)
    if key in meshes:return meshes[key]
    if kind=='box':
        bpy.ops.mesh.primitive_cube_add(size=1)
    elif kind=='bevel':
        bpy.ops.mesh.primitive_cube_add(size=1)
        o=bpy.context.object;mod=o.modifiers.new('small edge radii','BEVEL');mod.width=.055;mod.segments=3
        bpy.ops.object.modifier_apply(modifier=mod.name)
        mod=o.modifiers.new('weighted normals','WEIGHTED_NORMAL')
        bpy.ops.object.modifier_apply(modifier=mod.name)
    elif kind=='cylinder':
        bpy.ops.mesh.primitive_cylinder_add(vertices=32,radius=1,depth=1)
        for p in bpy.context.object.data.polygons:p.use_smooth=len(p.vertices)==4
    elif kind=='cylinder12':
        bpy.ops.mesh.primitive_cylinder_add(vertices=12,radius=1,depth=1)
        for p in bpy.context.object.data.polygons:p.use_smooth=len(p.vertices)==4
    elif kind=='sphere':
        bpy.ops.mesh.primitive_uv_sphere_add(segments=24,ring_count=12,radius=1)
        for p in bpy.context.object.data.polygons:p.use_smooth=True
    else: raise RuntimeError(kind)
    o=bpy.context.object;data=o.data;data.name=f'{kind}_{mat}';data.materials.append(M[mat]);bpy.data.objects.remove(o,do_unlink=True);meshes[key]=data;return data

def obj(name,kind,mat,p,scale,rot=None):
    o=bpy.data.objects.new(name,template(kind,mat));bpy.context.collection.objects.link(o)
    o.location=v(p);o.scale=scale
    if rot is not None:o.rotation_mode='QUATERNION';o.rotation_quaternion=rot
    return o

def box(name,p,dim,mat='STEEL_STRUCTURE',rounded=False):
    return obj(name,'bevel' if rounded else 'box',mat,p,(dim[0],dim[2],dim[1]))
def cylinder(name,a,b,r,mat='STAINLESS',low=False):
    aa,bb=v(a),v(b);d=bb-aa
    if d.length<1e-5:return None
    rot=Vector((0,0,1)).rotation_difference(d.normalized())
    o=obj(name,'cylinder12' if low else 'cylinder',mat,((a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2),(r,r,d.length),rot)
    return o
def tapered_shell(name,x0,x1,y,z,r0,r1,mat='STAINLESS'):
    # Original smooth cast transition physically joins adjacent casing stages.
    rings=32; verts=[]
    for x,r in [(x0,r0),(x1,r1)]:
        for k in range(rings):
            a=2*pi*k/rings;verts.append(tuple(v((x,y+r*cos(a),z+r*sin(a)))))
    faces=[]
    for k in range(rings):
        j=(k+1)%rings;faces.append((k,j,rings+j,rings+k))
    faces.extend([tuple(reversed(range(rings))),tuple(range(rings,2*rings))])
    data=bpy.data.meshes.new(name+'_mesh');data.from_pydata(verts,[],faces);data.update();data.materials.append(M[mat])
    for p in data.polygons:p.use_smooth=len(p.vertices)==4
    o=bpy.data.objects.new(name,data);bpy.context.collection.objects.link(o);return o
def sphere(name,p,scales,mat):
    return obj(name,'sphere',mat,p,(scales[0],scales[2],scales[1]))
def beam(name,a,b,width,depth,mat='STEEL_STRUCTURE'):
    aa,bb=v(a),v(b);d=bb-aa
    if d.length<1e-5:return
    return obj(name,'box',mat,((a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2),(width,depth,d.length),Vector((0,0,1)).rotation_difference(d.normalized()))
def pipe(name,points,r,mat='PIPE_INSULATION'):
    for i in range(1,len(points)):
        cylinder(f'{name}_pipe_{i}',points[i-1],points[i],r,mat)
    for i,p in enumerate(points[1:-1]):
        sphere(f'{name}_elbow_{i}',p,(r,r,r),mat)
def flange(name,p,axis,r,mat='GALVANIZED',bolts=8):
    p=world(p);d=world(axis).normalized()
    u=d.cross(Vector((0,1,0)) if abs(d.y)<.9 else Vector((1,0,0))).normalized();w=d.cross(u)
    cylinder(name,tuple(p-d*.05),tuple(p+d*.05),r,mat)
    for i in range(bolts):
        th=2*pi*i/bolts; q=p+(u*cos(th)+w*sin(th))*r*.82
        cylinder(name+'_bolt',tuple(q-d*.08),tuple(q+d*.08),r*.075,'DARK_IRON',True)
def ring_bolts(name,p,axis,r,count=8,bolt_r=.025,depth=.035):
    p=world(p);d=world(axis).normalized()
    u=d.cross(Vector((0,1,0)) if abs(d.y)<.9 else Vector((1,0,0))).normalized();w=d.cross(u)
    for i in range(count):
        th=2*pi*i/count;q=p+(u*cos(th)+w*sin(th))*r
        cylinder(name,tuple(q-d*depth),tuple(q+d*depth),bolt_r,'DARK_IRON',True)
def motor(name,x,y,z,length=.95,r=.36,mat='PAINT_BLUE'):
    cylinder(name+'_frame',(x-length/2,y,z),(x+length/2,y,z),r,mat)
    # Longitudinal cooling fins rather than stacked decorative rings.
    for k in range(14):
        th=2*pi*k/14; yy=y+cos(th)*r;zz=z+sin(th)*r
        beam(name+'_longitudinal_fin',(x-length*.39,yy,zz),(x+length*.39,yy,zz),r*.12,r*.12,mat)
    for p in [x-length*.43,x+length*.43]:
        cylinder(name+'_endshield',(p-.035,y,z),(p+.035,y,z),r*1.07,mat)
        ring_bolts(name+'_endshield_bolt',(p,y,z),(1,0,0),r*.87,8,r*.075)
    cylinder(name+'_fan_shroud',(x-length*.62,y,z),(x-length*.43,y,z),r*1.04,'DARK_IRON')
    cylinder(name+'_fan_mesh',(x-length*.64,y,z),(x-length*.62,y,z),r*.83,'GALVANIZED')
    for k in range(8):
        a=2*pi*k/8;beam(name+'_fan_guard_spoke',(x-length*.65,y,z),(x-length*.65,y+r*.77*cos(a),z+r*.77*sin(a)),.025,.025,'DARK_IRON')
    cylinder(name+'_shaft',(x+length/2,y,z),(x+length/2+.25,y,z),r*.24,'STAINLESS')
    for q in [-r*.60,r*.60]:
        box(name+'_foot',(x,y-r*.97,z+q),(length*.72,.08,r*.44),mat,True)
        for j in [-.30,.30]:cylinder(name+'_foot_bolt',(x+length*j,y-r*.92,z+q),(x+length*j,y-r*.84,z+q),r*.085,'DARK_IRON',True)
    box(name+'_junction',(x,y+r*.98,z),(.40,.22,.32),mat,True)
    box(name+'_junction_lid',(x,y+r*1.26,z),(.43,.045,.35),'DARK_IRON',True)
    cylinder(name+'_cable_gland',(x-.22,y+r*1.04,z),(x-.30,y+r*1.04,z),r*.11,'GALVANIZED',True)
def horizontal_vessel(name,x,y,z,length,r,mat='STAINLESS'):
    a=(x-length/2,y,z);b=(x+length/2,y,z);cylinder(name+'_shell',a,b,r,mat)
    for p in [a,b]:
        sphere(name+'_dished_head',p,(r*.43,r,r),mat)
        flange(name+'_head_flange',p,(1,0,0),r*1.02,'GALVANIZED',12)
    for dx in [-length*.31,length*.31]:
        box(name+'_saddle',(x+dx,y-r-.18,z),(.46,.42,r*1.52),'STEEL_STRUCTURE',True)
def rail(name,a,b,base_h=0):
    a=world(a);b=world(b);d=b-a;n=max(2,math.ceil(d.length/1.4)+1)
    for i in range(n):
        q=a+d*i/(n-1); cylinder(name+'_post',tuple(q),tuple(q+Vector((0,1.05,0))),.045,'SAFETY_YELLOW',True)
        box(name+'_foot',tuple(q+Vector((0,.03,0))),(.19,.07,.19),'GALVANIZED')
    for y in [.54,1.04]:
        cylinder(name+'_rail',tuple(a+Vector((0,y,0))),tuple(b+Vector((0,y,0))),.045,'SAFETY_YELLOW')
def actuator(name,x,y,z,axis=(1,0,0),radius=.25):
    axis=world(axis).normalized();p=world((x,y,z))
    cylinder(name+'_neck',tuple(p-axis*.38),tuple(p+axis*.38),radius*.61,'CAST_IRON')
    sphere(name+'_globe_body',(x,y,z),(radius*1.25,radius*.91,radius*.96),'PAINT_GREEN')
    for off in [-.36,.36]:
        flange(name+'_body_flange',tuple(p+axis*off),tuple(axis),radius*1.04,'GALVANIZED',8)
        cylinder(name+'_gasket',tuple(p+axis*(off-.025)),tuple(p+axis*(off+.025)),radius*.91,'GASKET')
    cylinder(name+'_bonnet',(x,y+.13,z),(x,y+.29,z),radius*.47,'CAST_IRON')
    flange(name+'_bonnet_bolts',(x,y+.27,z),(0,1,0),radius*.62,'GALVANIZED',6)
    cylinder(name+'_stem',(x,y+.28,z),(x,y+.67,z),.036,'STAINLESS')
    for q in [-.14,.14]:box(name+'_yoke',(x+q,y+.45,z),(.07,.35,.13),'DARK_IRON',True)
    cylinder(name+'_actuator_lower',(x,y+.62,z),(x,y+.69,z),radius*1.15,'PAINT_GREEN')
    sphere(name+'_diaphragm_upper',(x,y+.70,z),(radius*1.18,radius*.42,radius*1.18),'PAINT_GREEN')
    flange(name+'_diaphragm_clamp',(x,y+.67,z),(0,1,0),radius*1.22,'GALVANIZED',12)
    # Original distinct local positioner case, display face and bracket.
    box(name+'_positioner_bracket',(x+.20,y+.43,z+.07),(.34,.045,.13),'GALVANIZED')
    box(name+'_positioner_case',(x+.32,y+.47,z+.13),(.24,.30,.19),'DARK_IRON',True)
    box(name+'_positioner_cover',(x+.32,y+.47,z+.237),(.225,.28,.035),'PAINT_BLUE',True)
    box(name+'_positioner_screen',(x+.32,y+.52,z+.258),(.15,.092,.013),'INSTRUMENT_GLASS',True)
    for i in [-1,0,1]:box(name+'_positioner_key',(x+.32+i*.045,y+.417,z+.258),(.027,.028,.016),'INSTRUMENT_FACE',True)
    beam(name+'_travel_pointer',(x+.10,y+.39,z+.09),(x+.22,y+.49,z+.09),.022,.025,'PAINT_ORANGE')
    pipe(name+'_positioner_sample_tube',[(x+.33,y+.61,z+.13),(x+.38,y+.82,z+.13),(x+.18,y+.82,z+.04)],.018,'STAINLESS')
def instrument(name,x,y,z,axis=(0,1,0),body='PAINT_BLUE'):
    p=world((x,y,z));d=world(axis).normalized()
    # Distinct generic instrument classes with serviceable shapes, not OEM replicas.
    if any(k in name for k in ('TURBINE_ST','TURBINE_VT','TURBINE_ZT','TURBINE_TT','FLAME_SCANNER')):
        cylinder(name+'_sensor_hex',tuple(p-d*.14),tuple(p+d*.06),.052,'GALVANIZED',True)
        cylinder(name+'_probe_body',tuple(p+d*.05),tuple(p+d*.22),.037,'STAINLESS')
        cylinder(name+'_probe_connector',tuple(p+d*.19),tuple(p+d*.27),.058,'DARK_IRON',True)
        pipe(name+'_protected_lead',[tuple(p+d*.27),tuple(p+d*.34),tuple(p+d*.34+Vector((0,.09,0)))],.012,'CABLE')
    elif 'TT' in name or 'O2' in name:
        cylinder(name+'_thermowell_neck',tuple(p-d*.16),tuple(p+d*.07),.045,'STAINLESS')
        cylinder(name+'_head',tuple(p+d*.07),tuple(p+d*.20),.11,'TRANSMITTER_BLUE')
        cylinder(name+'_screw_cover',tuple(p+d*.19),tuple(p+d*.23),.12,'GALVANIZED')
        cylinder(name+'_gland',(x+.10,y+.12,z),(x+.17,y+.12,z),.033,'GALVANIZED',True)
    else:
        cylinder(name+'_process_connection',tuple(p-d*.20),tuple(p+d*.02),.05,'STAINLESS',True)
        box(name+'_sensor_module',(x,y+.055,z),(.19,.17,.19),'CAST_IRON',True)
        # Two horizontal electronics covers; visible round glass and bezel.
        cylinder(name+'_electronics_body',(x,y+.21,z-.12),(x,y+.21,z+.12),.125,'TRANSMITTER_BLUE')
        cylinder(name+'_rear_cover',(x,y+.21,z-.16),(x,y+.21,z-.12),.137,'TRANSMITTER_BLUE')
        cylinder(name+'_display_bezel',(x,y+.21,z+.12),(x,y+.21,z+.17),.139,'GALVANIZED')
        cylinder(name+'_display_seal',(x,y+.21,z+.169),(x,y+.21,z+.177),.121,'GASKET')
        cylinder(name+'_display_glass',(x,y+.21,z+.177),(x,y+.21,z+.184),.111,'INSTRUMENT_GLASS')
        # Radial cover ribs and distinct front/rear metallic fastening features.
        for k in range(16):
            a=2*pi*k/16; xx=x+.136*cos(a);yy=y+.21+.136*sin(a)
            beam(name+'_cover_grip',(xx,yy,z+.133),(xx,yy,z+.166),.014,.014,'GALVANIZED')
            if k%2==0:
                xx=x+.135*cos(a);yy=y+.21+.135*sin(a)
                beam(name+'_rear_cover_grip',(xx,yy,z-.148),(xx,yy,z-.119),.014,.014,'TRANSMITTER_BLUE')
        ring_bolts(name+'_bezel_screw',(x,y+.21,z+.174),(0,0,1),.123,4,.008,.006)
        box(name+'_display_surround',(x,y+.215,z+.186),(.162,.080,.005),'DARK_IRON',True)
        box(name+'_lcd',(x,y+.215,z+.190),(.148,.068,.006),'INSTRUMENT_FACE',True)
        for k in [-1,0,1]:
            cylinder(name+'_display_key',(x+k*.045,y+.145,z+.183),(x+k*.045,y+.145,z+.193),.015,'GALVANIZED',True)
        for side in [-1,1]:
            # Metal hex gland, sealing collar and molded protective cap.
            cylinder(name+'_cable_gland_hex',(x+side*.113,y+.22,z),(x+side*.16,y+.22,z),.045,'GALVANIZED',True)
            cylinder(name+'_cable_gland_seal',(x+side*.16,y+.22,z),(x+side*.18,y+.22,z),.037,'DARK_IRON',True)
            cylinder(name+'_cable_gland_cap',(x+side*.18,y+.22,z),(x+side*.193,y+.22,z),.035,'STAINLESS',True)
        box(name+'_data_plate',(x-.128,y+.23,z),(.009,.094,.13),'GALVANIZED',True)
        for s in [-1,1]:cylinder(name+'_plate_rivet',(x-.133,y+.23,z+s*.052),(x-.140,y+.23,z+s*.052),.006,'DARK_IRON',True)
        # Mount bracket with bolts, sensor body flanges and instrument mechanical connection.
        box(name+'_bracket',(x-.11,y+.04,z-.09),(.055,.22,.24),'GALVANIZED')
        for zz in [-.15,-.03]:
            cylinder(name+'_bracket_bolt',(x-.15,y+.09,z+zz),(x-.10,y+.09,z+zz),.017,'DARK_IRON',True)
        cylinder(name+'_sensor_neck',(x,y+.075,z),(x,y+.155,z),.066,'STAINLESS',True)
        box(name+'_sensor_lower_flange',(x,y-.017,z),(.205,.055,.20),'STAINLESS',True)
        for dx in [-.084,.084]:
            for dz in [-.078,.078]:cylinder(name+'_sensor_flange_stud',(x+dx,y+.004,z+dz),(x+dx,y+.035,z+dz),.014,'DARK_IRON',True)
        if 'LT' in name or 'FT' in name:
            box(name+'_manifold',(x,y-.11,z),(.265,.13,.15),'STAINLESS',True)
            for side in [-1,0,1]:
                dx=side*.088
                cylinder(name+'_manifold_stem',(x+dx,y-.12,z+.04),(x+dx,y-.12,z+.12),.023,'STAINLESS',True)
                cylinder(name+'_manifold_hex',(x+dx,y-.12,z+.106),(x+dx,y-.12,z+.13),.032,'GALVANIZED',True)
                cylinder(name+'_manifold_knob',(x+dx,y-.12,z+.13),(x+dx,y-.12,z+.166),.036,'DARK_IRON',True)
                for k in range(6):
                    a=2*pi*k/6;xx=x+dx+.033*cos(a);yy=y-.12+.033*sin(a)
                    beam(name+'_manifold_knurl',(xx,yy,z+.135),(xx,yy,z+.162),.008,.008,'GALVANIZED')
            for dx in [-.085,.085]:
                cylinder(name+'_manifold_port',(x+dx,y-.20,z),(x+dx,y-.16,z),.031,'STAINLESS',True)
                cylinder(name+'_manifold_port_hex',(x+dx,y-.225,z),(x+dx,y-.20,z),.038,'GALVANIZED',True)
def pressure_gauge(name,x,y,z):
    cylinder(name+'_neck',(x,y-.17,z),(x,y-.09,z),.025,'STAINLESS')
    cylinder(name+'_case',(x,y,z-.035),(x,y,z+.045),.093,'DARK_IRON')
    cylinder(name+'_dial',(x,y,z+.047),(x,y,z+.055),.080,'INSTRUMENT_FACE')
    for k in range(9):
        th=-pi*.82+k*pi*1.64/8
        beam(name+'_dial_tick',(x+.069*sin(th),y-.069*cos(th),z+.058),(x+.056*sin(th),y-.056*cos(th),z+.058),.005,.005,'DARK_IRON')
    beam(name+'_needle',(x,y,z+.061),(x+.038,y+.048,z+.061),.008,.008,'PAINT_ORANGE')
def pump(name,x,z):
    box(name+'_concrete',(x,.19,z),(2.35,.36,1.2),'CONCRETE_BASE',True)
    box(name+'_skid',(x,.42,z),(2.2,.12,.96),'STEEL_STRUCTURE')
    motor(name+'_motor',x-.54,.87,z,1.0,.30,'PAINT_GREEN')
    cylinder(name+'_coupling',(x+.05,.87,z),(x+.32,.87,z),.22,'SAFETY_YELLOW')
    sphere(name+'_volute',(x+.56,.87,z),(.36,.41,.36),'PAINT_BLUE')
    cylinder(name+'_volute_split_cover',(x+.56,.87,z+.18),(x+.56,.87,z+.26),.34,'PAINT_BLUE')
    ring_bolts(name+'_volute_cover_bolts',(x+.56,.87,z+.27),(0,0,1),.29,10,.026)
    box(name+'_pump_foot',(x+.56,.50,z),(.54,.20,.68),'CAST_IRON',True)
    box(name+'_backplate',(x+.19,.87,z),(.045,.52,.58),'CAST_IRON',True)
    pressure_gauge(name+'_local_gauge',x+.78,1.43,z+.24)
    cylinder(name+'_inlet',(x+.56,.87,z),(x+.56,.87,z+.55),.19,'PIPE_INSULATION')
    flange(name+'_inlet_flange',(x+.56,.87,z+.50),(0,0,1),.28)
    cylinder(name+'_discharge',(x+.56,.96,z),(x+.56,1.55,z),.16,'PIPE_INSULATION')
    flange(name+'_discharge_flange',(x+.56,1.42,z),(0,1,0),.24)
    instrument(name+'_pressure',x+.56,1.7,z,body='PAINT_BLUE')

# Open-air process yard: original layout, no roof, rafters, trusses or enclosed hall.
box('FLOOR_CIVIL',(0,-.15,0),(32,.30,40),'CONCRETE_FLOOR')
for x in [-15.5,15.5]:
    box('YARD_CONCRETE_KERB',(x,.18,0),(.40,.36,39.5),'CONCRETE_BASE')
    # Open lattice perimeter, visually permeable; no enclosing wall.
    for z in range(-19,20,3):
        box('FENCE_BASE',(x,.12,z),(.44,.24,.44),'CONCRETE_BASE',True)
        cylinder('FENCE_POST',(x,.24,z),(x,2.50,z),.052,'GALVANIZED',True)
    for y in [.32,2.42]:
        cylinder('FENCE_RAIL',(x,y,-19),(x,y,19),.035,'GALVANIZED',True)
    for z in range(-19,19,2):
        for k in range(4):
            y1=.36+k*.47;y2=y1+.47
            beam('FENCE_LATTICE',(x,y1,z),(x,y2,z+1.0),.018,.018,'GALVANIZED')
            beam('FENCE_LATTICE',(x,y1,z+1.0),(x,y2,z),.018,.018,'GALVANIZED')
for z in [-19.6,19.6]:
    for x0,x1 in [(-15.5,-4.1),(4.1,15.5)]:
        for k in range(5):
            x=x0+(x1-x0)*k/4
            cylinder('END_FENCE_POST',(x,.1,z),(x,2.5,z),.06,'GALVANIZED',True)
            box('END_FENCE_FOOT',(x,.12,z),(.40,.24,.40),'CONCRETE_BASE')
        for yy in [.32,2.42]:
            cylinder('END_FENCE_RAIL',(x0,yy,z),(x1,yy,z),.035,'GALVANIZED',True)
        for k in range(10):
            a=x0+(x1-x0)*k/10;b=x0+(x1-x0)*(k+1)/10
            for yy in [.32,.85,1.38,1.91]:
                beam('END_FENCE_LATTICE',(a,yy,z),(b,yy+.5,z),.018,.018,'GALVANIZED')
                beam('END_FENCE_LATTICE',(b,yy,z),(a,yy+.5,z),.018,.018,'GALVANIZED')
    for x in [-4.1,4.1]:
        box('OPEN_GATE_POST_BASE',(x,.21,z),(.65,.42,.65),'CONCRETE_BASE',True)
        box('OPEN_GATE_POST',(x,1.45,z),(.24,2.7,.24),'STEEL_STRUCTURE')
        box('GATE_MARKER',(x,2.68,z),(.32,.16,.32),'SAFETY_YELLOW')
# Unobstructed above the process equipment: tall service floodlights at perimeter only.
for x in [-14.4,14.4]:
    for zz in [-14,5,15]:
        box('FLOODLIGHT_BASE',(x,.23,zz),(.60,.46,.60),'CONCRETE_BASE',True)
        cylinder('FLOODLIGHT_POLE',(x,.46,zz),(x,10.5,zz),.085,'GALVANIZED')
        cylinder('FLOODLIGHT_ARM',(x,10.5,zz),(x-1.1*(1 if x>0 else -1),10.5,zz),.06,'GALVANIZED',True)
        box('FLOODLIGHT_BODY',(x-.95*(1 if x>0 else -1),10.39,zz),(.46,.18,.31),'DARK_IRON',True)
        box('FLOODLIGHT_LENS',(x-.95*(1 if x>0 else -1),10.28,zz),(.38,.055,.23),'PAINT_WHITE',True)
# Distant, separate outdoor industrial context on surrounding terrain.
# These structures are original background silhouettes outside the walkable yard.
for x,z in [(-25,-17),(25,-18),(25,11)]:
    box('REMOTE_TANK_FOUNDATION',(x,.20,z),(7.8,.5,7.8),'CONCRETE_BASE')
    cylinder('REMOTE_STORAGE_TANK',(x,.45,z),(x,5.7,z),3.25,'GALVANIZED')
    sphere('REMOTE_TANK_DOME',(x,5.7,z),(3.25,.8,3.25),'STAINLESS')
    for yy in [1.3,3.2,5.1]:
        cylinder('REMOTE_TANK_SEAM',(x,yy-.035,z),(x,yy+.035,z),3.27,'DARK_IRON')
    cylinder('REMOTE_TANK_VENT',(x,6.35,z),(x,7.4,z),.16,'STAINLESS')
for x,z in [(-22,-29),(20,-29)]:
    cylinder('REMOTE_STACK',(x,.3,z),(x,19,z),.58,'GALVANIZED')
    for yy in [12,15.6,18]:
        cylinder('REMOTE_STACK_BAND',(x,yy,z),(x,yy+1.0,z),.59,'FUEL_MARK')
    flange('REMOTE_STACK_RIM',(x,19,z),(0,1,0),.64,'DARK_IRON',12)
for xx in [-28,-20,-12,12,20,28]:
    for zz in [-26,26]:
        box('REMOTE_RACK_COLUMN',(xx,3.1,zz),(.20,6.2,.20),'WALL_DARK')
for zz in [-26,26]:
    for y in [5.35,5.85]:
        pipe('REMOTE_SERVICE_RACK',[(-29,y,zz),(29,y,zz)],.15,'PIPE_INSULATION')
# Real industrial yard geometry stays around the boiler and turbine, never over the whole plant.
# Painted lane lines and floor seams. Real-world aspect, no toy base plate.
for z in range(-19,20,3):
    box('FLOOR_JOINT',(0,.002,z),(31.5,.005,.023),'WALL_DARK')
for x in [-2.65,2.65]:
    box('MAIN_AISLE_LINE',(x,.012,0),(.10,.013,37),'SAFETY_YELLOW')
for x in [-12.5,-3.6,3.6,12.5]:
    for z in [-10.8,2.3,10.8]:box('WORK_ZONE_LINE',(x,.012,z),(.10,.013,1.15),'SAFETY_YELLOW')
for z in [-13,11.3]:
    for x in range(-2,3):box('WALKWAY_CROSSING',(x,.014,z),(.63,.014,.30),'PAINT_WHITE')

# Outdoor instrument access zone bollards and original service markings.
for x,z in [(-3.4,-4.0),(-3.4,4.2),(3.4,-3.3),(3.4,6.9)]:
    cylinder('ACCESS_BOLLARD',(x,.10,z),(x,.98,z),.085,'SAFETY_YELLOW')
    for yy in [.30,.60]:
        cylinder('BOLLARD_BAND',(x,yy,z),(x,yy+.12,z),.087,'STRIPE_BLACK')
    box('BOLLARD_FOOT',(x,.08,z),(.23,.10,.23),'GALVANIZED')
# Boiler island x<0, z<0. Detailed water-tube shell, drums, structural columns and access.
box('BOILER_FOUNDATION',(-8,.30,-5),(8.2,.60,8.7),'CONCRETE_BASE',True)
for x in [-11.7,-4.3]:
    for z in [-8.9,-1.1]:
        box('BOILER_FOOT', (x,.66,z),(.76,.16,.76),'GALVANIZED')
        box('BOILER_MAIN_POST',(x,5.2,z),(.24,9.4,.26),'STEEL_STRUCTURE')
        beam('BOILER_X_BRACE',(x,.75,z),(x,3.8,(-1.1 if z<-5 else -8.9)),.10,.10)
for y in [2.0,6.2,9.6]:
    for z in [-8.9,-1.1]:box('BOILER_CROSSBEAM',(-8,y,z),(7.6,.28,.25),'STEEL_STRUCTURE')
    for x in [-11.7,-4.3]:box('BOILER_SIDE_BEAM',(x,y,-5),(.24,.25,7.7),'STEEL_STRUCTURE')
# Water-wall boiler housing, exposed pipe header on aisle side, original design.
box('FURNACE_CLADDING',(-8,4.45,-5.2),(5.3,7.0,5.7),'FURNACE_CLADDING')
for x in [-10.66,-5.34]:
    for i in range(14):
        z=-7.7+i*.38
        box('CLADDING_SEAM',(x,4.4,z),(.055,6.85,.065),'GALVANIZED')
for z in [-8.08,-2.32]:
    for i in range(12):
        x=-10.5+i*.45
        box('CLADDING_PANEL_SEAM',(x,4.4,z),(.055,6.85,.06),'STEEL_STRUCTURE')
# Aisle inspection doors and reinforcement.
for yy in [2.2,4.8,6.6]:
    box('FURNACE_ACCESS_DOOR',(-5.27,yy,-4.9),(.18,1.25,1.02),'DARK_IRON',True)
    box('ACCESS_DOOR_FACE',(-5.15,yy,-4.9),(.12,1.04,.80),'GALVANIZED',True)
    cylinder('DOOR_HANDLE',(-4.97,yy-.18,-4.56),(-4.97,yy+.20,-4.56),.045,'DARK_IRON')
for k in range(9):
    zz=-7.85+k*.60
    pipe('WATER_WALL_TUBE',[(-5.13,1.08,zz),(-5.13,7.68,zz),(-6.1,8.75,zz)],.104,'STAINLESS')
horizontal_vessel('STEAM_DRUM',-8,9.9,-5.55,5.8,.85,'STAINLESS')
horizontal_vessel('LOWER_HEADER',-8,1.20,-4.95,5.5,.37,'GALVANIZED')
# Boiler upper access platform, realistic grating support and ladder.
box('UPPER_PLATFORM',(-4.28,8.82,-5.1),(1.65,.14,7.65),'GALVANIZED')
for z in [-8.8+i*.19 for i in range(40)]:
    box('PLATFORM_GRATE',(-4.28,8.91,z),(1.55,.055,.055),'STEEL_STRUCTURE')
rail('PLATFORM_AISLE',(-3.45,8.94,-8.8),(-3.45,8.94,-1.35))
rail('PLATFORM_END',(-5.0,8.94,-1.35),(-3.45,8.94,-1.35))
for x in [-4.4,-3.92]:
    cylinder('VERTICAL_LADDER_STILE',(x,.75,-1.2),(x,8.92,-1.2),.045,'SAFETY_YELLOW')
for yy in [.85+k*.31 for k in range(26)]:
    cylinder('LADDER_RUNG',(-4.4,yy,-1.2),(-3.92,yy,-1.2),.025,'GALVANIZED',True)
# Steam drum field instruments, external gauge leg and manifolds.
for z in [-6.0,-5.0]:
    pipe('DRUM_IMPULSE',[(-5.0,9.9,z),(-4.74,9.9,z),(-4.74,8.9,z)],.045,'STAINLESS')
instrument('LT501_DRUM',-4.73,9.02,-5.97)
instrument('PT501_DRUM',-6.4,10.86,-5.55)
pipe('DRAIN_HEADER',[(-5.3,1.5,-4.95),(-4.2,1.5,-4.95),(-4.2,.65,-3.5)],.095,'STAINLESS')
# Economizer, flue gas duct and stack to north-west.
box('ECONOMIZER',(-12.15,4.5,-7.7),(1.5,7.1,2.6),'PAINT_BLUE',True)
for yy in [1.6+i*.60 for i in range(10)]:
    cylinder('ECONOMIZER_TUBE',(-11.45,yy,-7.65),(-11.45,yy,-6.7),.12,'GALVANIZED')
box('FLUE_DUCT',(-11.75,8.15,-7.8),(3.2,1.18,1.5),'WALL_DARK',True)
cylinder('STACK',(-12.95,1.0,-8.45),(-12.95,12.6,-8.45),.65,'GALVANIZED')
for yy in [2.0,5.0,8.0,11.7]:flange('STACK_BAND',(-12.95,yy,-8.45),(0,1,0),.68,'DARK_IRON',12)
instrument('STACK_O2',-12.13,5.4,-8.45,(1,0,0))
# Burner body and forced-draft fan, visible at east side near aisle.
cylinder('BURNER_TUBE',(-5.28,2.35,-2.6),(-4.28,2.35,-2.6),.55,'BURNER_BODY')
flange('BURNER_FLANGE',(-5.2,2.35,-2.6),(1,0,0),.66)
cylinder('BURNER_INDEX_RING',(-4.4,2.35,-2.6),(-4.25,2.35,-2.6),.59,'PAINT_BLUE')
instrument('FLAME_SCANNER',-4.82,2.78,-2.29,(1,0,0),'DARK_IRON')
box('FAN_FOUNDATION',(-8.85,.32,.15),(3.4,.64,2.7),'CONCRETE_BASE',True)
motor('FD_FAN_MOTOR',-9.6,1.22,.2,1.30,.47)
sphere('FAN_VOLUTE',(-8.35,1.22,.2),(.55,.8,.8),'PAINT_BLUE')
cylinder('FAN_SUCTION',(-8.35,1.22,.2),(-8.35,1.22,1.3),.47,'GALVANIZED')
flange('FAN_SUCTION_RING',(-8.35,1.22,1.30),(0,0,1),.53)
box('FAN_DUCT',(-7.60,2.18,-.25),(.85,1.35,1.1),'GALVANIZED',True)
box('COMBUSTION_AIR_DUCT',(-6.7,2.45,-1.1),(2.0,.78,.82),'PIPE_INSULATION',True)
# Fictional instrument tubing and colored identification bands only; no BMS wiring or usable fuel path diagram.
pipe('SAMPLE_FUEL_LINE',[(-5.1,1.0,-.8),(-5.1,1.0,-2.6),(-4.4,1.0,-2.6)],.075,'FUEL_MARK')
actuator('FV502_SAMPLE',-5.10,1.0,-1.51,(0,0,1),.19)
instrument('FUEL_PT_SAMPLE',-4.4,1.25,-2.60)
instrument('AIR_FT_SAMPLE',-6.2,2.94,-1.1)
# Feedwater island front left: vessel, twin pumps, valve, instrument racks.
horizontal_vessel('DEAERATOR',-8.0,3.55,8.3,5.25,.60,'STAINLESS')
for x in [-10.0,-6.0]:
    box('DEAERATOR_STRUT',(x,1.65,8.3),(.26,3.15,.45),'STEEL_STRUCTURE')
    box('DEAERATOR_FOOT',(x,.19,8.3),(.7,.35,.75),'CONCRETE_BASE')
cylinder('DEAERATOR_DOME',(-8.0,4.05,8.3),(-8.0,5.12,8.3),.43,'STAINLESS')
sphere('DEAERATOR_DOME_HEAD',(-8.0,5.13,8.3),(.43,.21,.43),'STAINLESS')
pump('BFW_P501',-7.4,5.0);pump('BFW_P502',-10.2,5.0)
pipe('FEEDWATER_A',[(-7.0,1.55,5.0),(-7.0,2.05,5),(-4.75,2.05,5),(-4.75,2.05,.7),(-4.75,5.5,.7),(-5.15,5.5,-2.3)],.153,'PIPE_INSULATION')
actuator('BFW_LV501',-4.75,2.05,2.9,(0,0,1),.29)
instrument('BFW_FT501',-4.75,2.45,4.3)
pressure_gauge('BFW_LOCAL_PI',-4.48,2.48,4.3)
# ground-level inspection stand for the fictional level indication; no operating instructions.
box('INSTRUMENT_STAND_FOOT',(-3.62,.15,6.30),(.53,.30,.48),'CONCRETE_BASE',True)
box('INSTRUMENT_STAND_POST',(-3.62,.85,6.30),(.075,1.42,.075),'GALVANIZED')
box('INSTRUMENT_STAND_PLATE',(-3.62,1.46,6.30),(.44,.36,.07),'STEEL_STRUCTURE',True)
instrument('LOCAL_LT_DISPLAY',-3.62,1.32,6.40)
pressure_gauge('LOCAL_PI_DISPLAY',-3.86,1.52,6.40)
for yy in [1.1,3.0,4.8]:
    box('PIPE_SUPPORT',(-5.1,yy,.72),(.12,.1,.6),'GALVANIZED')
pipe('DEAERATOR_SUCTION',[(-8.0,2.95,8.3),(-8.0,1.05,8.3),(-8.0,1.05,5.55),(-6.85,.87,5.55)],.20,'PIPE_INSULATION')
# Main steam overhead with realistic supports and marked service bands.
steam=[(-5.05,9.9,-5.55),(-3.60,9.9,-5.55),(-3.60,8.0,-5.55),(4.0,8.0,-5.55),(4.0,3.2,-5.55),(5.3,3.2,-5.55)]
pipe('MAIN_STEAM',steam,.33,'PIPE_INSULATION')
for x in [-2.5,1.5,3.6]:
    flange('MAIN_STEAM_COUPLING',(x,8.0,-5.55),(1,0,0),.42)
    box('PIPE_RACK_STEAM_SUPPORT',(x,7.55,-5.55),(.18,.52,.85),'STEEL_STRUCTURE')
    cylinder('STEAM_ID_BAND',(x-.15,8.0,-5.55),(x+.15,8.0,-5.55),.338,'FUEL_MARK')
actuator('STEAM_TV501',4.0,5.10,-5.55,(0,1,0),.44)
instrument('MAIN_STEAM_FT502',-1.5,8.45,-5.55)
instrument('MAIN_STEAM_TT501',-2.8,8.4,-5.55)
# Turbine generator island. Ground level access, actual casing proportions and distinct bearings.
box('TURBINE_FOUNDATION',(8,.32,-5.55),(8.9,.62,4.2),'CONCRETE_BASE',True)
box('TURBINE_BASEFRAME',(8,.75,-5.55),(8.6,.22,3.60),'STEEL_STRUCTURE')
for x,rr in [(5.25,.43),(6.30,.71),(7.55,.97),(8.60,1.10)]:
    length=1.10
    cylinder('TURBINE_CASING',(x-length/2,2.05,-5.55),(x+length/2,2.05,-5.55),rr,'STAINLESS')
    flange('TURBINE_SPLIT_RING',(x+length/2,2.05,-5.55),(1,0,0),rr*1.03,'GALVANIZED',14)
for i,(a,b,r0,r1) in enumerate([(5.63,5.97,.43,.71),(6.72,7.16,.71,.97),(7.90,8.18,.97,1.10)]):
    tapered_shell('TURBINE_CAST_TRANSITION_'+str(i+1),a,b,2.05,-5.55,r0,r1)
for x in [5.0,6.0,7.1,8.25]:
    box('CASING_HORIZONTAL_SPLIT',(x,2.05,-5.55),(1.15,.12,2.1 if x>7 else 1.4),'DARK_IRON')
    for z in [-6.3,-4.80]:
        cylinder('SPLIT_LINE_BOLT',(x,2.08,z),(x,2.18,z),.065,'GALVANIZED',True)
for x,rr in [(5.25,.43),(6.30,.71),(7.55,.97),(8.60,1.10)]:
    for dx in [-.32,.32]:
        cylinder('TURBINE_CASTING_REINFORCEMENT',(x+dx-.028,2.05,-5.55),(x+dx+.028,2.05,-5.55),rr*1.035,'STAINLESS')
    for sz in [-1,1]:
        box('TURBINE_SPLIT_FLANGE',(x,2.05,-5.55+sz*rr),(.98,.12,.27),'CAST_IRON',True)
        for dx in [-.36,0,.36]:cylinder('TURBINE_SPLIT_STUD',(x+dx,2.11,-5.55+sz*rr),(x+dx,2.22,-5.55+sz*rr),.047,'GALVANIZED',True)
for x in [4.95,8.98]:
    box('BEARING_PEDESTAL',(x,1.36,-5.55),(.62,1.04,.94),'DARK_IRON',True)
    cylinder('BEARING_HOUSING',(x-.31,2.05,-5.55),(x+.31,2.05,-5.55),.37,'PAINT_GREEN')
cylinder('TURBINE_SHAFT',(4.3,2.05,-5.55),(10.1,2.05,-5.55),.18,'STAINLESS')
cylinder('COUPLING_GUARD',(9.05,2.05,-5.55),(9.65,2.05,-5.55),.45,'SAFETY_YELLOW')
motor('GENERATOR',11.05,2.05,-5.55,2.3,.88,'PAINT_BLUE')
box('GENERATOR_TERMINAL',(11.0,3.0,-5.55),(.84,.42,.66),'DARK_IRON',True)
instrument('TURBINE_ST501',4.95,2.52,-5.16)
instrument('TURBINE_VT501',8.95,2.51,-5.08)
instrument('TURBINE_TT503',8.95,2.32,-4.96,(0,0,1))
instrument('TURBINE_ZT501',4.6,2.05,-5.18,(0,0,1))
# Turbine inlet nozzle joins the casing without floating.
pipe('TURBINE_INLET_NOZZLE',[(5.3,3.20,-5.55),(5.3,2.42,-5.55)],.34,'PIPE_INSULATION')
flange('TURBINE_INLET_FLANGE',(5.3,2.58,-5.55),(0,1,0),.44)
# Condenser and condensate pump right, z positive.
horizontal_vessel('SURFACE_CONDENSER',8.3,1.72,3.7,5.4,.88,'STAINLESS')
box('CONDENSER_CONCRETE',(8.3,.19,3.7),(6.7,.38,3.2),'CONCRETE_BASE',True)
pipe('TURBINE_EXHAUST',[(8.1,1.50,-5.55),(8.1,.90,-5.55),(8.1,.90,3.7),(8.1,1.40,3.7)],.45,'GALVANIZED')
for x in [6.7,9.4]:
    pipe('COOLING_WATER',[(x,1.64,3.7),(x,1.64,5.0),(x,.55,5.0),(x,.55,8.2)],.23,'PIPE_INSULATION')
    flange('CW_WATERBOX',(x,1.64,4.60),(0,0,1),.32)
pump('CONDENSATE_P503',5.6,7.7)
pipe('CONDENSATE_RETURN',[(7.1,.90,4.65),(7.1,.90,8.25),(5.9,.90,8.25),(4.2,.90,8.25),(4.2,3.40,8.25),(-4.6,3.40,8.25),(-5.4,3.40,8.25)],.16,'PIPE_INSULATION')
for x in [-3.2,3.2]:
    box('RETURN_PIPE_STAND',(x,1.6,8.25),(.15,3.0,.16),'STEEL_STRUCTURE')
instrument('CONDENSER_PT502',5.4,2.10,3.7)
# Lube oil skid with pumps/filter/heat exchanger.
box('LUBE_SKID',(10,.28,-2.2),(3.55,.4,1.45),'STEEL_STRUCTURE')
box('LUBE_RESERVOIR',(10.95,.85,-2.2),(1.2,.86,1.2),'PAINT_BLUE',True)
motor('LUBE_OIL_MOTOR',9.45,.84,-2.2,.6,.2,'PAINT_GREEN')
sphere('LUBE_OIL_PUMP',(9.88,.84,-2.2),(.2,.23,.24),'PAINT_BLUE')
horizontal_vessel('LUBE_FILTER',8.65,.90,-2.2,.58,.19,'GALVANIZED')
pipe('LUBE_OBSERVATION_SUPPLY',[(10.6,1.2,-2.2),(9.0,1.2,-2.2),(9.0,1.2,-4.6)],.060,'FUEL_MARK')
instrument('LUBE_PT504',9.05,1.44,-2.2)
# Operator / field control station. Cabinet reads are anchored in the new 3D world.
for x in [5.05,6.22,7.39]:
    box('CABINET_PLINTH',(x,.12,12.9),(1.05,.24,.85),'DARK_IRON')
    box('CONTROL_CABINET',(x,1.20,12.9),(1.02,2.0,.80),'CABINET',True)
    box('FRONT_DOOR',(x,1.19,12.46),(.92,1.86,.065),'WALL_PANEL',True)
    box('DOOR_HANDLE',(x+.38,1.18,12.405),(.055,.32,.07),'DARK_IRON',True)
    for j in range(4):box('VENT',(x,.58+j*.065,12.39),(.46,.018,.035),'DARK_IRON')
box('HMI_BEZEL',(6.22,1.62,12.385),(.72,.52,.10),'DARK_IRON',True)
box('HMI_SCREEN',(6.22,1.62,12.32),(.59,.40,.026),'DISPLAY',True)
for i in range(4):
    cylinder('PANEL_BUTTON',(5.8+i*.28,1.17,12.40),(5.8+i*.28,1.17,12.32),.065,'BUTTON_GREEN' if i<3 else 'BUTTON_RED',True)
box('PANEL_TRAINING_DESK',(6.22,.88,11.40),(3.4,.09,.75),'WALL_DARK')
for x in [4.7,7.74]:box('PANEL_DESK_LEG',(x,.43,11.40),(.08,.87,.7),'STEEL_STRUCTURE')
# Pipe rack, cable baskets and service guards create real industrial spatial layers.
for x in [-3.8,3.8]:
    for z in [-13,-8,-2,4,10,16]:
        box('RACK_FOOT',(x,.12,z),(.5,.25,.57),'CONCRETE_BASE',True)
        box('RACK_COLUMN',(x,3.65,z),(.18,7.1,.20),'STEEL_STRUCTURE')
for z in [-13,-8,-2,4,10,16]:
    box('RACK_TOP_BEAM',(0,7.2,z),(7.8,.18,.23),'STEEL_STRUCTURE')
for z1,z2 in zip([-13,-8,-2,4,10],[ -8,-2,4,10,16]):
    for x in [-2.95,-1.75,1.75,2.95]:
        cylinder('OVERHEAD_SERVICE',(x,7.40,z1),(x,7.40,z2),.12 if abs(x)<2 else .18,'PIPE_INSULATION')
    for x in [-3.35,3.35]:box('CABLE_TRAY',(x,6.84,(z1+z2)/2),(.25,.11,z2-z1),'GALVANIZED')
for z in range(-12,16):
    for x in [-3.35,3.35]:box('CABLE_TRAY_RUNG',(x,6.92,z),(.34,.035,.055),'GALVANIZED')
for z in [-13,3,10,16]:
    for x in [-10.3,10.3]:
        if z!=3:rail('EQUIP_EDGE_RAIL',(x,0,z),(x+2.0,0,z))
# Original scene data and immutable mesh output.
for o in bpy.context.scene.objects:
    o.select_set(True)
bpy.context.view_layer.objects.active=next(iter(bpy.context.scene.objects))
out=sys.argv[sys.argv.index('--')+1] if '--' in sys.argv else '/tmp/openplant/plant.glb'
bpy.ops.export_scene.gltf(filepath=out,export_format='GLB',export_yup=True,export_materials='EXPORT',export_animations=False,export_cameras=False,export_lights=False,export_extras=True)
print('SA_ORIGINAL_OPEN_PLANT', len(bpy.context.scene.objects),'objects',len(meshes),'reusable meshes',os.path.getsize(out),'bytes')

# Optional modular inspection files: export original component geometry from
# this authored scene only. No downloaded meshes or competitor assets.
module_prefixes={
 'localLT':['LOCAL_LT_DISPLAY'], 'lt':['LT501_DRUM'], 'pt':['PT501_DRUM'],
 'feed':['BFW_FT501'], 'steam':['MAIN_STEAM_FT502'],
 'cond':['CONDENSER_PT502'], 'lube':['LUBE_PT504'],
 'lv':['BFW_LV501'], 'tv':['STEAM_TV501'],
 'pump':['BFW_P501'], 'speed':['TURBINE_ST501'],'vib':['TURBINE_VT501'],
 'bearing':['TURBINE_TT503'], 'fd':['FD_FAN_MOTOR','FAN_VOLUTE','FAN_SUCTION','FAN_DUCT','FAN_FOUNDATION'],
 'turbine':['TURBINE_CASING','TURBINE_SPLIT_RING','TURBINE_CASTING_REINFORCEMENT','TURBINE_CAST_TRANSITION','TURBINE_SPLIT_FLANGE','TURBINE_SPLIT_STUD','CASING_HORIZONTAL_SPLIT','SPLIT_LINE_BOLT','BEARING_PEDESTAL','BEARING_HOUSING','TURBINE_SHAFT','COUPLING_GUARD','GENERATOR','TURBINE_BASEFRAME'],
}
if '--' in sys.argv and len(sys.argv)>sys.argv.index('--')+2:
    module_dir=sys.argv[sys.argv.index('--')+2]
    os.makedirs(module_dir,exist_ok=True)
    for key,prefixes in module_prefixes.items():
        bpy.ops.object.select_all(action='DESELECT')
        chosen=[obj for obj in bpy.context.scene.objects if any(obj.name==p or obj.name.startswith(p+'_') or obj.name.startswith(p+'.') for p in prefixes)]
        if not chosen:raise RuntimeError('No original geometry for '+key)
        for obj in chosen:obj.select_set(True)
        bpy.context.view_layer.objects.active=chosen[0]
        target=os.path.join(module_dir,key+'.glb')
        bpy.ops.export_scene.gltf(filepath=target,export_format='GLB',use_selection=True,export_yup=True,export_materials='EXPORT',export_animations=False,export_cameras=False,export_lights=False,export_extras=True)
        print('SA_ORIGINAL_COMPONENT',key,len(chosen),'objects',os.path.getsize(target),'bytes')
