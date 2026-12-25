"""Airfield and convoy models. Millimetres, +Y aft, +Z up."""
from math import cos, floor, sin, sqrt, tau, radians
from pathlib import Path
from zlib import crc32
import sys

import bmesh
import bpy
from mathutils import Vector as V, geometry
from mathutils.bvhtree import BVHTree

sys.path.insert(0, str(Path(__file__).parent))
import blender_mesh as kit
from blender_mesh import X, Y, Z, basis, cylinder, emit, export, face, finish, loft, rod, turn

finish("Enamel", .19, .7, "")
ink, rubber, iron, steel, silver = "10161c", "242a30", "39464e", "65747b", "acb9b9"
olive, green, sage = "404e45", "717963", "939781"
glass, sheen, ice = "305563", "7598a5", "dee7eb"
orange, amber, red = "ef5828", "ffd184", "b93021"
sides = (-1, 1)


def mix(a, b, t):
    pair = zip(bytes.fromhex(a), bytes.fromhex(b))
    return bytes(round(p+(q-p)*t) for p, q in pair).hex()


def chance(*key):
    """Give the same number from 0 to 1 for the same key on each computer."""
    return crc32(repr([round(k) for k in key]).encode())/2**32


def worn(color, amount):
    """Show primer and bare metal on the edges. Snow has no wear."""
    return color if min(bytes.fromhex(color)) > 188 else mix(color, "b4bab2", amount)


def flat(points, out, color, tint=None):
    """Add one polygon that faces `out`."""
    points = [V(p) for p in points]
    if geometry.normal(points).dot(out) < 0:
        points.reverse()
        tint = tint and tint[::-1]
    face(points, color, tint=tint)


def plate(path, lo, hi, color, bevel=0, axes=(Y, Z, X), origin=(0, 0, 0), wear=.24):
    """Extrude a path. The narrow bevels take the normals of the large faces
    beside them, so that each edge looks round and shows worn paint."""
    u, v, w = axes
    outline = [V(origin)+u*a+v*b for a, b in path]
    if geometry.normal(outline).dot(w) < 0:
        outline.reverse()
    a, b = [[p+w*t for p in outline] for t in (lo, hi)]
    polygons = [a[::-1], b]+[[a[i-1], a[i], b[i], b[i-1]] for i in range(len(a))]
    if not bevel:
        for poly in polygons:
            face(poly, color)
        return
    planes = [(n, n.dot(poly[0])) for poly in polygons for n in [geometry.normal(poly)]]
    bm = bmesh.new()
    points = {tuple(p): bm.verts.new(p) for p in a+b}
    for poly in polygons:
        bm.faces.new([points[tuple(p)] for p in poly])
    bmesh.ops.bevel(bm, geom=list(bm.edges)+list(bm.verts), offset=bevel,
                    segments=1, affect='EDGES', clamp_overlap=True)
    large, small, normals = [], [], {}
    for f in bm.faces:
        ring = [p.co.copy() for p in f.verts]
        n = geometry.normal(ring)
        if any(n.dot(m) > .9999 and abs(m.dot(ring[0])-d) < .05 for m, d in planes):
            large.append(ring)
            for p in ring:
                normals.setdefault(tuple(round(c, 2) for c in p), n)
        else:
            small.append((ring, n))
    bm.free()
    for ring in large:
        face(ring, color)
    edge = worn(color, wear*(.5+chance(*outline[0], lo)))
    for ring, n in small:
        face(ring, edge, [normals.get(tuple(round(c, 2) for c in p), n) for p in ring])


def box(p, size, color, bevel=0, axes=(X, Y, Z), wear=.24):
    x, y, z = [s*.5 for s in size]
    plate([(-x, -y), (x, -y), (x, y), (-x, y)], -z, z, color, bevel, axes, p, wear)


def beam(a, b, width, depth, color, normal=Y, bevel=0):
    a, b = V(a), V(b)
    direction = (b-a).normalized()
    box((a+b)/2, ((b-a).length, width, depth), color, bevel,
        axes=(direction, normal.cross(direction), normal))


def skin(grid, color, out=None, inside=False, cell=None, tint=None, wrap=False):
    """Smooth sheet through rows of points. Without `out`, it faces away from
    the centre of each row. `cell` paints a quad. `tint` paints a point
    and also knows the quad."""
    m, n = len(grid), len(grid[0])
    ns, total = [], 0
    for i, row in enumerate(grid):
        centre = sum(row, V((0, 0, 0)))/n
        line = []
        for j, p in enumerate(row):
            a, b = (j-1, (j+1)%n) if wrap else (max(j-1, 0), min(j+1, n-1))
            normal = (grid[min(i+1, m-1)][j]-grid[max(i-1, 0)][j]).cross(row[b]-row[a]).normalized()
            total += normal.dot(out if out else p-centre)
            line.append(normal)
        ns.append(line)
    turned = (total < 0) != inside
    for i in range(m-1):
        for j in range(n if wrap else n-1):
            c = cell(i, j) if cell else color
            if not c:
                continue
            k = (j+1)%n
            ring = [(i, j), (i+1, j), (i+1, k), (i, k)]
            if turned:
                ring.reverse()
            # A point can close the sheet. Keep each position one time.
            ring = [r for t, r in enumerate(ring) if (grid[r[0]][r[1]]-grid[ring[t-1][0]][ring[t-1][1]]).length > .01]
            if len(ring) > 2:
                face([grid[a][b] for a, b in ring], c,
                     [-ns[a][b] if turned else ns[a][b] for a, b in ring],
                     tint and [tint(a, b, i, j) for a, b in ring])


def strip(points, out, width, color, lift=5):
    """Lay a ribbon on a surface. `out` is one normal or one for each point."""
    points = [V(p) for p in points]
    ns = [V(n) for n in out] if isinstance(out, list) else [V(out)]*len(points)
    rails = []
    for i, (p, n) in enumerate(zip(points, ns)):
        along = points[min(i+1, len(points)-1)]-points[max(i-1, 0)]
        side = along.cross(n).normalized()*width/2
        rails.append((p+n*lift-side, p+n*lift+side))
    for i, ((a, b), (c, d)) in enumerate(zip(rails, rails[1:])):
        ring, normal = [a, b, d, c], [ns[i], ns[i], ns[i+1], ns[i+1]]
        if geometry.normal(ring).dot(ns[i]) < 0:
            ring.reverse()
            normal.reverse()
        face(ring, color, normal)


def stud(p, d, radius, height, color, n=4):
    """Bolt or rivet head: a low cone without a base."""
    u, v = basis(d)
    p = V(p)
    ring = [p+radius*(u*cos(tau*(i+.5)/n)+v*sin(tau*(i+.5)/n)) for i in range(n)]
    for i in range(n):
        flat([ring[i-1], ring[i], p+d*height], d, color)


def lathe(p, d, profile, color, n=12):
    """A turned part that is open at the start and closed at the end."""
    turn(p, d, profile, color, n, caps=False)
    u, v = basis(d)
    t, radius = profile[-1][:2]
    flat([V(p)+d*t+radius*(u*cos(i*tau/n)+v*sin(i*tau/n)) for i in range(n)], d, color)


def pressed(origin, along, up, out, length, profile, color):
    """Folded sheet: a profile of (height, depth) drawn along one direction.
    Dirt collects on the low parts and the slopes."""
    line = [(d, V(origin)+up*h+out*d) for h, d in profile]
    top = max(d for d, _ in line)
    for (d, a), (e, b) in zip(line, line[1:]):
        c = mix(color, "2a3338", .5 if d != e else .28 if d < top else 0)
        flat([a, b, b+along*length, a+along*length], out, c)


def pipe(points, radius, color, n=6):
    points = [V(p) for p in points]
    loft([(p, radius, radius) for p in points], basis((points[-1]-points[0]).normalized())[0], color, n)


def linear(c):
    return c/12.92 if c <= .04045 else ((c+.055)/1.055)**2.4


def encoded(c):
    return c*12.92 if c <= .0031308 else 1.055*c**(1/2.4)-.055


def spread(count):
    """Even directions on a sphere."""
    return [V((cos(i*2.39996)*sqrt(1-z*z), sin(i*2.39996)*sqrt(1-z*z), z))
            for i in range(count) for z in [1-(2*i+1)/count]]


def conceal(tree, eye, hollow):
    """Find the faces that a player can see. `eye` is the highest camera. A
    player can stand inside a hollow model."""
    near, few, many = .45, spread(60), spread(420)
    ground = len(kit.faces)

    def solid(p):
        for ray in (X, -X, Y, -Y, Z, -Z):
            _, normal, _, _ = tree.ray_cast(p, ray, 60)
            if normal is not None and normal.dot(ray) > 0:
                return True
        return False

    def visible(p, n, rays):
        if p.z < .004:
            if n.z < -.5:
                return False
            p = V((p.x, p.y, .004))
        for ray in rays:
            if ray.dot(n) < .03 or ray.z >= 0 and p.z+ray.z*near > eye:
                continue
            _, normal, index, reach = tree.ray_cast(p+n*.0015, ray, 60)
            if normal is None:
                reach = 60
            elif normal.dot(ray) > 0 or reach < near or not hollow and index != ground:
                continue
            if ray.z >= 0 or p.z+ray.z*reach < eye:
                # Test the first place on the ray where the camera can be.
                there = max(near, (p.z-eye)/-ray.z) if ray.z < 0 else near
                if not hollow or not solid(p+ray*(min(there, reach)-.02)):
                    return True
        return False

    keep = []
    for k, ring in enumerate(kit.faces):
        points = [kit.verts[i] for i in ring]
        centre = sum(points, V((0, 0, 0)))/len(points)
        n = geometry.normal(points)
        spots = [centre]+[p.lerp(centre, .07) for p in points]
        spots += [((p+q)/2).lerp(centre, .07) for p, q in zip(points, points[1:]+points[:1])]
        spots += [p.lerp(centre, .5) for p in points]
        if any(visible(p, n, few) for p in spots) or any(visible(p, n, many) for p in spots):
            keep.append(k)
    return keep


def occlusion(tree, reach):
    """Measure the open sky at each vertex: near crevices and larger shapes."""
    rays, wide = spread(72), reach*3.6
    total, count = [0]*len(kit.verts), [0]*len(kit.verts)
    for ring in kit.faces:
        centre = sum((kit.verts[i] for i in ring), V((0, 0, 0)))/len(ring)
        for i in ring:
            n, p, dark = kit.normals[i], kit.verts[i], 1
            span = (centre-p).length
            # A corner can be inside a different part. Then measure further along the face.
            for step in (max(.14, min(.35, .03/max(span, .001))), .25, .45):
                origin = p.lerp(centre, step)+n*.002
                weight = close = far = buried = 0
                for ray in rays:
                    facing = ray.dot(n)
                    if facing < .05:
                        continue
                    weight += facing
                    _, normal, _, hit = tree.ray_cast(origin, ray, wide)
                    if normal is None:
                        continue
                    if normal.dot(ray) > 0:
                        buried += facing
                    close += facing*max(0, 1-hit/reach)
                    far += facing*(1-hit/wide)
                dark = min(dark, .72*close/weight+.42*far/weight)
                if buried < .3*weight:
                    break
            total[i] += dark
            count[i] += 1
    return [t/max(c, 1) for t, c in zip(total, count)]


def save(name, reach, eye=99, dirt=None, hollow=False, depth=1.12):
    """Remove hidden faces, bake the light and write one mesh."""
    shell = kit.faces[:]
    ground = len(kit.verts)
    floor = [V((x, y, -.002)) for x, y in ((-90, -90), (90, -90), (90, 90), (-90, 90))]
    tree = BVHTree.FromPolygons(kit.verts+floor, shell+[[ground, ground+1, ground+2, ground+3]])
    keep = conceal(tree, eye, hollow)
    rings, slots = [kit.faces[k] for k in keep], [kit.slots[k] for k in keep]
    order = {}
    for ring in rings:
        for i in ring:
            order.setdefault(i, len(order))
    for data in (kit.verts, kit.normals, kit.colors):
        data[:] = [data[i] for i in order]
    kit.faces[:] = [[order[i] for i in ring] for ring in rings]
    kit.slots[:] = slots
    dust = [linear(c/255) for c in bytes.fromhex("6b665c")]
    for i, dark in enumerate(occlusion(tree, reach)):
        paint = [linear(c) for c in kit.colors[i][:3]]
        light = max(.2, 1.06-depth*dark)
        if min(paint) > .5:
            # The game finds snow by its light colour. Keep shaded snow above that limit.
            paint = [c*max(light, .54/min(paint)) for c in paint]
        else:
            if dirt:
                t = dirt(kit.verts[i], kit.normals[i])
                paint = [c+(d-c)*t for c, d in zip(paint, dust)]
            paint = [c*min(light, .46/max(min(paint), .01)) for c in paint]
        kit.colors[i] = tuple(encoded(min(c, 1)) for c in paint)+(1,)
    print(f"{name}: {len(shell)-len(keep)} of {len(shell)} faces are hidden, {len(kit.verts)} vertices")
    obj = emit(name)
    export(name)
    bpy.data.objects.remove(obj, do_unlink=True)


only = sys.argv[sys.argv.index("--")+1:] if "--" in sys.argv else []


def model(build):
    """Build one model, or only the models named after `--`."""
    if not only or build.__name__ in only:
        build()


def wheel(y, s, lugs=14):
    """Tyre with chevron lugs, deep grooves, a dished rim and wheel nuts."""
    axis, hub, step = s*X, V((844*s, y, 540)), tau/lugs
    side = axis.cross(Z)

    def at(t, r, a):
        return hub+axis*t+(Z*cos(a)+side*sin(a))*r

    for k in range(lugs):
        a = (k+.22)*step
        middle = a+.28*step
        radial = at(0, 1, middle)-at(0, 0, 0)

        def row(t, turned):
            b = a+turned*step
            return [at(t, 542.6, b), at(t, 542.6, b+.56*step), at(t, 503, b+.78*step), at(t, 542.6, b+step)]

        rows = row(22, 0), row(214, .4), row(406, 0)
        for p, q in zip(rows, rows[1:]):
            for i, c in enumerate(("2b3136", "14191e", "14191e")):
                flat([p[i], p[i+1], q[i+1], q[i]], radial, c)
        for edge, t, r, out in (rows[2], 430, 474, axis), (rows[0], 0, 330, -axis):
            before, after = at(t, r, k*step), at(t, r, (k+1)*step)
            flat([edge[0], edge[1], after, before], out+radial, "2b3136")
            flat([edge[1], edge[2], after], out+radial, "14191e")
            flat([edge[2], edge[3], after], out+radial, "14191e")
    lathe(hub, axis, [(430, 474), (428, 340, steel), (440, 316, "3a463c"), (338, 288, green), (360, 116)], rubber, lugs)
    lathe(hub, axis, [(355, 124), (449, 116, iron), (460, 90)], green, 8)
    flat([at(8, 330, i*step) for i in range(lugs)], -axis, ink)
    for i in range(8):
        stud(at(340, 222, tau*(i+.5)/8), axis, 27, 34, silver, 3)


def hauler():
    """Kestrel radio truck. Keep the space below the chassis open between axles."""
    canvas, faded, dark = "505843", "626a52", "2c342c"
    box((0, 0, 880), (1080, 6780, 380), rubber)
    for y in (-2570, 1200, 2520):
        turn((-800, y, 540), X, [(0, 88), (560, 96), (650, 196), (950, 196), (1040, 96), (1600, 88)], iron, 6)
        for s in sides:
            first = len(kit.verts)
            wheel(y, s)
            # The ground cuts off light at the base of the tread.
            for i, p in enumerate(kit.verts[first:], first):
                light = min(1, .36+2.7*max(0, p.z))
                kit.colors[i] = tuple(c*light for c in kit.colors[i][:3])+(1,)
    # Bumper with a recessed centre, tow eyes and a brush guard.
    plate([(-1220, -3420), (-1220, -3500), (-1060, -3590), (1060, -3590), (1220, -3500), (1220, -3420)],
          605, 915, iron, 22, (X, Y, Z))
    box((0, -3592, 765), (760, 16, 170), ink)
    box((0, -3601, 765), (520, 14, 112), sage)
    # Radiator shell, bonnet with a raised centre and rounded shoulders.
    front, rear = -3530, -2030
    grid = []
    for y, w, top in ((front, 1030, 1665), (front+70, 1052, 1712), (-2760, 1080, 1752), (rear, 1108, 1772)):
        half = [(w, 985), (w, top-150), (w-26, top-66), (w-94, top-14), (w*.55, top+14), (300, top+24), (268, top+50)]
        grid.append([V((x, y, z)) for x, z in half]+[V((-x, y, z)) for x, z in reversed(half)])
    shoulder = ("53634d", "68775e", "77856a", "859076", "77856a", "738065", "849277")
    skin(grid, green, tint=lambda i, j, *_: shoulder[min(j, len(grid[i])-1-j)])
    w, top = 1030, 1665
    for path in ([(-w, 985), (-600, 985), (-600, top-28), (-w+94, top-14), (-w+26, top-66), (-w, top-150)],
                 [(w, 985), (600, 985), (600, top-28), (w-94, top-14), (w-26, top-66), (w, top-150)],
                 [(-600, 1600), (600, 1600), (600, top-28), (300, top+24), (268, top+50), (-268, top+50), (-300, top+24), (-600, top-28)],
                 [(-600, 985), (600, 985), (600, 1075), (-600, 1075)]):
        flat([(x, front, z) for x, z in path], -Y, green,
             tint=[mix("53614a", "7e8b70", (z-985)/730) for x, z in path])
    flat([(-600, front+150, 1075), (600, front+150, 1075), (600, front+150, 1600), (-600, front+150, 1600)], -Y, ink)
    for s in sides:
        flat([(600*s, front, 1075), (600*s, front, 1600), (600*s, front+150, 1600), (600*s, front+150, 1075)], -s*X, dark)
    for z in (1075, 1600):
        flat([(-600, front, z), (600, front, z), (600, front+150, z), (-600, front+150, z)], Z*(1337-z), dark)
    for i in range(11):
        box((-550+110*i, front+30, 1337), (36, 70, 525), "8b999c")
    box((0, front-6, 1337), (1200, 36, 30), sage)
    for x in (-330, 330):
        beam((x, -3576, 900), (x, -3578, 1700), 44, 36, iron, X)
        beam((x, -3578, 1690), (x, front+90, 1722), 44, 26, iron, X)
    for z in (1130, 1560):
        box((0, -3594, z), (2010, 28, 44), iron)
    # Cowl with vents, windscreen and a crowned roof with rain gutters.
    box((0, -1930, 1700), (2180, 260, 180), green, 40)
    for x in (-600, 600):
        box((x, -2010, 1786), (520, 70, 20), ink)
    box((0, -1270, 1400), (2250, 1500, 830), green, 60)
    flat([(-1010, -1978, 1810), (1010, -1978, 1810), (1010, -1912, 2440), (-1010, -1912, 2440)], -Y,
         glass, tint=["13232e", "162936", "527888", "496f81"])
    for x, w in ((-560, 150), (-330, 60), (420, 210), (700, 60)):
        flat([(x-90, -1984.5, 1845), (x+w-90, -1984.5, 1845), (x+w+90, -1927, 2400), (x+90, -1927, 2400)],
             -Y, sheen, tint=["294251", "1f3441", "5d8291", "7c9da9"])
    beam((0, -1985, 1790), (0, -1915, 2470), 70, 60, green, X)
    box((0, -1990, 1798), (2100, 80, 50), rubber)
    box((0, -1920, 2448), (2100, 80, 50), rubber)
    box((0, -1275, 2492), (2340, 1660, 50), "5d6750", 14)
    roof = [[V((x, y, z-drop)) for x, z in ((1150, 2510), (1130, 2566), (1010, 2592), (500, 2606), (0, 2610),
             (-500, 2606), (-1010, 2592), (-1130, 2566), (-1150, 2510))]
            for y, drop in ((-2090, 40), (-2030, 4), (-1280, 0), (-480, 4))]
    skin(roof, green)
    # Snow lies unevenly on the roof and has a soft edge.
    snow = []
    for i, y in enumerate((-2025, -1960, -1600, -1200, -830, -560, -500)):
        rim = i in (0, 6)
        snow.append([V((x+(chance(i, x, 1)-.5)*70, y+(chance(i, x, 2)-.5)*50,
                        2594 if rim or abs(x) > 1000 else 2632+30*chance(i, x))) for x in (-1090, -930, -450, 60, 520, 940, 1085)])
    skin(snow, ice, Z, tint=lambda i, j, *_: "c4d3dc" if i in (0, 6) or j in (0, 6) else ice)
    for x in (-900, 0, 900):
        box((x, -2096, 2536), (120, 50, 42), amber, 8)
    # Exhaust with a slotted heat shield and a rain cap.
    turn((1180, -520, 830), Z, [(0, 60), (300, 60), (300, 78, steel), (1500, 78), (1500, 56), (2100, 56), (2100, 46, ink), (2040, 46)], iron, 10)
    beam((1180, -575, 2940), (1180, -455, 2980), 12, 124, steel, X)
    for i in range(6):
        for a in (-.62, .1):
            c, d = cos(a), sin(a)
            p, u = V((1180+c*84, -520+d*84, 1230+190*i)), V((-d, c, 0))
            flat([p-u*15-Z*55, p+u*15-Z*55, p+u*15+Z*55, p-u*15+Z*55], X*c+Y*d, ink)
    # Side boxes: tank with straps on the right, tools and air bottles on the left.
    box((905, 90, 872), (430, 960, 370), olive, 85)
    for y in (-170, 350):
        box((905, y, 872), (448, 56, 388), steel, 88)
    turn((1040, 90, 1040), Z, [(0, 60), (46, 60)], silver, 8)
    box((-905, -120, 880), (430, 560, 380), olive, 24)
    box((-1124, -120, 905), (20, 500, 280), green, 8)
    for y in (-270, 30):
        box((-1140, y, 1030), (18, 44, 74), silver)
    for z in (790, 985):
        cylinder((-905, 210, z), Y, 430, 88, iron, 10)
    for s in sides:
        # Louvres, latches, lamps and curved mudguards.
        for i in range(7):
            y = -2830+92*i
            flat([(s*1093, y, 1350), (s*1093, y, 1590), (s*1118, y+62, 1590), (s*1118, y+62, 1350)], s*X, "7d8a6c")
            flat([(s*1119, y+63, 1350), (s*1119, y+63, 1590), (s*1096, y+88, 1590), (s*1096, y+88, 1350)], s*X, ink)
        for y in (-3260, -2130):
            box((s*1092, y, 1560), (40, 46, 130), rubber)
            box((s*1108, y, 1604), (26, 60, 32), silver)
        first = len(kit.verts)
        turn((s*815, front-4, 1340), -Y, [(0, 176, iron), (34, 172, steel), (46, 146, ink), (24, 134, "e3a748"),
             (38, 84, amber), (44, 30)], amber, 14)
        # The lens reflects the sky near the top of the amber reflector.
        for i, p in enumerate(kit.verts[first:], first):
            u, v = (1000*p.x-s*815)/134, (1000*p.z-1340)/134
            radius = u*u+v*v
            if radius <= 1.001:
                c = mix("754f25", "f3cc82", max(0, 1-radius))
                # Leave enough amber in the highlight to keep it out of the snow mask.
                c = mix(c, "fff2b4", max(0, 1-4*((u+.24)**2+(v-.57)**2)))
                kit.colors[i] = tuple(k/255 for k in bytes.fromhex(c))+(1,)
        box((s*815, -3588, 1340), (330, 16, 14), iron)
        arch = [(-3440, 950), (-3345, 1130), (-3130, 1232), (-2580, 1262), (-2100, 1236), (-1925, 1110), (-1850, 905)]
        lip = [[V((s*x, y+dy, z-drop)) for x, drop, dy in ((985, 0, 0), (1240, 0, 0), (1282, 22, 0), (1290, 92, 0))] for y, z in arch]
        skin(lip, green, s*X+Z, tint=lambda i, j, *_: ("68755a", "839073", "738364", "4a5844")[j])
        skin([[V((s*x, y, z-34)) for x in (985, 1288)] for y, z in arch], ink, -Z)
        box((s*1150, -3080, 1262), (120, 130, 74), orange, 14)
        box((s*1060, -3500, 1035), (150, 80, 70), orange, 12)
        box((s*875, -3588, 771), (250, 20, 100), ink)
        box((s*875, -3601, 771), (170, 14, 46), "8fa0a2")
        for x in (440, 520):
            box((s*x, -3566, 868), (26, 84, 104), steel, 8)
        box((s*480, -3586, 868), (100, 28, 28), silver)
        # Window frames, side glass and a quarter light.
        flat([(s*1088, -1940, 1815), (s*1088, -1880, 2450), (s*1088, -570, 2450), (s*1088, -570, 1815)], s*X,
             glass, tint=["152731", "517886", "3d6173", "111e28"])
        for y, w in ((-1180, 170), (-930, 60)):
            flat([(s*1096, y-90, 1850), (s*1096, y+w-90, 1850), (s*1096, y+w+60, 2420), (s*1096, y+60, 2420)],
                 s*X, sheen, tint=["253e4a", "1a303e", "547988", "7296a2"])
        beam((s*1080, -1985, 1780), (s*1080, -1908, 2478), 96, 96, green, X, 14)
        beam((s*1088, -1660, 1800), (s*1088, -1660, 2478), 60, 44, rubber, X)
        box((s*1080, -540, 2130), (90, 130, 700), green, 14)
        box((s*1090, -1270, 1812), (52, 1420, 44), rubber)
        box((s*1090, -1270, 2456), (52, 1420, 36), rubber)
        # Door, hinges, handle, grab rail and two steps with grip slots.
        box((s*1124, -1235, 1368), (32, 1246, 846), ink)
        box((s*1136, -1235, 1368), (52, 1214, 814), green, 16)
        pressed((s*1163, -1770, 0), Y, Z, s*X, 1070, [(1090, -3), (1105, 12), (1190, 12), (1205, -3)], green)
        pressed((s*1163, -1770, 0), Y, Z, s*X, 1070, [(1585, -3), (1597, 12), (1645, 12), (1657, -3)], green)
        box((s*1164, -1390, 1395), (16, 420, 190), olive)
        for i in range(3):
            box((s*1174, -1500+110*i, 1395), (12, 50, 96), "a8b3ae")
        for h in (1090, 1600):
            box((s*1160, -1868, h), (44, 100, 74), iron, 10)
        box((s*1175, -760, 1668), (16, 190, 72), rubber)
        box((s*1192, -760, 1676), (26, 150, 26), silver)
        pipe([(s*1140, -600, 1860), (s*1196, -600, 1880), (s*1196, -600, 2380), (s*1140, -600, 2400)], 15, steel, 5)
        for z, x, w in ((590, 1165, 210), (900, 1130, 150)):
            box((s*x, -1235, z), (w, 720, 46), steel)
            for y in (-1470, -1235, -1000):
                strip([(s*x, y-75, z+23), (s*x, y+75, z+23)], Z, w*.55, ink, 8)
        for y in (-1560, -910):
            beam((s*1165, y, 590), (s*1060, y, 1000), 60, 24, iron)
        # Mirrors on two arms, a second round mirror and the wipers.
        for z in (1960, 2270):
            rod((s*1100, -1905, z+60), (s*1290, -1805, z), 13, iron, 5)
        box((s*1290, -1800, 2110), (160, 90, 400), rubber, 26)
        flat([(s*1290+dx, -1746, z) for dx, z in ((-60, 1935), (60, 1935), (60, 2285), (-60, 2285))], Y,
             sheen, tint=["2c4654", "2c4654", sheen, sheen])
        box((s*1290, -1796, 1840), (130, 70, 110), rubber, 22)
        flat([(s*1290+dx, -1752, z) for dx, z in ((-45, 1800), (45, 1800), (45, 1880), (-45, 1880))], Y, sheen)
        rod((s*130, -2008, 1800), (s*470, -1978, 2090), 10, ink, 4)
        rod((s*235, -2012, 1975), (s*690, -1970, 2215), 12, ink, 4)

    # Drop sides: pressed panels, posts, hinges, latches and a painted top rail.
    ribs = [(1165, 0)]
    for z in (1235, 1375, 1515):
        ribs += [(z, 0), (z+16, 20), (z+76, 20), (z+92, 0)]
    ribs.append((1655, 0))
    box((0, 1500, 1112), (2290, 3860, 84), iron)
    for y in range(230, 3300, 1330):
        box((0, y, 1050), (2200, 80, 44), rubber)
    for s in sides:
        for i in range(3):
            y = -400+1280*i
            pressed((s*1150, y, 0), Y, Z, s*X, 1270, ribs, green)
            for d in (250, 1020):
                box((s*1168, y+d, 1160), (46, 86, 60), iron)
                strip([(s*1191, y+d-40, 1160), (s*1191, y+d+40, 1160)], s*X, 18, silver, 8)
            box((s*1174, y+640, 1590), (16, 300, 90), orange if i == 1 else olive)
        for i in range(4):
            box((s*1160, -408+1280*i, 1400), (62, 74, 520), olive)
            box((s*1194, -408+1280*i, 1580), (12, 30, 130), silver)
        box((s*1144, 1512, 1682), (60, 3890, 54), olive)
    # Tarpaulin on six bows. It sags between them and pulls tight at the straps.
    span, start, bays = 762, -385, 5
    section = [(1192, 1640), (1180, 1850), (1168, 2120), (1158, 2400), (1150, 2560), (1138, 2700), (1090, 2812),
               (985, 2862), (620, 2900), (0, 2918)]
    section += [(-x, z) for x, z in reversed(section[:-1])]
    cloth, folds = [], []
    for i in range(bays*4+1):
        t = i/4%1
        sag = sin(t*tau/2)
        row, tone = [], []
        for j, (x, z) in enumerate(section):
            level = min(j, len(section)-1-j)
            wall = level < 6
            depth = sag*(9, 26, 42, 40, 30, 22, 26, 34, 40, 36)[level]
            fold = (chance(i, j, 7)-.5)*(8 if not level else 22 if wall else 16)
            # Diagonal folds run from each strap to the next bow.
            fold += 13*sin(t*tau*2+level*1.25+(j > 9)) if 0 < level < 6 else 0
            depth += fold
            side = 1 if x > 0 else -1
            # Snow makes the top thicker and hides its folds.
            drift = 30+24*chance(i, j, 3) if level > 6 else 22 if level == 6 else 0
            row.append(V((x-side*depth if wall else x, start+span*i/4, z if wall else z-depth*.8+drift)))
            tone.append(max(-.4, min(.5, -fold/34)))
        cloth.append(row)
        folds.append(tone)

    def paint(i, j, row, column):
        level, t = min(j, len(section)-1-j), folds[i][j]
        # A faded recognition panel is sewn to the canvas.
        if min(column, len(section)-2-column) == 3 and 4 <= row < 16:
            return mix("c9532d", "8e3a20" if t < 0 else "d8744c", abs(t))
        if level > 6 or level == 6 and chance(i, j) > .4:
            return ice
        # Long creases cross the shorter folds between bows. Shade the lower hem.
        lean = .82*i+.78*level+.9*cos(.63*i)+(j > 9)
        light = .65*t+.27*sin(lean)+.12*cos(1.38*i-.67*level)
        c = mix(canvas, faded if light > 0 else dark, min(.85, 1.55*abs(light)))
        c = mix(c, dark, max(0, .36-.16*level))
        return mix(c, "8b9280", .21) if not i%4 and level > 2 else c

    skin(cloth, canvas, tint=paint)
    for i in (4, 16):
        strip([p+(p-V((0, p.y, 2000))).normalized()*3 for p in cloth[i]], [
            (p-V((0, p.y, 2000))).normalized() for p in cloth[i]], 46, "2a2f29", 9)
    for s in sides:
        for i in range(bays*2+1):
            y = start+20+span*i/2*.985
            strip([(s*1192, y, 1770), (s*1198, y, 1600)], s*X, 34, "23282a", 16)
            strip([(s*1210, y, 1640), (s*1210, y, 1590)], s*X, 54, silver, 14)
    front_end, rear_end = cloth[0], cloth[-1]
    flat(front_end, -Y, canvas)
    # Rear curtain with a centre seam, roll straps and a tailgate. Leave the
    # centre clear for the camera relay.
    flat([p-Y*12 for p in rear_end], Y, canvas)
    curtain = [[V((x, 3452+16*sin(i*2.1)*(1-j*.2)+10*chance(i, j), z)) for i, x in enumerate(range(-1080, 1081, 180))]
               for j, z in enumerate((1690, 2000, 2380, 2760))]
    skin(curtain, canvas, Y, tint=lambda j, i, *_: mix(canvas, faded if i%3 else dark, .5))
    pipe([(-1090, 3462, 2772), (0, 3474, 2800), (1090, 3462, 2772)], 52, faded, 7)
    box((0, 3482, 2230), (60, 14, 1060), "3b4335")
    box((0, 3436, 1400), (2290, 30, 560), olive)
    for s in sides:
        pressed((s*30, 3462, 0), s*X, Z, Y, 1090, ribs, green)
        for x, h in ((330, 1090), (880, 1090)):
            box((s*x, 3478, 2660), (52, 34, 300), "23282a")
            box((s*x, 3492, 1140), (110, 40, 70), iron)
        box((s*1130, 3482, 1420), (60, 44, 520), iron, 8)
        box((s*1130, 3508, 1600), (40, 28, 130), silver)
        # Lamp clusters with guards, reflectors, mud flaps and tow hooks.
        box((s*1000, 3510, 790), (390, 100, 222), rubber, 20)
        for x, w, c in ((890, 80, "8fa0a2"), (985, 90, amber), (1100, 110, red)):
            box((s*x, 3572, 790), (w, 36, 120), c)
        box((s*1060, 3096, 630), (400, 16, 330), ink)
        box((s*1060, 3086, 815), (420, 50, 40), steel)
        box((s*430, 3530, 800), (70, 90, 120), steel, 14)
    box((0, 3470, 790), (2400, 90, 200), iron, 20)
    box((0, 3520, 800), (210, 40, 170), steel, 12)
    turn((0, 3530, 800), Y, [(0, 46), (44, 58, silver), (50, 30, ink)], iron, 8)
    box((-660, 3524, 790), (300, 14, 110), sage)

    def mud(p, n):
        # Rubber at the contact patch is darker than the dusty sidewall.
        return max(0, min(.2, .45-.36*p.z, .025+.82*p.z))

    save("hauler", .3, dirt=mud)


model(hauler)


def foil(stations, axes, origin, color, cell=None):
    """Wing, tail or fin with a lens section and a closed tip. Each station has
    a span, a leading edge, a trailing edge and a thickness. Return a function
    that finds a point on the surface."""
    chord, span, up = axes
    cuts, bulge = (0, .07, .32, .68, 1), (0, .6, 1, .7, 0)

    def on(d, c, side):
        for a, b in zip(stations, stations[1:]):
            if d <= b[0]:
                break
        t = (d-a[0])/(b[0]-a[0])
        lead, trail, thick = [p+(q-p)*t for p, q in zip(a[1:], b[1:])]
        for i in range(4):
            if c <= cuts[i+1]:
                break
        k = (c-cuts[i])/(cuts[i+1]-cuts[i])
        high = bulge[i]+(bulge[i+1]-bulge[i])*k
        return V(origin)+span*d+chord*(lead+(trail-lead)*c)+up*(side*thick/2*high)

    for side in sides:
        skin([[on(d[0], c, side) for c in cuts] for d in stations], color, up*side, cell=cell)
    tip = stations[-1][0]
    flat([on(tip, c, 1) for c in cuts]+[on(tip, c, -1) for c in cuts[3:0:-1]], span, color)
    return on


def interceptor():
    """Twin-fin interceptor. Keep the belly, the wheel centres and the wing
    plane at their original heights, so that prone shots pass below it."""
    belly, seam, count = "7f8f99", "46555f", 24
    hull = ((-6470, 40, 31, 2), (-6100, 178, 137, 2), (-5480, 368, 281, 2), (-4815, 551, 420, 2), (-4200, 612, 508, 2.1),
            (-3500, 645, 592, 2.3), (-2600, 655, 660, 2.5), (-1700, 655, 706, 2.6), (-400, 650, 746, 2.6),
            (1200, 650, 764, 2.6), (2600, 645, 700, 2.4), (3500, 636, 638, 2.2), (4150, 616, 598, 2), (4500, 592, 577, 2))

    def spot(y, turned):
        """A point on a facet of the body. 0 is the right side, 90 the top."""
        for p0, q in zip(hull, hull[1:]):
            if y <= q[0]:
                break
        t = (y-p0[0])/(q[0]-p0[0])
        a, b, e = [u+(v-u)*t for u, v in zip(p0[1:], q[1:])]

        def rim(k):
            c, d = [round(v, 9) for v in (cos(k*tau/count), sin(k*tau/count))]
            x, z = [(v > 0)-(v < 0) and (1 if v > 0 else -1)*abs(v)**(2/e) for v in (c, d)]
            return V((a*x, y, 1450+b*z))

        k = turned*count/360
        low, high = rim(floor(k)), rim(floor(k)+1)
        n = V((high.z-low.z, 0, low.x-high.x)).normalized()
        p = low.lerp(high, k-floor(k))
        if k == floor(k):
            # A place on an edge takes the mean direction of the two facets.
            last = rim(floor(k)-1)
            n = V((high.z-last.z, 0, last.x-high.x)).normalized()
        return p, (n-Y*(q[1]-p0[1])/(q[0]-p0[0])).normalized()

    def line(places, width, color, lift=8):
        found = [spot(*p) for p in places]
        strip([p for p, _ in found], [n for _, n in found], width, color, lift)

    def patch(y, turned, long, wide, color, lift=8, back=0, up=0):
        """A quad on the skin: `long` follows the body and `wide` the ring.
        Parts of one cover share its plane and move along it."""
        p, n = spot(y, turned)
        p = p+Y*back+n.cross(Y).normalized()*up
        strip([p-Y*long/2, p+Y*long/2], n, wide, color, lift)

    grid = [[spot(y, i*360/count)[0] for i in range(count)] for y, *_ in hull]
    def hull_paint(a, b, i, j):
        high = sin(b*tau/count)
        if i < 3:
            return mix("334454", "667e8c", .5+.5*high)
        c = pale if i < 4 else belly if 14 <= j <= 21 else alloy
        return mix(c, "b3c3ca" if high > 0 else "435866", .23*abs(high))

    skin(grid, alloy, wrap=True, tint=hull_paint)
    flat(grid[0], -Y, iron)
    # Pitot tube with its cover, angle vanes and aerials.
    turn((0, -6630, 1450), Y, [(0, 9, red), (70, 16, red), (190, 12, steel), (200, 24)], steel, 6)
    for turned in (0, 90):
        a = V((1, 0, 0)) if turned else V((0, 1, 0))
        for out in (a.cross(Z), -a.cross(Z)):
            flat([V((0, -6570, 1444))-a*22, V((0, -6570, 1444))+a*22, V((14, -6530, 1170))+a*24, V((14, -6530, 1170))-a*24], out, red)
    # Seams between the panels, rows of rivets and access covers.
    for y, low, high in ((-4815, -90, 270), (-4150, -90, 270), (-3050, -75, 60), (-3050, 120, 255), (-700, 30, 150), (900, 30, 150),
                         (2300, 30, 150), (3500, 30, 150), (4180, -90, 270)):
        line([(y, t) for t in range(low, high+1, 15)], 17, seam)
    for s in sides:
        def flip(turned):
            return turned if s > 0 else 180-turned

        for turned, start, end in ((15, -4150, -1950), (-30, -4815, -1950)):
            line([(start+(end-start)*i/4, flip(turned)) for i in range(5)], 15, seam)
        for i in range(12):
            patch(-4760, flip(-48+i*9), 20, 20, "b8bfc1", 9)
            if i < 9:
                patch(-3000, flip(-46+i*11), 18, 18, "7d8c95", 9)
        patch(-3735, flip(2), 420, 290, "627480")
        patch(-3735, flip(2), 392, 262, "a0b0b8", 16)
        for i in range(4):
            patch(-3735, flip(2), 30, 150, "2b3942", 24, i*76-115)
        for d in (-170, 170):
            for h in (-108, 108):
                patch(-3735, flip(2), 18, 18, iron, 24, d, h)
        patch(-2360, flip(-10), 260, 200, "627480")
        patch(-2360, flip(-10), 236, 176, "a6b6bd", 16)
        patch(-4420, flip(34), 210, 120, seam)
        patch(-4420, flip(34), 190, 100, "93a4ad", 16)
        # Service triangle below the canopy rail.
        for size, c, lift in ((1, orange, 9), (.52, "3a4750", 18)):
            p, n = spot(-2700, flip(-3))
            flat([p+n*lift+Y*dy*size+n.cross(Y)*s*h*size for dy, h in ((-160, 135), (160, 135), (0, -150))], n, c)
        # Low-light formation strips and an angle vane.
        patch(-4480, flip(4), 420, 60, "a7b48c", 10)
        p, n = spot(-4560, flip(-20))
        beam(p, p+n*95, 46, 10, steel, Y)
        p, n = spot(-4950, flip(-62))
        beam(p, p+n*70, 90, 12, ink, X)
    # Canopy frame, glass and dorsal spine in one line.
    rings = ((-3905, 12, 14, slate), (-3700, 232, 232, slate), (-3630, 268, 300, glass), (-3290, 398, 520, seam), (-3215, 416, 556, glass),
             (-2560, 474, 648, glass), (-1960, 470, 644, seam), (-1880, 466, 634, glass), (-1290, 408, 520, seam),
             (-1190, 394, 494, alloy), (-300, 318, 352, alloy), (1300, 236, 268, alloy), (2900, 90, 60, alloy))
    dome = [[V((w*cos(i*tau/20), y, 1962+h*sin(i*tau/20))) for i in range(11)] for y, w, h, _ in rings]

    def reflect(i, j):
        # The reflection climbs the curved canopy and darkens again at its crown.
        high = sin(j*tau/20)
        shoulder = .74 + .08*(dome[i][j].y+2500)/1300
        sky = mix("365769", "82a6b6", max(0, 1-3.4*abs(high-shoulder)))
        c = mix("10202b", sky, max(0, min(1, 2.5*(high-.27))))
        # The strips on the two nearest trusses reflect along the upper curve.
        y = dome[i][j].y
        reach = max(0, 1-min(abs(y+4000), abs(y))/2150)
        glare = max(0, 1-7*abs(high-.8-.000045*(y+2500)))
        return mix(c, "ffe7b4", .93*reach*glare)

    skin(dome, alloy, Z, tint=lambda a, b, i, j: reflect(a, b) if rings[i][3] == glass else rings[i][3])
    for k, w in ((3, 86), (6, 92), (8, 96)):
        ring = dome[k]
        strip([p+Y*36 for p in ring], [(p-V((0, p.y, 1962))).normalized() for p in ring], w, "5f717c", 17)
    for s in sides:
        rail = [V((s*(w+16), y, 1968)) for y, w, *_ in rings[1:10]]
        strip([p+Z*8 for p in rail], s*X, 74, "3f4d57", 12)
        for i in range(9):
            p = V((s*(rings[4][1]+36), -3150+i*230, 1986))
            stud(p-s*X*(20+60*abs(i-4)/4 if i in (0, 8) else 14), s*X+Z*.4, 11, 9, silver, 3)

    # Exhaust nozzle: overlapped petals and a dark duct with a flame holder.
    count = 20
    petals = ((4480, 594), (4620, 590), (4660, 572), (4960, 552), (5236, 502), (5260, 482), (5232, 466), (4960, 452), (4700, 424), (4600, 418))
    dirs = [X*cos(i*tau/count)+Z*sin(i*tau/count) for i in range(count)]
    tones = (steel, iron, "58666e", "4b5860", silver, "2a3238", "222930", "181e24", ink)
    grid = [[V((0, y, 1450))+d*(r-(9 if 2 < i < 6 and k%2 else 0)) for k, d in enumerate(dirs)] for i, (y, r) in enumerate(petals)]
    skin(grid[:6], steel, wrap=True, cell=lambda i, j: mix(tones[i], "2c353c", .55) if i > 1 and j%2 else tones[i])
    skin(grid[5:], iron, wrap=True, inside=True, cell=lambda i, j: mix(tones[i+4 if i else 4], ink, .3 if j%2 else 0))
    flat(grid[-1], Y, ink)
    turn((0, 4640, 1450), Y, [(0, 300), (60, 285), (60, 235)], "4a4038", 12)
    turn((0, 4610, 1450), Y, [(0, 150), (230, 40)], "4a4038", 10)
    for s in sides:
        # Raked intake with a splitter plate, then the duct side and the tail boom.
        def frame(y, inner, outer, low, high, r, rake=0, inset=0):
            inner, outer, low, high = inner+inset, outer-inset, low+inset, high-inset
            points = []
            for x, z, a, b in ((outer-r, high-r, 1, 1), (inner+r, high-r, -1, 1), (inner+r, low+r, -1, -1), (outer-r, low+r, 1, -1)):
                arc = [(1, 0), (.707, .707), (0, 1)]
                for c, d in arc if a*b > 0 else arc[::-1]:
                    points.append(V((s*(x+a*r*c), y-rake*(z+b*r*d-1330)/430, z+b*r*d)))
            return points

        mouth = (-1935, 742, 1338, 905, 1752, 60, 150)
        duct = [frame(*mouth), frame(-1500, 728, 1345, 894, 1764, 84, 60), frame(-300, 650, 1345, 890, 1770, 96),
                frame(2300, 600, 1343, 890, 1770, 96), frame(3150, 590, 1270, 940, 1758, 120), frame(3800, 640, 1100, 1090, 1720, 130),
                frame(4500, 740, 960, 1270, 1640, 90), frame(4990, 810, 885, 1410, 1560, 34)]
        def cowling(a, b, i, j):
            c = "b4c1c7" if not i else belly if 6 <= j <= 9 else alloy
            return mix(c, "516673", .42*(1770-duct[a][b].z)/880)

        skin(duct, alloy, wrap=True, tint=cowling)
        flat(duct[-1], Y, iron)
        lip = [frame(*mouth), frame(-1925, *mouth[1:], 34), frame(-1500, 742, 1338, 905, 1752, 60, 90, 60), frame(-700, 742, 1338, 905, 1752, 60, 0, 90)]

        def lining(a, b, i, j):
            # The upper lip catches light. Inside, the lower wall faces the opening.
            height = (lip[a][b].z-905)/847
            if not i:
                return mix("748692", "b7c7ce", height)
            if i == 1:
                return mix("172229", "34444e", (1-height)*(1 if a == 1 else .28))
            return mix("0b1217", "17232a", (1-height)*(1 if a == 2 else .2))

        skin(lip, iron, wrap=True, inside=True, tint=lining)
        flat(lip[-1], -Y, ink)
        plate([(-2330, 1000), (-2180, 940), (-1500, 940), (-1500, 1730), (-2330, 1690)], 684, 702, steel, 5, (Y, Z, s*X))
        # Tactical number and a gun port with soot.
        def number(y, z):
            return s*X*1345+Y*(-1570+s*y)+Z*(1330+z)

        for path in ([(-150, -130), (-90, -130), (-90, 130), (-140, 130), (-215, 70), (-190, 36), (-150, 66)],
                     [(-30, 130), (170, 130), (170, 86), (60, -130), (-8, -130), (100, 76), (-30, 76)]):
            for d, c, w in ((9, "e6a184", 7), (18, "a83420", 0)):
                m = sum(u for u, _ in path)/len(path), sum(v for _, v in path)/len(path)
                flat([number(u+(w if u > m[0] else -w), v+(w if v > m[1] else -w))+s*X*d for u, v in path], s*X, c)
        patch(-2250, flip(30), 520, 120, "83959f", 9)
        patch(-2250, flip(30), 170, 64, ink, 18, -180)
        # Side seams, covers, louvres and fasteners.
        for y in (-1250, -330, 620, 1560, 2300):
            strip([(s*1345, y, 960), (s*1345, y, 1690)], s*X, 15, seam, 8)
        strip([(s*1345, -1250, 1392), (s*1345, 2300, 1392)], s*X, 14, seam, 14)
        for y, z, w, h in ((-900, 1180, 420, 240), (130, 1150, 520, 270), (1090, 1180, 380, 220), (1920, 1180, 420, 260)):
            strip([(s*1345, y-w/2, z), (s*1345, y+w/2, z)], s*X, h, "637785", 9)
            strip([(s*1345, y-w/2+13, z), (s*1345, y+w/2-13, z)], s*X, h-26, "a1afb6", 17)
            for d in (-1, 1):
                for e in (-1, 1):
                    stud((s*1361, y+d*(w/2-38), z+e*(h/2-38)), s*X, 13, 7, iron)
            strip([(s*1345, y-46, z+h*.2), (s*1345, y+46, z+h*.2)], s*X, 26, iron, 25)
        for i in range(7):
            strip([(s*1345, -1010+90*i, 1650), (s*1345, -965+90*i, 1650)], s*X, 120, ink, 9)
        for i in range(18):
            strip([(s*1345, -1420+215*i, 1420), (s*1345, -1402+215*i, 1420)], s*X, 18, "77868f", 9)

        # Wing with slats, flaps, a tip pod, pylons and missiles.
        def slats(i, j):
            return "b9c4c8" if j == 0 else "8595a0" if j == 3 else alloy

        on = foil(((1300, -1452, 3254, 150), (2500, -280, 2810, 120), (3800, 990, 2876, 86), (5060, 2220, 2939, 50)), (Y, s*X, Z), (0, 0, 1470), alloy, slats)
        for side in sides:
            for path in ([(1360, .74), (2460, .74), (2460, .99)], [(2600, .99), (2600, .74), (4700, .74), (4700, .99)], [(1500, .08), (4900, .08)]):
                strip([on(d, c, side) for d, c in path], Z*side, 16, seam, 8)
        for x in (1900, 3050, 4200):
            y = on(x, 1, -1).y
            loft([((s*x, y+t, z), 26, r, "8595a0") for t, z, r in ((-900, 1424, 8), (-520, 1398, 40), (-60, 1424, 34), (130, 1452, 8))], X, slate, 6)
        loft([((s*5050, y, 1470), r, r, c) for y, r, c in ((1800, 8, steel), (1900, 50, orange), (2140, 85, "7d8c96"), (3000, 85, orange), (3120, 78, iron), (3260, 40, iron))], X, slate, 10)
        box((s*5128, 2330, 1470), (14, 110, 44), amber if s > 0 else red)
        # The outer missile ends in front of the crate in hangar 02.
        for x, start, long in ((2480, 420, 2440), (3560, 110, 2060)):
            top, lead = on(x, .5, -1).z+20, on(x, 0, 1).y
            plate([(max(start+260, lead+110), top), (start+long*.82, top), (start+long*.74, 1216), (start+430, 1216)], x-26, x+26, "8a99a2", 9, (Y, Z, s*X))
            box((s*x, start+long*.5, 1222), (74, long*.62, 34), iron)
            loft([((s*x, start+t, 1148), r, r, c) for t, r, c in ((0, 10, "b8bfc1"), (60, 34, "b8bfc1"), (210, 60, "b0b9bc"), (560, 62, "c89a3a"), (600, 62, "b0b9bc"),
                  (long*.7, 62, "7b4a2c"), (long*.7+50, 62, "b0b9bc"), (long, 58, ink))], X, "b0b9bc", 8)
            for t, h, w in ((long*.4, 105, 190), (long-250, 128, 240)):
                for a in (45, 135, 225, 315):
                    d = X*cos(radians(a))+Z*sin(radians(a))
                    base = V((s*x, start+t, 1148))
                    fin = [base+d*50, base+d*50+Y*w, base+d*(50+h)+Y*w, base+d*(50+h)+Y*w*.55]
                    for out in (d.cross(Y), -d.cross(Y)):
                        flat(fin, out, "8d989c")
        # Tailplane, canted fin with a rudder, and their markings.
        on = foil(((840, 3290, 4849, 104), (1500, 3539, 4982, 84), (2800, 4724, 5243, 34)), (Y, s*X, Z), (0, 0, 1500), "8fa0aa", lambda i, j: "b9c4c8" if j == 0 else "8fa0aa")
        cylinder((s*840, 4180, 1500), s*X, 70, 120, iron, 10)
        t = radians(16)
        axes = (Y, Z*cos(t)+s*X*sin(t), s*X*cos(t)-Z*sin(t))
        bands = (slate, slate, pale, slate, orange, "33424d")
        on = foil([(h, 1700+.99*h, 4060+.175*h, 126-.043*h) for h in (0, 760, 1390, 1440, 1500, 1720, 1948.5)], axes, (s*810, 0, 1570), slate,
                  lambda i, j: mix(bands[i], "aab6bb", .3) if j == 0 else bands[i])
        for side in sides:
            strip([on(h, .74, side) for h in (90, 760, 1390)], axes[2]*side, 18, ink, 9)
            strip([on(90, c, side) for c in (.74, .99)], axes[2]*side, 18, ink, 9)
            for h in (420, 900):
                strip([on(h, .3, side), on(h, .6, side)], axes[2]*side, 12, "3b4a55", 9)
            strip([on(620, .16, side), on(1180, .16, side)], axes[2]*side, 54, "a7b48c", 9)
        loft([((s*812, y, 1590), w, 46) for y, w in ((1420, 6), (1720, 78), (3700, 84), (4240, 20))], X, slate, 8)

    # Landing gear: links, braces, hoses, open doors and chocks.
    for x, y in ((-1340, 1600), (1340, 1600), (0, -3480)):
        s = 1 if x > 0 else -1
        p = V((x-105*s, y, 310))
        first = len(kit.verts)
        lathe(p, X*s, [(0, 178), (12, 276, "22292d"), (58, 310, "171d21"), (152, 310, "22292d"),
                      (198, 276, "2d3438"), (210, 186, "819196"), (188, 172, "91a2a5"),
                      (176, 84, iron), (214, 66)], rubber, 20)
        for i, point in enumerate(kit.verts[first:], first):
            light = min(1, .38+4.4*max(0, point.z))
            kit.colors[i] = tuple(c*light for c in kit.colors[i][:3])+(1,)
        lathe(p, -X*s, [(0, 180, steel), (-24, 60)], steel, 16)
        for i in range(6):
            a = tau*i/6
            stud(p+X*s*181+Y*126*cos(a)+Z*126*sin(a), X*s, 17, 9, ink)
        if x:
            leg = V((x-165*s, y, 0))
            cylinder(p-X*s*70, X*s, 84, 58, steel, 8)
            turn(leg+Z*250, Z, [(0, 62), (150, 62, silver), (150, 40, silver), (330, 40, steel), (330, 68), (700, 74)], steel, 10)
            beam(leg+Z*640, leg+Z*950+Y*620, 60, 44, steel, X, 8)
            beam(leg+Z*700, leg+Z*930-X*s*420, 52, 40, iron, Y)
            pipe([leg+Z*890-Y*70, leg+Z*640-Y*110, leg+Z*400-Y*80, leg+Z*300-Y*50], 11, ink, 4)
            plate([(1130, 902), (2070, 902), (1980, 640), (1250, 640)], -9, 9, "a9b7bd", 4,
                  (Y, (Z-s*X*.5).normalized(), (s*X+Z*.5).normalized()), V((s*1330, 0, 0))+s*X*400)
            strip([(s*1050, 1200, 890), (s*1050, 2200, 890)], -Z, 420, ink, 9)
            for d in sides:
                plate([(y+d*190, 0), (y+d*430, 0), (y+d*430, 60), (y+d*262, 170)], x-90, x+90, "b98a34", 8, (Y, Z, X))
        else:
            leg = V((0, y, 0))
            turn(leg+Z*640, Z, [(0, 58), (20, 40, silver), (90, 40, silver), (90, 66), (330, 74)], steel, 10)
            for d in sides:
                beam((d*135, y, 300), (d*135, y, 640), 90, 34, steel, X, 8)
                plate([(-3960, 900), (-3080, 900), (-3080, 690), (-3860, 690)], -8, 8, "a9b7bd", 4,
                      (Y, (Z-d*X*.3).normalized(), (d*X+Z*.3).normalized()), (d*560, 0, 0))
            box((0, y, 650), (300, 110, 50), steel, 10)
            beam((0, y, 720), (0, y+560, 880), 52, 40, steel, X)
            strip([(0, -3920, 862), (0, -3120, 826)], -Z, 380, ink, 9)
            turn((0, y-76, 790), -Y, [(0, 40), (30, 78, silver), (44, 70)], amber, 10)
        # Torque link and a tow flag.
        base = (leg if x else V((0, y, 330)))+Z*330
        beam(base+Y*62, base+Y*190+Z*120, 60, 18, silver, X)
        beam(base+Y*190+Z*120, base+Y*62+Z*240, 60, 18, silver, X)
        for out in (X, -X):
            flat([(x-160*s, y-86, 660), (x-160*s, y-42, 660), (x-172*s, y-40, 330), (x-172*s, y-90, 340)], out, red)
    # Boarding ladder on the left side.
    for y in (-2990, -2640):
        beam((-690, y, 1890), (-1176, y, 14), 60, 34, "b98a34", Y)
        beam((-684, y, 1880), (-560, y, 1960), 48, 26, "b98a34", Y)
    for i in range(6):
        t = (i+.6)/6.4
        beam((-1180+490*t, -3000, 1890*t), (-1180+490*t, -2630, 1890*t), 44, 34, steel, Z)
    save("interceptor", .3, eye=3.4)


alloy, slate, pale = "95a7b0", "4c606e", "b9c4c8"
model(interceptor)


def watchtower():
    """Reinforced tower. Cut only the vertical corners to keep the footprint."""
    concrete, joint, plinth = "8d999b", "5b676b", "58646a"

    def corners(r, cut, z):
        return [V((x, y, z)) for x, y in ((r, cut-r), (r, r-cut), (r-cut, r), (cut-r, r), (-r, r-cut), (-r, cut-r), (cut-r, -r), (r-cut, -r))]

    def shade(i, amount):
        kit.colors[i] = tuple(c*(1-amount) for c in kit.colors[i][:3])+(1,)

    def weather(i, amount):
        # At ground level wet surfaces reflect the blue sky and snow.
        # Shift the colour in linear light to keep the wall bright behind the guards.
        if not 0 < round(1000*kit.verts[i].z) <= 2800:
            shade(i, amount)
            return
        r, g, b = (linear(c) for c in kit.colors[i][:3])
        t = .45*amount*r
        rgb = r-t, g+(.2126-.0722)/.7152*t, b+t
        kit.colors[i] = tuple(encoded(c) for c in rgb)+(1,)

    def octagon(r, cut, low, high, c, bevel=0):
        first = len(kit.verts)
        plate([(p.x, p.y) for p in corners(r, cut, 0)], low, high, c, bevel, (X, Y, Z))
        if c != ice:
            for i, p in enumerate(kit.verts[first:], first):
                drop = (high-1000*p.z)/(high-low)
                if low == 1210:
                    shade(i, (drop-.5)*.05)
                else:
                    weather(i, drop*(.34 if not low else .14))

    octagon(1575, 170, 0, 720, plinth, 46)
    # Snow lies on the ledge. Each concrete lift has its own tone and a dark joint.
    skin([corners(1546, 160, 712), corners(1500, 160, 752), corners(1360, 150, 790)], ice, wrap=True, out=Z)
    first = len(kit.verts)
    lifts = (700, 1190, 2800, 2824, 3880, 3904, 4960, 4984, 5640, 6345)
    for i, (low, high) in enumerate(zip(lifts, lifts[1:])):
        a, b = corners(1375, 160, low), corners(1375, 160, high)
        for j in range(8):
            out = (a[j]+a[j-1])/2-Z*low
            for k in range(1 if j % 2 == 0 else 2):
                n = 1 if j % 2 == 0 else 2
                ring = [a[j-1].lerp(a[j], k/n), a[j-1].lerp(a[j], (k+1)/n), b[j-1].lerp(b[j], (k+1)/n), b[j-1].lerp(b[j], k/n)]
                c = joint if high-low < 40 else mix(concrete, "717d80" if chance(i, j, k) > .5 else "a3aca9", chance(i, j, k, 1)*.5)
                # Water leaves dark marks below the platform and above the plinth.
                flat(ring, out, c, [mix(c, "565f5e", t) for t in ((.35, .35, 0, 0) if not i else (0, 0, .4, .4) if i > 7 else (0,)*4)])
    # Water follows the same path down successive lifts and collects under the joints.
    joints = [a for a, b in zip(lifts, lifts[1:]) if b-a < 40]
    for i, p in enumerate(kit.verts[first:], first):
        runoff = .55+.45*chance(p.x*1000, p.y*1000)
        z = round(p.z*1000)
        wet = .24*max(0, 1-(z-lifts[0])/900)+.22*max(0, 1-(lifts[-1]-z)/1100)
        if z in joints:
            wet += .17
        # On the two window faces, the sill keeps the concrete directly below it damp.
        if abs(p.x) > 1.37 and abs(p.y) < .1:
            wet += .18 if z in (2800, 4960) else .09 if z in (1190, 3904) else 0
        weather(i, wet*runoff)
    octagon(1398, 164, 1210, 1390, "d9532b")
    octagon(1402, 166, 5650, 6000, "d9532b")
    for out in (X, Y, -X, -Y):
        along = Z.cross(out)

        def at(x, y, z):
            return along*x+out*y+Z*z

        def trim(x, y, z, w, d, h, c, bevel=0):
            first = len(kit.verts)
            box(at(x, y, z), (w, d, h), c, bevel, (along, out, Z))
            if c in (steel, iron, plinth):
                for i, p in enumerate(kit.verts[first:], first):
                    weather(i, .18*(.5+(z-p.z*1000)/h))

        for z in (1990, 3340, 4430):
            for x in (-1020, -340, 340, 1020):
                first = len(kit.verts)
                strip([at(x, 1375, z-32), at(x, 1375, z+32)], out, 64, "697572", 20)
                for i, p in enumerate(kit.verts[first:], first):
                    if 1000*p.z > z:
                        shade(i, .49)
        # Struts with bolted plates carry the platform.
        for x in (-1080, 1080):
            trim(x, 1405, 5860, 230, 36, 330, iron)
            beam(at(x, 1400, 5870), at(x, 2120, 6310), 110, 96, "4a5860", along)
            trim(x, 1840, 6290, 150, 860, 110, "4a5860")
            for d in (-70, 70):
                stud(at(x+d, 1422, 5745), out, 24, 20, silver)
        # Rails, posts, a toe board and thin uprights.
        trim(0, 2226, 6775, 3560, 26, 130, "7a5a34" if out.y < 0 else steel)
        for z, w in ((7170, 34), (7610, 54)):
            trim(0, 2231, z, 3560, w, w, iron)
            beam(at(1775, 2231, z), at(2231, 1775, z), w, w, iron, Z)
        trim(0, 2231, 7646, 3500, 50, 18, ice)
        for x in (-1775, -590, 590, 1775):
            trim(x, 2231, 7150, 52, 52, 900, steel)
        for x in (-1180, -200, 200, 1180):
            rod(at(x, 2231, 6830), at(x, 2231, 7600), 12, iron, 3)

        # Sloped windows: warm light, a dark console and the lamps on the ceiling.
        low, high = corners(1655, 400, 7535), corners(1775, 430, 8750)
        side = next(j for j in range(8) if ((low[j]+low[j-1])/2-Z*7535).normalized().dot(out) > .99)
        for j, panes in ((side, 4), ((side+1) % 8, 1)):
            face_out = ((low[j]+low[j-1])/2-Z*7535).normalized()
            for k in range(panes):
                a, b = [low[j-1].lerp(low[j], t/panes) for t in (k, k+1)]
                c, d = [high[j-1].lerp(high[j], t/panes) for t in (k, k+1)]
                sill = .16+.2*chance(j, k)
                rows = ((0, "261e1b"), (sill, "443023"), (sill+.02, "a75d2d"), (.62, "e8a653"), (1, "efbd77"))
                for (s, p), (t, q) in zip(rows, rows[1:]):
                    flat([a.lerp(c, s), b.lerp(d, s), b.lerp(d, t), a.lerp(c, t)], face_out, amber, [p, p, q, q])
                beam(a+face_out*22, c+face_out*22, 74 if k else 110, 70, rubber, face_out)
                beam(a.lerp(c, .8)+face_out*16, b.lerp(d, .8)+face_out*16, 40, 40, rubber, face_out)
                if panes > 1:
                    strip([a.lerp(b, .3).lerp(c.lerp(d, .3), .42), a.lerp(b, .62).lerp(c.lerp(d, .62), .78)], face_out, 90, "f0cf8e", 20)
        if abs(out.x):
            # Slit windows in deep frames.
            for z in (2230, 4720):
                trim(0, 1410, z, 1640, 90, 380, plinth)
                trim(0, 1458, z-10, 1440, 14, 220, ink)
                flat([at(x, 1486, h) for x, h in ((-700, z-108), (700, z-108), (700, z+84), (-700, z+84))], out, glass, ["112330", "1c2e36", "477284", "5b8292"])
                for x in (-300, 300):
                    trim(x, 1482, z-10, 44, 50, 230, iron)
                plate([(1400, z+190), (1560, z+165), (1560, z+140), (1400, z+140)], -850, 850, iron, 0, (out, Z, along))
    # Platform, snow, cabin wall with panel ribs, sill and roof.
    octagon(2305, 490, 6345, 6660, iron, 26)
    octagon(2325, 500, 6664, 6712, ice, 14)
    octagon(1730, 430, 6700, 7510, steel)
    octagon(1754, 440, 7260, 7440, "d9532b")
    octagon(1772, 440, 7500, 7545, rubber)
    octagon(2080, 380, 8745, 9010, "2a333a", 24)
    octagon(1900, 340, 8716, 8750, "4e5a60")
    rings = [corners(2100, 390, 8996), corners(2092, 385, 9098), corners(1960, 350, 9142), corners(1000, 300, 9190), corners(150, 50, 9170)]
    skin(rings, ice, Z, wrap=True)
    for x in (-1110, -370, 370, 1110):
        for s in sides:
            box((x, s*1738, 6980), (40, 30, 540), "4b5961")
            box((s*1738, x, 6980), (30, 40, 540), "4b5961")

    # Armoured door in a concrete frame. The runway breaker mounts on this side.
    first = len(kit.verts)
    box((0, -1470, 1240), (1340, 360, 2480), plinth, 40)
    box((0, -1650, 1180), (1090, 40, 2300), iron, 14)
    box((0, -1672, 1150), (950, 44, 2180), "56646a", 16)
    box((0, -1698, 660), (760, 20, 860), olive, 8)
    for i, p in enumerate(kit.verts[first:], first):
        weather(i, .28*max(0, 1-p.z/.55))
    box((0, -1700, 1740), (800, 14, 560), ink)
    for i in range(6):
        beam((-390, -1722, 1510+92*i), (390, -1722, 1510+92*i), 12, 80, steel, (Y*.6+Z).normalized())
    for x in (-400, 400):
        for z in (150, 640, 1190, 1400, 2160):
            stud((x, -1694, z), -Y, 19, 16, silver)
    for z in (380, 1180, 2020):
        box((-500, -1700, z), (150, 50, 120), steel)
        cylinder((-560, -1712, z-85), Z, 170, 24, iron, 6)
    box((360, -1712, 1190), (90, 36, 230), silver, 8)
    beam((372, -1745, 1200), (180, -1745, 1180), 34, 26, ink, Y)
    box((760, -1420, 1330), (190, 90, 280), iron, 12)
    box((760, -1474, 1360), (120, 18, 120), "1c2f38")
    box((760, -1474, 1262), (40, 18, 24), amber)
    plate([(-1390, 2700), (-1860, 2590), (-1860, 2560), (-1390, 2600)], -800, 800, iron, 0, (Y, Z, X))
    skin([[V((x, -1400, 2712)), V((x, -1700, 2662+18*chance(x))), V((x, -1868, 2596))] for x in (-790, -300, 260, 785)], ice, Z)
    box((0, -1690, 2440), (420, 90, 100), amber, 18)
    for x in (-150, 0, 150):
        box((x, -1742, 2440), (16, 16, 124), iron)
    # Conduits, clamps and a junction box beside the door, and a drain pipe behind.
    for x, radius in ((-900, 30), (-820, 22)):
        cylinder((x, -1402, 1500), Z, 4840, radius, "4b5961", 5)
    for z in (2700, 3950, 5200):
        box((-860, -1402, z), (190, 72, 44), silver)
    box((-860, -1430, 1580), (380, 130, 460), "66757b", 18)
    box((-860, -1500, 1580), (310, 14, 390), "7b8a8f")
    box((-740, -1512, 1580), (28, 24, 80), ink)
    cylinder((1240, 1402, 800), Z, 5540, 46, iron, 6)
    for z in (1700, 3400, 5100):
        box((1240, 1402, z), (150, 110, 50), steel)
    # Rear ladder with a safety cage and a hatch in the platform.
    for x in (-260, 260):
        box((x, 1560, 4240), (54, 40, 4230), steel)
        for h in (2280, 3560, 4840, 6100):
            box((x, 1465, h), (32, 190, 70), iron)
    for i in range(14):
        rod((-260, 1560, 2240+300*i), (260, 1560, 2240+300*i), 18, silver, 3)
    hoop = [(-275, 1560), (-370, 1840), (-210, 2120), (210, 2120), (370, 1840), (275, 1560)]
    for z in (3000, 3800, 4600, 5400, 6200):
        for (a, b), (c, d) in zip(hoop, hoop[1:]):
            for out in (V((b-d, c-a, 0)), V((d-b, a-c, 0))):
                flat([(a, b, z-28), (c, d, z-28), (c, d, z+28), (a, b, z+28)], out, "b98a34")
    for x, y in hoop[1:5]:
        rod((x, y, 2972), (x, y, 6228), 15, "b98a34", 3)
    strip([(-340, 1840, 6345), (340, 1840, 6345)], -Z, 760, ink, 20)
    # Searchlight and loudspeaker on the front corners of the rail.
    for s in sides:
        rod((s*2000, -2000, 6700), (s*2000, -2000, 7800), 38, iron, 6)
    aim, lamp = V((.18, -.93, -.32)).normalized(), V((2000, -2010, 8060))
    turn(lamp-aim*190, aim, [(0, 90), (60, 178), (370, 212, silver), (380, 190, "d9b56c"), (345, 40)], iron, 10)
    for s in sides:
        beam((2000+s*232, -2004, 7820), (2000+s*232, -2004, 8090), 70, 26, steel, X)
        cylinder((2000+s*200, -2010, 8060), s*X, 60, 28, silver, 6)
    box((2000, -2004, 7815), (470, 86, 40), steel)
    turn((-1990, -1990, 7880), V((-.5, -.86, 0)).normalized(), [(0, 44), (120, 60), (270, 170, "2a333a"), (160, 44)], "7b8a8f", 8)
    # Mast with a dish, step bolts, stays and the red lamp.
    turn((0, 0, 9150), Z, [(0, 234), (145, 202), (210, 85), (789, 85), (827, 60), (2740, 52), (2790, 105, red), (2980, 105, "e0482c"), (3010, 70)], iron, 8)
    turn((0, -70, 10380), -Y, [(0, 60), (90, 90), (190, 330, "7b8a8f"), (120, 110)], steel, 10)
    rod((0, -160, 10380), (0, -440, 10380), 16, iron, 4)
    for z in (9880, 10720, 11050, 11380):
        box((0, 0, z), (260, 22, 22), silver)
    for i in range(3):
        a = tau*(i+.25)/3
        rod((0, 0, 11300), (1500*cos(a), 1500*sin(a), 9170), 9, ink, 3)
    for x, h in ((-1150, 2350), (-830, 1690)):
        turn((x, 720, 9120), Z, [(0, 60), (200, 44), (240, 20), (h, 12)], steel, 5)
    save("watchtower", .42)


model(watchtower)


def hangar():
    """Vaulted hangar. The game supplies the floor, signs and luminous strips."""
    wall, liner, frame, dark, white = "7b8e98", "74828a", "3f4d56", "2a343b", "b3b9b1"

    def vault(half):
        """Mirror half of the arch and add a point on a smooth curve in each span."""
        path = half+[(-x, z) for x, z in reversed(half)]
        smooth = [path[0]]
        for i, (p, q) in enumerate(zip(path, path[1:])):
            a, b = path[max(i-1, 0)], path[min(i+2, len(path)-1)]
            smooth += [tuple((9*(u+v)-w-t)/16 for u, v, w, t in zip(p, q, a, b)), q]
        return path, smooth

    outer, shell = vault([(8180, 4600), (7180, 5760), (4080, 6900), (1000, 7330)])
    inner, ceiling = vault([(7910, 4440), (7000, 5500), (4000, 6610), (1000, 7040)])
    # Snow slides from the steep parts of the roof and leaves bare sheet metal.
    ys = [-8220+2055*i for i in range(9)]
    skin([[V((x, y, z)) for x, z in shell] for y in ys], ice, tint=lambda i, j, *_:
         ice if min(j, len(shell)-1-j) > (1 if chance(i, j) > .45 else 2) else "77858c")
    first = len(kit.verts)
    skin([[V((x, y, z)) for x, z in ceiling] for y in ys], liner, inside=True,
         cell=lambda i, j: mix(liner, "66737a", .8*chance(i, j)) if (i+j) % 2 else mix(liner, "98a3a6", .6*chance(i, j)))
    # A little warm light reaches the liner above the six strip lamps.
    for i, p in enumerate(kit.verts[first:], first):
        dx = max(0, abs(abs(p.x)-4)-1.36)
        dy = min(abs(p.y), abs(abs(p.y)-4))
        glow = max(0, 1-.12*(dx*dx+dy*dy))
        kit.colors[i] = tuple(.87*c+glow*t for c, t in zip(kit.colors[i], (.206, .141, .058)))+(1,)
    for y in (-8220, 8220):
        for a, b, c, d in zip(shell, shell[1:], ceiling[1:], ceiling):
            e, f = [(u[0]*.4+v[0]*.6, u[1]*.4+v[1]*.6) for u, v in ((a, d), (b, c))]
            flat([(x, y, z) for x, z in (a, b, f, e)], Y*y, ice if min(a[1], b[1]) > 5000 else "77858c")
            flat([(x, y, z) for x, z in (e, f, c, d)], Y*y, frame)
    for y in range(-8000, 8001, 4000):
        plate([(x*1.012, z*1.065-390) for x, z in outer+inner[::-1]], y-60, y+60, steel, axes=(X, Z, Y))
    # Arched frames with a flange, purlins and tension rods below the sheets.
    for y in range(-6000, 6001, 2000):
        for (a, b), (c, d) in zip(inner, inner[1:]):
            p, q = V((a, y, b)), V((c, y, d))
            down = (q-p).cross(Y).normalized()
            down = down if down.z < 0 else -down
            for side in sides:
                flat([p-down*80+Y*side*32, q-down*80+Y*side*32, q+down*150+Y*side*32, p+down*150+Y*side*32],
                     Y*side, frame, ["2d3b44", "2d3b44", "52616a", "52616a"])
            flat([p+down*150-Y*85, q+down*150-Y*85, q+down*150+Y*85, p+down*150+Y*85], down, "75858d")
    for s in sides:
        for x, z in ((900, 7010), (2550, 6800), (4100, 6540), (5600, 6010), (6900, 5500)):
            box((s*x, 0, z), (90, 15900, 130), "5d6b73")
        for y in (-6000, 4000):
            rod((s*1100, y, 6960), (s*6800, y+2000, 5480), 14, iron, 3)
            rod((s*1100, y+2000, 6960), (s*6800, y, 5480), 14, iron, 3)
    # Three trusses: an I-section chord, paired angles and bolted gussets.
    for y in (-4000, 0, 4000):
        box((0, y, 4424), (15900, 190, 30), steel)
        box((0, y, 4510), (15900, 60, 150), frame)
        box((0, y, 4600), (15900, 190, 30), frame)
        for s in sides:
            nodes = [(0, 6900), (1500, 4600), (3000, 6700), (4500, 4600), (6000, 5780), (7300, 4600)]
            for (a, b), (c, d) in zip(nodes, nodes[1:]):
                beam((s*a, y, b), (s*c, y, d), 86, 86, steel, Y)
            for x, z in ((1500, 6930), (4500, 6380)):
                beam((s*x, y, 4600), (s*x, y, z), 60, 60, frame, Y)
            for x, z in nodes[1:]:
                h = 1 if z < 5000 else -1
                for side in sides:
                    flat([(s*x-240, y+side*52, z-h*10), (s*x+240, y+side*52, z-h*10), (s*x+120, y+side*52, z+h*250), (s*x-120, y+side*52, z+h*250)],
                         Y*side, "56656d", ["35454e", "35454e", "677981", "677981"])
            # Lamps in folded reflectors. The game puts a luminous strip below each.
            plate([(-150, 4352), (150, 4352), (70, 4500), (-70, 4500)], 4000-1420, 4000+1420, "3c4950", 0, (Y, Z, s*X), (0, y, 0))
            strip([(s*2640, y, 4352), (s*5360, y, 4352)], -Z, 230, "e8b866", 10)
            # Power cables hang from truss to truss.
            if y < 4000:
                pipe([(s*4000, y+4000*t, 4520-460*t*(1-t)*2) for t in (0, .25, .5, .75, 1)], 16, ink, 3)

    corrugation, panels = [(0, 0)], [(0, 0)]
    for i in range(20):
        corrugation += [(800*i+430, 0), (800*i+500, 48), (800*i+730, 48), (800*i+800, 0)]
    for i in range(16):
        panels += [(1000*i+930, 0), (1000*i+945, -30), (1000*i+985, -30), (1000*i+1000, 0)]

    def part(profile, length):
        return [p for p in profile if p[0] <= length]+[(length, 0)]*(profile[-1][0] > length)

    def cladding(origin, across, out, height, profile, color):
        # Water runs down the folds. Dirt builds up at the kerb and beside the posts.
        first = len(kit.verts)
        pressed(origin, Z, across, out, height, profile, color)
        ridge = max(depth for h, depth in profile)
        for i, p in enumerate(kit.verts[first:], first):
            along = p.dot(across)
            low = 1-(1000*p.z-origin[2])/height
            wet = chance(1000*along, *origin)
            depth = (p*1000-V(origin)).dot(out)
            shade = .03*wet+.005*(ridge-depth)-.07
            if across == Y:
                shade += .11*max(0, 1-abs(along-2*round(along/2))/.28)
            if color == wall and p.z < 1.8:
                # Light reflected from the ground balances the shadow under the eaves.
                # Keep the mean linear colour of each fold up to standing height.
                t = (1800-origin[2])/(2*height)
                kit.colors[i] = tuple(encoded((linear(c)-t*linear(c*(1-shade)))/(1-t))
                                      for c in kit.colors[i][:3])+(1,)
                continue
            shade += low*(.055+.13*wet)
            glow = 0
            if color == liner:
                dy = min(abs(p.y), abs(abs(p.y)-4))
                glow = (1-low)*max(0, 1-.31*dy)
            kit.colors[i] = tuple(c*(1-shade)+t*glow for c, t in zip(kit.colors[i], (.142, .088, .032)))+(1,)

    for s in sides:
        # Side walls: folded sheet outside, panels inside, a kerb and a painted rail.
        cladding((s*8150, -8000, 860), Y, s*X, 3760, corrugation, wall)
        cladding((s*7850, -8000, 860), Y, -s*X, 3600, panels, liner)
        box((s*8000, 0, 440), (376, 16040, 880), "46525a", 16)
        box((s*8000, 0, 3320), (420, 16040, 210), "d9532b")
        for y in range(-8000, 8001, 2000):
            box((s*7850, y, 2350), (110, 44, 4700), frame)
            box((s*7784, y, 2350), (28, 200, 4700), steel)
            box((s*8170, y, 2330), (110, 190, 4620), frame)
        # Gutter, down pipes with brackets, cable tray and conduits.
        plate([(8150, 4545), (8276, 4545), (8276, 4668), (8258, 4668), (8258, 4568), (8150, 4568)], -8215, 8215, "8d999d", 0, (s*X, Z, Y))
        for y in (-7500, -500, 7500):
            cylinder((s*8232, y, 60), Z, 4500, 40, "8d999d", 6)
            for z in (900, 3000):
                box((s*8222, y, z), (106, 116, 40), iron)
        box((s*7800, 0, 3980), (96, 15900, 26), steel)
        box((s*7748, 0, 4014), (14, 15900, 76), steel)
        for z in (4020, 4070):
            pipe([(s*7800, -7900, z), (s*7800, 7900, z)], 22, ink, 4)
        for y, w, h, c in ((-5000, 420, 620, "8b9a9f"), (1000, 560, 800, "6d7d84"), (5100, 420, 620, "8b9a9f")):
            box((s*7790, y, 1700), (150, w, h), c)
            box((s*7710, y, 1700), (12, w-60, h-60), mix(c, "ffffff", .12))
            box((s*7700, y+w*.3, 1700), (20, 26, 110), ink)
            box((s*7700, y, 1700+h*.32), (24, 130, 60), amber)
            for d in (-60, 60):
                pipe([(s*7776, y+d, 1700+h/2), (s*7776, y+d, 3980)], 17, iron, 3)
        # Fire point: a red board, a bottle and its hose.
        box((s*7830, -3000, 1450), (50, 760, 1000), "93291c")
        lathe((s*7740, -3000, 1020), Z, [(0, 78), (430, 78), (510, 30, ink), (570, 26)], red, 8)
        beam((s*7730, -3000, 1560), (s*7690, -3070, 1140), 26, 26, ink, X)
        strip([(s*7805, -3180, 1800), (s*7805, -2820, 1800)], -s*X, 130, white, 8)
        # Gable frames, seen from both sides.
        y = 8000*s
        gable = [(7950, 4430)]+inner[1:-1]+[(-7950, 4430)]
        for side in sides:
            low, high = ("46535a", dark) if side == s else (liner, "55636a")
            flat([(x, y+side*100, z) for x, z in gable], Y*side, low,
                 [mix(low, high, (z-4430)/2610) for x, z in gable])
        for i in range(-4, 5):
            h = 2700-max(0, abs(i)*1620-1080)*.2
            box((1620*i, y, 4460+h/2), (70, 244, h), steel)
        for z, w in ((5000, 14000), (6140, 9900)):
            if s > 0 or z > 6000:
                box((0, y, z), (w, 216, 60), frame)

    # Closed corners.
    for x in (-8010, 8010):
        for y in (-8000, 8000):
            box((x, y, 2330), (296, 262, 4640), frame)

    # Sliding shutters. Keep the front sign faces at y = -8210 clear.
    for s in sides:
        x = 6800*s
        box((x, -7990, 2165), (2370, 200, 4300), "62727b")
        cladding((x-1180, -8116, 60), X, -Y, 4180, [(h*.421, d) for h, d in part(corrugation, 5600)], wall)
        for h, w, z in ((2400, 230, 150), (2400, 180, 1560), (2400, 210, 4215)):
            box((x, -8060, z), (h, 250, w), "56656d")
            box((x, -7900, z), (h, 60, w), "56656d")
        for d in (-1115, 1115):
            box((x+d, -8055, 2170), (170, 256, 4320), "5f6f77", 12)
            box((x+d, -7896, 2170), (150, 60, 4300), frame)
        for a, b in ((-1040, 1040),):
            beam((x+a, -8166, 270), (x+b, -8166, 1465), 110, 24, "56656d", Y)
            beam((x+a, -7888, 1650), (x+b, -7888, 4100), 110, 24, frame, Y)
        # Hazard paint on the leading edge, a rubber seal and a pull.
        box((5640*s, -8000, 2185), (130, 420, 4370), "d9532b", 14)
        box((5566*s, -8000, 2185), (30, 160, 4370), ink)
        for i in range(9):
            for side in sides:
                flat([(5640*s+dx, -8000+side*222, 150+480*i+h) for dx, h in ((-52, 0), (52, 110), (52, 330), (-52, 220))], Y*side, white)
        for side, y in ((-1, -8194), (1, -7862)):
            box((5985*s, y, 1180), (90, 14, 420), ink)
            box((5985*s, y+side*14, 1180), (34, 34, 330), silver)
        # Rollers hang the shutter from the rail below the header.
        for d in (-760, 760):
            box((x+d, -8186, 4330), (330, 22, 190), iron)
            cylinder((x+d, -8196, 4384), -Y, 36, 58, "7d8a8f", 10)
    box((0, -8110, 4366), (16240, 150, 22), steel)
    box((0, -8110, 4410), (16240, 30, 80), frame)
    for y in (-8064, -7936):
        box((0, y, 11), (11200, 46, 22), steel)
    box((0, -8090, 4575), (16400, 270, 250), rubber, 16)
    box((0, -8090, 4590), (16430, 310, 140), "d9532b", 10)
    for x in (-3300, 0, 3300):
        box((x, -8160, 4790), (300, 130, 150), iron)
        flat([(x+dx, -8236, z) for dx, z in ((-110, 4740), (110, 4740), (110, 4840), (-110, 4840))], -Y, amber)
    for i in range(-4, 5):
        x = 1100*i
        box((x, -8000, 5450), (1020, 310, 815), rubber)
        light = .68+.32*chance(i) if i else 0
        base = mix("704323", "ca7d37", light)
        head = mix("bd8343", "ffcf85", light)
        for side in sides:
            y = -8000+side*176
            flat([(x+dx, y, z) for dx, z in ((-450, 5095), (450, 5095), (450, 5800), (-450, 5800))], Y*side,
                 amber, [base, base, head, head])
            box((x, y+side*8, 5560), (900, 34, 40), frame)
            if side < 0:
                box((x, y+side*8, 5450), (40, 50, 710), frame)
    box((0, -8000, 5012), (10100, 420, 70), silver)

    # 2.6 m service exit, lintel at 2.98 m. The number board sits at y = 7820.
    for x, w in ((-8000, 11540), (6460, 1540)):
        cladding((x, 8150, 860), X, Y, 3760, part(corrugation, w), wall)
        cladding((x, 7850, 860), X, -Y, 3600, part(panels, w), liner)
        box((x+w/2, 8000, 440), (w, 376, 880), "46525a")
        strip([(x, 7850, 3320), (x+w, 7850, 3320)], -Y, 210, "c74c29", 22)
    cladding((3540, 8150, 3220), X, Y, 1400, part(corrugation, 2920), wall)
    cladding((3540, 7850, 3220), X, -Y, 1240, part(panels, 2920), liner)
    for x in (-7000, -4430, 0, 1900, 6900):
        box((x, 7850, 2250), (60, 90, 4500), frame)
        box((x, 7796, 2250), (190, 28, 4500), steel)
        box((x, 8170, 2330), (170, 90, 4620), frame)
    for x in (3620, 6380):
        box((x, 7975, 1490), (160, 410, 2980), "d9532b", 10)
        for side in sides:
            for j in range(6):
                flat([(x+dx, 7975+side*215, 120+480*j+h) for dx, h in ((-68, 0), (68, 130), (68, 340), (-68, 210))], Y*side, white)
    box((5000, 7980, 3095), (2940, 420, 230), iron, 18)
    box((5000, 8000, 10), (2600, 330, 20), steel)
    for side in sides:
        box((5000, 7980+side*202, 3110), (1240, 60, 120), rubber)
        strip([(4440, 7980+side*232, 3110), (5560, 7980+side*232, 3110)], Y*side, 72, amber, 8)
    # Keep the contact shadow on the feet, clear of the tall outside panels.
    feet = {i for ring in kit.faces if all(kit.verts[j].z < .32 for j in ring) for i in ring}
    for i, p in enumerate(kit.verts):
        if p.z < .32 and kit.normals[i].z < .6:
            if max(abs(p.x), abs(p.y)) > 8 and i not in feet:
                continue
            kit.colors[i] = tuple(c*(.78+.22*p.z/.32) for c in kit.colors[i][:3])+(1,)
    save("hangar", .36, eye=3.4, hollow=True, depth=.7)


model(hangar)
