import bpy, bmesh, math, os, urllib.request
from mathutils import Vector, Matrix

OUT = OUTDIR  # injected
TEX = os.path.join(OUT, 'tex'); os.makedirs(TEX, exist_ok=True)
RAW = 'https://raw.githubusercontent.com/thewisemo/thewisemo.github.io/main/kidana-box/hardcover/tex/'
for n in ['lid_top.jpg', 'lid_side_n.jpg', 'lid_side_s.jpg', 'lid_side_w.jpg', 'lid_side_e.jpg', 'acrylic_print.png']:
    p = os.path.join(TEX, n)
    if not os.path.exists(p): urllib.request.urlretrieve(RAW + n, p)

# ---------------------------------------------------------------- reset
sc = bpy.context.scene
for o in list(bpy.data.objects): bpy.data.objects.remove(o, do_unlink=True)
for coll in (bpy.data.meshes, bpy.data.materials, bpy.data.lights, bpy.data.cameras, bpy.data.actions):
    for d in list(coll): coll.remove(d)
for im in list(bpy.data.images): bpy.data.images.remove(im)

def mk(name, bm, link=True):
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    ob = bpy.data.objects.new(name, me)
    if link: sc.collection.objects.link(ob)
    return ob
def cube(name, sx, sy, sz, loc=(0, 0, 0)):
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1.0)
    for v in bm.verts: v.co = Vector((v.co.x * sx, v.co.y * sy, v.co.z * sz))
    o = mk(name, bm); o.location = loc; return o
def cyl(name, r, d, loc=(0, 0, 0)):
    bm = bmesh.new(); bmesh.ops.create_cone(bm, cap_ends=True, segments=48, radius1=r, radius2=r, depth=d)
    o = mk(name, bm); o.location = loc; return o
def plane(name, sx, sy):
    bm = bmesh.new(); bmesh.ops.create_grid(bm, x_segments=1, y_segments=1, size=0.5)
    for v in bm.verts: v.co = Vector((v.co.x * sx, v.co.y * sy, 0))
    return mk(name, bm)
def apply_mods(ob):
    bpy.context.view_layer.update()
    dg = bpy.context.evaluated_depsgraph_get()
    me = bpy.data.meshes.new_from_object(ob.evaluated_get(dg))
    mats = list(ob.data.materials)
    ob.modifiers.clear(); ob.data = me
    if not me.materials:
        for m in mats: me.materials.append(m)
sc.unit_settings.system = 'METRIC'; sc.unit_settings.length_unit = 'MILLIMETERS'
M = 0.001  # mm -> m

# ---------------------------------------------------------------- dimensions (mm) from the print file
BW, BL, BH = 190, 248, 50        # base outer
LW, LL, LH = 195, 253, 49        # lid outer (sits 2 mm on the walls -> 3 mm of the base shows)
T = 2                            # grey board
REVEAL = 3
AW, AH, AT = 129, 165, 5         # acrylic plate
KW, KD, KH = 148, 30, 40         # acrylic base block
SLOT_D = 10
FOAM_H = 40

def img(n):
    return bpy.data.images.load(os.path.join(TEX, n), check_existing=True)

# ---------------------------------------------------------------- materials
def paper_mat(name, image=None):
    m = bpy.data.materials.new(name); m.use_nodes = True
    nt = m.node_tree; b = nt.nodes['Principled BSDF']
    b.inputs['Roughness'].default_value = 0.55
    if 'Coat Weight' in b.inputs: b.inputs['Coat Weight'].default_value = 0.0
    if 'Sheen Weight' in b.inputs: b.inputs['Sheen Weight'].default_value = 0.25
    col = (0.114, 0.044, 0.031, 1)   # #5f3b31 linear
    if image:
        t = nt.nodes.new('ShaderNodeTexImage'); t.image = img(image); t.interpolation = 'Cubic'
        nt.links.new(t.outputs['Color'], b.inputs['Base Color'])
        # gold foil: where the art is bright -> metallic & glossy
        sep = nt.nodes.new('ShaderNodeRGBToBW'); nt.links.new(t.outputs['Color'], sep.inputs[0])
        ramp = nt.nodes.new('ShaderNodeValToRGB'); ramp.color_ramp.elements[0].position = 0.12; ramp.color_ramp.elements[1].position = 0.28
        nt.links.new(sep.outputs[0], ramp.inputs[0])
        nt.links.new(ramp.outputs[0], b.inputs['Metallic'])
        inv = nt.nodes.new('ShaderNodeMapRange'); inv.inputs['To Min'].default_value = 0.55; inv.inputs['To Max'].default_value = 0.22
        nt.links.new(ramp.outputs[0], inv.inputs['Value']); nt.links.new(inv.outputs['Result'], b.inputs['Roughness'])
    else:
        b.inputs['Base Color'].default_value = col
    # fine paper grain
    n = nt.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = 900; n.inputs['Detail'].default_value = 6
    bm = nt.nodes.new('ShaderNodeBump'); bm.inputs['Strength'].default_value = 0.06; bm.inputs['Distance'].default_value = 0.0002
    nt.links.new(n.outputs['Fac'], bm.inputs['Height']); nt.links.new(bm.outputs['Normal'], b.inputs['Normal'])
    return m

def foam_mat():
    m = bpy.data.materials.new('Styrofoam'); m.use_nodes = True
    nt = m.node_tree; b = nt.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (0.86, 0.85, 0.82, 1); b.inputs['Roughness'].default_value = 0.85
    if 'Subsurface Weight' in b.inputs: b.inputs['Subsurface Weight'].default_value = 0.15; b.inputs['Subsurface Radius'].default_value = (0.002, 0.002, 0.002)
    v = nt.nodes.new('ShaderNodeTexVoronoi'); v.inputs['Scale'].default_value = 900
    bm = nt.nodes.new('ShaderNodeBump'); bm.inputs['Strength'].default_value = 0.35; bm.inputs['Distance'].default_value = 0.0004
    nt.links.new(v.outputs['Distance'], bm.inputs['Height']); nt.links.new(bm.outputs['Normal'], b.inputs['Normal'])
    return m

def acrylic_mat():
    m = bpy.data.materials.new('Acrylic'); m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (0.97, 0.99, 1.0, 1); b.inputs['Roughness'].default_value = 0.02
    b.inputs['IOR'].default_value = 1.49
    b.inputs['Transmission Weight'].default_value = 1.0
    try: m.surface_render_method = 'DITHERED'
    except Exception: pass
    return m

def print_mat():
    m = bpy.data.materials.new('AcrylicPrint'); m.use_nodes = True
    nt = m.node_tree; b = nt.nodes['Principled BSDF']
    t = nt.nodes.new('ShaderNodeTexImage'); t.image = img('acrylic_print.png'); t.interpolation = 'Cubic'
    b.inputs['Base Color'].default_value = (0.62, 0.42, 0.21, 1)
    b.inputs['Metallic'].default_value = 1.0; b.inputs['Roughness'].default_value = 0.25
    nt.links.new(t.outputs['Alpha'], b.inputs['Alpha'])
    try: m.surface_render_method = 'DITHERED'
    except Exception: pass
    m.blend_method = 'HASHED' if hasattr(m, 'blend_method') else None
    return m

MP = paper_mat('Paper')
ML = {k: paper_mat('Lid_' + k, f'lid_{k}.jpg') for k in ['top', 'side_n', 'side_s', 'side_w', 'side_e']}
MF = foam_mat(); MA = acrylic_mat(); MPR = print_mat()

# ---------------------------------------------------------------- helpers
def new_obj(name, bm, mats):
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    ob = bpy.data.objects.new(name, me); sc.collection.objects.link(ob)
    for m in mats: me.materials.append(m)
    for p in me.polygons: p.use_smooth = False
    return ob

def add_mod_bevel(ob, w=0.4, seg=3):
    b = ob.modifiers.new('bevel', 'BEVEL'); b.width = w * M; b.segments = seg; b.limit_method = 'ANGLE'; b.harden_normals = True
    return b

def tray(name, W, L, H, t, mats_fn):
    """Open-top tray: outer faces UV-mapped per face; inner faces plain paper (mat 0)."""
    bm = bmesh.new(); uv = bm.loops.layers.uv.new()
    w, l = W / 2 * M, L / 2 * M; h = H * M; tt = t * M
    def quad(pts, mi, uvs):
        vs = [bm.verts.new(p) for p in pts]; f = bm.faces.new(vs); f.material_index = mi
        for lp, u in zip(f.loops, uvs): lp[uv].uv = u
    return bm, uv, quad, (w, l, h, tt)

def box_tray(name, W, L, H, t, outer_mats, lid=False):
    bm = bmesh.new(); uv = bm.loops.layers.uv.new()
    w, l, h, tt = W / 2 * M, L / 2 * M, H * M, t * M
    def quad(pts, mi, uvs=((0, 0), (1, 0), (1, 1), (0, 1))):
        vs = [bm.verts.new(p) for p in pts]; f = bm.faces.new(vs); f.material_index = mi
        for lp, u in zip(f.loops, uvs): lp[uv].uv = u
    wi, li = w - tt, l - tt
    # tray opening points up (z=h). For the lid we build the same and flip it later.
    # bottom outer (z=0, normal -z)  -> 'top' artwork for the lid
    quad([(-w, -l, 0), (-w, l, 0), (w, l, 0), (w, -l, 0)], outer_mats['top'], ((0, 0), (0, 1), (1, 1), (1, 0)) if not lid else ((1, 0), (1, 1), (0, 1), (0, 0)))
    # bottom inner (z=tt, normal +z)
    quad([(-wi, -li, tt), (wi, -li, tt), (wi, li, tt), (-wi, li, tt)], 0)
    # outer walls (normal outward)
    quad([(-w, -l, 0), (w, -l, 0), (w, -l, h), (-w, -l, h)], outer_mats['s'], ((0, 1), (1, 1), (1, 0), (0, 0)) if lid else ((0, 0), (1, 0), (1, 1), (0, 1)))
    quad([(w, l, 0), (-w, l, 0), (-w, l, h), (w, l, h)], outer_mats['n'], ((1, 0), (0, 0), (0, 1), (1, 1)) if lid else ((0, 0), (1, 0), (1, 1), (0, 1)))
    quad([(-w, l, 0), (-w, -l, 0), (-w, -l, h), (-w, l, h)], outer_mats['w'], ((1, 1), (1, 0), (0, 0), (0, 1)) if lid else ((0, 0), (1, 0), (1, 1), (0, 1)))
    quad([(w, -l, 0), (w, l, 0), (w, l, h), (w, -l, h)], outer_mats['e'], ((0, 0), (0, 1), (1, 1), (1, 0)) if lid else ((0, 0), (1, 0), (1, 1), (0, 1)))
    # inner walls (normal inward)
    quad([(wi, -li, tt), (-wi, -li, tt), (-wi, -li, h), (wi, -li, h)], 0)
    quad([(-wi, li, tt), (wi, li, tt), (wi, li, h), (-wi, li, h)], 0)
    quad([(-wi, -li, tt), (-wi, li, tt), (-wi, li, h), (-wi, -li, h)], 0)
    quad([(wi, li, tt), (wi, -li, tt), (wi, -li, h), (wi, li, h)], 0)
    # rim
    quad([(-w, -l, h), (w, -l, h), (wi, -li, h), (-wi, -li, h)], 0)
    quad([(w, -l, h), (w, l, h), (wi, li, h), (wi, -li, h)], 0)
    quad([(w, l, h), (-w, l, h), (-wi, li, h), (wi, li, h)], 0)
    quad([(-w, l, h), (-w, -l, h), (-wi, -li, h), (-wi, li, h)], 0)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-6)
    ob = new_obj(name, bm, [])
    return ob

# base: plain paper everywhere
base = box_tray('Base', BW, BL, BH, T, {'top': 0, 's': 0, 'n': 0, 'w': 0, 'e': 0})
base.data.materials.append(MP)
add_mod_bevel(base, 0.5)

# lid: built opening-up with the artwork on its 'bottom', then flipped so the art faces the sky
lid = box_tray('Lid', LW, LL, LH, T, {'top': 1, 's': 2, 'n': 3, 'w': 4, 'e': 5}, lid=True)
for m in [MP, ML['top'], ML['side_n'], ML['side_s'], ML['side_w'], ML['side_e']]: lid.data.materials.append(m)
add_mod_bevel(lid, 0.6)
# flip about X so z=0 face (art) goes to the top, then origin at the lid's top surface center
me = lid.data
me.transform(Matrix.Rotation(math.pi, 4, 'X'))       # z -> -z, y -> -y
me.transform(Matrix.Translation((0, 0, LH * M)))
# UVs from final geometry: each flap reads correctly once folded down (rotated 180 deg from the flat sheet)
w2, l2, hz = LW / 2 * M, LL / 2 * M, LH * M
uvl = me.uv_layers.active.data
for p in me.polygons:
    mi = p.material_index
    if mi == 0: continue
    for li in p.loop_indices:
        x, y, z = me.vertices[me.loops[li].vertex_index].co
        U, V = (x + w2) / (2 * w2), (y + l2) / (2 * l2)
        if mi == 1: uvl[li].uv = (U, V)
        elif mi == 2: uvl[li].uv = (U, (hz - z) / hz)
        elif mi == 3: uvl[li].uv = (U, z / hz)
        elif mi == 4: uvl[li].uv = (z / hz, V)
        elif mi == 5: uvl[li].uv = ((hz - z) / hz, V)

# ---------------------------------------------------------------- foam insert with the pocket
FW, FL = BW - 2 * T - 1, BL - 2 * T - 1
foam = cube('Foam', FW * M, FL * M, FOAM_H * M)
foam.location = (0, 0, (T + FOAM_H / 2) * M)
foam.data.materials.append(MF)
ftop = T + FOAM_H
# layout along Y: acrylic plate (165) + block (40 tall laid along Y)
total = AH - SLOT_D + KH      # plate sticks out of the slot
y0 = -total / 2               # block end
blk_y = (y0 + KH / 2)          # block center along Y
pl_y = y0 + KH - SLOT_D + AH / 2
blk_floor = ftop - KD - 1      # block lies on its 30 mm side
pl_floor = blk_floor + (KD - AT) / 2
def cutter(sx, sy, sz, loc, cyl=False):
    c = globals()['cyl']('cut', sx / 2 * M, sz * M) if cyl else cube('cut', sx * M, sy * M, sz * M)
    c.location = [v * M for v in loc]; c.display_type = 'WIRE'; c.hide_render = True
    mod = foam.modifiers.new('cut', 'BOOLEAN'); mod.object = c; mod.operation = 'DIFFERENCE'; mod.solver = 'EXACT'
    return c
cuts = [cutter(KW + 2, KH + 2, 60, (0, blk_y, blk_floor + 30)),
        cutter(AW + 2, AH - SLOT_D + 1, 60, (0, pl_y + SLOT_D / 2, pl_floor + 30)),
        cutter(26, 0, 60, (-(AW / 2 + 1), pl_y + 10, pl_floor + 30), cyl=True),
        cutter(26, 0, 60, ((AW / 2 + 1), pl_y + 10, pl_floor + 30), cyl=True)]
apply_mods(foam)
for c in cuts: bpy.data.objects.remove(c, do_unlink=True)
add_mod_bevel(foam, 0.8, 2)
foam.parent = base

# ---------------------------------------------------------------- acrylic: block + plate (assembled, standing, origin at block bottom)
acr = bpy.data.objects.new('Acrylic', None); sc.collection.objects.link(acr)
blk = cube('AcrylicBase', KW * M, KD * M, KH * M, (0, 0, KH / 2 * M))
sl = cube('slot', (AW + 0.4) * M, (AT + 0.2) * M, SLOT_D * 2 * M, (0, 0, KH * M))
mod = blk.modifiers.new('slot', 'BOOLEAN'); mod.object = sl; mod.operation = 'DIFFERENCE'; mod.solver = 'EXACT'
apply_mods(blk); bpy.data.objects.remove(sl, do_unlink=True)
add_mod_bevel(blk, 1.2, 4); blk.data.materials.append(MA); blk.parent = acr

# plate with rounded corners: rounded rect in XZ, extruded along Y
bm = bmesh.new(); r = 5; seg = 10; pts = []
for cx, cz, a0 in [(AW / 2 - r, AH - r, 0), (-AW / 2 + r, AH - r, 90), (-AW / 2 + r, r, 180), (AW / 2 - r, r, 270)]:
    for i in range(seg + 1):
        a = math.radians(a0 + 90 * i / seg); pts.append((cx + r * math.cos(a), cz + r * math.sin(a)))
vs = [bm.verts.new((x * M, -AT / 2 * M, z * M)) for x, z in pts]; f = bm.faces.new(vs)
ext = bmesh.ops.extrude_face_region(bm, geom=[f]); bmesh.ops.translate(bm, vec=(0, AT * M, 0), verts=[v for v in ext['geom'] if isinstance(v, bmesh.types.BMVert)])
bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
plate = new_obj('AcrylicPlate', bm, [MA]); plate.location = (0, 0, (KH - SLOT_D) * M); plate.parent = acr
add_mod_bevel(plate, 0.6, 3)
# printed face (front, -Y), slightly proud of the plate
dec = plane('AcrylicPrint', AW * M, AH * M)
dec.rotation_euler = (math.radians(90), 0, 0); dec.location = (0, (-AT / 2 - 0.05) * M, ((KH - SLOT_D) + AH / 2) * M)
dec.data.materials.append(MPR); dec.parent = acr

# ---------------------------------------------------------------- staging: table, backdrop, lights, world
bm = bmesh.new()
# seamless sweep: flat floor -> curve -> wall at the back (+Y)
prof = [(-3.0, 0)] + [(0.9 + 0.5 * math.sin(math.radians(a)), 0.5 - 0.5 * math.cos(math.radians(a))) for a in range(0, 91, 6)] + [(1.4, 2.5)]
rows = []
for x in (-3.0, 3.0):
    rows.append([bm.verts.new((x, y, z)) for y, z in prof])
for i in range(len(prof) - 1):
    bm.faces.new([rows[0][i], rows[1][i], rows[1][i + 1], rows[0][i + 1]])
bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
floor = mk('Cyc', bm); me = floor.data
for p in me.polygons: p.use_smooth = True
cm = bpy.data.materials.new('Cyc'); cm.use_nodes = True; cb = cm.node_tree.nodes['Principled BSDF']
cb.inputs['Base Color'].default_value = (0.032, 0.026, 0.021, 1); cb.inputs['Roughness'].default_value = 0.42
floor.data.materials.append(cm)

def area(name, loc, size, energy, color, target=(0, 0, 0.06), shape='RECTANGLE', sy=None):
    L = bpy.data.lights.new(name, 'AREA'); L.shape = shape; L.size = size; L.size_y = sy or size; L.energy = energy; L.color = color
    o = bpy.data.objects.new(name, L); sc.collection.objects.link(o); o.location = loc
    d = Vector(target) - Vector(loc); o.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler()
    return o
area('Key', (-0.55, -0.45, 0.75), 0.9, 22, (1.0, 0.93, 0.84), sy=0.6)
area('Rim', (0.35, 0.65, 0.42), 0.5, 60, (1.0, 0.78, 0.48), sy=0.12, target=(0, 0, 0.12))
area('Fill', (0.7, -0.5, 0.25), 0.8, 6, (0.85, 0.9, 1.0))
area('Top', (0, 0.05, 1.1), 0.35, 10, (1, 0.96, 0.9))

w = sc.world or bpy.data.worlds.new('World'); sc.world = w; w.use_nodes = True
bg = w.node_tree.nodes['Background']
try:
    sl_dir = bpy.utils.system_resource('DATAFILES', path='studiolights/world')
    hdr = [f for f in os.listdir(sl_dir) if f.endswith('.exr')]
    pick = next((f for f in hdr if 'interior' in f), hdr[0])
    et = w.node_tree.nodes.new('ShaderNodeTexEnvironment'); et.image = bpy.data.images.load(os.path.join(sl_dir, pick))
    w.node_tree.links.new(et.outputs['Color'], bg.inputs['Color'])
except Exception as e:
    bg.inputs['Color'].default_value = (0.02, 0.018, 0.015, 1)
bg.inputs['Strength'].default_value = 0.04

# ---------------------------------------------------------------- animation
FPS = 24; sc.render.fps = FPS
sc.frame_start, sc.frame_end = 1, 168
def fcurves(ob):
    a = ob.animation_data.action if ob.animation_data else None
    if not a: return []
    if hasattr(a, 'fcurves'): return list(a.fcurves)
    out = []
    for ly in a.layers:
        for st in ly.strips:
            for cb in st.channelbags: out += list(cb.fcurves)
    return out
def key(ob, f, loc=None, rot=None):
    if loc is not None: ob.location = [v * M for v in loc]; ob.keyframe_insert('location', frame=f)
    if rot is not None: ob.rotation_euler = [math.radians(v) for v in rot]; ob.keyframe_insert('rotation_euler', frame=f)

lid_closed_z = BH - LH + T + 0.0     # lid inner ceiling rests on the walls
lid_closed_z = BH + T - LH           # lid bottom edge z -> REVEAL mm of base visible
# lid object origin is at its bottom edge plane (z=0 is the open edge after flip)
key(lid, 1, (0, 0, lid_closed_z), (0, 0, 0))
key(lid, 18, (0, 0, lid_closed_z), (0, 0, 0))
key(lid, 40, (0, 0, lid_closed_z + 95), (0, 0, 0))
key(lid, 62, (232, 40, lid_closed_z + 70), (0, -8, 14))
key(lid, 78, (232, 40, 0.5), (0, 0, 14))      # lies on the table beside the box, art up
key(lid, 168, (232, 40, 0.5), (0, 0, 14))

# acrylic lies in the pocket: rotate standing assembly -90 about X so the plate points to +Y, block bottom faces -Y
lay_z = blk_floor + KD / 2
key(acr, 1, (0, y0, lay_z), (-90, 0, 0))
key(acr, 80, (0, y0, lay_z), (-90, 0, 0))
key(acr, 104, (0, y0 - 10, lay_z + 150), (-90, 0, 0))
key(acr, 130, (0, -18, ftop + 70), (-15, 0, 0))
key(acr, 146, (0, -18, ftop), (0, 0, 0))   # stands on the foam, inside the box
key(acr, 168, (0, -18, ftop), (0, 0, 0))
# lid object's art is on the top already. Smooth easing
for ob in (lid, acr):
    for fc in fcurves(ob):
            for k in fc.keyframe_points: k.interpolation = 'BEZIER'; k.easing = 'AUTO'

# ---------------------------------------------------------------- camera on a turntable rig
rig = bpy.data.objects.new('CamRig', None); sc.collection.objects.link(rig); rig.location = (0.05, 0.01, 0.05)
cam_d = bpy.data.cameras.new('Cam'); cam_d.lens = 58; cam_d.clip_start = 0.005
cam_d.dof.use_dof = True; cam_d.dof.aperture_fstop = 5.6
cam = bpy.data.objects.new('Cam', cam_d); sc.collection.objects.link(cam); sc.camera = cam
cam.parent = rig; cam.location = (0, -0.78, 0.46)
tgt = bpy.data.objects.new('CamTarget', None); sc.collection.objects.link(tgt); tgt.parent = rig; tgt.location = (0, 0, 0.0)
c = cam.constraints.new('TRACK_TO'); c.target = tgt; c.track_axis = 'TRACK_NEGATIVE_Z'; c.up_axis = 'UP_Y'
cam_d.dof.focus_object = tgt
rig.rotation_euler = (0, 0, math.radians(-38)); rig.keyframe_insert('rotation_euler', frame=1)
rig.rotation_euler = (0, 0, math.radians(32)); rig.keyframe_insert('rotation_euler', frame=168)
tgt.location = (0, 0, 0.03); tgt.keyframe_insert('location', frame=1)
tgt.location = (0.06, 0, 0.06); tgt.keyframe_insert('location', frame=80)
tgt.location = (0.03, 0, 0.11); tgt.keyframe_insert('location', frame=168)
cam.location = (0, -0.70, 0.44); cam.keyframe_insert('location', frame=1)
cam.location = (0, -0.86, 0.36); cam.keyframe_insert('location', frame=168)
for fc in fcurves(rig):
    for k in fc.keyframe_points: k.interpolation = 'BEZIER'

# ---------------------------------------------------------------- render settings
r = sc.render; r.resolution_x, r.resolution_y = 1600, 1000; r.resolution_percentage = 100
r.film_transparent = False
sc.view_settings.view_transform = 'AgX'
sc.view_settings.look = 'AgX - Medium High Contrast'
sc.view_settings.exposure = -2.1
sc.render.engine = 'CYCLES'; sc.cycles.device = 'GPU'; sc.cycles.samples = 40; sc.cycles.use_denoising = True
# final pass in the saved .blend also fixed: single-material slots on the acrylic block + foam, UVs on the print plane,
# a non-metallic gold for the UV print, and re-timed camera keys (see kidana-hardcover-box.blend)
result = {'ok': True, 'objects': [o.name for o in sc.objects]}
