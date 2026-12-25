"""Weapon and glove tools: worn edges, sculpted cloth and baked light. Same units and axes as blender_mesh.py."""

from math import cos, pi, sin, tan, tau
from random import Random

import bmesh
import bpy
import numpy as np
from mathutils import Matrix, Vector as V, geometry, interpolate, noise
from mathutils.bvhtree import BVHTree

from blender_mesh import *

# The tone that shows through a worn edge, one for each finish() in order.
worn = []
sides = (-1, 1)


def mix(a, b, t):
    return ''.join('%02x' % round(x+(y-x)*t) for x, y in zip(bytes.fromhex(a), bytes.fromhex(b)))


def rub(color, p, wear):
    """Uneven wear: long strokes and small chips."""
    p = V(p)
    n = noise.noise(p*.031)*.8 + noise.noise(p*.17+V((7, 3, 1)))*.75
    return mix(color, worn[shades[color]], min(1, max(.04, wear*(.42+n*1.25))))


def patch(points, color, out, ns=None, tint=None):
    """Add one polygon that faces along `out`."""
    if geometry.normal(points).dot(out) < 0:
        points = points[::-1]
        ns, tint = ns and ns[::-1], tint and tint[::-1]
    face(points, color, ns, tint)


def chamfer(points, color, ns, wear, chip=26):
    """A worn edge between points 0-1 on one face and 3-2 on the next, split so the wear can vary."""
    (a, b, c, d), (e, f, g, h) = points, ns
    count = max(1, round((b-a).length/chip))
    for i in range(count):
        s, t = i/count, (i+1)/count
        strip = [a.lerp(b, s), a.lerp(b, t), d.lerp(c, t), d.lerp(c, s)]
        patch(strip, color, e+g, [e.lerp(f, s), e.lerp(f, t), h.lerp(g, t), h.lerp(g, s)],
              [rub(color, p, wear) for p in strip])


def offset(points, n, d):
    """Move the sides of a convex polygon in its plane. A positive distance makes it larger."""
    out = []
    if geometry.normal(points).dot(n) < 0:
        d = -d
    for i, p in enumerate(points):
        a, b = (p-points[i-1]).normalized().cross(n), (points[(i+1) % len(points)]-p).normalized().cross(n)
        m = (a+b).normalized()
        out.append(p+m*d/max(.35, m.dot(a)))
    return out


def recess(points, n, depth, color, floor, rim, wear):
    outer, inner = offset(points, n, rim), [p-n*rim for p in points]
    side = mix(color, "080a0c", .5)
    centre = sum(points, V())/len(points)
    for i in range(len(points)):
        wall = (points[i]-points[i-1]).cross(n).normalized()
        if wall.dot(centre-points[i]) < 0:
            wall.negate()
        lip = (n+wall).normalized()
        chamfer([outer[i-1], outer[i], inner[i], inner[i-1]], color, [n, n, lip, lip], wear)
        low = [inner[i]-n*depth, inner[i-1]-n*depth]
        patch([inner[i-1], inner[i], *low], color, wall, tint=[side]*4)
    if floor:
        patch([p-n*(depth+rim) for p in points], floor, n)
    return outer


def rounded(path, radius, steps=3):
    """Replace the corners of an outline with curves. `radius` is one number, or one for each corner."""
    out = []
    path = [V((*p, 0)) for p in path]
    for i, p in enumerate(path):
        r = radius[i] if isinstance(radius, (list, tuple)) else radius
        a, b = path[i-1]-p, path[(i+1) % len(path)]-p
        reach = min(r, a.length*.49, b.length*.49)
        if reach < .05:
            out.append(p.xy)
            continue
        a, b = p+a.normalized()*reach, p+b.normalized()*reach
        for k in range(steps+1):
            t = k/steps
            out.append((a*(1-t)**2+p*(2*t*(1-t))+b*t*t).xy)
    return [tuple(p) for p in out]


def solid(path, lo, hi, color, bevel=.8, axes=(Y, Z, X), origin=(0, 0, 0), wear=.5, holes=()):
    """An extruded part with worn edges and smooth curves. Holes are (points, normal, depth, floor[, rim])."""
    u, v, w = axes
    outline = [V(origin)+u*a+v*b for a, b in path]
    if geometry.normal(outline).dot(w) < 0:
        outline.reverse()
    a, b = [[p+w*t for p in outline] for t in (lo, hi)]
    bm = bmesh.new()
    low, high = [[bm.verts.new(p) for p in ring] for ring in (a, b)]
    for ring in [low[::-1], high]+[[low[i-1], low[i], high[i], high[i-1]] for i in range(len(a))]:
        bm.faces.new(ring)
    bm.normal_update()
    # The small steps of a curve stay smooth. All other edges get a chamfer.
    sharp = [e for e in bm.edges if e.calc_face_angle(0) > .6]
    made = set(bmesh.ops.bevel(bm, geom=sharp, offset=bevel, segments=1, affect='EDGES', clamp_overlap=True)['faces'])
    bm.normal_update()
    smooth = {}
    for f in bm.faces:
        if f not in made:
            for p in f.verts:
                smooth[p] = smooth.get(p, V())+f.normal*f.calc_area()
    smooth = {p: n.normalized() for p, n in smooth.items()}
    for f in bm.faces:
        if f in made:
            continue
        n, points = f.normal.copy(), [p.co.copy() for p in f.verts]
        cuts = []
        for ring, d, depth, floor, *rim in holes:
            if n.dot(d) > .99:
                ring = [p-n*(p-points[0]).dot(n) for p in map(V, ring)]
                e, g = basis(n)
                flat = [V((p.dot(e), p.dot(g))) for p in points]
                c = sum(ring, V())/len(ring)
                c = V((c.dot(e), c.dot(g)))
                inside = False
                for p, q in zip(flat, flat[-1:]+flat):
                    if (p.y > c.y) != (q.y > c.y) and c.x < (q.x-p.x)*(c.y-p.y)/(q.y-p.y)+p.x:
                        inside = not inside
                if inside:
                    cuts.append(recess(ring, n, depth, color, floor, rim[0] if rim else .5, wear))
        if cuts:
            every = [p for ring in [points]+cuts for p in ring]
            for t in geometry.tessellate_polygon([points]+cuts):
                t = [every[i] for i in t]
                if geometry.area_tri(*t) > 1e-4:
                    patch(t, color, n, [n]*3)
        else:
            face(points, color, [smooth[p] for p in f.verts])
    # Use the mesh order. The order of a set changes between runs.
    for f in bm.faces:
        if f not in made:
            continue
        points, ns = [p.co.copy() for p in f.verts], [smooth.get(p, f.normal).copy() for p in f.verts]
        if len(points) == 4:
            # The long sides of an edge strip follow the two faces that it joins.
            turns = [(points[k:]+points[:k], ns[k:]+ns[:k]) for k in range(4)]
            p, n = min(turns, key=lambda pn: ((pn[1][0]-pn[1][1]).length+(pn[1][2]-pn[1][3]).length, -(pn[0][0]-pn[0][1]).length))
            if (n[0]-n[1]).length+(n[2]-n[3]).length < .7:
                chamfer(p, color, n, wear)
                continue
        face(points, color, ns, [rub(color, p, wear*1.25) for p in points])
    bm.free()


def block(p, size, color, bevel=.8, wear=.5, axes=(X, Y, Z), holes=()):
    x, y, z = [s*.5 for s in size]
    solid([(-x, -y), (x, -y), (x, y), (-x, y)], -z, z, color, bevel, axes, p, wear, holes)


def window(centre, u, v, long, high, skew=0, corner=.3):
    """The outline of a slot with clipped corners, along u."""
    a, b, c = long/2, high/2, min(long, high)*corner
    if not corner:
        return [V(centre)+u*(s+t*skew)+v*t for s, t in ((-a, -b), (a, -b), (a, b), (-a, b))]
    ring = [(-a+c, -b), (a-c, -b), (a, -b+c), (a, b-c), (a-c, b), (-a+c, b), (-a, b-c), (-a, -b+c)]
    return [V(centre)+u*(s+t*skew)+v*t for s, t in ring]


def hoop(outer, inner, lo, hi, color, axes=(X, Z, Y), origin=(0, 0, 0), bevel=.6, wear=.6):
    """A thin frame between two outlines with the same number of points."""
    u, v, w = axes
    big, small = [[V(origin)+u*a+v*b for a, b in ring] for ring in (outer, inner)]
    n = geometry.normal(big)
    for ring, sign in ((big, 1), (small, -1)):
        close = offset(ring, w, -bevel*sign)
        for i in range(len(ring)):
            out = (ring[i]-ring[i-1]).cross(n).normalized()*sign
            patch([ring[i-1]+w*(lo+bevel), ring[i]+w*(lo+bevel), ring[i]+w*(hi-bevel), ring[i-1]+w*(hi-bevel)], color, out)
            for t, d in ((lo, 1), (hi, -1)):
                chamfer([ring[i-1]+w*(t+d*bevel), ring[i]+w*(t+d*bevel), close[i]+w*t, close[i-1]+w*t],
                        color, [out, out, -w*d, -w*d], wear)
    a, b = offset(big, w, -bevel), offset(small, w, bevel)
    for i in range(len(a)):
        for t, d in ((lo, -w), (hi, w)):
            patch([a[i-1]+w*t, a[i]+w*t, b[i]+w*t, b[i-1]+w*t], color, d)


def lathe(p, d, profile, color, n=24, wear=.5, caps=True):
    """A turned part. Short cones between two diameters are worn edges."""
    u, v = basis(d)
    dirs = [u*cos(i*tau/n)+v*sin(i*tau/n) for i in range(n)]
    rings = [[V(p)+d*t+a*r for a in dirs] for t, r, *_ in profile]
    if caps:
        for ring, out, c in ((rings[0], -d, profile[0]), (rings[-1], d, profile[-1])):
            if c[1] > .01:
                patch(ring, c[2] if len(c) > 2 else color, out)
    for k, (a, b) in enumerate(zip(rings, rings[1:])):
        t, r, *c = profile[k]
        dt, dr = profile[k+1][0]-t, profile[k+1][1]-r
        c = c[0] if c else color
        ns = [(dt*e-dr*d).normalized() for e in dirs]
        soft = dt and dr and abs(dt)+abs(dr) < 4
        for i in range(n):
            points = [a[i-1], a[i], b[i], b[i-1]]
            tint = [rub(c, q, wear if soft else wear*.12) for q in points]
            face(points, c, [ns[i-1], ns[i], ns[i], ns[i-1]], tint)


def drum(p, d, long, r, color, n=16, bevel=.8, wear=.5):
    lathe(p, d, [(0, r-bevel), (bevel, r), (long-bevel, r), (long, r-bevel)], color, n, wear)


# Strokes on a grid of 4 x 6.
letters = {
    'A': '0004 0426 2644 4440 0242', 'C': '4606 0600 0040', 'D': '0006 0636 3644 4442 4230 3000', 'E': '4606 0600 0040 0333',
    'I': '2620', 'K': '0600 4602 1340', 'L': '0600 0040', 'M': '0006 0623 2346 4640', 'N': '0006 0640 4046',
    'O': '0006 0646 4640 4000', 'P': '0006 0646 4643 4303', 'R': '0006 0646 4643 4303 2340', 'S': '4606 0603 0343 4340 4000',
    'T': '0646 2620', 'V': '0620 2046', 'X': '0046 0640', '0': '0006 0646 4640 4000', '1': '1526 2620', '2': '0646 4643 4303 0300 0040',
    '3': '0646 4640 4000 0343', '4': '0603 0343 4640', '5': '4606 0603 0343 4340 4000', '6': '4606 0600 0040 4043 4303',
    'F': '0006 0646 0333', 'G': '4606 0600 0040 4043 4323', 'H': '0006 4046 0343', 'U': '0600 0040 4046',
    '7': '0646 4610', '8': '0006 0646 4640 4000 0343', '9': '4303 0306 0646 4640 4000', '-': '1333', '.': '2021', '/': '0046'}


def engrave(text, p, u, v, high, color, thick=.16):
    """Small lettering on a flat face. Each stroke is one flat strip."""
    u, v = u.normalized(), v.normalized()
    n, k = u.cross(v), high/6
    for i, char in enumerate(text):
        for stroke in letters.get(char, '').split():
            a, b, c, d = (int(x)*k for x in stroke)
            q, r = [V(p)+u*(i*5.6*k+x)+v*y+n*.07 for x, y in ((a, b), (c, d))]
            side = n.cross(r-q).normalized()*high*thick/2
            along = (r-q).normalized()*high*thick/2
            patch([q-side-along, r-side+along, r+side+along, q+side-along], color, n)


def scuff(count, seed, tones, shift=(0, 0, 0), area=(.1, .2, 1.2, .8)):
    """Thin scratches on the flat metal that the idle pose shows. The area is x, y, width and height in the picture."""
    tree = BVHTree.FromPolygons([p*1000 for p in verts], faces)
    eye, k = V((-150, 18, 166))-V(shift), tan(28.5*pi/180)
    chance, found = Random(seed), 0
    for _ in range(count*40):
        if found == count:
            break
        x, y, turn_, long = (chance.random() for _ in range(4))
        ends = []
        for t in (-1, 1):
            a = area[0]+area[2]*x+t*cos(turn_*pi)*(.004+.016*long**2)
            b = area[1]+area[3]*y+t*sin(turn_*pi)*(.004+.016*long**2)
            ends.append(tree.ray_cast(eye, V((a, 1/k, -b))))
        (p, n, i, _), (q, m, j, _) = ends
        if p is None or q is None or n.dot(m) < .999 or abs((q-p).dot(n)) > .02 or slots[i] != slots[j] or slots[i] not in tones:
            continue
        side = n.cross(q-p).normalized()*(.07+.1*long)
        n = n if n.dot(eye-p) > 0 else -n
        patch([p+n*.05, (p+q)/2-side+n*.05, q+n*.05, (p+q)/2+side+n*.05], tones[slots[i]], n)
        found += 1


# These use the tones of the "Parkerized" finish.
def screw(p, d, r=3, color='414a53'):
    """A socket screw in a dark counterbore."""
    lathe(p, d, [(0, r*1.28, "0d1114"), (.15, r*1.28, "0d1114"), (.16, r), (.9, r), (1.3, r*.8)], color, 12, .8)
    lathe(V(p)+d*1.31, d, [(0, r*.46), (.05, r*.42)], "0d1114", 6)


def pin(p, d, r=3, color='414a53'):
    lathe(p, d, [(0, r*1.2, "0d1114"), (.1, r*1.2, "0d1114"), (.11, r), (.4, r), (.9, r*.7)], color, 12, .8)


def rail(start, stop, z, color, width=11, base=8.5):
    """Cross slots with a chamfer on every tooth."""
    block((0, (start+stop)/2, z+2.2), (base*2, stop-start, 5), "1d2328", .5, .3)
    t = start+3
    while t+6.4 < stop:
        solid([(-width, z+6.4), (-base-.4, z+3.9), (base+.4, z+3.9), (width, z+6.4), (width-2.4, z+9.6), (2.4-width, z+9.6)],
              t, t+6.4, color, .75, (X, Z, Y), wear=.5)
        t += 10.6


def curve(a, b, c, d, t):
    """A smooth curve from b to c."""
    return .5*(2*b+(c-a)*t+(2*a-5*b+4*c-d)*t*t+(3*b-a-3*c+d)*t*t*t)


def cameras():
    """The poses of render() in view.js, as camera positions relative to the gun.

    Change these ranges together with the animation, or a trimmed part can come into view.
    """
    swap = Matrix(((1, 0, 0), (0, 0, -1), (0, 1, 0)))
    found = []
    for reload in (0, .2, .45, .7, 1):
        for pitch in (0, -1.35, 1.35):
            for kick in (0, 1):
                for roll in (.04, -.08, .24):
                    turned = (Matrix.Rotation(kick*.052-reload*.36-pitch*.06, 3, 'X') @
                              Matrix.Rotation(reload*.26, 3, 'Y') @ Matrix.Rotation(roll-reload*.55, 3, 'Z'))
                    for x, y in ((-.012, -.01), (.034, .055)):
                        back = swap @ turned.transposed()
                        eye = back @ (V((-.15, .166, .018))-V((x, y-.08*reload, kick*.05)))
                        found.append((eye*1000, back @ V((0, 0, -1)), back @ V((0, 1, 0))))
    return [np.array(rows) for rows in zip(*found)]


def clear(tree, p, eye):
    """A free line to the eye. A face that points away from the eye hides nothing, because trim() removes it."""
    way = (eye-p).normalized()
    while True:
        p = p+way*.03
        at, n, _, _ = tree.ray_cast(p, way, (eye-p).length)
        if at is None:
            return True
        if n.dot(way) > 0:
            return False
        p = at


def exposed(polygons, tree, shifts=((0, 0, 0),), small=.4):
    """Find which (points, normal) polygons at least one pose can show. The parts in `tree` can hide them.

    Polygons with a radius below `small` get one sample. A larger one can be partly hidden.
    """
    eyes, aheads, ups = cameras()
    slope = tan(28.5*pi/180+.05)
    # Many poses have almost the same eye position. One of them is sufficient to find what hides a polygon.
    spread = []
    for k, eye in enumerate(eyes):
        if all(np.linalg.norm(eye-eyes[i]) > 14 for i in spread):
            spread.append(k)
    seen = np.zeros(len(polygons), bool)
    corner = np.array([p for points, _ in polygons for p in points])
    owner = np.repeat(np.arange(len(polygons)), [len(points) for points, _ in polygons])
    facing = np.array([n for _, n in polygons])[owner]
    for shift in shifts:
        inside, front = np.zeros(len(polygons), bool), np.zeros((len(polygons), len(spread)), bool)
        for eye, ahead, up in zip(eyes-np.array(shift), aheads, ups):
            ray = corner-eye
            depth = ray@ahead
            inside[owner[(depth > 0) & (ray@up > -slope*depth)]] = True
        for j, k in enumerate(spread):
            ray = corner+np.array(shift)-eyes[k]
            front[owner[-(ray*facing).sum(1) > -.04*np.linalg.norm(ray, axis=1)], j] = True
        for i in np.flatnonzero(inside & front.any(1) & ~seen):
            points, n = polygons[i]
            centre = sum(points, V())/len(points)
            span = max((p-centre).length for p in points)
            # Look at the middle and near the outline.
            spots = [centre]
            if span > small:
                spots += [centre.lerp(p, .93) for p in points]
                spots += [centre.lerp((p+points[i-1])/2, .93) for i, p in enumerate(points)]
            if span > 7:
                # A large face can show through a small hole, so spread samples over its area.
                chance = Random(1)
                for a, b in zip(points, points[1:]+points[:1]):
                    for _ in range(min(150, 2+int(geometry.area_tri(centre, a, b)/14))):
                        x, y = chance.random()**.5, chance.random()
                        spots.append(centre*(1-x)+a*(x*(1-y))+b*(x*y))
            near = [V(eyes[spread[j]])-V(shift) for j in np.flatnonzero(front[i])]
            seen[i] = any(clear(tree, p+n*.03, eye) for eye in near for p in spots)
    return seen


def trim(shifts=((0, 0, 0),)):
    """Remove the polygons that no pose of the gun can show. They would only cost memory."""
    points = [p*1000 for p in verts]
    good, once = [], set()
    for i, f in enumerate(faces):
        # A clamped bevel can leave a sliver or repeat a face.
        if len(set(f)) == len(f) and frozenset(f) not in once:
            once.add(frozenset(f))
            good.append(i)
    rings = [[points[k] for k in faces[i]] for i in good]
    tree = BVHTree.FromPolygons(points, [faces[i] for i in good])
    shown = exposed([(ring, geometry.normal(ring)) for ring in rings], tree, shifts)
    kept = [i for i, seen in zip(good, shown) if seen]
    print(f"  {len(kept)} of {len(faces)} polygons can be seen")
    used = sorted({k for i in kept for k in faces[i]})
    index = {k: i for i, k in enumerate(used)}
    faces[:] = [[index[k] for k in faces[i]] for i in kept]
    slots[:] = [slots[i] for i in kept]
    for data in (verts, normals, colors):
        data[:] = [data[k] for k in used]
    lookup.clear()


def take():
    """Set the current parts aside, so that they can shade each other before bake() writes them."""
    part = [list(data) for data in (verts, faces, normals, colors, slots)]
    for data in (verts, faces, normals, colors, slots, lookup):
        data.clear()
    return part


# Even directions over a hemisphere, with more of them near its axis.
dome = [(cos(i*2.39996)*((i+.5)/44)**.5, sin(i*2.39996)*((i+.5)/44)**.5, (1-(i+.5)/44)**.5) for i in range(44)]


def bake(name, part, around=(), limit=0, reach=60, dark=.86):
    """Emit a part with occlusion in its vertex colours.

    Edges are split where the light between their ends is wrong, the worst on the screen first, up to `limit` triangles.
    """
    eye = V((-150, 18, 166))
    points, polygons = [], []
    for p, f, *_ in (part, *around):
        start = len(points)
        points += [q*1000 for q in p]
        polygons += [[start+i for i in ring] for ring in f]
    tree = BVHTree.FromPolygons(points, polygons)

    def light(p, n):
        u, v = basis(n)
        p, lost = p+n*.12, 0
        for x, y, z in dome:
            hit = tree.ray_cast(p, u*x+v*y+n*z, reach)[3]
            if hit is not None:
                lost += (1-hit/reach)**1.6
        return 1-lost/len(dome)

    p, f, ns, tint, slot = part
    print(f"  {name}: {sum(len(ring)-2 for ring in f)} triangles before the bake")
    p, ns = [q*1000 for q in p], [V(n) for n in ns]
    lit = [light(q, n) for q, n in zip(p, ns)]
    tris = []
    for ring, s in zip(f, slot):
        if len(ring) == 4 and (p[ring[0]]-p[ring[2]]).length > (p[ring[1]]-p[ring[3]]).length:
            ring = ring[1:]+ring[:1]
        if len(ring) < 5:
            tris += [((ring[0], *pair), s) for pair in zip(ring[1:], ring[2:])]
        else:
            n = geometry.normal([p[i] for i in ring])
            for t in geometry.tessellate_polygon([[p[i] for i in ring]]):
                t = [ring[i] for i in t]
                if geometry.area_tri(*(p[i] for i in t)) > 1e-5:
                    tris.append((t if geometry.normal([p[i] for i in t]).dot(n) > 0 else t[::-1], s))
    for _ in range(3):
        # Use positions as keys: faces on the two sides of an edge must split together.
        spot, places = {}, []
        for q in p:
            places.append(spot.setdefault((round(q.x, 3), round(q.y, 3), round(q.z, 3)), len(spot)))
        middle, errors = {}, {}
        for t, _s in tris:
            for a, b in zip(t, (*t[1:], t[0])):
                pair = (min(a, b), max(a, b))
                if pair in middle or (p[a]-p[b]).length < 5:
                    continue
                q, n = (p[a]+p[b])/2, (ns[a]+ns[b]).normalized()
                middle[pair] = q, n, light(q, n)
                edge = tuple(sorted((places[a], places[b])))
                pixels = (p[a]-p[b]).length/(q-eye).length*663
                errors[edge] = max(errors.get(edge, 0), abs(middle[pair][2]-(lit[a]+lit[b])/2)*pixels)
        # A split edge adds a triangle on each side.
        worst = sorted((e for e in errors if errors[e] > 1.6), key=lambda e: (-errors[e], e))
        split = set(worst[:max(0, limit-len(tris))//2])
        if not split:
            break
        fresh, out = {}, []

        def half(a, b):
            pair = (min(a, b), max(a, b))
            if tuple(sorted((places[a], places[b]))) not in split:
                return None
            if pair not in fresh:
                q, n, glow = middle.get(pair) or ((p[a]+p[b])/2, (ns[a]+ns[b]).normalized(), (lit[a]+lit[b])/2)
                fresh[pair] = len(p)
                p.append(q)
                ns.append(n)
                lit.append(glow)
                tint.append(tuple((x+y)/2 for x, y in zip(tint[a], tint[b])))
            return fresh[pair]

        for (a, b, c), s in tris:
            ab, bc, ca = half(a, b), half(b, c), half(c, a)
            for _turn in range(3):
                # Bring the pattern into one of three positions: one, two or three split edges.
                if ab is not None and (bc is not None or ca is None):
                    break
                a, b, c, ab, bc, ca = b, c, a, bc, ca, ab
            if ab is None:
                out.append(((a, b, c), s))
            elif bc is None:
                out += [((a, ab, c), s), ((ab, b, c), s)]
            elif ca is None:
                out += [((ab, b, bc), s), ((a, ab, bc), s), ((a, bc, c), s)]
            else:
                out += [((a, ab, ca), s), ((ab, b, bc), s), ((ca, bc, c), s), ((ab, bc, ca), s)]
        tris = out
    done = []
    for q, (r, g, b, _), glow in zip(p, tint, lit):
        # Large areas get a soft variation, as from handling.
        k = 1.06*(1-dark+dark*glow)*(1+.16*noise.noise(q*.021)+.1*noise.noise(q*.06))
        # Darken in linear light. sRGB is near to a power of 2.2.
        done.append((*(min(1, c*k**(1/2.2)) for c in (r, g, b)), 1))
    verts[:], normals[:], colors[:] = [q*.001 for q in p], ns, done
    faces[:], slots[:] = [list(t) for t, _ in tris], [s for _, s in tris]
    print(f"  {name}: {len(faces)} triangles, {len(verts)} vertices")
    return emit(name)


def relief(points, polygons, tint, color, target, shifts=((0, 0, 0),)):
    """Add a detailed surface with few triangles. Normals and tints come from the detailed surface."""
    points = [V(p) for p in points]
    tris = [t for q in polygons for t in ((q[0], q[1], q[2]), (q[0], q[2], q[3]))]
    ns = [V() for _ in points]
    flat = [(points[b]-points[a]).cross(points[c]-points[a]) for a, b, c in tris]
    for t, n in zip(tris, flat):
        for i in t:
            ns[i] += n
    ns = [n.normalized() for n in ns]
    tree = BVHTree.FromPolygons(points, tris)
    shown = exposed([([points[i] for i in q], (a+b).normalized()) for q, a, b in zip(polygons, flat[::2], flat[1::2])], tree, shifts, 2.5)
    # Keep a border round the visible part.
    near = {i for q, seen in zip(polygons, shown) if seen for i in q}
    near = {i for t in tris if near.intersection(t) for i in t}
    kept = [t for t in tris if near.issuperset(t)]
    if not kept:
        return
    index = {k: i for i, k in enumerate(sorted({i for t in kept for i in t}))}
    raw = bpy.data.meshes.new('relief')
    raw.from_pydata([points[k] for k in index], [], [[index[i] for i in t] for t in kept])
    obj = bpy.data.objects.new('relief', raw)
    bpy.context.collection.objects.link(obj)
    less = obj.modifiers.new('less', 'DECIMATE')
    less.ratio = min(1, target/max(1, len(kept)))
    low = obj.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh()
    corners = []
    for p in low.vertices:
        at, _, k, _ = tree.find_nearest(p.co)
        a, b, c = tris[k]
        x, y, z = interpolate.poly_3d_calc([points[a], points[b], points[c]], at)
        n = (ns[a]*x+ns[b]*y+ns[c]*z).normalized()
        rgb = ''.join('%02x' % round(min(255, max(0, i*x+j*y+k*z))) for i, j, k in zip(tint[a], tint[b], tint[c]))
        corners.append((p.co.copy(), n, rgb))
    print(f"  relief: {len(tris)} triangles, {len(kept)} in view, {len(low.polygons)} used")
    for f in low.polygons:
        p, n, c = zip(*(corners[i] for i in f.vertices))
        if len({tuple(q) for q in p}) == 3:
            face(list(p), color, list(n), list(c))
    bpy.data.objects.remove(obj)
    bpy.data.meshes.remove(raw)


class Sculpt:
    """Limbs that blend into one skin. Details use limb coordinates: control point number and angle.

    An angle of 0 is the back of the hand. Positive angles turn towards the little finger.
    """
    def __init__(self, side):
        self.side, self.limbs, self.names = side, {}, []

    def limb(self, name, points, up, steps=4):
        """Points are (position, half width, half depth, blend distance)."""
        pts = [(V(p), a, b, k) for p, a, b, k in points]
        nodes = []
        for i, (p, q) in enumerate(zip(pts, pts[1:])):
            o, r = pts[max(0, i-1)], pts[min(len(pts)-1, i+2)]
            for k in range(steps):
                nodes.append([i+k/steps, *(curve(*row, k/steps) for row in zip(o, p, q, r))])
        nodes.append([len(pts)-1, *pts[-1]])
        ways = [(nodes[min(i+1, len(nodes)-1)][1]-nodes[max(0, i-1)][1]).normalized() for i in range(len(nodes))]
        v = V(up)
        for i, (node, d) in enumerate(zip(nodes, ways)):
            if i:
                v = ways[i-1].rotation_difference(d) @ v
            v = (v-d*v.dot(d)).normalized()
            node += [d, v]
        self.limbs[name] = nodes
        self.names.append(name)

    def field(self, P):
        """The distance to the skin, with the nearest limb, its control point number and the angle."""
        far = np.full(len(P), 60.)
        total, near, blend = far.copy(), far.copy(), np.zeros(len(P))
        which, along, angle = np.zeros(len(P), int), np.zeros(len(P)), np.zeros(len(P))
        for index, name in enumerate(self.names):
            nodes = self.limbs[name]
            box = np.array([n[1] for n in nodes])
            room = max(max(n[2], n[3]) for n in nodes)+20
            pick = np.flatnonzero(((P > box.min(0)-room) & (P < box.max(0)+room)).all(1))
            if not len(pick):
                continue
            Q = P[pick]
            best = np.full(len(Q), 60.)
            data = np.zeros((3, len(Q)))
            for (s0, p0, a0, b0, k0, _, v0), (s1, p1, a1, b1, k1, _, v1) in zip(nodes, nodes[1:]):
                p0, p1, v0, v1 = map(np.array, (p0, p1, v0, v1))
                d = p1-p0
                long = np.linalg.norm(d)
                d = d/long
                t = np.clip((Q-p0)@d/long, 0, 1)[:, None]
                o = Q-p0-t*(p1-p0)
                v = v0+(v1-v0)*t
                v /= np.linalg.norm(v, axis=1)[:, None]
                u = np.cross(d, v)*self.side
                t = t[:, 0]
                a, b = a0+(a1-a0)*t, b0+(b1-b0)*t
                x, y, z = (o*u).sum(1), (o*v).sum(1), o@d
                small = np.minimum(a, b)
                gap = (np.sqrt((x/a)**2+(y/b)**2+(z/small)**2)-1)*small
                win = gap < best
                best[win] = gap[win]
                data[:, win] = np.array([s0+(s1-s0)*t, np.arctan2(x, y), k0+(k1-k0)*t])[:, win]
            k = np.maximum(.5, np.minimum(data[2], np.where(blend[pick] > 0, blend[pick], 99)))
            old = total[pick]
            h = np.clip(.5+.5*(old-best)/k, 0, 1)
            total[pick] = old+(best-old)*h-k*h*(1-h)
            win = best < near[pick]
            near[pick[win]], which[pick[win]] = best[win], index
            along[pick[win]], angle[pick[win]], blend[pick[win]] = data[0][win], data[1][win], data[2][win]
        return total, which, along, angle

    def skin(self, cell=2.5):
        """Mesh the zero level with surface nets, then move the points onto it."""
        box = np.array([n[1] for nodes in self.limbs.values() for n in nodes])
        low = box.min(0)-46
        size = np.ceil((box.max(0)+46-low)/cell).astype(int)
        grid = np.stack(np.meshgrid(*(low[i]+cell*np.arange(size[i]) for i in range(3)), indexing='ij'), -1)
        # A coarse pass finds the band near the skin. Only that band needs the exact distance.
        wide = 4
        rough = self.field(grid[::wide, ::wide, ::wide].reshape(-1, 3))[0].reshape(grid[::wide, ::wide, ::wide].shape[:3])
        nearest = [np.minimum((np.arange(size[i])+wide//2)//wide, rough.shape[i]-1) for i in range(3)]
        F = rough[np.ix_(*nearest)]
        band = np.abs(F) < cell*wide+5
        F[band] = self.field(grid[band])[0]
        inside = F < 0
        corner = lambda o: tuple(slice(o[i], size[i]-1+o[i]) for i in range(3))
        cells, places, count = tuple(size-1), np.zeros((*(size-1), 3)), np.zeros(tuple(size-1))
        for axis in range(3):
            for other in np.ndindex(2, 2):
                a = list(other)
                a.insert(axis, 0)
                b = list(a)
                b[axis] = 1
                fa, fb = F[corner(a)], F[corner(b)]
                cut = (fa < 0) != (fb < 0)
                t = np.where(cut, fa/np.where(cut, fa-fb, 1), 0)
                at = np.array(a, float)+t[..., None]*(np.arange(3) == axis)
                places += np.where(cut[..., None], at, 0)
                count += cut
        active = count > 0
        index = np.full(cells, -1)
        index[active] = np.arange(active.sum())
        P = low+cell*(np.argwhere(active)+places[active]/count[active][:, None])
        quads = []
        for axis in range(3):
            b, c = (axis+1) % 3, (axis+2) % 3
            here = [slice(1, size[i]-1) for i in range(3)]
            here[axis] = slice(0, size[axis]-1)
            there = list(here)
            there[axis] = slice(1, size[axis])
            for flip in (False, True):
                first, second = inside[tuple(here)], inside[tuple(there)]
                spots = np.argwhere(first & ~second if not flip else second & ~first)
                spots += [s.start for s in here]
                ring = []
                for db, dc in ((1, 1), (0, 1), (0, 0), (1, 0)):
                    k = spots.copy()
                    k[:, b] -= db
                    k[:, c] -= dc
                    ring.append(index[tuple(k.T)])
                quads.append(np.stack(ring if not flip else ring[::-1], 1))
        for _ in range(2):
            f = self.field(P)[0]
            slope = np.stack([self.field(P+e)[0]-f for e in np.eye(3)*.4], 1)/.4
            P = P-slope*np.clip(f/np.maximum(.2, (slope**2).sum(1)), -2, 2)[:, None]
        self.points, self.quads = P, np.concatenate(quads)
        self.settle()

    def settle(self):
        P, q = self.points, self.quads
        n = np.cross(P[q[:, 2]]-P[q[:, 0]], P[q[:, 3]]-P[q[:, 1]])
        N = np.zeros_like(P)
        for i in range(4):
            np.add.at(N, q[:, i], n)
        self.normals = N/np.maximum(1e-9, np.linalg.norm(N, axis=1))[:, None]
        self.tree = BVHTree.FromPolygons(P.tolist(), q.tolist())

    def at(self, name, s, degrees, lift=0):
        """The point of the skin at a control point number and an angle."""
        nodes = self.limbs[name]
        i = max(1, next((i for i, n in enumerate(nodes) if n[0] >= s), len(nodes)-1))
        (s0, p, wide, deep, _, d, v), (s1, q, _, _, _, e, w) = nodes[i-1], nodes[i]
        t = (s-s0)/(s1-s0)
        d, v = d.lerp(e, t).normalized(), v.lerp(w, t).normalized()
        a = degrees*pi/180
        at, _, k, _ = self.tree.find_nearest(p.lerp(q, t)+v*(cos(a)*deep*1.1)+d.cross(v)*(self.side*sin(a)*wide*1.1))
        n = V(sum(self.normals[i] for i in self.quads[k])).normalized()
        return at+n*lift, n

    def line(self, stops, gap=3):
        """A curve on the skin through (limb, control point number, angle) stops."""
        ends = [self.at(*stop)[0] for stop in stops]
        out = []
        for i, (p, q) in enumerate(zip(ends, ends[1:])):
            o, r = ends[max(0, i-1)], ends[min(len(ends)-1, i+2)]
            count = max(1, round((q-p).length/gap))
            out += [curve(o, p, q, r, k/count) for k in range(count)]
        return self.drape(out+[ends[-1]])

    def drape(self, points):
        found = []
        for p in points:
            at, _, k, _ = self.tree.find_nearest(p)
            found.append((at, V(sum(self.normals[i] for i in self.quads[k])).normalized()))
        return found

    def near(self, line, reach):
        """How near each point of the skin is to a line: 1 on it, 0 far from it."""
        best = np.full(len(self.points), 1e9)
        path = np.array([p for p, _ in line])
        box = np.flatnonzero(((self.points > path.min(0)-reach*3) & (self.points < path.max(0)+reach*3)).all(1))
        for a, b in zip(path, path[1:]):
            o, d = self.points[box]-a, b-a
            t = np.clip(o@d/max(1e-9, d@d), 0, 1)
            best[box] = np.minimum(best[box], ((o-t[:, None]*d)**2).sum(1))
        return np.exp(-best/reach**2)


def ribbon(line, width, color, lift=.25, dash=None):
    """A flat strip on a skin. With a dash of (long, gap) it becomes a row of stitches."""
    gone = 0
    for i, ((p, n), (q, m)) in enumerate(zip(line, line[1:])):
        d = q-p
        if not .01 < d.length < 7 or n.dot(m) < .5:
            continue
        if dash:
            if gone > 0:
                gone -= d.length
                continue
            q, gone = p+d.normalized()*dash[0], dash[1]
            m, before, after = n, d, d
        else:
            before, after = q-line[max(0, i-1)][0], line[min(len(line)-1, i+2)][0]-p
        a, b = n.cross(before).normalized()*width/2, m.cross(after).normalized()*width/2
        patch([p-a+n*lift, p+a+n*lift, q+b+m*lift, q-b+m*lift], color, n, [n, n, m, m])


def pad(skin, name, span, turn_, thick, color, light, ribs=0, across=6, along=6):
    """A moulded rubber part on a limb, with a rounded outline and optional cross ribs."""
    def steps(count, inner):
        return [-1, -.9]+[-.9+1.8*i/(count*inner) for i in range(1, count*inner)]+[.9, 1]
    rows, cols = steps(max(1, ribs) if ribs else along, 4 if ribs else 1), steps(across, 1)
    grid = []
    for y in rows:
        row = []
        for x in cols:
            round_ = across > 3
            s = (span[0]+span[1])/2+(span[1]-span[0])/2*y*(1-.1*x**4*round_)
            e = (turn_[0]+turn_[1])/2+(turn_[1]-turn_[0])/2*x*(1-.16*y**4*round_)
            p, n = skin.at(name, s, e)
            rim = max(abs(x), abs(y))
            h = -1.2 if rim == 1 else thick*(.8 if rim == .9 else 1)*(1-.25*x*x)
            groove = ribs and rim < .9 and .5-.5*cos((y+.9)/1.8*ribs*tau)
            row.append((p+n*(h+(groove or 0)*thick*.5), n, mix(color, light, 0 if rim == 1 else .3+.3*(rim < .9)*(groove or 0))))
        grid.append(row)
    ns = {}
    for i, row in enumerate(grid):
        for j, (p, n, _) in enumerate(row):
            m = (grid[min(i+1, len(grid)-1)][j][0]-grid[max(i-1, 0)][j][0]).cross(row[min(j+1, len(row)-1)][0]-row[max(j-1, 0)][0])
            m.normalize()
            ns[i, j] = m if m.dot(n) > 0 else -m
    for i in range(1, len(grid)):
        for j in range(1, len(cols)):
            ring = [(i-1, j-1), (i-1, j), (i, j), (i, j-1)]
            points = [grid[a][b][0] for a, b in ring]
            patch(points, color, sum((ns[k] for k in ring), V()), [ns[k] for k in ring], [grid[a][b][2] for a, b in ring])


def glove(skin, look, target, shifts=((0, 0, 0),)):
    """A winter glove on the limbs arm, thumb, index, middle, ring and little.

    Fingers have the control points wrist, palm, knuckle, two joints and tip. The thumb has no palm point.
    `look` gives the tones leather, cloth, dark, rubber, light, thread and mark.
    """
    P = skin.points
    _, which, along, angle = skin.field(P)
    move, bright = np.zeros(len(P)), np.ones(len(P))
    dots = lambda size, seed: np.array([noise.noise(V(p)/size+V((seed, 0, 0))) for p in P])
    names = np.array(skin.names)[which]
    back = np.cos(angle)
    for name in skin.names:
        nodes, mine = skin.limbs[name], names == name
        long = [sum((b[1]-a[1]).length for a, b in zip(nodes, nodes[1:]) if int(a[0]) == i) for i in range(int(nodes[-1][0]))]
        for joint in range(2, len(long)):
            x = np.where(along < joint, (along-joint)*long[joint-1], (along-joint)*long[joint])
            x = x+1.4*np.sin(angle*3+joint)
            if name == 'arm':
                # The cloth of the wrist gathers in front of the strap.
                for at, deep in ((9, 1.3), (17, 1.6), (26, 1.2)):
                    move -= mine*deep*np.exp(-((x-at-5*np.sin(angle+at))/2.6)**2)
                continue
            # A joint has a knuckle on top and folds on both sides of it.
            move += mine*1.6*np.exp(-(x/8)**2)*np.maximum(0, back)**2
            for at, deep, wide in ((-8.5, .8, 1.8), (-4.2, 1.2, 1.8), (.3, 1.3, 1.7), (4.8, 1.2, 1.8), (9, .7, 1.8)):
                move -= mine*deep*np.exp(-((x-at)/wide)**2)*(.62+.38*np.abs(back))
    # Soft creases of worked leather.
    move += .9*dots(17, 3)-1.5*np.exp(-(dots(23, 9)/.07)**2)*(.5+.5*dots(31, 5))
    seams = [[('thumb', 1.3, e) for e in range(-120, 121, 24)], [('thumb', 3.42, e) for e in range(-150, 151, 30)],
             [('thumb', s, -78) for s in (1.35, 1.8, 2.3, 2.9, 3.4)], [('thumb', s, 80) for s in (1.7, 2.3, 2.9, 3.4)],
             *([(name, s, e) for s in (1, 1.5, 2.1, 2.7, 3.4, 4.3)] for name, e in (('index', -70), ('index', 78), ('middle', 82))),
             [('arm', 2.15, e) for e in range(-160, 161, 32)]]
    for stops in seams:
        path = skin.line(stops)
        move += .8*skin.near(path, 6.5)-1.7*skin.near(path, 2.1)
        bright -= .3*skin.near(path, 2.4)
    bright += np.clip(move*.14, -.35, .2)+.12*dots(38, 1)
    skin.points = P+skin.normals*move[:, None]
    skin.settle()
    tone = lambda key: np.array(list(bytes.fromhex(look[key])))
    tint = np.tile(tone('cloth'), (len(P), 1))
    tint[((names == 'thumb') & (along > 1.3)) | ((names != 'thumb') & (names != 'arm') & (along > 2.1))] = tone('leather')
    tint[((names == 'thumb') & (along > 3.42)) | ((names != 'thumb') & (names != 'arm') & (along > 4.4)) |
         ((names == 'arm') & (along < 2.15))] = tone('dark')
    relief(skin.points.tolist(), skin.quads.tolist(), (tint*np.clip(bright, .4, 1.4)[:, None]).tolist(), look['leather'], target, shifts)
    for stops in seams:
        path = skin.line(stops)
        ribbon(path, 1.3, look['rubber'], .1)
        for side in sides:
            row = [p+n.cross(path[min(i+1, len(path)-1)][0]-path[max(i-1, 0)][0]).normalized()*2.5*side for i, (p, n) in enumerate(path)]
            ribbon(skin.drape(row), .7, look['thread'], .3, (2.2, 1.5))
    for name in ('index', 'middle', 'ring', 'little'):
        pad(skin, name, (1.72, 2.22), (-44, 44), 4.2, look['rubber'], look['light'], 2, 4)
    pad(skin, 'index', (2.75, 3.1), (-46, 46), 2, look['rubber'], look['light'], 2, 4)
    pad(skin, 'thumb', (2.3, 2.75), (-42, 42), 2, look['rubber'], look['light'], 3, 4)
    # The strap closes the glove at the wrist. Its tab has a grip of rubber.
    pad(skin, 'arm', (1.62, 1.98), (-172, 172), 2.6, look['dark'], look['leather'], 0, 22, 1)
    pad(skin, 'arm', (1.58, 2.02), (-62, 8), 4.4, look['rubber'], look['light'], 0, 6, 2)
    pad(skin, 'arm', (1.68, 1.92), (-50, -36), 6.6, look['mark'], look['mark'], 0, 1, 1)
    pad(skin, 'arm', (1.66, 1.94), (-28, 0), 5.4, look['rubber'], look['light'], 3, 2)


def sleeve(points, up, look, target, seed=0, shifts=((0, 0, 0),)):
    """A jacket sleeve from the elbow to the cuff, with folds that gather above a sewn hem."""
    tube = Sculpt(1)
    tube.limb('arm', [(*p, 0) for p in points], up, 14)
    nodes = tube.limbs['arm']
    total = [0]
    for a, b in zip(nodes, nodes[1:]):
        total.append(total[-1]+(b[1]-a[1]).length)
    around, grid, tint = 60, [], []
    ends = [(k, 0) for k in range(len(nodes))]+[(len(nodes)-1, 3), (len(nodes)-4, 7)]
    for k, inset in ends:
        _, p, a, b, _, d, v = nodes[k]
        left, u = total[-1]-total[k], d.cross(v)
        for j in range(around):
            e = j*tau/around
            h = 0
            for f, (at, high, wide) in enumerate(((36, 4.4, 8), (55, 6, 9), (78, 5, 11), (104, 6.5, 12), (136, 6, 14), (172, 6, 15))):
                bend = noise.noise(V((cos(e)*1.3, sin(e)*1.3, f*3.1+seed)))
                x = left-at-13*sin(e+f*1.9+seed)-16*bend
                h += 1.4*high*2.718**(-(abs(x)/wide)**1.6)*(.3+.7*(.5+.5*cos(e-f*2.3-seed))**1.4)
            h += 2.4*noise.noise(p/34+V((cos(e), sin(e), seed)))
            hem = left < 24
            if hem:
                # Two rows of thread hold the hem flat.
                h = h*.25+2.2-1.6*2.718**(-((left-21)/1.6)**2)-1.1*2.718**(-((left-4)/1.4)**2)
            grid.append(p+(v*cos(e)*(b+h-inset)+u*sin(e)*(a+h-inset)))
            tone = mix(look['fold'], look['shell'], min(1, max(0, .3+h*.12)))
            tint.append(list(bytes.fromhex(look['seam'] if inset else tone)))
    rows = len(ends)
    quads = [(i*around+j, i*around+(j+1) % around, (i+1)*around+(j+1) % around, (i+1)*around+j)
             for i in range(rows-1) for j in range(around)]
    a, b, c = (grid[k] for k in quads[0][:3])
    if (b-a).cross(c-a).dot(a-nodes[0][1]) < 0:
        quads = [q[::-1] for q in quads]
    relief(grid, quads, tint, look['shell'], target, shifts)


def pose(side, t, up, limbs, thumb_up):
    """A hand from its control points. `t` moves it along the gun."""
    hand = Sculpt(side)
    for name, points in limbs.items():
        hand.limb(name, [(V(p)+t*Y, *size) for p, *size in points], thumb_up if name == 'thumb' else up)
    return hand


def support_hand(t, look, shifts=((0, 0, 0),), detail=1):
    """The left hand under a fore-end that is 54 mm wide. The wrist is near `t` and the thumb points forward."""
    up = V((-.8, 0, .6))
    hand = pose(-1, t, up, dict(
        arm=[((-152, -96, -142), 42, 37, 12), ((-120, -48, -111), 34, 29, 12), ((-94, -4, -82), 31, 24, 14), ((-72, 34, -58), 33, 18, 16)],
        index=[((-86, 8, -62), 15, 17, 14), ((-66, 46, -34), 15, 17, 13), ((-52, 88, -17), 13.5, 15, 8),
               ((-47, 130, -14), 12, 12.5, 2.5), ((-42, 156, -12), 11, 11, 2.5), ((-39, 176, -10), 9.5, 9.5, 2.5)],
        middle=[((-88, 4, -70), 15, 17, 14), ((-71, 42, -51), 15, 17, 13), ((-56, 83, -40), 13.5, 15, 8),
                ((-37, 114, -48), 12.5, 12.5, 2.5), ((-12, 126, -48), 11.5, 11.5, 2.5), ((10, 128, -42), 10, 10, 2.5)],
        ring=[((-88, 0, -78), 14, 16, 14), ((-71, 35, -66), 14, 16, 13), ((-54, 71, -58), 13, 14, 8),
              ((-34, 95, -60), 12, 12, 2.5), ((-8, 104, -54), 11, 11, 2.5), ((14, 105, -45), 9.5, 9.5, 2.5)],
        little=[((-84, -4, -84), 13, 15, 14), ((-66, 26, -79), 13, 15, 13), ((-48, 56, -73), 12, 13, 8),
                ((-28, 74, -69), 11, 11, 2.5), ((-4, 82, -60), 10, 10, 2.5), ((16, 83, -50), 8.5, 8.5, 2.5)],
        thumb=[((-88, 0, -66), 18, 18, 14), ((-76, 30, -36), 20, 19, 14), ((-59, 70, 3), 16.5, 16, 9),
               ((-45, 106, 19), 14.5, 14, 5), ((-40, 124, 23), 14, 13, 4), ((-37, 143, 24), 12, 10.5, 4)]), (-.45, 0, .9))
    hand.skin()
    glove(hand, look, round(2700*detail), shifts)
    sleeve([(V(p)+t*Y, *size) for p, *size in [((-262, -262, -238), 66, 60), ((-202, -171, -184), 58, 53),
                                                ((-150, -92, -140), 49, 45), ((-114, -38, -104), 41, 36)]],
           up, look, round(700*detail), 1, shifts)


def right_hand(t, look, shifts=((0, 0, 0),), detail=1):
    """The right hand on a pistol grip. The web of the thumb is below the tang and the index finger is straight."""
    up = V((.92, -.3, .25))
    hand = pose(1, t, up, dict(
        arm=[((146, -246, -196), 42, 37, 12), ((104, -184, -158), 34, 29, 12), ((66, -128, -124), 31, 24, 14), ((44, -88, -96), 33, 20, 16)],
        index=[((52, -116, -102), 15, 17, 14), ((46, -62, -66), 15.5, 17, 13), ((41, -10, -46), 14, 15, 8),
               ((37, 34, -41), 12, 12, 2.5), ((36, 60, -43), 11, 11, 2.5), ((34, 82, -46), 9.5, 9.5, 2.5)],
        middle=[((54, -118, -110), 15, 17, 14), ((48, -66, -84), 15, 17, 13), ((42, -16, -69), 13.5, 15, 8),
                ((30, 36, -70), 12.5, 12.5, 2.5), ((4, 54, -73), 11.5, 11.5, 2.5), ((-24, 44, -75), 10, 10, 2.5)],
        ring=[((52, -120, -118), 14, 16, 14), ((47, -72, -102), 14, 16, 13), ((41, -22, -91), 13, 14, 8),
              ((30, 28, -92), 12, 12, 2.5), ((4, 46, -94), 11, 11, 2.5), ((-24, 36, -96), 9.5, 9.5, 2.5)],
        little=[((50, -122, -124), 13, 15, 14), ((44, -76, -117), 13, 15, 13), ((38, -28, -111), 12, 13, 8),
                ((28, 18, -112), 11, 11, 2.5), ((4, 36, -114), 10, 10, 2.5), ((-22, 26, -116), 8.5, 8.5, 2.5)],
        thumb=[((44, -114, -104), 18, 18, 14), ((20, -92, -73), 21, 19, 14), ((-17, -60, -54), 16.5, 16, 9),
               ((-35, -20, -46), 14, 13.5, 4), ((-38, 0, -46), 13.5, 13, 4), ((-37, 22, -48), 12, 10.5, 4)]), (-.35, -.45, .82))
    hand.skin()
    glove(hand, look, round(2300*detail), shifts)
    sleeve([(V(p)+t*Y, *size) for p, *size in [((262, -420, -304), 66, 60), ((204, -332, -250), 58, 53),
                                                ((156, -260, -205), 50, 46), ((118, -204, -170), 44, 39)]],
           up, look, round(350*detail), 2, shifts)


def left_pistol_hand(t, look, shifts=((0, 0, 0),), detail=1):
    """The left hand over the fingers of right_hand()."""
    up = V((-.95, -.1, .25))
    hand = pose(-1, t, up, dict(
        arm=[((-160, -246, -206), 42, 37, 12), ((-120, -184, -170), 34, 29, 12), ((-86, -128, -138), 31, 24, 14), ((-68, -86, -112), 33, 20, 16)],
        index=[((-76, -112, -116), 15, 17, 14), ((-68, -52, -92), 15.5, 17, 13), ((-57, 8, -84), 14, 15, 8),
               ((-34, 54, -86), 12.5, 12.5, 2.5), ((2, 70, -88), 11.5, 11.5, 2.5), ((30, 58, -90), 10, 10, 2.5)],
        middle=[((-78, -114, -124), 15, 17, 14), ((-70, -56, -110), 15, 17, 13), ((-58, 2, -106), 13.5, 15, 8),
                ((-35, 48, -108), 12.5, 12.5, 2.5), ((0, 64, -110), 11.5, 11.5, 2.5), ((28, 52, -112), 10, 10, 2.5)],
        ring=[((-76, -116, -132), 14, 16, 14), ((-69, -62, -128), 14, 16, 13), ((-57, -6, -127), 13, 14, 8),
              ((-34, 40, -129), 12, 12, 2.5), ((0, 56, -130), 11, 11, 2.5), ((26, 46, -131), 9.5, 9.5, 2.5)],
        little=[((-74, -118, -138), 13, 15, 14), ((-66, -66, -143), 13, 15, 13), ((-54, -14, -145), 12, 13, 8),
                ((-32, 30, -146), 11, 11, 2.5), ((0, 46, -147), 10, 10, 2.5), ((22, 38, -148), 8.5, 8.5, 2.5)],
        thumb=[((-74, -112, -108), 18, 18, 14), ((-66, -72, -86), 21, 19, 14), ((-57, -24, -70), 16.5, 16, 9),
               ((-49, 22, -63), 14, 13.5, 4), ((-45, 42, -60), 13.5, 13, 4), ((-40, 64, -56), 12, 10.5, 4)]), (-.6, -.1, .8))
    hand.skin()
    glove(hand, look, round(1700*detail), shifts)
    sleeve([(V(p)+t*Y, *size) for p, *size in [((-262, -420, -304), 66, 60), ((-208, -332, -256), 58, 53),
                                                ((-166, -260, -213), 50, 46), ((-131, -204, -181), 44, 39)]],
           up, look, round(350*detail), 3, shifts)
