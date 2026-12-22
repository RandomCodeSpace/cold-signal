"""First-person weapons. Bore axis is +Y, relative to the stock of the SR4.

Run blender -b -t 2 --factory-startup -P tools/loadout.py.
"""
from math import cos, pi, sin, tan, tau
from pathlib import Path
import sys

import bmesh
import numpy as np
from mathutils import Matrix, noise
from mathutils.bvhtree import BVHTree

sys.path.insert(0, str(Path(__file__).parent))
import blender_mesh as mesh
from blender_mesh import V, X, Y, Z, basis, emit, export, face, finish, geometry, loft, oval, shade, turn

ink, dark, gun, steel, flank, edge, bare, brass = finish(
    "Parkerized", .66, .37, "0d1114 1d2328 2d343b 414a53 525d67 7f8e97 9fabb2 a87f3e")
poly, mould, rib, orange, red, lime, lens = finish(
    "Polymer", 0, .6, "15191c 20262a 2d3439 fb6a2c 84261f d6f5ae 0b2a3a")
black, grip, pad, ridge = finish("Elastomer", .03, .72, "0b0f12 1a2023 262e33 13181b")
seam, weave, shell, fold = finish("Ripstop", 0, .87, "171f27 29333a 596c7b 384956")
# The tone that shows through a worn edge of each finish.
worn = [bare, "525d64", "39434a", weave]
sides = (-1, 1)


def mix(a, b, t):
    return ''.join('%02x' % round(x+(y-x)*t) for x, y in zip(bytes.fromhex(a), bytes.fromhex(b)))


def rub(color, p, wear):
    """Uneven wear: long strokes and small chips."""
    p = V(p)
    n = noise.noise(p*.031)*.8 + noise.noise(p*.17+V((7, 3, 1)))*.75
    return mix(color, worn[mesh.shades[color]], min(1, max(.04, wear*(.42+n*1.25))))


def patch(points, color, out, ns=None, tint=None):
    """Add one polygon that faces along `out`."""
    if geometry.normal(points).dot(out) < 0:
        points = points[::-1]
        ns, tint = ns and ns[::-1], tint and tint[::-1]
    face(points, color, ns, tint)


def chamfer(a, b, c, d, color, na, nb, wear):
    """A worn edge from a-b on one face to d-c on the next, split so the wear can vary."""
    count = max(1, round((b-a).length/30))
    for i in range(count):
        s, t = i/count, (i+1)/count
        points = [a.lerp(b, s), a.lerp(b, t), d.lerp(c, t), d.lerp(c, s)]
        patch(points, color, na+nb, [na, na, nb, nb], [rub(color, p, wear) for p in points])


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
    side = mix(color, ink, .5)
    centre = sum(points, V())/len(points)
    for i in range(len(points)):
        wall = (points[i]-points[i-1]).cross(n).normalized()
        if wall.dot(centre-points[i]) < 0:
            wall.negate()
        chamfer(outer[i-1], outer[i], inner[i], inner[i-1], color, n, (n+wall).normalized(), wear)
        low = [inner[i]-n*depth, inner[i-1]-n*depth]
        patch([inner[i-1], inner[i], *low], color, wall, tint=[side]*4)
    if floor:
        patch([p-n*(depth+rim) for p in points], floor, n)
    return outer


def solid(path, lo, hi, color, bevel=.8, axes=(Y, Z, X), origin=(0, 0, 0), wear=.5, holes=()):
    """An extruded part with worn, rounded edges. Holes are (points, normal, depth, floor[, rim])."""
    u, v, w = axes
    outline = [V(origin)+u*a+v*b for a, b in path]
    if geometry.normal(outline).dot(w) < 0:
        outline.reverse()
    a, b = [[p+w*t for p in outline] for t in (lo, hi)]
    bm = bmesh.new()
    low, high = [[bm.verts.new(p) for p in ring] for ring in (a, b)]
    for poly_ in [low[::-1], high]+[[low[i-1], low[i], high[i], high[i-1]] for i in range(len(a))]:
        bm.faces.new(poly_)
    made = bmesh.ops.bevel(bm, geom=list(bm.edges)+list(bm.verts), offset=bevel, segments=1,
                           affect='EDGES', clamp_overlap=True)['faces']
    bm.normal_update()
    made = set(made)
    normals = {}
    for f in bm.faces:
        if f in made:
            continue
        n, points = f.normal.copy(), [p.co.copy() for p in f.verts]
        for p in f.verts:
            normals[p] = n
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
            face(points, color)
    # Use the mesh order. The order of a set changes between runs.
    for f in bm.faces:
        if f not in made:
            continue
        ns = [normals.get(p, f.normal.copy()) for p in f.verts]
        points = [p.co.copy() for p in f.verts]
        if len(points) == 4:
            k = max(range(4), key=lambda i: (points[i-3]-points[i]).length)
            p, n = points[k:]+points[:k], ns[k:]+ns[:k]
            if (n[0]-n[1]).length < .01 and (n[2]-n[3]).length < .01:
                chamfer(*p, color, n[0], n[2], wear)
                continue
        face(points, color, ns, [rub(color, p, wear*1.25) for p in points])
    bm.free()


def block(p, size, color, bevel=.8, wear=.5, axes=(X, Y, Z), holes=()):
    x, y, z = [s*.5 for s in size]
    solid([(-x, -y), (x, -y), (x, y), (-x, y)], -z, z, color, bevel, axes, p, wear, holes)


def window(centre, u, v, long, high, skew=0, corner=.3):
    """The outline of a slot with clipped corners, along u."""
    a, b, c = long/2, high/2, min(long, high)*corner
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
                chamfer(ring[i-1]+w*(t+d*bevel), ring[i]+w*(t+d*bevel), close[i]+w*t, close[i-1]+w*t, color, out, -w*d, wear)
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


def screw(p, d, r=3, color=steel):
    """A socket screw in a dark counterbore."""
    lathe(p, d, [(0, r*1.28, ink), (.15, r*1.28, ink), (.16, r), (.9, r), (1.3, r*.8)], color, 12, .8)
    lathe(V(p)+d*1.31, d, [(0, r*.46), (.05, r*.42)], ink, 6)


def pin(p, d, r=3, color=steel):
    lathe(p, d, [(0, r*1.2, ink), (.1, r*1.2, ink), (.11, r), (.4, r), (.9, r*.7)], color, 12, .8)


def rail(start, stop, z, color, width=11, base=8.5):
    """Cross slots with a chamfer on every tooth."""
    block((0, (start+stop)/2, z+2.2), (base*2, stop-start, 5), dark, .5, .3)
    t = start+3
    while t+6.4 < stop:
        solid([(-width, z+6.4), (-base-.4, z+3.9), (base+.4, z+3.9), (width, z+6.4), (width-2.4, z+9.6), (2.4-width, z+9.6)],
              t, t+6.4, color, .75, (X, Z, Y), wear=.5)
        t += 10.6


def curve(a, b, c, d, t):
    """A smooth curve from b to c."""
    return .5*(2*b+(c-a)*t+(2*a-5*b+4*c-d)*t*t+(3*b-a-3*c+d)*t*t*t)


def sweep(sections, along, color, n=16, steps=3):
    """A limb through the control sections, with smooth curves between them."""
    pts = [(V(p), a, b, *c) for p, a, b, *c in sections]
    out = []
    for i, (p1, p2) in enumerate(zip(pts, pts[1:])):
        p0, p3 = pts[max(0, i-1)], pts[min(len(pts)-1, i+2)]
        for k in range(steps):
            t = k/steps
            out.append((*(curve(*values, t) for values in zip(p0[:3], p1[:3], p2[:3], p3[:3])), *p1[3:]))
    out.append(pts[-1])
    loft(out, along, color, n)


def sleeve(points, along, cuff):
    """Gather the cloth between the control points, then close it with a knitted cuff."""
    rings = []
    for k, ((p, a, b), (q, c, d)) in enumerate(zip(points, points[1:])):
        for i in range(4):
            f = i / 4
            swell = 1 + .055 * sin((k*4 + i) * 2.3) + (.05 if i == 1 else 0)
            rings.append((V(p).lerp(V(q), f), (a+(c-a)*f)*swell, (b+(d-b)*f)*swell, fold if i == 2 else shell))
    rings.append((*points[-1], fold))
    loft(rings, along, shell, 18, True)
    p, a, b = points[-1]
    d = (V(p) - V(points[-2][0])).normalized()
    loft([(V(p)+d*t, a*r, b*r, color) for t, r, color in
          [(-7,.9,seam), (0,.95,weave), (5,.9,seam), (10,.94,weave), (15,.89,seam), (20,.92,weave), (cuff,.86,weave)]],
         along, weave, 18)


def cameras():
    """The poses of render() in view.js, as camera positions relative to the gun.

    Change these ranges together with the animation, or a trimmed part can come into view.
    """
    swap = Matrix(((1, 0, 0), (0, 0, -1), (0, 1, 0)))
    found = []
    for reload in (0, .2, .45, .7, 1):
        for pitch in (-1.35, 0, 1.35):
            for kick in (0, 1):
                for roll in (-.08, .04, .24):
                    turned = (Matrix.Rotation(kick*.052-reload*.36-pitch*.06, 3, 'X') @
                              Matrix.Rotation(reload*.26, 3, 'Y') @ Matrix.Rotation(roll-reload*.55, 3, 'Z'))
                    for x, y in ((-.012, -.01), (.034, .055)):
                        back = swap @ turned.transposed()
                        eye = back @ (V((-.15, .166, .018))-V((x, y-.08*reload, kick*.05)))
                        found.append((eye*1000, back @ V((0, 0, -1)), back @ V((0, 1, 0))))
    return [np.array(rows) for rows in zip(*found)]


eyes, aheads, ups = cameras()


def trim(shifts=((0, 0, 0),)):
    """Remove the polygons that no pose of the gun can show. They would only cost memory."""
    kept, seen = [], set()
    slope = tan(28.5*pi/180+.05)
    for i, f in enumerate(mesh.faces):
        # A clamped bevel can leave a sliver or repeat a face.
        if len(set(f)) < len(f) or frozenset(f) in seen:
            continue
        seen.add(frozenset(f))
        points = np.array([mesh.verts[k] for k in f])*1000
        n = np.array(geometry.normal([V(p) for p in points]))
        for shift in shifts:
            ray = points[:, None]+np.array(shift)-eyes[None]
            depth, height = (ray*aheads).sum(2), (ray*ups).sum(2)
            front = -(ray*n).sum(2) > -.04*np.linalg.norm(ray, axis=2)
            if (front.any(0) & ((depth > 0) & (height > -slope*depth)).any(0)).any():
                kept.append(i)
                break
    used = sorted({k for i in kept for k in mesh.faces[i]})
    index = {k: i for i, k in enumerate(used)}
    print(f"  {len(kept)} of {len(mesh.faces)} polygons can be seen")
    mesh.faces[:] = [[index[k] for k in mesh.faces[i]] for i in kept]
    mesh.slots[:] = [mesh.slots[i] for i in kept]
    for data in (mesh.verts, mesh.normals, mesh.colors):
        data[:] = [data[k] for k in used]


def paint(y, n, x, z):
    """Three slanted marks on a sloping face."""
    up = (Z-n*n.z).normalized()
    for i in range(3):
        solid([(0,-3.6),(3.4,-3.6),(6.4,3.6),(3,3.6)], -.1, .25, orange if i == 0 else edge, .1, (Y, up, n), (x, y+i*6.4, z), .2)


def pistol_grip(t):
    solid([(t-37,-23),(t+37,-30),(t+15,-132),(t-43,-132),(t-50,-107),(t-36,-62)], -19, 19, poly, 4, wear=.3)
    for side in sides:
        solid([(t-27,-46),(t+24,-46),(t+8,-122),(t-34,-122),(t-39,-104),(t-28,-66)],
              side*18, side*21, grip, 1.2, wear=.3)


# Glove seams and patches follow lines drawn on the 1688 x 780 picture of the camera.
def glance(points, shift=(0, 0, 0), roll=0):
    """Find where the picture points meet the parts made so far."""
    tree = BVHTree.FromPolygons([V(p)*1000 for p in mesh.verts], mesh.faces)
    swap = Matrix(((1, 0, 0), (0, 0, -1), (0, 1, 0)))
    back = swap @ Matrix.Rotation(-roll, 3, 'Z')
    eye = back @ (V((-.15, .166, .018))-V(shift))*1000
    k = tan(28.5*pi/180)/390
    for x, y in points:
        at, n, *_ = tree.ray_cast(eye, back @ V(((x-844)*k, (390-y)*k, -1)).normalized())
        yield (at, n if n.dot(eye-at) > 0 else -n) if at else None


pistol = dict(shift=(.021, .041, 0), roll=.11)


def stitch(points, color=ridge, r=1.3, **pose):
    path = []
    for i, (p, q) in enumerate(zip(points, points[1:])):
        o, e = points[max(0, i-1)], points[min(len(points)-1, i+2)]
        for k in range(5):
            path.append(tuple(curve(*values, k/5) for values in zip(o, p, q, e)))
    runs = [[]]
    for hit in glance(path+[points[-1]], **pose):
        if not hit or runs[-1] and (hit[0]-runs[-1][-1][0]).length > 22:
            runs.append([])
        if hit:
            runs[-1].append(hit)
    for run in runs:
        if len(run) > 2:
            loft([(p, r, r) for p, n in run], run[0][1], color, 6)


def overlay(corners, color, across=8, down=6, thick=1.6, **pose):
    """A raised patch between four picture points, with a dark edge."""
    a, b, c, d = [np.array(p) for p in corners]
    grid = []
    for i in range(down+1):
        for j in range(across+1):
            s, t = j/across, i/down
            # Clip the corners of the patch.
            s, t = .5+(s-.5)*(1-.16*abs(2*t-1)**3), .5+(t-.5)*(1-.16*abs(2*s-1)**3)
            grid.append(tuple((a*(1-s)+b*s)*(1-t)+(d*(1-s)+c*s)*t))
    hits = list(glance(grid, **pose))
    if None in hits:
        raise ValueError("The patch leaves the glove")
    top = [(p+n*thick, n) for p, n in hits]
    w = across+1
    for i in range(down):
        for j in range(across):
            k = [i*w+j, i*w+j+1, (i+1)*w+j+1, (i+1)*w+j]
            patch([top[m][0] for m in k], color, sum((top[m][1] for m in k), V()), [top[m][1] for m in k])
    rim = [*range(across), *range(across, w*down, w), *range(w*(down+1)-1, w*down, -1), *range(w*down, 0, -w)]
    centre = sum((p for p, _ in top), V())/len(top)
    for m, k in zip(rim, rim[1:]+rim[:1]):
        patch([top[m][0], top[k][0], hits[k][0]-hits[k][1], hits[m][0]-hits[m][1]], ridge, top[m][0]-centre)


def right_hand(t):
    sleeve([((201,t-321,-229),70,84),((167,t-242,-191),76,66),((130,t-167,-147),65,59)],X,26)
    loft([((122,t-158,-145),53,51,black),((114,t-149,-142),55,53,pad),
          ((108,t-141,-140),54,52,black),((94,t-120,-135),53,50)],X,grip,20)
    oval((24,t-35,-92),(53,69,60),grip,16)
    sweep([((52,t-105,-103),36,42),((29,t-86,-79),42,39),((9,t-64,-67),34,34),
           ((-22,t-50,-60),22,23),((-31,t-17,-53),19,19),((-31,t+16,-51),12,16)],X,pad,18)
    for y, z, w, h in ((-108,-76,24,17),(-84,-59,25,16),(-62,-49,20,12)):
        oval((47+y*.05,t+y,z),(w,15,h),ridge,14,6)


def left_support(t):
    sleeve([((-201,t-321,-229),70,84),((-167,t-242,-191),76,66),((-130,t-167,-147),65,59)],X,26)
    loft([((-122,t-158,-145),53,51,black),((-114,t-149,-142),55,53,pad),
          ((-108,t-141,-140),54,52,black),((-94,t-120,-135),53,50)],X,grip,20)
    oval((-46,t-68,-101),(47,61,52),pad,16)
    sweep([((-72,t-95,-94),23,29),((-65,t-67,-72),24,22),
           ((-57,t-31,-68),20,21),((-46,t+4,-60),17,18),((-35,t+40,-57),12,13)],X,grip,16)
    for i in range(4):
        oval((-78,t-83+i*16,-87+i*4),(12,13,22),ridge,10,6)
    block((-111,t-139,-91),(39,31,7),black,2)
    block((-111,t-139,-87),(26,20,2),mould,.6)
    block((-111,t-139,-85),(19,4,2),orange,.4,.1)


# ---- V9. A suppressed pistol with a polymer frame and a milled steel slide.
right_hand(416)
left_support(416)
overlay([(1112,690),(1252,712),(1288,754),(1150,744)], black, 10, 6, **pistol)
stitch([(1066,664),(1077,704),(1108,731),(1148,760),(1175,779)], **pistol)
stitch([(1228,715),(1282,735),(1336,773)], **pistol)
stitch([(1049,664),(1034,708),(1032,753),(1038,778)], **pistol)
pistol_grip(416)
L = -X
# Dust cover with an accessory rail, and a tang above the hand.
cut = [(window((0, t, -24), Y, Z, 5, 9, 0, .2), L, 1.2, ink, .3) for t in (512, 526, 540, 554)]
solid([(352,-12),(578,-12),(578,-27),(568,-38),(470,-38),(452,-46),(372,-46),(352,-34)],
      -23, 23, poly, 1.6, wear=.55, holes=cut)
for lo, hi, drop in ((-20, -13, 5), (-13, 13, 0), (13, 20, 5)):
    solid([(331,-35),(330,-31-drop*.4),(336,-24-drop),(345,-17.5-drop*.6),(356,-13),(372,-13),(372,-42),(338,-42)],
          lo, hi, poly, 2.2, wear=.5)
for i in range(4):
    block((0, 336+i*3.6, -23.4+i*2.6), (19-i, 1.5, 1.4), rib, .4, .3, (X, (Y+Z*.7).normalized(), (Z-Y*.7).normalized()))
hoop([(436,-40),(496,-40),(506,-50),(498,-74),(486,-84),(446,-84),(434,-74)],
     [(441,-44),(489,-44),(498,-52),(492,-70),(483,-78),(449,-78),(440,-71)], -7, 7, poly, (Y, Z, X), wear=.5)
solid([(446,-40),(458,-40),(463,-54),(471,-70),(464,-72),(454,-60)], -5, 5, mould, 1, wear=.5)
solid([(456,-44),(460,-44),(466,-60),(470,-68),(467,-70),(459,-58)], -1.6, 1.6, steel, .4)
# Slide stop, takedown lever, serial plate and pins.
solid([(394,-15),(441,-15),(449,-19),(449,-27),(436,-27),(430,-22),(394,-22)], -28, -22, steel, .9, wear=.8)
for i in range(6):
    block((-28.6, 398+i*4.2, -18.5), (1.6, 1.6, 5.4), dark, .3, .7)
pin((-23, 443, -31), L, 3.4)
solid([(462,-16),(484,-16),(484,-22),(476,-28),(466,-28),(462,-24)], -27, -22, steel, .9, wear=.8)
block((-27, 480, -19), (2, 2.4, 5), dark, .3)
pin((-23, 418, -34), L, 2.6)
block((-23, 494, -24), (1, 20, 7), flank, .3, .4)
# Thread protector, collar and suppressor.
bore = V((0, 0, 14))
lathe(bore, Y, [(560,13),(578,13),(579.5,14.5),(588,14.5),(589.5,13),(591,13),(591,18,gun),(592.2,19.2,gun),
                (609,19.2,gun),(610.5,17.6,gun),(612,17.6,ink),(614,17.6)], dark, 28, .7)
turn(bore, Y, [(594,20),(606.5,20)], gun, 40, False, teeth=1)
lathe(bore, Y, [(612,21.4),(614,23.6),(626,23.6),(627,22.9,orange),(629.6,22.9,ink),(631,24.6),(633,25.4),(736,25.4),
                (738,24.6),(738.5,23,ink),(741,23,ink),(741.5,24.6,gun),(743,25.4,gun),(767,25.4,gun),
                (770,23,gun),(777,21,ink),(777,8,ink),(770,7)], steel, 30, .75, False)
for i in range(12):
    e = i*tau/12
    out = X*cos(e)+Z*sin(e)
    side = Y.cross(out)
    # Shallow flutes, then wrench flats in the end cap.
    solid([(-2.6,-34),(0,-38),(2.6,-34),(2.6,34),(0,38),(-2.6,34)],
          25.2, 25.55, dark, .12, (side, Y, out), bore+Y*684, .5)
    block(bore+Y*757+out*25.3, (5, 13, .7), ink, .2, .2, (side, Y, out))
trim()
frame = emit("V9")

# The slide. Its cocking grooves and ejection port are real pockets.
section = [(-28,-11),(-28,21),(-23,31),(-17,36),(17,36),(23,31),(28,21),(28,-11)]
grooves = [(window((0, t, 4.5), Y, Z, 3.6, 23, .32, .3), L, 1.5, ink, .45) for t in range(362, 412, 7)]
grooves += [(window((0, t, 4.5), Y, Z, 3.6, 23, .32, .3), L, 1.5, ink, .45) for t in range(528, 560, 7)]
grooves += [(window((0, 470, -4), Y, Z, 84, 2.2, 0, .3), L, .8, dark, .3)]
port = (window((3, 480, 0), Y, X, 58, 25, 0, .12), Z, 5, ink, .7)
solid(section, 346, 572, flank, 1.7, (X, Z, Y), wear=.8, holes=grooves+[port])
solid([(-25,-9),(-25,20),(-20,29),(-15,33),(15,33),(20,29),(25,20),(25,-9)], 572, 578, steel, 2, (X, Z, Y), wear=.8)
solid([(455,30),(505,30),(505,34.6),(459,34.6),(455,33)], -7, 13, edge, .8, wear=.7)
block((3, 463, 34.7), (14, 1.2, .3), ink, .1)
drum((-23.6, 452, 27), (L+Z*.6).normalized(), 1.2, 3, dark, 12, .3)
# Rear plate: striker cover, cocking indicator and a retaining pin.
back = (X, Z, Y)
solid([(-17,-8),(-17,20),(-12,26),(12,26),(17,20),(17,-8)], 344.4, 347, gun, .7, back, wear=.7)
solid([(-11,-4),(-11,15),(-8,19),(8,19),(11,15),(11,-4)], 343.3, 345, dark, .5, back, wear=.6)
lathe((0, 343.4, 9), -Y, [(0,5.2),(.4,5.2),(1,4.4),(1,3,ink),(.2,2.8,ink)], steel, 18, .9, False)
drum((0, 343.6, 9), -Y, 1, 2.2, orange, 12, .4, .1)
pin((0, 343.4, -1), -Y, 1.9)
for i in range(5):
    for side in sides:
        block((side*22.4, 345.8, -5+i*5), (6, 1.2, 1.5), dark, .3, .7)
# Optic cover plate, notch sight and front blade.
solid([(388,35),(446,35),(446,38),(390,38)], -15, 15, gun, .6, wear=.7)
for side in sides:
    for t in (396, 438):
        screw((side*10, t, 38), Z, 2.3)
solid([(-17,35),(-15,40),(-14,50),(-4.6,50),(-4.6,42),(4.6,42),(4.6,50),(14,50),(15,40),(17,35)],
      366, 384, dark, .8, back, wear=.7)
for side in sides:
    drum((side*9.3, 366.4, 45.6), -Y, .9, 2.7, ink, 14, .2)
    drum((side*9.3, 365.6, 45.6), -Y, .3, 2, lime, 14, .1, 0)
solid([(543,35),(562,35),(562,40),(556,49.5),(546,50.5)], -3.4, 3.4, dark, .6, wear=.7)
block((0, 545, 45.5), (3.4, 2, 5), orange, .4, .05)
trim(((0, 0, 0), (0, -38, 0)))
shade([frame, emit("Slide")], .032)

# ---- K9. A compact automatic with a milled upper, a polymer lower and an open reflex sight.
right_hand(235)
pistol_grip(235)
solid([(20,8),(168,8),(168,-26),(60,-40),(44,-92),(20,-96)], -15, 15, poly, 3)
section = [(-25,-8),(-25,19),(-18,31),(-12,35),(12,35),(18,31),(25,19),(25,-8)]
holes = [(window((0, 352, 10), Y, Z, 112, 7.5, 0, .4), L, 6, ink, .6)]
holes += [(window((0, t, 7), Y, Z, 9, 18, .42, .25), L, 2.2, gun, .5) for t in (206, 222, 238, 254, 270)]
holes += [(window((0, 352, -3), Y, Z, 108, 2, 0, .3), L, .8, ink, .25)]
slant = V((-12, 0, 7)).normalized()
rise = slant.cross(Y).normalized()
rise = rise if rise.z > 0 else -rise
facet = V((-21.5, 0, 25))
holes += [(window(facet+Y*t, Y, rise, 26, 5.5, 0, .4), slant, 1.6, dark, .4) for t in (226, 262, 392)]
solid(section, 184, 430, steel, 1.1, (X, Z, Y), wear=.75, holes=holes)
rail(188, 428, 33, gun)
paint(296, slant, *facet.xz)
# Charging handle in its slot, forward guide and gas seal.
block((-21, 352, 10), (4, 104, 5), dark, .5)
drum((-20, 392, 10), L, 9, 4.2, steel, 14, .7, .8)
lathe((-28, 392, 10), L, [(0,4.4),(1,6),(13,6),(14.4,4.6)], gun, 18, .8)
turn((-30, 392, 10), L, [(0,6.6),(9,6.6)], dark, 24, False, teeth=.8)
for t, z in ((196, 15), (290, 0), (420, 14), (420, -2)):
    screw((-25, t, z), L, 3)
# Lower receiver and magazine well.
holes = [(window((0, 318, -22), Y, Z, 40, 13, 0, .25), L, 1.4, mould, .5),
         (window((0, 390, -34), Y, Z, 40, 22, -.1, .22), L, 1.6, mould, .5)]
solid([(186,-7),(431,-7),(434,-26),(430,-58),(354,-66),(346,-36),(292,-36),(284,-40),(192,-34)],
      -22, 22, poly, 1.8, wear=.55, holes=holes)
solid([(350,-58),(434,-50),(436,-60),(350,-68)], -25, 25, poly, 1.6, wear=.6)
for i in range(4):
    solid([(374+i*9,-43),(377.5+i*9,-43),(382+i*9,-25),(378.5+i*9,-25)], -21.6, -20.6, rib, .3, wear=.4)
for t, z in ((204, -19), (300, -14), (342, -14), (424, -15)):
    pin((-22, t, z), L, 3.5)
# Fire selector, bolt catch and magazine release.
drum((-22, 262, -20), L, 3, 7.5, steel, 20, .7)
solid([(258,-24),(258,-16),(282,-13),(286,-16),(284,-21)], -29, -25, gun, .9, wear=.8)
drum((-22, 262, -31), L, .6, 1.8, orange, 10, .15, .05)
block((-22.2, 280, -7.6), (.5, 5, 2), "d6f5ae", .1, .05)
solid([(318,-28),(332,-28),(334,-20),(328,-10),(319,-10)], -26, -22, steel, .9, wear=.8)
for i in range(4):
    block((-26.2, 326, -25+i*3), (1, 9, 1.2), dark, .25, .6)
drum((-22, 356, -20), L, 4, 5, gun, 16, .7)
hoop([(284,-34),(350,-34),(350,-62),(336,-72),(296,-72),(284,-60)],
     [(288,-39),(345,-39),(345,-59),(333,-67),(299,-67),(288,-57)], -6, 6, poly, (Y, Z, X))
solid([(306,-36),(316,-36),(320,-48),(328,-60),(321,-62),(312,-50)], -4, 4, steel, .8)
# Curved magazine. A window shows the cases.
spine = [(358, 423, -56), (362, 427, -92), (372, 436, -130), (388, 449, -166), (408, 465, -200)]
for (a, b, z), (c, d, w) in zip(spine, spine[1:]):
    holes = [(window((0, (a+b+c+d)/4+4, (z+w)/2), Y, Z, 11, 24, -.2, .3), L, 1.6, brass, .5)]
    solid([(a, z), (b, z), (d, w), (c, w)], -15, 15, mould, .8, wear=.4, holes=holes)
    for f in (.22, .72):
        y0, y1, h = a+(c-a)*f, b+(d-b)*f, z+(w-z)*f
        solid([(y0-1, h), (y0+22, h-1), (y0+22, h-5), (y0-1, h-4)], -17, -14, rib, .6, wear=.5)
        solid([(y1-14, h+2), (y1+1, h+1), (y1+1, h-3), (y1-14, h-2)], -17, -14, rib, .6, wear=.5)
solid([(404,-198),(470,-190),(474,-202),(406,-212)], -19, 19, poly, 1.6)
# Fore-end: thin walls with slanted slots, a barrel nut and a rail.
lathe((0, 428, 6), Y, [(0,25),(2,27),(9,27),(11,25)], gun, 24, .8)
turn((0, 431, 6), Y, [(0,28),(4.6,28)], gun, 40, False, teeth=1.2)
section = [(-27,-12),(-27,18),(-19,31),(-11,35),(11,35),(19,31),(27,18),(27,-12),(16,-29),(-16,-29)]
slant = V((-13, 0, 8)).normalized()
rise = Z-slant*slant.z
rise.normalize()
facet = V((-23, 0, 24.5))
under = V((-17, 0, -11)).normalized()
drop = (Z-under*under.z).normalized()
holes = []
for i in range(6):
    t = 459+i*33
    holes += [(window((0, t, 3), Y, Z, 24, 13, .4, .3), L, 7, ink, .7),
              (window(facet+Y*(t+3), Y, rise, 21, 6.5, .3, .4), slant, 5, ink, .5),
              (window(V((-21.5, t-3, -20.5)), Y, drop, 21, 9, .4, .3), under, 5, ink, .5)]
solid(section, 440, 652, flank, 1.2, (X, Z, Y), wear=.8, holes=holes)
rail(440, 652, 33, steel)
for t in (445.5, 646):
    screw((-27, t, 12), L, 2.6)
block((-27.1, 645, -4), (.5, 2.6, 11), orange, .1, .1)
block((-27.1, 639.6, -4), (.5, 2.6, 11), orange, .1, .1)
# Barrel, gas block and ported compensator.
axis = V((0, 0, 12))
lathe(axis, Y, [(640,10.5),(676,10.5),(677,12,gun),(684,12,gun),(685,10),(690,10),(691,13.4,gun),(693,15.4,gun),(701,15.4,gun),
                (702,14,ink),(704,14,ink),(705,15.4),(706.6,17),(747,17),(750,14.6),(750,6,ink),(742,6)], steel, 28, .8, False)
for i in range(3):
    for e in (.62, 1.57, 2.52, 3.3):
        out = X*cos(e)+Z*sin(e)
        solid([(-2.6,-3.4),(2.6,-3.4),(2.6,3.4),(-2.6,3.4)], 16.6, 17.15, ink, .15,
              ((Y+Y.cross(out)*.25).normalized(), Y.cross(out), out), axis+Y*(714+i*12), .9)
# Front sight between two ears.
solid([(624,42),(644,42),(642,49),(628,49)], -11, 11, dark, .8, wear=.6)
for side in sides:
    solid([(627,48),(642,48),(639,66),(632,66)], side*8.4-1.3, side*8.4+1.3, dark, .5, wear=.8)
drum((0, 635, 48), Z, 17, 1.5, steel, 8, .3)
block((0, 633.2, 62.4), (2.2, 1, 5), orange, .2, .05)
# Reflex sight: clamp, sealed housing and a thin hood round the window.
block((0, 346, 45.4), (29, 58, 5), dark, .8, .6)
solid([(318,47),(376,47),(376,54),(364,58),(326,58),(318,54)], -16, 16, gun, 1.4, wear=.7,
      holes=[(window((0, 341, 52.4), Y, Z, 20, 4.5, 0, .3), L, 1, ink, .3)])
for t in (330, 362):
    block((-17.4, t, 45.6), (5, 12, 8), gun, .9, .7)
    screw((-19.9, t, 45.6), L, 3)
for t in (336, 346):
    drum((-16, t, 52.4), L, 1.6, 2.6, pad, 10, .4, .3)
lathe((16, 334, 52), X, [(0,8),(1,9),(9,9),(10,8)], gun, 20)
block((0, 330, 58.2), (13, 10, 1.2), dark, .4)
block((0, 334, 59), (3, 2, .5), orange, .1, .05)
frame_ = [(-17.5,56),(-17.5,83),(-12.5,89.5),(12.5,89.5),(17.5,83),(17.5,56)]
glass = [(-14.8,59),(-14.8,82),(-11.4,86.9),(11.4,86.9),(14.8,82),(14.8,59)]
hoop(frame_, glass, 352, 367, gun, wear=.85)
hoop([(x*.995, z) for x, z in glass], [(x*.95, 59.7 if z < 60 else z-.7) for x, z in glass], 360, 361.4, lens, bevel=.1, wear=.2)
for side in sides:
    solid([(326,56),(352,56),(352,72),(346,66)], side*16.2-1.3, side*16.2+1.3, gun, .5, wear=.8)
trim()
shade([emit("K9")], .045)

# ---- M12. A pump shotgun with a perforated heat guard and a side saddle.
right_hand(218)
pistol_grip(218)
solid([(20,2),(180,2),(180,-52),(60,-66),(20,-96)], -17, 17, poly, 3)
section = [(-24,-56),(-24,10),(-19,22),(-11,28),(11,28),(19,22),(24,10),(24,-56)]
holes = [(window((0, 215, -4), Y, Z, 30, 15, .35, .25), L, 1.6, gun, .5),
         (window((0, 286, -48), Y, Z, 150, 4, 0, .4), L, 1, ink, .3)]
slant = V((-12, 0, 5)).normalized()
rise = (Z-slant*slant.z).normalized()
holes += [(window(V((-21.5, t, 16)), Y, rise, 30, 5, 0, .4), slant, 1.4, dark, .4) for t in (216, 262, 308, 354)]
solid(section, 184, 380, steel, 1.5, (X, Z, Y), wear=.8, holes=holes)
solid([(-22,-54),(-22,9),(-17,19),(-10,25),(10,25),(17,19),(22,9),(22,-54)], 380, 388, gun, 2.2, (X, Z, Y), wear=.8)
rail(246, 380, 26, gun)
for t, z in ((200, -30), (232, -34), (372, -30)):
    pin((-24, t, z), L, 3.6)
screw((-24, 236, 12), L, 3)
# Tang safety, then a ghost ring between two wings.
solid([(196,27),(214,27),(212,31),(199,31)], -5, 5, gun, .7)
block((0, 209, 31.2), (4, 3, .6), orange, .15, .05)
solid([(222,27),(246,27),(246,34),(240,37),(226,37),(222,33)], -13, 13, dark, .9, wear=.7)
for side in sides:
    solid([(225,34),(243,34),(239,53),(231,53)], side*13-1.5, side*13+1.5, dark, .6, wear=.85)
ring = lambda r, z=48: [(r*cos(i*tau/16), z+r*sin(i*tau/16)) for i in range(16)]
hoop(ring(8.6), ring(5.6), 231, 236, gun, bevel=.5, wear=.8)
block((0, 233.5, 38), (7, 4, 5), gun, .5)
screw((-14.5, 234, 40), L, 2.4)
# Barrel, heat guard, magazine tube and clamp.
axis, tube = V((0, 0, 4)), V((0, 0, -38))
lathe(axis, Y, [(384,18),(396,18),(398,16),(420,16),(421,13.6),(944,13.6),(945,15.4,gun),(947,16.4,gun),(966,16.4,gun),
                (969,14.4,gun),(969,9.4,ink),(955,9.2)], steel, 28, .8, False)
turn(axis, Y, [(387,19),(395,19)], gun, 40, False, teeth=1.2)
lathe(axis, Y, [(432,14.4),(820,14.4)], ink, 16, 0, False)
for i in range(7):
    e = pi+(i-1)*pi/6
    out = X*cos(e)-Z*sin(e)
    across = Y.cross(out)
    wide = 2*21*tan(pi/12)+.2
    holes = [(window(axis+Y*(464+k*36+(18 if i % 2 else 0))+out*21, Y, across, 23, 5.4, 0, .42), out, 1.2, None, .3)
             for k in range(9 if i % 2 else 10)]
    solid([(434,-wide/2),(818,-wide/2),(818,wide/2),(434,wide/2)], 19.4, 21, gun, .25, (Y, across, out), axis, .7, holes)
for t in (430, 812):
    lathe(axis, Y, [(t,20.6),(t+.8,22.4),(t+8.2,22.4),(t+9,20.6)], steel, 24, .85)
    block((-20, t+4.5, -10), (7, 9, 9), steel, .8, .8)
    screw((-23.5, t+4.5, -10), L, 2.8)
lathe(tube, Y, [(384,14.6),(858,14.6),(859,16.6,gun),(861,17.6,gun),(884,17.6,gun),(888,14,gun),(890,8,gun)], dark, 24, .8)
turn(tube, Y, [(863,18.2),(880,18.2)], gun, 40, False, teeth=1)
solid([(-9,-24),(-18,-30),(-18,-46),(-9,-52),(9,-52),(18,-46),(18,-30),(9,-24),(17,-4),(17,12),(9,21),(-9,21),(-17,12),(-17,-4)],
      836, 850, steel, 1, (X, Z, Y), wear=.8)
screw((-18, 843, -38), L, 3)
# A low ramp carries the bead.
solid([(900,17),(936,17),(934,22),(928,24)], -4.6, 4.6, gun, .6, wear=.7)
solid([(916,22),(932,22),(931,33),(926,34)], -1.7, 1.7, dark, .4, wear=.7)
block((0, 924.6, 31), (2.8, 3.4, 4.6), orange, .4, .05)
# Side saddle. Each loop holds one shell with the brass up.
solid([(238,-32),(372,-32),(372,8),(366,14),(244,14),(238,8)], -29, -23, poly, 1.1, wear=.55)
for t in (243, 367):
    screw((-29, t, 6), L, 2.6)
for i in range(4):
    t = 262+i*28
    p = V((-41.5, t, 0))
    lathe(p, Z, [(-36,8.4),(-33,10),(22,10)], red, 18, .3)
    lathe(p, Z, [(21,10.3),(28,10.3),(29,9.8,brass),(30.4,10.2,brass),(31.2,11.4,brass),(32.8,11.4,brass),(33.6,10.6,brass)], brass, 20, .35)
    lathe(p, Z, [(33.62,4.6,ink),(33.7,4.2),(33.7,3.8,steel),(33.9,3.2,steel)], ink, 14, .5)
    for z in (-23, -2):
        lathe(p, Z, [(z,11),(z+.8,12.4),(z+8.2,12.4),(z+9,11)], poly, 18, .6)
        block((-31.5, t, z+4.5), (9, 15, 9), poly, .8, .5)
trim()
shade([emit("M12")], .036)

# The slide handle, with grip ribs and two action bars.
profile = [(-15,-11),(-30,-15),(-37,-26),(-38,-52),(-30,-70),(-16,-79),(16,-79),(30,-70),(38,-52),(37,-26),(30,-15),(15,-11)]
solid(profile, 484, 497, mould, 3, (X, Z, Y), wear=.6)
solid([(x*.95, -42+(z+42)*.95) for x, z in profile], 494, 650, poly, 1, (X, Z, Y), wear=.5)
for i in range(11):
    solid(profile, 500.5+i*12.6, 509+i*12.6, mould, 1.6, (X, Z, Y), wear=.55)
solid(profile, 641, 656, mould, 3, (X, Z, Y), wear=.6)
lathe(tube, Y, [(478,16.5),(479,18),(662,18),(663,16.5)], dark, 20)
block((-18.6, 434, -30), (3, 106, 9), steel, .7, .8)
trim(((0, 0, 0), (0, -105, 0)))
shade([emit("Pump")], .03)

# The left hand and winter sleeve travel with the pump.
sleeve([((-260,194,-216),77,80),((-206,273,-164),73,77),((-166,344,-128),66,71),
        ((-128,413,-106),55,60)],X,28)
loft([((-116,432,-101),48,52,black),((-109,443,-98),50,54,pad),((-101,455,-94),49,52,black),
      ((-80,476,-85),47,50)],X,grip,20)
sweep([((-90,457,-97),42,51),((-74,486,-69),51,43),((-47,524,-50),45,38),
       ((4,536,-49),33,26),((35,537,-37),18,21)],Y,pad,18)
# Thumb: base, both joints and the tip along the fore-end.
sweep([((-79,503,-62),23,28),((-65,529,-40),24,21),((-49,546,-18),21,20),
       ((-41,566,2),18,16),((-39.5,588,7),15,14.5),((-40,602,8),15.4,14.4),((-38,614,7),13,12),((-34,624,6),7,8)],X,grip,16)
for i in range(4):
    t=583-i*23
    sweep([((-34,t,-54),12,15),((12,t,-56),13,17),((40,t,-47),13,16),
          ((47,t,-20),13,12),((38,t,1),10,9)],Y,grip,10,2)
stitch([(975,564),(964,600),(946,640),(920,678),(899,704)])
stitch([(1003,632),(985,641),(962,640),(944,634)])
overlay([(958,650),(1002,644),(1013,688),(944,696)], black, 7, 7)
for y in (604, 611):
    stitch([(951,y),(968,y+3),(986,y-1)], r=.9)
# Strap and tag on the wrist.
overlay([(886,721),(918,711),(938,734),(903,749)], mould, 4, 4, 5)
overlay([(893,724),(903,721),(918,739),(908,743)], orange, 2, 3, .8)
overlay([(907,719.5),(917,716.5),(931,733),(922,737)], rib, 2, 3, .8)
trim(((0, 0, 0), (0, 0, -40), (0, -105, -40)))
shade([emit("Support")], .036)
export("loadout")
