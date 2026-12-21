"""Blender mesh tools for Cold Signal. Millimetres, +Y forward and +Z up."""

from math import cos, sin, tau
from pathlib import Path

import bmesh
import bpy
from mathutils import Vector as V, geometry

# Build in millimetres, along Blender +Y. glTF maps +Y to -Z and +Z to +Y.
X, Y, Z = V((1, 0, 0)), V((0, 1, 0)), V((0, 0, 1))
bpy.ops.wm.read_factory_settings(use_empty=True)
materials = []
shades = {}


def finish(name, metal, rough, palette):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    shader = mat.node_tree.nodes.get("Principled BSDF")
    shader.inputs["Metallic"].default_value = metal
    shader.inputs["Roughness"].default_value = rough
    attr = mat.node_tree.nodes.new("ShaderNodeVertexColor")
    attr.layer_name = "Enamel"
    mat.node_tree.links.new(attr.outputs[0], shader.inputs["Base Color"])
    for color in palette.split():
        shades[color] = len(materials)
    materials.append(mat)
    return palette.split()


verts, faces, normals, colors, slots, lookup = [], [], [], [], [], {}


def face(points, color, ns=None, tint=None):
    if ns is None:
        ns = [geometry.normal(points)] * len(points)
    indices = []
    for i, (p, n) in enumerate(zip(points, ns)):
        rgb = tint[i] if tint else color
        key = tuple(p), tuple(n), rgb
        if key not in lookup:
            lookup[key] = len(verts)
            verts.append(p * .001)
            normals.append(n)
            colors.append(tuple(v / 255 for v in bytes.fromhex(rgb)) + (1,))
        indices.append(lookup[key])
    faces.append(indices)
    slots.append(shades.get(color, 0))


def plate(path, lo, hi, color, bevel=0, axes=(Y, Z, X), origin=(0, 0, 0)):
    u, v, w = axes
    outline = [V(origin) + u * a + v * b for a, b in path]
    if geometry.normal(outline).dot(w) < 0:
        outline.reverse()
    a, b = [[p + w * t for p in outline] for t in (lo, hi)]
    polygons = [a[::-1], b] + [[a[i-1], a[i], b[i], b[i-1]] for i in range(len(a))]
    if not bevel:
        for poly in polygons:
            face(poly, color)
        return
    bm = bmesh.new()
    points = {tuple(p): bm.verts.new(p) for p in a + b}
    for poly in polygons:
        bm.faces.new([points[tuple(p)] for p in poly])
    bmesh.ops.bevel(bm, geom=list(bm.edges) + list(bm.verts), offset=bevel,
                    segments=1, affect='EDGES', clamp_overlap=True)
    for f in bm.faces:
        face([p.co.copy() for p in f.verts], color)
    bm.free()


def box(p, size, color, bevel=0, axes=(X, Y, Z)):
    x, y, z = [s * .5 for s in size]
    plate([(-x, -y), (x, -y), (x, y), (-x, y)], -z, z, color, bevel, axes, p)


def basis(d):
    u = Z if abs(d.z) < .9 else X
    v = d.cross(u).normalized()
    return v.cross(d), v


def turn(p, d, profile, color, n=24, caps=True, smooth=True, teeth=0):
    # A profile entry can override the finish of the section leading to the next ring.
    u, v = basis(d)
    dirs = [u * cos(i * tau / n) + v * sin(i * tau / n) for i in range(n)]
    rings = [[V(p) + t * d + (r - (teeth if i % 2 else 0)) * a
              for i, a in enumerate(dirs)] for t, r, *_ in profile]
    if caps:
        face(rings[0][::-1], color)
        face(rings[-1], color)
    for k, (a, b) in enumerate(zip(rings, rings[1:])):
        t, r, *c = profile[k]
        dt, dr = profile[k+1][0] - t, profile[k+1][1] - r
        ns = [(dt * a - dr * d).normalized() for a in dirs]
        for i in range(n):
            face([a[i-1], a[i], b[i], b[i-1]], c[0] if c else color,
                 [ns[i-1], ns[i], ns[i], ns[i-1]] if smooth and not teeth else None)


def cylinder(p, d, length, radius, c, n=12):
    turn(p, d, [(0, radius), (length, radius)], c, n)


# Sewn forms use elliptical cross sections perpendicular to the limb or digit.
def loft(sections, along, c, n=12, cloth=False):
    centers = [V(p) for p, *_ in sections]
    rings = []
    for k, (p, a, b, *_) in enumerate(sections):
        d = (centers[min(k+1, len(centers)-1)] - centers[max(0, k-1)]).normalized()
        v = d.cross(along).normalized()
        u = v.cross(d)
        ring = []
        for i in range(n):
            t = i * tau/n
            offset = u*a*cos(t) + v*b*sin(t)
            if cloth:
                offset *= 1 + .046*sin(5*t + k*.72) + .035*cos(3*t - k*.6)
                offset += d*(4*sin(t*3+k) + 2*cos(4*t))
            ring.append(centers[k] + offset)
        rings.append(ring)
    ns = []
    for k, ring in enumerate(rings):
        ns.append([(ring[(i+1)%n]-ring[i-1]).cross(
            rings[min(k+1,len(rings)-1)][i]-rings[max(k-1,0)][i]).normalized() for i in range(n)])
    face(rings[0][::-1], c)
    face(rings[-1], c)
    for k, (a, b) in enumerate(zip(rings, rings[1:])):
        col = sections[k][3] if len(sections[k]) > 3 else c
        for i in range(n):
            face([a[i-1],a[i],b[i],b[i-1]], col, [ns[k][i-1],ns[k][i],ns[k+1][i],ns[k+1][i-1]])


def emit(name):
    """Finish one object, retaining the palette for the next part."""
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(verts, [], faces)
    mesh.update()
    if mesh.validate():
        raise ValueError(f"Invalid mesh: {name}")
    for mat in materials:
        mesh.materials.append(mat)
    for f, slot in zip(mesh.polygons, slots):
        f.material_index = slot
        f.use_smooth = True
    mesh.normals_split_custom_set_from_vertices(normals)
    tint = mesh.color_attributes.new(name="Enamel", type='BYTE_COLOR', domain='POINT')
    for dest, rgb in zip(tint.data, colors):
        dest.color_srgb = rgb
    obj = bpy.data.objects.new(mesh.name, mesh)
    bpy.context.collection.objects.link(obj)
    for data in (verts, faces, normals, colors, slots, lookup):
        data.clear()
    return obj


def export(name):
    out = Path(__file__).resolve().parents[1] / 'assets' / (name + '.glb')
    out.parent.mkdir(exist_ok=True)
    bpy.ops.export_scene.gltf(filepath=str(out), export_format='GLB', export_yup=True,
                              export_animations=False, export_vertex_color='MATERIAL')
    print(f"{name}: {sum(len(o.data.loop_triangles) for o in bpy.context.scene.objects)} triangles, {out.stat().st_size} bytes")


def rod(a, b, radius, color, n=8):
    delta = V(b) - V(a)
    cylinder(a, delta.normalized(), delta.length, radius, color, n)


def oval(center, radii, color, n=12, rows=7):
    x, y, z = center
    w, d, h = radii
    angles = [tau * ((i + .1) / (rows + .2) - .5) / 2 for i in range(rows+1)]
    loft([((x, y, z+h*sin(a)), w*cos(a), d*cos(a)) for a in angles], X, color, n)


def shade(objects, reach=.085):
    """Bake short-range occlusion into the vertex tint, in linear light."""
    from mathutils.bvhtree import BVHTree
    points, polygons = [], []
    for obj in objects:
        start = len(points)
        points.extend(v.co for v in obj.data.vertices)
        polygons.extend([start+i for i in p.vertices] for p in obj.data.polygons)
    tree = BVHTree.FromPolygons(points, polygons)
    samples = [V((cos(i*2.4), sin(i*2.4), (i-5.5)*.3)).normalized() for i in range(12)]
    for obj in objects:
        mesh = obj.data
        paint = mesh.color_attributes['Enamel'].data
        for v in mesh.vertices:
            normal = v.normal
            origin = v.co + .0012 * normal
            dark = 0
            for ray in samples:
                facing = ray.dot(normal)
                hit = tree.ray_cast(origin, ray if facing > 0 else -ray, reach)[3]
                if hit is not None:
                    dark += abs(facing)*(1-hit/reach)
            pixel = paint[v.index]
            pixel.color = [c * max(.24, 1.05-dark*.16) for c in pixel.color[:3]] + [1]
