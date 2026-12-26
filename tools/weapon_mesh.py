"""Weapon tools: worn edges and baked light. Same units and axes as blender_mesh.py."""

from math import cos, pi, sin, tan, tau
from random import Random

import bmesh
import numpy as np
from mathutils import Matrix, Vector as V, geometry, noise
from mathutils.bvhtree import BVHTree

from blender_mesh import *

# The tone that shows through a worn edge, one for each finish() in order.
worn = []
sides = (-1, 1)

# The screws and the rail use the same finish as the receiver.
ink, dark, steel = "0f1113", "1f2326", "3f464c"


def phosphate(extra=""):
    return finish("Parkerized", .67, .7, f"{ink} {dark} 2e3338 {steel} 4e5861 879196 aab4b9 a27a40 {extra}")


def mix(a, b, t):
    return ''.join('%02x' % round(x+(y-x)*t) for x, y in zip(bytes.fromhex(a), bytes.fromhex(b)))


def rub(color, p, wear):
    """Uneven wear: long strokes and small chips."""
    p = V(p)
    n = noise.noise(p*.031)*.8 + noise.noise(p*.17+V((7, 3, 1)))*.75
    # Only the edges with frequent contact lose the whole coating.
    contact = min(1, max(0, wear*(.29+n*1.6)))
    return mix(color, worn[shades[color]], contact**1.5)


def patch(points, color, out, ns=None, tint=None):
    """Add one polygon that faces along `out`."""
    if geometry.normal(points).dot(out) < 0:
        points = points[::-1]
        ns, tint = ns and ns[::-1], tint and tint[::-1]
    face(points, color, ns, tint)


def chamfer(points, color, ns, wear, split=True):
    """A worn edge between points 0-1 on one face and 3-2 on the next, split so the wear can vary."""
    (a, b, c, d), (e, f, g, h) = points, ns
    # Sample exposed metal more closely. Sheltered edges keep most of their finish.
    up = (e+f+g+h).normalized().z
    chip = 26
    if shades[color] == shades[steel] and up > .35 and wear >= .5:
        chip = 12 if abs((b-a).normalized().y) > .5 else 6
    wear *= min(1, .65+.55*up)
    count = max(1, round((b-a).length/chip)) if split else 1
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


def solid(path, lo, hi, color, bevel=.8, axes=(Y, Z, X), origin=(0, 0, 0), wear=.5, holes=(), split_edges=True):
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
            # A slot without a floor goes through the sheet. Only the outside has a rolled lip.
            exit_face = floor is None and n.dot(d) < -.99
            if n.dot(d) > .99 or exit_face:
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
                    cuts.append(ring if exit_face else recess(ring, n, depth, color, floor, rim[0] if rim else .5, wear))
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
                chamfer(p, color, n, wear, split_edges)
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
def screw(p, d, r=3, color=steel):
    """A socket screw in a dark counterbore."""
    lathe(p, d, [(0, r*1.28, ink), (.15, r*1.28, ink), (.16, r), (.9, r), (1.3, r*.8)], color, 12, .8)
    lathe(V(p)+d*1.31, d, [(0, r*.46), (.05, r*.42)], ink, 6)


def pin(p, d, r=3, color=steel):
    lathe(p, d, [(0, r*1.2, ink), (.1, r*1.2, ink), (.11, r), (.4, r), (.9, r*.7)], color, 12, .8)


def rail(start, stop, z, color, width=11, base=8.5, root=None):
    """Cross slots with a chamfer on every tooth."""
    block((0, (start+stop)/2, z+2.2), (base*2, stop-start, 5), dark, .5, .3)
    root = base+.4 if root is None else root
    t = start+3
    while t+6.4 < stop:
        solid([(-width, z+6.4), (-root, z+3.9), (root, z+3.9), (width, z+6.4), (width-2.4, z+9.6), (2.4-width, z+9.6)],
              t, t+6.4, color, .75, (X, Z, Y), wear=.5)
        t += 10.6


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
