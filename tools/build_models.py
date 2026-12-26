# blender -b -Y [akm.blend] --python build_models.py -- <mode> <rawDir> <outDir>
import bpy, sys, os, math, random
from mathutils import Vector, noise
import numpy as np
mode, raw, out = sys.argv[sys.argv.index('--')+1:][:3]
os.makedirs(out, exist_ok=True)

def export(objs, path, size=None):
    if size:
        for i in bpy.data.images:
            if i.size[0] > size: i.scale(size, max(1, i.size[1]*size//i.size[0]))
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs: o.select_set(True)
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', use_selection=True, export_image_format='WEBP',
        export_image_quality=88, export_yup=True, export_animations=False, export_apply=False)

def join(objs, name):
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs: o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    if len(objs) > 1: bpy.ops.object.join()
    o = bpy.context.view_layer.objects.active; o.name = name; o.data.name = name
    return o

if mode == 'akm':
    o = bpy.data.objects['AKM']; bpy.context.view_layer.objects.active = o; o.select_set(True)
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    # Pack AO / roughness / metalness into one glTF-style texture.
    def px(n):
        i = bpy.data.images[n]; a = np.empty(i.size[0]*i.size[1]*4, np.float32); i.pixels.foreach_get(a); return a.reshape(-1, 4)
    ao, ro, me = px('Material_AmbientOcclusion.png'), px('Material_Roughness.png'), px('Material_Metallic.png')
    arm = np.ones_like(ao); arm[:,0] = ao[:,0]; arm[:,1] = ro[:,0]; arm[:,2] = me[:,0]
    im = bpy.data.images.new('akm_arm', 4096, 4096); im.colorspace_settings.name = 'Non-Color'; im.pixels.foreach_set(arm.ravel()); im.pack()
    m = bpy.data.materials.new('akm'); m.use_nodes = True; nt = m.node_tree; b = nt.nodes['Principled BSDF']
    def tex(img, nc):
        n = nt.nodes.new('ShaderNodeTexImage'); n.image = img
        if nc: img.colorspace_settings.name = 'Non-Color'
        return n
    nt.links.new(tex(bpy.data.images['Material_BaseColor.png'], False).outputs[0], b.inputs['Base Color'])
    nm = nt.nodes.new('ShaderNodeNormalMap'); nt.links.new(tex(bpy.data.images['Material_Normal.png'], True).outputs[0], nm.inputs[1]); nt.links.new(nm.outputs[0], b.inputs['Normal'])
    sp = nt.nodes.new('ShaderNodeSeparateColor'); nt.links.new(tex(im, True).outputs[0], sp.inputs[0])
    nt.links.new(sp.outputs[1], b.inputs['Roughness']); nt.links.new(sp.outputs[2], b.inputs['Metallic'])
    o.data.materials[0] = m
    bpy.ops.mesh.separate(type='LOOSE')
    parts = {'mag': [], 'bolt': [], 'trigger': [], 'selector': [], 'body': []}
    for p in [x for x in bpy.data.objects if x.type == 'MESH']:
        c = np.array([v.co[:] for v in p.data.vertices]); mn, mx = c.min(0), c.max(0)
        near = lambda a, b: all(abs(x-y) < .004 for x, y in zip(a, b))
        if near(mn, (-.015,-.071,-.223)): k = 'mag'
        elif near(mn, (-.015,-.06,.007)) and mx[1] > .3: k = 'bolt'
        elif near(mn, (-.003,-.143,-.064)): k = 'trigger'
        elif near(mn, (.016,-.178,-.023)) or near(mn, (.019,-.175,-.008)): k = 'selector'
        else: k = 'body'
        parts[k].append(p)
    print('PARTS', {k: len(v) for k, v in parts.items()})
    objs = [join(v, k) for k, v in parts.items()]
    # Pivots: the magazine rocks around its front lug, the trigger and selector around their pins.
    piv = {'mag': (0,.075,-.03), 'trigger': (0,-.125,-.033), 'selector': (.018,-.17,-.003)}
    for ob in objs:
        if ob.name in piv:
            bpy.context.scene.cursor.location = piv[ob.name]
            bpy.ops.object.select_all(action='DESELECT'); ob.select_set(True); bpy.context.view_layer.objects.active = ob
            bpy.ops.object.origin_set(type='ORIGIN_CURSOR')
    export(objs, f'{out}/akm_4k.glb'); export(objs, f'{out}/akm_2k.glb', 2048); export(objs, f'{out}/akm_1k.glb', 1024)

if mode == 'hands':
    for side in ('left', 'right'):
        bpy.ops.wm.read_factory_settings(use_empty=True)
        bpy.ops.import_scene.gltf(filepath=f'{raw}/{side}.glb')
        arm = next(o for o in bpy.data.objects if o.type == 'ARMATURE'); h = next(o for o in bpy.data.objects if 'hand' in o.name.lower() and o.type == 'MESH')
        for i in [o for o in bpy.data.objects if o.name.startswith('Icosphere')]: bpy.data.objects.remove(i)
        bpy.context.view_layer.objects.active = h
        # Subdivide once and inflate slightly: a bare hand becomes a snug glove.
        s = h.modifiers.new('s', 'SUBSURF'); s.levels = 1
        d = h.modifiers.new('d', 'DISPLACE'); d.strength = .0016; d.mid_level = 0
        while h.modifiers[0].name != 's': bpy.ops.object.modifier_move_up(modifier='s')
        h.modifiers.move(h.modifiers.find('d'), 1)
        bpy.ops.object.modifier_apply(modifier='s'); bpy.ops.object.modifier_apply(modifier='d')
        h.name = 'glove'
        for p in h.data.polygons: p.use_smooth = True
        print('HAND', side, len(h.data.vertices), [m.type for m in h.modifiers])
        m = bpy.data.materials.new('glove'); h.data.materials.clear(); h.data.materials.append(m)
        export([arm, h], f'{out}/glove_{side}.glb')
    # Sleeve: runs from the wrist (origin) along +Y (three: -Z), with cloth folds that bunch at the cuff.
    bpy.ops.wm.read_factory_settings(use_empty=True)
    N, M, L = 72, 120, .40; vs, uv, fs = [], [], []
    for j in range(M+1):
        t = j/M; y = t*L
        r = .037 + .017*min(1, t*1.4)**.8 + .010*max(0, t-.45)
        cuff = max(0, 1-t/.09)
        for i in range(N):
            a = i/N*2*math.pi; ca, sa = math.cos(a), math.sin(a)
            p = Vector((ca*.9, y*17, sa*.9))
            f = noise.noise(p*1.1+Vector((3, 0, 1)))*.0065 + noise.noise(Vector((ca*1.6, y*46+math.sin(a*2)*.9, sa*1.6)))*.0032 + abs(noise.noise(Vector((ca*2.1, y*28, sa*2.1+7))))*.0045
            rr = r + f*(1-cuff) - cuff*.0025 + (.0022 if .085 < t < .097 else 0)
            vs.append((ca*rr, y, sa*rr*.92))
    for j in range(M):
        for i in range(N):
            k = (i+1) % N; fs.append((j*N+i, (j+1)*N+i, (j+1)*N+k, j*N+k)); uv += [(i/N*4, j/M*5), (i/N*4, (j+1)/M*5), ((i+1)/N*4, (j+1)/M*5), ((i+1)/N*4, j/M*5)]
    me = bpy.data.meshes.new('sleeve'); me.from_pydata(vs, [], fs); u = me.uv_layers.new()
    for i, c in enumerate(uv): u.data[i].uv = c
    for p in me.polygons: p.use_smooth = True
    me.validate(); o = bpy.data.objects.new('sleeve', me); bpy.context.collection.objects.link(o)
    bpy.context.view_layer.objects.active = o; o.select_set(True); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.normals_make_consistent(inside=False); bpy.ops.object.mode_set(mode='OBJECT')
    me.materials.append(bpy.data.materials.new('sleeve')); export([o], f'{out}/sleeve.glb')

if mode == 'props':
    # name: (source, [object-name prefixes or None for all], max triangles)
    J = {
     'barrier': ('concrete_road_barrier_02', None, 5000), 'barrel_a': ('Barrel_01', None, 3000), 'barrel_b': ('barrel_03', None, 3000),
     'crate_wood': ('wooden_crate_02', None, 5000), 'crate_mil': ('wooden_military_crate', None, 9000),
     'crate_green': ('old_military_crate', ['old_military_crate_a','old_military_crate_latch_a','old_military_crate_lid_a','old_military_crate_loop_a'], 8000),
     'ammo_box': ('ammo_box', None, 4500), 'car': ('covered_car', None, 13000), 'tyre': ('old_tyre', None, 3000),
     'trash_can': ('metal_trash_can', ['metal_trash_can_rust'], 6000), 'fence': ('modular_chainlink_fence', ['=modular_chainlink_fence_double','=modular_chainlink_fence_post'], 5000),
     'street_lamp': ('street_lamp_02', None, 7000), 'wall_lamp': ('industrial_wall_lamp', None, 4500), 'hang_lamp': ('hanging_industrial_lamp', None, 6000),
     'shutter': ('rollershutter_door', ['=rollershutter_door'], 1200), 'trashbag': ('trashbag', None, 4500), 'jerrycan': ('metal_jerrycan_green', None, 5000),
     'cardboard': ('cardboard_box_01', None, 4000), 'propane': ('propane_tank', None, 4000), 'tool_cart': ('tool_cart', None, 9000),
     'chair': ('plastic_monobloc_chair_01', None, 3400), 'tool_chest': ('metal_tool_chest', None, 7000),
     'cement': ('cement_bag', None, 1800), 'wine': ('wine_barrel_01', None, 3500), 'table': ('wooden_table_02', None, 3500), 'hydrant': ('fire_hydrant', None, 4000), 'aircon': ('exterior_aircon_unit', None, 4000),
     'deadtree': ('dead_tree_trunk', None, 7000), 'utility': ('utility_box_01', None, 3500), 'basket': ('wicker_basket_01', None, 4500), 'planter': ('planter_box_01', None, 3000), 'ladder': ('wooden_ladder', None, 3000), 'old_lamp': ('street_lamp_01', None, 6000), 'manhole': ('water_manhole_cover', None, 1500) }
    pick = os.environ.get('PROPS', '').split(',') if os.environ.get('PROPS') else list(J)
    for name in pick:
        src, pre, budget = J[name]
        bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=f'{raw}/{src}/{src}.gltf')
        ms = [o for o in bpy.data.objects if o.type == 'MESH' and (pre is None or any((o.name == p[1:]) if p[0] == '=' else o.name.startswith(p) for p in pre))]
        if name == 'fence':  # snap the post to the left end of the 2 m panel
            for o in ms:
                if o.name.endswith('post'): o.location.x += 0; o.location.y -= 1
        for q in ms: q.data = q.data.copy()
        o = join(ms, name); bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
        c = np.array([v.co[:] for v in o.data.vertices]); mn, mx = c.min(0), c.max(0)
        zoff = mx[2] if name == 'hang_lamp' else (0 if name in ('wall_lamp', 'street_lamp') else mn[2])
        yoff = 0 if name in ('wall_lamp', 'street_lamp', 'shutter', 'old_lamp', 'aircon', 'utility') else (mn[1]+mx[1])/2
        o.data.transform(__import__('mathutils').Matrix.Translation((-(mn[0]+mx[0])/2, -yoff, -zoff)))
        tris = sum(len(p.vertices)-2 for p in o.data.polygons)
        if tris > budget:
            d = o.modifiers.new('d', 'DECIMATE'); d.ratio = budget/tris; bpy.ops.object.modifier_apply(modifier='d')
        for m in o.data.materials: m['src'] = src
        print('PROP', name, tris, '->', sum(len(p.vertices)-2 for p in o.data.polygons), 'size', [round(float(a), 3) for a in mx-mn])
        export([o], f'{out}/{name}_2k.glb'); export([o], f'{out}/{name}_1k.glb', 1024)
