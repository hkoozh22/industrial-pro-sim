"""SA Engineering original Steam Plant 01 — Blender 4.3 asset generator.
Metre-scale fictional training environment; not as-built CAD, not a plant design.
No imported competitor models, textures, maps or source. All meshes authored below.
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
    ('ROOF_PANEL',(.45,.50,.50),.22,.62),('PAINT_WHITE',(.77,.80,.79),.05,.51)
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
def motor(name,x,y,z,length=.95,r=.36,mat='PAINT_BLUE'):
    cylinder(name+'_frame',(x-length/2,y,z),(x+length/2,y,z),r,mat)
    for k in range(8):
        p=x-length*.43+k*length*.12
        cylinder(name+'_fin',(p-.018,y,z),(p+.018,y,z),r*1.08,'GALVANIZED')
    cylinder(name+'_shaft',(x+length/2,y,z),(x+length/2+.25,y,z),r*.24,'STAINLESS')
    box(name+'_junction',(x,y+r*.97,z),(.40,.22,.32),'DARK_IRON',True)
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
    cylinder(name+'_neck',tuple(p-axis*.30),tuple(p+axis*.30),radius*.58,'PIPE_INSULATION')
    sphere(name+'_body',(x,y,z),(radius*1.1,radius*.84,radius*.82),'PAINT_GREEN')
    for off in [-.32,.32]:flange(name+'_flange',tuple(p+axis*off),tuple(axis),radius*.91)
    cylinder(name+'_stem',(x,y+.13,z),(x,y+.57,z),.065,'STAINLESS',True)
    for q in [-.16,.16]:box(name+'_yoke',(x+q,y+.38,z),(.075,.30,.15),'DARK_IRON')
    sphere(name+'_diaphragm',(x,y+.60,z),(.36,.12,.36),'PAINT_GREEN')
    box(name+'_positioner',(x+.28,y+.35,z+.10),(.20,.25,.16),'DARK_IRON',True)
    box(name+'_positioner_screen',(x+.29,y+.39,z+.195),(.13,.08,.025),'DISPLAY')
def instrument(name,x,y,z,axis=(0,1,0),body='PAINT_BLUE'):
    p=world((x,y,z));d=world(axis).normalized()
    cylinder(name+'_root',tuple(p-d*.22),tuple(p+d*.02),.06,'STAINLESS',True)
    cylinder(name+'_housing',tuple(p+d*.02),tuple(p+d*.24),.13,body)
    cylinder(name+'_cap',tuple(p+d*.22),tuple(p+d*.29),.146,'GALVANIZED')
    box(name+'_terminal',(x+.17,y+.14,z),(.12,.14,.13),'DARK_IRON',True)
def pump(name,x,z):
    box(name+'_concrete',(x,.19,z),(2.35,.36,1.2),'CONCRETE_BASE',True)
    box(name+'_skid',(x,.42,z),(2.2,.12,.96),'STEEL_STRUCTURE')
    motor(name+'_motor',x-.54,.87,z,1.0,.30,'PAINT_GREEN')
    cylinder(name+'_coupling',(x+.05,.87,z),(x+.32,.87,z),.22,'SAFETY_YELLOW')
    sphere(name+'_volute',(x+.56,.87,z),(.36,.41,.36),'PAINT_BLUE')
    cylinder(name+'_inlet',(x+.56,.87,z),(x+.56,.87,z+.55),.19,'PIPE_INSULATION')
    flange(name+'_inlet_flange',(x+.56,.87,z+.50),(0,0,1),.28)
    cylinder(name+'_discharge',(x+.56,.96,z),(x+.56,1.55,z),.16,'PIPE_INSULATION')
    flange(name+'_discharge_flange',(x+.56,1.42,z),(0,1,0),.24)
    instrument(name+'_pressure',x+.56,1.7,z,body='PAINT_BLUE')

# Civil / structure, true metre-scale hall. Open windows give visual depth.
box('FLOOR_CIVIL',(0,-.15,0),(32,.30,40),'CONCRETE_FLOOR')
for x in [-15.4,15.4]:
    box('SIDE_CONCRETE_KERB',(x,.37,0),(.5,.74,39.5),'CONCRETE_BASE')
    for z in [-17,-11,-5,1,7,13,18]:
        box('COLUMN_BASE',(x,.18,z),(.88,.36,.88),'CONCRETE_BASE',True)
        box('H_COLUMN',(x,6.35,z),(.24,12.5,.30),'STEEL_STRUCTURE')
        for dx in [-.18,.18]:box('COLUMN_FLANGE',(x+dx,6.35,z),(.07,12.5,.58),'GALVANIZED')
        # Windows from 5m to 9m, opaque tinted panes independent from lighting rig.
        if z<18:
            box('LOW_WALL_PANEL',(x,2.45,z+2.9),(.14,4.15,5.72),'WALL_PANEL')
            for n in range(19):box('CORRUGATION',(x+(.08 if x<0 else -.08),2.45,z+.22+n*.30),(.055,4.12,.04),'WALL_DARK')
            box('HIGH_WINDOW',(x,7.05,z+2.9),(.11,3.62,5.58),'GLAZING')
            for n in range(4):box('WINDOW_MULLION',(x,7.05,z+.2+n*1.82),(.19,3.72,.07),'STEEL_STRUCTURE')
            for yy in [5.23,7.05,8.89]:box('WINDOW_TRANSOM',(x,yy,z+2.9),(.2,.075,5.70),'STEEL_STRUCTURE')
            box('UPPER_WALL',(x,10.84,z+2.9),(.16,3.45,5.72),'ROOF_PANEL')
    for z in range(-18,19,6):
        box('ROOF_LONGITUDINAL',(x,12.72,z),(.36,.48,5.9),'STEEL_STRUCTURE')
for z in [-17,-11,-5,1,7,13,18]:
    # Twin roof rafters and open triangular truss.
    beam('ROOF_RAFTER',(-15.4,12.62,z),(0,15.2,z),.28,.28)
    beam('ROOF_RAFTER',(0,15.2,z),(15.4,12.62,z),.28,.28)
    beam('BOTTOM_CHORD',(-15.4,12.20,z),(15.4,12.20,z),.20,.20)
    for x in [-10.3,-5.2,0,5.2,10.3]:
        top=15.2-abs(x)*.165
        beam('TRUSS_VERTICAL',(x,12.2,z),(x,top,z),.11,.11)
        if x<10:beam('TRUSS_DIAGONAL',(x,12.2,z),(x+4.8,15.2-abs(x+4.8)*.165,z),.10,.10)
for z in [-20,20]:
    for x in [-13,-7,7,13]:
        box('END_WALL',(x,5.7,z),(5.9,11.4,.20),'WALL_PANEL')
        for dx in [-2.8,2.8]:box('END_COLUMN',(x+dx,5.75,z),(.22,11.5,.32),'STEEL_STRUCTURE')
    # Open roll-up bay centrally at each end; framing and upper translucent windows.
    box('BAY_HEADER',(0,10.0,z),(8.6,3.1,.24),'WALL_DARK')
    for x in [-4.2,4.2]:box('BAY_JAMB',(x,4.45,z),(.32,8.9,.31),'STEEL_STRUCTURE')
# Roof strips leave skylight gaps for browser sunlight; trusses remain visible.
for z in [-15,-8,-1,6,13,19]:
    for x in [-11.6,11.6]:
        box('ROOF_CLADDING',(x,13.0,z),(7.4,.16,5.3),'ROOF_PANEL')
# Painted lane lines and floor seams. Real-world aspect, no toy base plate.
for z in range(-19,20,3):
    box('FLOOR_JOINT',(0,.002,z),(31.5,.005,.023),'WALL_DARK')
for x in [-2.65,2.65]:
    box('MAIN_AISLE_LINE',(x,.012,0),(.10,.013,37),'SAFETY_YELLOW')
for x in [-12.5,-3.6,3.6,12.5]:
    for z in [-10.8,2.3,10.8]:box('WORK_ZONE_LINE',(x,.012,z),(.10,.013,1.15),'SAFETY_YELLOW')
for z in [-13,11.3]:
    for x in range(-2,3):box('WALKWAY_CROSSING',(x,.014,z),(.63,.014,.30),'PAINT_WHITE')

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
for x in [5.0,6.0,7.1,8.25]:
    box('CASING_HORIZONTAL_SPLIT',(x,2.05,-5.55),(1.15,.12,2.1 if x>7 else 1.4),'DARK_IRON')
    for z in [-6.3,-4.80]:
        cylinder('SPLIT_LINE_BOLT',(x,2.08,z),(x,2.18,z),.065,'GALVANIZED',True)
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
# Industrial ceiling fixtures. Emissive effect is added in runtime.
for z in [-14,-7,0,7,14]:
    for x in [-7.0,0,7.0]:
        box('HIGHBAY_FIXTURE',(x,11.75,z),(.42,.22,.42),'DARK_IRON',True)
        box('HIGHBAY_LUMINOUS',(x,11.61,z),(.33,.045,.33),'PAINT_WHITE',True)

# Original scene data and immutable mesh output.
for o in bpy.context.scene.objects:
    o.select_set(True)
bpy.context.view_layer.objects.active=next(iter(bpy.context.scene.objects))
out=sys.argv[sys.argv.index('--')+1] if '--' in sys.argv else '/tmp/immersive01/plant.glb'
bpy.ops.export_scene.gltf(filepath=out,export_format='GLB',export_yup=True,export_materials='EXPORT',export_animations=False,export_cameras=False,export_lights=False,export_extras=True)
print('SA_ORIGINAL_HALL', len(bpy.context.scene.objects),'objects',len(meshes),'reusable meshes',os.path.getsize(out),'bytes')
