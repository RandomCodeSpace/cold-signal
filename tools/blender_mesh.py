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


def blend(a, b, t):
    """Mix two hex colours."""
    return bytes(round(x + (y-x)*t) for x, y in zip(bytes.fromhex(a), bytes.fromhex(b))).hex()


def scuff(p, color, wear):
    """Rub the finish off an edge, more at some points than at others."""
    spot = sin(p.x*.071 + p.y*.113)*cos(p.z*.093 + p.x*.037)
    return blend(color, "a9aba4", wear*(.55 + .45*spot))


def chamfer(path, lo, hi, color, inset=6, axes=(Y, Z, X), origin=(0, 0, 0), wear=.3, closed=True, soft=False):
    """An extrusion with one chamfer around each cap. The normals round the chamfer, so it
    needs no more segments. An open form has no cap at `lo`, for parts that lie on others.
    Soft forms also round the corners, for padded fabric."""
    u, v, w = axes
    rim = [V(origin) + u*a + v*b for a, b in path]
    if geometry.normal(rim).dot(w) < 0:
        rim.reverse()
    n = len(rim)
    sides = [(rim[(i+1) % n] - rim[i]).cross(w).normalized() for i in range(n)]
    pull = [(sides[i-1] + sides[i])/(1 + sides[i-1].dot(sides[i])) for i in range(n)]
    inner = [p - d*inset for p, d in zip(rim, pull)]
    corner = [d.normalized() for d in pull]

    def cap(t, d):
        ns = [(d*1.6 + c).normalized() if soft else d for c in corner]
        ring = [p + w*t for p in inner]
        face(ring if d is w else ring[::-1], color, ns if d is w else ns[::-1])

    def slope(i, a, b, edge_a, edge_b):
        # Quad between two rings. Each ring keeps the normal of the flat face that it bounds.
        j = (i+1) % n
        points = [edge_a[0][i] + w*a, edge_a[0][j] + w*a, edge_b[0][j] + w*b, edge_b[0][i] + w*b]
        ns = []
        for k, (_, d) in zip((i, j, j, i), (edge_a, edge_a, edge_b, edge_b)):
            flat = corner[k] if soft else sides[i]
            ns.append(flat if d is None else (d*1.6 + corner[k]).normalized() if soft else d)
        worn = wear and not (edge_a[1] is None and edge_b[1] is None)
        face(points, color, ns, [scuff(p, color, wear) for p in points] if worn else None)

    top, bottom = hi - inset, lo + inset if closed else lo
    cap(hi, w)
    if closed:
        cap(lo, -w)
    for i in range(n):
        if closed:
            slope(i, lo, bottom, (inner, -w), (rim, None))
        slope(i, bottom, top, (rim, None), (rim, None))
        slope(i, top, hi, (rim, None), (inner, w))


def tile(p, size, color, inset=6, axes=(X, Y, Z), wear=.3, closed=False, soft=False):
    """A chamfered block. The third axis points away from the part that carries it."""
    x, y, z = [s*.5 for s in size]
    chamfer([(-x, -y), (x, -y), (x, y), (-x, y)], -z, z, color, inset, axes, p, wear, closed, soft)


def occlude(objects, against, reach=.16, depth=.9, rays=40, keep=(), solid=None):
    """Bake cosine-weighted occlusion into the vertex tint. `keep` lists colours that stay clean.
    Only the first `solid` faces of each form cast shade. Paint and labels come after them."""
    from mathutils.bvhtree import BVHTree
    points, polygons = [], []
    for obj in against:
        start = len(points)
        points.extend(v.co for v in obj.data.vertices)
        polygons.extend([start+i for i in p.vertices] for p in obj.data.polygons[:solid])
    tree = BVHTree.FromPolygons(points, polygons)
    fan = []
    for i in range(rays):
        r, a = ((i+.5)/rays)**.5, i*2.39996
        fan.append((r*cos(a), r*sin(a), (1 - r*r)**.5))
    clean = [V(b/255 for b in bytes.fromhex(c)) for c in keep]
    for obj in objects:
        paint = obj.data.color_attributes['Enamel'].data
        for v in obj.data.vertices:
            pixel = paint[v.index]
            if any((V(pixel.color_srgb[:3]) - c).length < .01 for c in clean):
                continue
            n = v.normal
            s = n.orthogonal().normalized()
            t = n.cross(s)
            origin = v.co + n*.0015
            dark = 0
            for a, b, c in fan:
                hit = tree.ray_cast(origin, s*a + t*b + n*c, reach)[3]
                # Paint and labels lie on the surface and cast no shade.
                if hit is not None and hit > .004:
                    dark += 1 - hit/reach
            pixel.color = [c*max(.16, 1 - depth*dark/rays) for c in pixel.color[:3]] + [1]


def rounded(path, lo, hi, color, bevel=0, axes=(Y, Z, X), origin=(0, 0, 0), wear=.4):
    """Like `plate`, but the normals turn smoothly across each bevel, and the edges are worn.
    Bevel corners share their normals with the flat faces, so this needs half the vertices."""
    if not bevel:
        return plate(path, lo, hi, color, 0, axes, origin)
    u, v, w = axes
    outline = [V(origin) + u*a + v*b for a, b in path]
    if geometry.normal(outline).dot(w) < 0:
        outline.reverse()
    bm = bmesh.new()
    a, b = [[bm.verts.new(p + w*t) for p in outline] for t in (lo, hi)]
    for poly in [a[::-1], b] + [[a[i-1], a[i], b[i], b[i-1]] for i in range(len(a))]:
        bm.faces.new(poly)
    made = bmesh.ops.bevel(bm, geom=list(bm.edges) + list(bm.verts), offset=bevel,
                           segments=1, affect='EDGES', clamp_overlap=True)
    strips = set(made['faces'])
    bm.normal_update()
    flat = {p: f.normal.copy() for f in bm.faces if f not in strips for p in f.verts}
    for f in bm.faces:
        points = [p.co.copy() for p in f.verts]
        if f in strips:
            face(points, color, [flat.get(p, f.normal) for p in f.verts],
                 [scuff(p, color, wear) for p in points] if wear else None)
        else:
            face(points, color)
    bm.free()


def block(p, size, color, bevel=0, axes=(X, Y, Z), wear=.4):
    x, y, z = [s*.5 for s in size]
    rounded([(-x, -y), (x, -y), (x, y), (-x, y)], -z, z, color, bevel, axes, p, wear)


def split(limit, most=8):
    """Divide large quads, so that baked shade can fade across them."""
    old = [list(q) for q in (verts, normals, colors)]
    polygons, finishes = faces[:], slots[:]
    for data in (verts, faces, normals, colors, slots, lookup):
        data.clear()

    def add(p, n, c):
        key = tuple(round(q, 6) for q in (*p, *n, *c))
        if key not in lookup:
            lookup[key] = len(verts)
            verts.append(p)
            normals.append(n)
            colors.append(c)
        return lookup[key]

    for poly, slot in zip(polygons, finishes):
        corner = [[data[i] for i in poly] for data in old]
        p = corner[0]
        nu = nv = 1
        if len(poly) == 4:
            nu = min(most, max(1, round(max((p[1]-p[0]).length, (p[2]-p[3]).length)*1000/limit)))
            nv = min(most, max(1, round(max((p[2]-p[1]).length, (p[3]-p[0]).length)*1000/limit)))
        if nu*nv == 1:
            faces.append([add(*q) for q in zip(*corner)])
            slots.append(slot)
            continue
        rows = []
        for j in range(nv+1):
            row = []
            for i in range(nu+1):
                s, t = i/nu, j/nv
                mix = [(1-s)*(1-t), s*(1-t), s*t, (1-s)*t]
                n = sum((q*k for q, k in zip(corner[1], mix)), V()).normalized()
                row.append(add(sum((q*k for q, k in zip(p, mix)), V()), n,
                               tuple(sum(q[c]*k for q, k in zip(corner[2], mix)) for c in range(4))))
            rows.append(row)
        for a, b in zip(rows, rows[1:]):
            for i in range(nu):
                faces.append([a[i], a[i+1], b[i+1], b[i]])
                slots.append(slot)


def bury(most=1000):
    """Drop the faces that lie inside other closed forms, by winding number."""
    from mathutils.bvhtree import BVHTree
    tree = BVHTree.FromPolygons(verts, faces)

    def hidden(indices):
        points = [verts[i] for i in indices]
        center = sum(points, V())/len(points)
        d = (points[1]-points[0]).cross(points[2]-points[1]).normalized()
        samples = [center]
        for a, b in zip(points, points[1:] + points[:1]):
            steps = min(most, int((b-a).length/.04) + 1)
            samples += [a.lerp(b, i/steps).lerp(center, t) for i in range(steps) for t in (.02, .2, .45, .7)]
        for p in samples:
            depth = 0
            p = p + d*.0004
            while (hit := tree.ray_cast(p, d))[1]:
                depth += 1 if hit[1].dot(d) > 0 else -1
                p = hit[0] + d*.00001
            if depth < 1:
                return False
        return True

    keep = [not hidden(f) for f in faces]
    for data in (faces, slots):
        data[:] = [item for item, seen in zip(data, keep) if seen]


def chips(rng, a, b, up, out, color, count=5, size=9, spread=10):
    """Bare spots along an edge from `a` to `b`. `up` points into the panel, `out` away from it."""
    a, b = V(a), V(b)
    along = (b-a).normalized()
    for k in range(count):
        # Knocks gather at the corners.
        t = rng.random()
        t = t*t*.5 if rng.random() < .5 else 1 - t*t*.5
        c = a.lerp(b, t) + up*rng.uniform(0, spread) + out*(1.2 + .5*(k % 5))
        r = size*rng.uniform(.4, 1.3)
        n = rng.choice((4, 5, 5, 6))
        start = rng.random()*tau
        points = [c + (along*cos(start + i*tau/n)*rng.uniform(.8, 1.9) + up*sin(start + i*tau/n)*rng.uniform(.4, .9))*r for i in range(n)]
        if geometry.normal(points).dot(out) < 0:
            points.reverse()
        face(points, color, [out]*n)


def stencil(text, p, height, color, u=X, v=Z, align='CENTER'):
    """Painted letters. Blender's own font keeps the build free of other files."""
    curve = bpy.data.curves.new("Stencil", 'FONT')
    curve.body, curve.size, curve.align_x, curve.align_y = text, height, align, 'CENTER'
    curve.resolution_u = 1
    obj = bpy.data.objects.new("Stencil", curve)
    bpy.context.collection.objects.link(obj)
    done = obj.evaluated_get(bpy.context.evaluated_depsgraph_get())
    shape = done.to_mesh()
    out = u.cross(v)
    points = [V(p) + u*q.co.x + v*q.co.y for q in shape.vertices]
    for f in shape.polygons:
        loop = [points[i] for i in f.vertices]
        if geometry.normal(loop).dot(out) < 0:
            loop.reverse()
        face(loop, color, [out]*len(loop))
    done.to_mesh_clear()
    bpy.data.objects.remove(obj)
    bpy.data.curves.remove(curve)


def weather(obj, low, high, color, amount=.7):
    """Mud and dust climb from `low` to `high`, in uneven streaks. Heights in millimetres."""
    dirt = [((c/255 + .055)/1.055)**2.4 for c in bytes.fromhex(color)]
    paint = obj.data.color_attributes['Enamel'].data
    for v in obj.data.vertices:
        p = v.co*1000
        streak = .5 + .3*sin(p.x*.031 + p.y*.027) + .2*sin(p.x*.011 - p.y*.043 + p.z*.02)
        t = max(0, min(1, (high - p.z)/(high - low)))*amount*(.4 + .6*streak)
        pixel = paint[v.index]
        pixel.color = [c*(1-t) + d*t for c, d in zip(pixel.color[:3], dirt)] + [1]


def tidy():
    """Drop collapsed and repeated faces, which small letters and tight bevels can leave."""
    seen, keep = set(), []
    for i, poly in enumerate(faces):
        poly[:] = [q for q, last in zip(poly, poly[-1:] + poly[:-1]) if q != last]
        if len(set(poly)) == len(poly) > 2 and frozenset(poly) not in seen:
            seen.add(frozenset(poly))
            keep.append(i)
    for data in (faces, slots):
        data[:] = [data[i] for i in keep]


def cord(points, r, color, n=5):
    """A thin tube through points, open at both ends."""
    rings = []
    for i, p in enumerate(points):
        d = (V(points[min(i+1, len(points)-1)]) - V(points[max(i-1, 0)])).normalized()
        u, v = basis(d)
        dirs = [u*cos(j*tau/n) + v*sin(j*tau/n) for j in range(n)]
        rings.append(([V(p) + a*r for a in dirs], dirs))
    for (a, na), (b, nb) in zip(rings, rings[1:]):
        for i in range(n):
            face([a[i-1], a[i], b[i], b[i-1]], color, [na[i-1], na[i], nb[i], nb[i-1]])


def lifted(paint, height):
    """Run `paint` and raise its faces. Thin gaps flicker at a distance and in the scope."""
    lookup.clear()
    start = len(verts)
    paint()
    for i in range(start, len(verts)):
        verts[i] = verts[i] + V(normals[i])*height*.001
    lookup.clear()


def assemble(name, paint, reach, lift=1.6, most=1000, keep=()):
    """Emit one prop. Drop the faces nobody can see, then add the paint and bake the shade."""
    bury(most)
    tidy()
    solid = len(faces)
    lifted(paint, lift)
    tidy()
    obj = emit(name)
    occlude([obj], [obj], reach, .85, keep=keep, solid=solid)
    return obj
