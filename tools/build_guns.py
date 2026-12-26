# blender -b -Y [file.blend] --python tools/build_guns.py -- <item> <downloadsDir> <outDir>
# Brings every weapon into one convention: metres, barrel along +Y (three.js -Z), bore at z=0, trigger at y=-0.125, moving parts as separate objects.
import bpy, sys, os, math
import numpy as np
from mathutils import Matrix, Vector
item, D, out = sys.argv[sys.argv.index('--')+1:][:3]; os.makedirs(out, exist_ok=True)
def sel(objs):
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs: o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
def join(objs, name):
    sel(objs)
    if len(objs) > 1: bpy.ops.object.join()
    o = bpy.context.view_layer.objects.active; o.name = name; o.data.name = name; return o
def co(o): return np.array([o.matrix_world @ v.co for v in o.data.vertices])
def apply_all(objs):
    for o in objs: o.data = o.data.copy()
    for o in objs:
        m = o.matrix_world.copy(); o.parent = None; o.data.transform(m); o.matrix_world = Matrix()
        o.modifiers.clear(); o.vertex_groups.clear()
def xf(objs, m):
    for o in objs: o.data.transform(m)
def export(objs, path, size=None):
    if size:
        for i in bpy.data.images:
            if i.size[0] > size: i.scale(size, max(1, i.size[1]*size//i.size[0]))
    sel(objs); bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', use_selection=True, export_image_format='WEBP', export_image_quality=88, export_yup=True, export_animations=False, export_apply=False)
def pivot(o, p):
    bpy.context.scene.cursor.location = p; sel([o]); bpy.ops.object.origin_set(type='ORIGIN_CURSOR')
def report(objs):
    for o in objs:
        c = co(o); print('PART', o.name, len(o.data.vertices), [round(float(x), 4) for x in c.min(0)], [round(float(x), 4) for x in c.max(0)], [m.name for m in o.data.materials if m])
def shot(objs, name):
    s = bpy.context.scene
    for o in s.objects: o.hide_render = o not in objs
    A = np.concatenate([co(o) for o in objs]); c = Vector((A.min(0)+A.max(0))/2); r = float(np.linalg.norm(A.max(0)-A.min(0)))/2
    s.render.engine = 'BLENDER_WORKBENCH'; s.display.shading.light = 'STUDIO'; s.display.shading.color_type = 'TEXTURE'; s.display.shading.show_cavity = True; s.render.resolution_x = 900; s.render.resolution_y = 560
    cd = bpy.data.cameras.new('c'); cd.type = 'ORTHO'; cd.ortho_scale = r*2.05; cd.clip_start = .001; cam = bpy.data.objects.new('c', cd); s.collection.objects.link(cam); s.camera = cam
    cam.location = c + Vector((r*4, 0, 0)); cam.rotation_euler = (math.pi/2, 0, math.pi/2)
    if hasattr(s.render.image_settings, 'media_type'): s.render.image_settings.media_type = 'IMAGE'
    s.render.image_settings.file_format = 'PNG'; s.render.filepath = f'{D}/../insp/out_{name}.png'; bpy.ops.render.render(write_still=True)
def mat_from(name, diff, nor=None, rough=.5, metal=0.):
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; b = nt.nodes['Principled BSDF']; b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal
    def tex(p, nc):
        n = nt.nodes.new('ShaderNodeTexImage'); n.image = bpy.data.images.load(p)
        if nc: n.image.colorspace_settings.name = 'Non-Color'
        return n
    if diff: nt.links.new(tex(diff, False).outputs[0], b.inputs['Base Color'])
    if nor: q = nt.nodes.new('ShaderNodeNormalMap'); nt.links.new(tex(nor, True).outputs[0], q.inputs['Color']); nt.links.new(q.outputs[0], b.inputs['Normal'])
    return m
def meshes(): return [o for o in bpy.context.scene.objects if o.type == 'MESH']
R = Matrix.Rotation
if item in ('sniper', 'pistol'):
    bpy.ops.wm.read_factory_settings(use_empty=True); src = 'bolt_action_rifle_7_62' if item == 'sniper' else 'service_pistol'; bpy.ops.import_scene.gltf(filepath=f'{D}/../ph/{src}/{src}.gltf'); M = {o.name.replace(src+'_', ''): o for o in meshes()}
    if item == 'pistol':
        for k in list(M):
            if k.endswith('_b') or k in ('magazine_empty', 'bullet'): bpy.data.objects.remove(M.pop(k))
    apply_all(list(M.values())); xf(list(M.values()), R(math.pi/2, 4, 'Z'))
    body = M[src if item == 'sniper' else 'pistol_a']; tr = M['trigger' if item == 'sniper' else 'trigger_a']; c = co(body); tip = c[c[:, 1] > c[:, 1].max()-.004]; t = co(tr); T = Vector((0, -.125-float((t[:, 1].min()+t[:, 1].max())/2), -float((tip[:, 2].min()+tip[:, 2].max())/2 if item == 'pistol' else np.median(tip[:, 2])))); xf(list(M.values()), Matrix.Translation(T)); print('SHIFT', list(T))
    if item == 'sniper':
        # the box magazine is a loose piece of the receiver mesh
        sel([body]); bpy.ops.mesh.separate(type='LOOSE'); parts = [o for o in meshes() if o not in [M[k] for k in M if k != src]]; mag = []; rest = []
        for p in parts: q = co(p); mn, mx = q.min(0), q.max(0); (mag if mn[1] > -.105 and mx[1] < .04 and mn[2] < -.064 else rest).append(p)
        for p in mag: q = co(p); print('MAGPIECE', len(q), [round(float(x), 3) for x in q.min(0)], [round(float(x), 3) for x in q.max(0)])
        bul = M['bullet_54mm']; objs = [join(rest, 'body'), join([M['bolt_a']], 'bolt'), join([M['bolt_b']], 'boltback'), join([tr], 'trigger'), join([M['scope']], 'scope'), join([M['wrap']], 'wrap'), join([bul], 'round')]
        if mag: objs.append(join(mag, 'mag'))
    else:
        mg = M['magazine_loaded']; objs = [join([body], 'body'), join([M['slide_a']], 'bolt'), join([M['hammer_a']], 'hammer'), join([tr], 'trigger'), join([mg], 'mag')]
        b = co(objs[0]); lo = b[b[:, 2] < b[:, 2].min()+.012]; m = co(objs[4]); ml = m[m[:, 2] < m[:, 2].min()+.012]; dy = float((lo[:, 1].min()+lo[:, 1].max())/2-(ml[:, 1].min()+ml[:, 1].max())/2); xf([objs[4]], Matrix.Translation((0, dy, -.004))); print('MAGSHIFT', dy)
if item == 'deagle':
    bpy.ops.wm.open_mainfile(filepath=f'{D}/deagle/x/Export/Desert Eagle Export.blend', use_scripts=False); M = {o.name: o for o in meshes()}
    for o in M.values(): o.hide_set(False); o.hide_render = False; o.hide_viewport = False
    apply_all(list(M.values())); S = .0587; xf(list(M.values()), R(math.pi, 4, 'Z') @ Matrix.Scale(S, 4)); br = co(M['Barrel']); t = co(M['Trigger']); T = Vector((0, -.125-float((t[:, 1].min()+t[:, 1].max())/2), -float(br[:, 2].min()*.42+br[:, 2].max()*.58))); xf(list(M.values()), Matrix.Translation(T)); print('SHIFT', list(T))
    J = lambda n, *k: join([M[x] for x in k], n); objs = [J('body', 'Frame', 'Barrel', 'Ironsights Front', 'FrameScews', 'Slide Stop', 'Grip', 'Grip.Screws'), J('bolt', 'Slide', 'Bolt', 'Ironsights Back', 'Safety', 'Safety Screw'), J('hammer', 'Hammer'), J('trigger', 'Trigger'), J('mag', 'Magazine', 'Bullets')]
    # the exporter cannot bake height maps: keep only a real normal map (the bevel bake) behind the Normal input
    for m in {m for o in objs for m in o.data.materials if m}:
        nt = m.node_tree; b = next((n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED'), None)
        if not b: continue
        bake = next((n for n in nt.nodes if n.type == 'TEX_IMAGE' and n.image and 'evel' in n.image.name), None); print('MAT', m.name, [n.image.name for n in nt.nodes if n.type == 'TEX_IMAGE' and n.image])
        for l in list(b.inputs['Normal'].links): nt.links.remove(l)
        if bake: bake.image.colorspace_settings.name = 'Non-Color'; q = nt.nodes.new('ShaderNodeNormalMap'); nt.links.new(bake.outputs[0], q.inputs['Color']); nt.links.new(q.outputs[0], b.inputs['Normal'])
if item == 'smg':
    bpy.ops.wm.open_mainfile(filepath=f'{D}/uzi/uzi.blend', use_scripts=False); M = {o.name: o for o in meshes()}; dg = bpy.context.evaluated_depsgraph_get()
    for k in ('Body', 'Mag'):
        o = M[k]; me = bpy.data.meshes.new_from_object(o.evaluated_get(dg)); o.modifiers.clear(); o.data = me
    sup = co(M['Cylinder']); axis = float((sup[:, 2].min()+sup[:, 2].max())/2); ax_y = float((sup[:, 1].min()+sup[:, 1].max())/2); bpy.data.objects.remove(M.pop('Cylinder')); apply_all(list(M.values()))
    S = .0535; m0 = R(-math.pi/2, 4, 'Z') @ Matrix.Scale(S, 4) @ Matrix.Translation((0, -ax_y, -axis)); xf(list(M.values()), m0); b = co(M['Body'])
    sel([M['Body']]); bpy.ops.mesh.separate(type='LOOSE'); parts = [o for o in meshes() if o is not M['Mag']]
    T = Vector((0, -.125-float(os.environ.get('TRIG', '0.039')), 0)); body = join(parts, 'body'); objs = [body, join([M['Mag']], 'mag')]; xf(objs, Matrix.Translation(T))
    bm = bpy.data.meshes.new('barrel'); y0 = float(co(body)[:, 1].max()); vs, fs = [], []; prof = [(y0-.02, .0085), (y0+.012, .0085), (y0+.012, .0072), (y0+.030, .0072), (y0+.030, .0048), (y0+.005, .0046)]
    for y, r in prof: vs += [(math.cos(a/20*2*math.pi)*r, y, math.sin(a/20*2*math.pi)*r) for a in range(20)]
    for j in range(len(prof)-1):
        for i in range(20): k = (i+1) % 20; fs.append((j*20+i, j*20+k, (j+1)*20+k, (j+1)*20+i))
    bm.from_pydata(vs, [], fs); bo = bpy.data.objects.new('barrel', bm); bpy.context.scene.collection.objects.link(bo); objs[0] = body = join([body, bo], 'body')
    # cocking handle on top as the moving part
    hd = bpy.data.meshes.new('bolt'); bpy.ops.mesh.primitive_cylinder_add(vertices=20, radius=.0075, depth=.012, location=(0, y0-.075, .0425)); h = bpy.context.object; bpy.ops.mesh.primitive_cylinder_add(vertices=16, radius=.004, depth=.012, location=(0, y0-.075, .033)); h2 = bpy.context.object; apply_all([h, h2]); objs.append(join([h, h2], 'bolt'))
    st = bpy.data.materials.new('steel'); pl = bpy.data.materials.new('plastic')
    for o in objs:
        o.data.materials.clear(); o.data.materials.append(st); sel([o]); bpy.ops.object.shade_auto_smooth(angle=math.radians(35)) if hasattr(bpy.ops.object, 'shade_auto_smooth') else None
        dg = bpy.context.evaluated_depsgraph_get(); me = bpy.data.meshes.new_from_object(o.evaluated_get(dg)); o.modifiers.clear(); o.data = me; o.data.name = o.name
if item == 'knife':
    bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.wm.obj_import(filepath=f'{D}/knife2/x/Knife.obj'); M = meshes(); apply_all(M); o = join(M, 'body'); c = co(o); e = c.max(0)-c.min(0); a = int(np.argmax(e)); print('KNIFE ext', e, 'axis', a)
    m = Matrix() if a == 1 else R(-math.pi/2, 4, 'Z') if a == 0 else R(-math.pi/2, 4, 'X'); xf([o], Matrix.Scale(.30/float(e[a]), 4) @ m); c = co(o); mid = (c.min(0)+c.max(0))/2; xf([o], Matrix.Translation((-float(mid[0]), -float(mid[1]), -float(mid[2])))); o.data.materials.clear(); o.data.materials.append(mat_from('knife', f'{D}/knife2/x/Knife_Diffuse.png', f'{D}/knife2/x/Knife_Normal.png', .42, .55)); objs = [o]
if item == 'nades':
    bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=f'{D}/mk2/x/mk2_grenade.glb'); M = {o.name: o for o in meshes()}; apply_all(list(M.values())); frag = join([M['GrenadeBody'], M['GrenadeTop']], 'frag'); pin = join([M['GrenadePin'], M['GrenadeRing']], 'frag_pin'); lev = join([M['GrenadeSwitch']], 'frag_lever'); before = set(meshes())
    bpy.ops.wm.obj_import(filepath=f'{D}/gren/Grenades.obj'); G = {o.name: o for o in meshes() if o not in before}; apply_all(list(G.values())); print('G', list(G)); groups = {'smoke': (-3.4, -1.45), 'flash': (.7, 2.7)}; objs = [frag, pin, lev]
    for n, (a, b) in groups.items():
        g = [o for o in meshes() if o not in before and o not in objs and ('Cylinder' in o.name or 'Cube' in o.name or 'Torus' in o.name)]; g = [o for o in g if a <= co(o)[:, 0].mean() <= b]; C = np.concatenate([co(o) for o in g]); H = float(C[:, 2].max()-C[:, 2].min()); body = [o for o in g if len(o.data.vertices) > 1000][0]; bc = co(body); cx, cy = float(bc[:, 0].mean()), float(bc[:, 1].mean()); s = .132/H
        xf(g, Matrix.Scale(s, 4) @ Matrix.Translation((-cx, -cy, -float((C[:, 2].min()+C[:, 2].max())/2)))); ring = [o for o in g if 'Torus' in o.name or (len(o.data.vertices) == 64)]; lever = [o for o in g if len(o.data.vertices) == 372]; main = [o for o in g if o not in ring and o not in lever]; mm = bpy.data.materials.new(n+'_can'); mt = bpy.data.materials.new('steel')
        for q, nm, mat in ((main, n, mm), (ring, n+'_pin', mt), (lever, n+'_lever', mt)):
            if not q: continue
            j = join(q, nm); j.data.materials.clear(); j.data.materials.append(mat); t = sum(len(p.vertices)-2 for p in j.data.polygons)
            for p in j.data.polygons: p.use_smooth = True
            objs.append(j)
if item.startswith('mil') or item == 'civil':
    bpy.ops.wm.read_factory_settings(use_empty=True); n = 'Business_Male_01' if item == 'civil' else 'Military_Male_0'+item[-1]; F = f'{D}/rb/{n}'; bpy.ops.import_scene.fbx(filepath=f'{F}/Export/{n}.fbx', use_anim=False); arm = next(o for o in bpy.context.scene.objects if o.type == 'ARMATURE'); ms = meshes(); T = os.listdir(F+'/Textures'); print('TEX', T)
    for m in {m for o in ms for m in o.data.materials if m}:
        base = m.name.split('.')[0]; part = base.split('_', 1)[1]; d = next((t for t in T if f'_{part}_color' in t), None); nn = next((t for t in T if f'_{part}_normal' in t), None); nt = m.node_tree if m.use_nodes else None; new = mat_from(part, f'{F}/Textures/{d}' if d else None, f'{F}/Textures/{nn}' if nn else None, .82 if part != 'head' else .55, 0)
        for o in ms:
            for i, q in enumerate(o.data.materials):
                if q == m: o.data.materials[i] = new
    for i in bpy.data.images:
        k = 1024 if 'body' in i.name or 'head' in i.name else 512
        if 'color' in i.name and 'body' in i.name: k = 2048
        if i.size[0] > k: i.scale(k, max(1, i.size[1]*k//i.size[0]))
    b = arm.data.bones; print('BONES', [x.name for x in b if not any(q in x.name for q in ('Mouth', 'Lip', 'lip', 'Brow', 'Eye', 'Mass', 'Can', 'Cheek', 'Tongue', 'Jaw'))])
    for o in ms: o.name = 'soldier'
    sel([arm]+ms); bpy.ops.export_scene.gltf(filepath=f'{out}/{item}.glb', export_format='GLB', use_selection=True, export_image_format='WEBP', export_image_quality=85, export_yup=True, export_animations=False, export_skins=True); shot(ms, item); sys.exit(0)
report(objs)
if item == 'nades': export(objs, f'{out}/nades.glb', 1024); shot(objs, item); sys.exit(0)
shot(objs, item)
for o in objs:
    if o.name == 'trigger': c = co(o); pivot(o, (0, float(c[:, 1].mean()), float(c[:, 2].max())))
    if o.name == 'hammer': c = co(o); pivot(o, (0, float(c[:, 1].mean()), float(c[:, 2].min()+.004)))
    if o.name == 'mag': c = co(o); pivot(o, (0, float(c[:, 1].mean()), float(c[:, 2].max())))
export(objs, f'{out}/{item}_2k.glb', 2048); export(objs, f'{out}/{item}_1k.glb', 1024)
