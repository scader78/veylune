"""Geometry helpers. Art coordinates are metres, +Y up, +Z forward, viewer right +X."""
from math import pi, sin, cos, atan2, sqrt, exp
from mathutils import Vector as V
from pathlib import Path
from functools import lru_cache
import bpy

BASE = Path(__file__).resolve().parents[2]
OUTPUT = BASE / 'public' / 'models' / 'heroine'
ART = BASE / 'art'
TAU = 2 * pi
X, Y, Z = V((1, 0, 0)), V((0, 1, 0)), V((0, 0, 1))
groups, origins, pieces, materials = {}, {}, {}, {}
collections = {}
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version = 0
ART.mkdir(parents=True, exist_ok=True)
OUTPUT.mkdir(parents=True, exist_ok=True)


def blender(v):
    return v[0], -v[2], v[1]


def layer(name):
    """Separate data by slot in the .blend while retaining one joint hierarchy in glTF."""
    label = '00  Mio / Base'
    for label_id, slot in enumerate(('weapon_', 'shield_', 'outfit_'), 1):
        if name.startswith(slot):
            label = f'{label_id}{name[len(slot)]}  {name.capitalize()}'
            break
    if label not in collections:
        collection = bpy.data.collections.new(label)
        bpy.context.scene.collection.children.link(collection)
        collections[label] = collection
    return collections[label]


def joint(name, origin, parent=None):
    obj = bpy.data.objects.new('Mio' + name, None)
    layer('rig').objects.link(obj)
    obj.empty_display_type = 'PLAIN_AXES'
    obj.empty_display_size = 0.02
    groups[name] = obj
    origins[name] = V(origin)
    if parent:
        obj.parent = groups[parent]
        obj.location = blender(V(origin) - origins[parent])
    else:
        obj.location = blender(origin)


@lru_cache(None)
def color(code):
    if not isinstance(code, str):
        return code
    def linear(v):
        v = v / 255
        return v / 12.92 if v < 0.04045 else ((v + 0.055) / 1.055) ** 2.4
    return tuple(linear(c) for c in bytes.fromhex(code.strip('#'))) + (1.0,)


def mix(a, b, f):
    a, b = color(a), color(b)
    f = min(1, max(0, f))
    return tuple(i + (j-i)*f for i, j in zip(a, b))


def material(name):
    if name in materials:
        return materials[name]
    m = bpy.data.materials.new('Mio_' + name)
    n = m.node_tree.nodes
    bsdf = next(v for v in n if v.type == 'BSDF_PRINCIPLED')
    bsdf.inputs['Roughness'].default_value = {'metal': .38, 'enamel': .26, 'silk': .66,
                                              'satin': .55, 'hair': .68}.get(name, .84)
    bsdf.inputs['Metallic'].default_value = .46 if name == 'metal' else 0
    attr = n.new('ShaderNodeVertexColor')
    attr.layer_name = 'Pigment'
    attr.location = (-560, 280)
    m.node_tree.links.new(attr.outputs['Color'], bsdf.inputs['Base Color'])
    m.use_backface_culling = False
    materials[name] = m
    return m


class Part:
    def __init__(self, pivot, name='body', kind='silk'):
        self.pivot, self.name, self.kind = pivot, name, kind
        self.verts, self.faces, self.colors = [], [], []
        self.object = None
        self.shapes = {}

    def pt(self, p, c):
        self.verts.append(blender(V(p) - origins[self.pivot]))
        self.colors.extend(color(c))
        return len(self.verts)-1

    def rows(self, rows, closed=True, reverse=False, caps=False):
        for a, b in zip(rows, rows[1:]):
            for i in range(len(a) if closed else len(a)-1):
                j = (i+1) % len(a)
                f = (a[i], a[j], b[j], b[i])
                self.faces.append(f[::-1] if reverse else f)
        if caps:
            self.faces.extend((tuple(reversed(rows[0])), tuple(rows[-1])))

    def flush(self):
        if not self.faces:
            return
        name = self.name + '_' + self.pivot + '_' + self.kind
        mesh = bpy.data.meshes.new(name)
        mesh.from_pydata(self.verts, [], self.faces)
        mesh.update()
        mesh.polygons.foreach_set('use_smooth', [True] * len(mesh.polygons))
        attr = mesh.color_attributes.new(name='Pigment', type='FLOAT_COLOR', domain='POINT')
        attr.data.foreach_set('color', self.colors)
        obj = bpy.data.objects.new(name, mesh)
        layer(self.name).objects.link(obj)
        obj.parent = groups[self.pivot]
        mesh.materials.append(material(self.kind))
        self.object = obj
        if self.shapes:
            obj.shape_key_add(name='Basis', from_mix=False)
            for name, deform in self.shapes.items():
                key = obj.shape_key_add(name=name, from_mix=False)
                for i, (x, z, y) in enumerate(self.verts):
                    p = V((x, y, -z)) + origins[self.pivot]
                    key.data[i].co = blender(V(deform(i, *p)) - origins[self.pivot])


def part(pivot, name='body', kind='silk'):
    key = pivot, name, kind
    if key not in pieces:
        pieces[key] = Part(*key)
    return pieces[key]


def loft(out, rings, c, count=24, warp=None, caps=True):
    """Loft horizontal sections (height, width radius, depth radius, optional x, z)."""
    rows = []
    for i, ring in enumerate(rings):
        h, w, d, x, z = (*ring, 0, 0)[:5]
        row = []
        for k in range(count):
            a = k * TAU / count
            p = (x + sin(a)*w, h, z + cos(a)*d)
            if warp:
                p = warp(p, a, i)
            row.append(out.pt(p, c(p, a, i) if callable(c) else c))
        rows.append(row)
    out.rows(rows, caps=caps)


def orb(out, center, scales, c, count=12, vsteps=8, axes=None):
    center = V(center)
    u, v, w = axes or (X, Y, Z)
    rows = []
    for j in range(vsteps+1):
        a = (j/vsteps - 0.5) * (pi-0.002)
        row = []
        for k in range(count):
            b = k * TAU / count
            p = center + scales[0]*cos(a)*sin(b)*u + scales[1]*sin(a)*v + scales[2]*cos(a)*cos(b)*w
            row.append(out.pt(p, c(p, a, b) if callable(c) else c))
        rows.append(row)
    out.rows(rows, caps=True)


def spline(points, steps=4):
    """Cardinal curve through tuples, interpolating radii along with positions."""
    result = []
    for i in range(len(points)-1):
        a, b, c, d = points[max(0, i-1)], points[i], points[i+1], points[min(i+2, len(points)-1)]
        for n in range(steps):
            t = n / steps
            result.append(tuple(b0 + .5*t*((c0-a0) + t*((2*a0-5*b0+4*c0-d0) + t*(3*b0-a0-3*c0+d0)))
                                for a0, b0, c0, d0 in zip(a, b, c, d)))
    result.append(points[-1])
    return result


def tube(out, pts, r, c, segments=7, axis=Z, smooth=1, caps=True):
    """Sweep a variable elliptical cross-section along a curve."""
    pts = spline(pts, smooth) if smooth > 1 else pts
    rows = []
    for j, point in enumerate(pts):
        p = V(point[:3])
        direction = (V(pts[min(j+1, len(pts)-1)][:3])-V(pts[max(0,j-1)][:3])).normalized()
        u = direction.cross(axis)
        if u.length < .01:
            u = direction.cross(Y)
        u.normalize()
        w = u.cross(direction).normalized()
        x = point[3] if len(point)>3 else r
        z = point[4] if len(point)>4 else x
        row = []
        for k in range(segments):
            a = TAU*k/segments
            pos = p + u * (x*sin(a)) + w * (z*cos(a))
            row.append(out.pt(pos, c(pos, a, j/(len(pts)-1)) if callable(c) else c))
        rows.append(row)
    out.rows(rows, caps=caps)


def ring(out, center, radius, thickness, c, n=28, u=X, v=Y, ratio=1):
    p = V(center)
    tube(out, [p + u*(radius*cos(i*TAU/n)) + v*(radius*ratio*sin(i*TAU/n)) for i in range(n+1)],
         thickness, c, segments=6, axis=u.cross(v), caps=False)


def crescent(out, center, radius, c, tilt=0, depth=.32):
    p = V(center)
    u, v = X*cos(tilt) + Y*sin(tilt), Y*cos(tilt) - X*sin(tilt)
    points = []
    for i in range(21):
        a = (i/20 - .5)*pi*1.32
        t = max(.01, cos(a/1.32))
        points.append((*(p + (u*sin(a) - v*cos(a))*radius*(1-depth*.5*t)),
                       radius*depth*.5*t, radius*.12*t))
    tube(out, points, None, c, segments=7)


def panel(out, a, b, c, steps=1, cross=1, reverse=False):
    a = spline(a, steps) if steps>1 else a
    b = spline(b, steps) if steps>1 else b
    rows = []
    for i, (x,y) in enumerate(zip(a,b)):
        row = []
        for j in range(cross+1):
            f = j/cross
            p = V(x).lerp(V(y), f)
            row.append(out.pt(p, c(p, f, i/(len(a)-1)) if callable(c) else c))
        rows.append(row)
    out.rows(rows, closed=False, reverse=reverse)


def finish():
    for out in pieces.values():
        out.flush()
    bpy.context.view_layer.update()
    target = OUTPUT / 'mio.glb'
    # Build in a sibling file so a hot reload never sees a half-written binary.
    temp = ART / 'mio-export.glb'
    result = bpy.ops.export_scene.gltf(filepath=str(temp), export_format='GLB', export_yup=True,
                                       export_vertex_color='ACTIVE', export_all_vertex_colors=False,
                                       export_morph=True, export_morph_normal=False,
                                       export_animations=False, export_extras=True)
    if result != {'FINISHED'} or temp.stat().st_size < 10000:
        raise RuntimeError('GLB export failed')
    temp.replace(target)
    for name, collection in collections.items():
        if name[1] != '0':
            bpy.context.view_layer.layer_collection.children[name].hide_viewport = True
            collection.hide_render = True
    # The editor opens at a useful distance in vertex-colour mode.
    for screen in bpy.data.screens:
        for area in screen.areas:
            if area.type == 'VIEW_3D':
                space = area.spaces.active
                space.shading.type = 'SOLID'
                space.shading.color_type = 'VERTEX'
                space.overlay.show_extras = False
                space.overlay.show_relationship_lines = False
                space.overlay.show_floor = False
                space.overlay.show_cursor = False
                region = space.region_3d
                region.view_location = (0, 0, .965)
                region.view_distance = 3.45
                region.view_rotation = V((-.34, .95, -.07)).to_track_quat('-Z','Y')
    bpy.context.scene.view_settings.view_transform = 'Standard'
    bpy.ops.wm.save_as_mainfile(filepath=str(ART / 'mio.blend'), compress=True)
    print('MIO', 'parts', len(pieces), 'vertices', sum(len(v.verts) for v in pieces.values()),
          'triangles', sum(sum(len(f)-2 for f in v.faces) for v in pieces.values()),
          'bytes', target.stat().st_size)
