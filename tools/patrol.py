"""Winter patrol, scout and heavy. Generate with Blender in background mode and cwebp on PATH."""
from math import cos, pi, sin, tau
from pathlib import Path
import sys

sys.path.insert(0, str(Path(__file__).parent))
import bpy
import numpy as np
from uniform import bake, mouth_line
from blender_mesh import (X, Y, Z, V, basis, blend, chamfer, cord, emit, export, face, finish, occlude,
                          normals, tile, turn, verts)

# All positions are in the bind pose used by the game's ten bones.
finish("Field kit", .1, .74, "")
rubber, black, steel, edge = "1d2022", "0d1013", "4a5154", "8d9594"
strap, web, vest, flap = "383b3e", "6c6e62", "565c52", "777a68"
leather, sole, glove, knit = "2b2623", "17181a", "2b2c2c", "2a2e32"
armour = "565b4e"
cloth, snow, red = "dfe0df", "fdecd8", "e8481d"
amber, blue = "e59337", "399ad3"
sides = (-1, 1)
near, far = [], []


def part(bone, detail=False, surface="paint", kit="all"):
    # The far mesh only draws the base groups. Equipment stays on the same bones.
    obj = emit(f"{bone}_{kit}_{'trim' if detail else 'base'}_{surface}")
    (near if detail else far).append((kit, obj))
    return obj


# Forms are distance fields in millimetres. Each field takes an array of points.
def ball(p, c, r):
    q = (p - np.array(c, float))/np.array(r, float)
    k = np.linalg.norm(q, axis=1)
    return k*(k - 1)/np.maximum(np.linalg.norm(q/np.array(r, float), axis=1), 1e-6)


def rope(p, *points):
    """Capsules through (x, y, z, radius)."""
    best = np.full(len(p), 1e9)
    for a, b in zip(points, points[1:]):
        a, b = np.array(a, float), np.array(b, float)
        d = b[:3] - a[:3]
        t = np.clip(np.sum((p-a[:3])*d, axis=1)/np.dot(d, d), 0, 1)
        best = np.minimum(best, np.linalg.norm(p - a[:3] - t[:, None]*d, axis=1) - a[3] - t*(b[3]-a[3]))
    return best


def slab(p, c, half, r=10):
    q = np.abs(p - np.array(c, float)) - np.array(half, float) + r
    return np.linalg.norm(np.maximum(q, 0), axis=1) + np.minimum(q.max(axis=1), 0) - r


def tube(p, rows, power=2.2):
    """Smooth stack of sections: z, half width, half depth, centre y, centre x."""
    rows = np.array([(*r, *(0,)*(5-len(r))) for r in rows], float)
    zs = np.linspace(rows[0, 0], rows[-1, 0], 121)
    kernel = np.hanning(15)[1:-1]
    kernel /= kernel.sum()

    def track(k):
        line = np.interp(zs, rows[:, 0], rows[:, k])
        return np.interp(p[:, 2], zs, np.convolve(np.pad(line, 6, 'edge'), kernel, 'valid'))
    w, d, cy, cx = [track(k) for k in (1, 2, 3, 4)]
    x, y = p[:, 0] - cx, p[:, 1] - cy
    k = (np.abs(x/w)**power + np.abs(y/d)**power)**(1/power)
    r = np.hypot(x, y)
    side = np.where(k > .02, r - r/np.maximum(k, .02), -np.minimum(w, d))
    return np.maximum(side, np.abs(p[:, 2] - (zs[0]+zs[-1])/2) - (zs[-1]-zs[0])/2)


def join(a, b, k=20):
    h = np.maximum(k - np.abs(a-b), 0)/k
    return np.minimum(a, b) - h*h*k/4


def cut(a, b, k=8):
    return -join(-a, b, k)


def bump(x, c, w):
    return np.exp(-((x-c)/w)**2)


def pleat(x):
    """Rounded crests at 1 with a narrow valley between them."""
    return np.sqrt(np.sin(x*pi)**2 + .015)


def fold(offset, width):
    """Cloth gathers on one side of a crease and falls away on the other."""
    return .6*bump(offset, -1.25*width, 1.65*width) - bump(offset, 0, width)


def drift(p, s, seed=0):
    x, y, z = (p/s).T
    return (np.sin(x+seed+1.7*np.sin(z*.7+seed)) + np.sin(y*1.2-seed*1.3+np.sin(x*.9)) + np.sin(z*1.1+seed*.7+np.sin(y)))/3


def slope(field, p, e=4):
    n = np.stack([field(p+d) - field(p-d) for d in np.eye(3)*e], 1)
    return n/np.maximum(np.linalg.norm(n, axis=1), 1e-9)[:, None]


def nets(field, lo, hi, step):
    """Surface nets: one vertex in each cell that the form crosses."""
    axes = [np.arange(a, b + step, step) for a, b in zip(lo, hi)]
    shape = tuple(len(a) for a in axes)
    grid = np.stack(np.meshgrid(*axes, indexing='ij'), -1).reshape(-1, 3)
    d = field(grid).reshape(shape)
    cells = tuple(n-1 for n in shape)
    total, hits = np.zeros(cells + (3,)), np.zeros(cells)
    for axis in range(3):
        others = [k for k in range(3) if k != axis]
        for corner in range(4):
            start = [0, 0, 0]
            start[others[0]], start[others[1]] = corner & 1, corner >> 1
            stop = list(start)
            stop[axis] = 1
            a, b = [d[tuple(slice(o, o+n) for o, n in zip(at, cells))] for at in (start, stop)]
            cross = (a < 0) != (b < 0)
            t = np.where(cross, a/np.where(cross, a-b, 1), 0)
            for k in range(3):
                total[..., k] += cross*(start[k] + (t if k == axis else 0))
            hits += cross
    used = hits > 0
    index = np.full(cells, -1)
    index[used] = np.arange(used.sum())
    base = np.stack(np.nonzero(used), -1)
    points = np.array(lo, float) + (base + total[used]/hits[used][:, None])*step
    quads = []
    for axis in range(3):
        u, v = [k for k in range(3) if k != axis]
        inside = d < 0
        a = np.take(inside, range(shape[axis]-1), axis)
        b = np.take(inside, range(1, shape[axis]), axis)
        at = np.stack(np.nonzero(a != b), -1)
        at = at[(at[:, u] > 0) & (at[:, v] > 0) & (at[:, u] < cells[u]) & (at[:, v] < cells[v])]
        ring = []
        for du, dv in ((1, 1), (0, 1), (0, 0), (1, 0)):
            q = at.copy()
            q[:, u] -= du
            q[:, v] -= dv
            ring.append(index[tuple(q.T)])
        quad = np.stack(ring, 1)
        flip = a[tuple(at.T)] == (axis == 1)
        quad[flip] = quad[flip][:, ::-1]
        quads.append(quad)
    return points, np.concatenate(quads)


def reduce(points, quads, count, mirror=False):
    """Collapse edges until about `count` triangles remain. Folds keep most of them."""
    mesh = bpy.data.meshes.new("Clay")
    mesh.from_pydata(points.tolist(), [], quads.tolist())
    obj = bpy.data.objects.new("Clay", mesh)
    bpy.context.collection.objects.link(obj)
    mod = obj.modifiers.new("Collapse", 'DECIMATE')
    mod.ratio = min(1, count/(2*len(quads)))
    mod.use_collapse_triangulate = True
    mod.use_symmetry = mirror
    done = obj.evaluated_get(bpy.context.evaluated_depsgraph_get())
    shape = done.to_mesh()
    p = np.array([v.co for v in shape.vertices], float)
    shape.calc_loop_triangles()
    tris = np.array([t.vertices for t in shape.loop_triangles])
    done.to_mesh_clear()
    bpy.data.objects.remove(obj)
    bpy.data.meshes.remove(mesh)
    return p, tris


def rgb(color):
    return np.array([b/255 for b in bytes.fromhex(color)])


def sculpt(field, lo, hi, step, count, color, hide=None, relief=.55, soft=5, mirror=False):
    """Mesh a field. `color` is one shade or a function of points and normals."""
    p, quads = nets(field, lo, hi, step)
    if hide is not None:
        keep = ~hide(p[quads].mean(axis=1))
        quads = quads[keep]
        used = np.unique(quads)
        remap = np.full(len(p), -1)
        remap[used] = np.arange(len(used))
        p, quads = p[used], remap[quads]
    p, tris = reduce(p, quads, count, mirror)
    for _ in range(3):
        p = p - slope(field, p, 2)*np.clip(field(p), -3, 3)[:, None]
    n = slope(field, p, soft)
    tint = color(p, n) if callable(color) else np.tile(rgb(color), (len(p), 1))
    # Darken the hollows and rub the crests lighter.
    hollow = sum(w*np.clip((d - field(p + n*d))/d, 0, 1) for d, w in ((9, .35), (20, .35), (40, .3)))
    crest = sum(np.clip((d + field(p - n*d))/d, 0, 1) for d in (9, 20))/2
    tint = np.clip(tint*np.clip(1 - relief*1.9*hollow + .3*relief*crest, .22, 1.25)[:, None], 0, 1)
    shades = [bytes(int(round(c*255)) for c in row).hex() for row in tint]
    points, normals = [V(q) for q in p], [V(q) for q in n]
    seen = set()
    for t in tris:
        # Collapsing edges can fold two triangles onto each other or merge two corners.
        corners = frozenset((tuple(points[i]), tuple(normals[i]), shades[i]) for i in t)
        if len({q[0] for q in corners}) < 3 or corners in seen:
            continue
        seen.add(corners)
        face([points[i] for i in t], cloth, [normals[i] for i in t], [shades[i] for i in t])


def form(bone, field, box, step, coarse, fine, color, shrink=9, hide=None, kit="all", surface="fabric", relief=.9, soft=5, mirror=False, fitted=False):
    """Emit a small far body, and the detailed body that covers it when a guard is near."""
    pairs = list(zip(*[q if isinstance(q, list) else [q] for q in (field, box)]))
    outside, inside = hide if isinstance(hide, tuple) else (hide, hide)
    for f, (lo, hi) in pairs:
        # On fitted garments only the close layer follows the extra folds.
        inner = (lambda p: f(p, False)) if fitted else f
        sculpt(lambda p: inner(p) + shrink, lo, hi, step*1.4, coarse, color, relief=.5, soft=13, hide=outside)
    part(bone, surface=surface, kit=kit)
    for f, (lo, hi) in pairs:
        sculpt(f, lo, hi, step, fine, color, relief=relief, soft=soft, mirror=mirror, hide=inside)
    part(bone, True, surface, kit)


def girth(field, center, rays, reach=260):
    """Distance from the core of a form to its surface along each ray."""
    lo, hi = np.zeros(len(rays)), np.full(len(rays), float(reach))
    for _ in range(18):
        mid = (lo + hi)/2
        inside = field(np.array(center, float) + rays*mid[:, None]) < 0
        lo, hi = np.where(inside, mid, lo), np.where(inside, hi, mid)
    return lo


def band(field, center, axis, width, lift, color, n=14, lips=True, wear=.12):
    """Webbing around a limb. It follows the folds below it."""
    u, v = basis(V(axis).normalized())
    dirs = [u*cos(i*tau/n) + v*sin(i*tau/n) for i in range(n)]
    rays = np.array([u*cos(i*tau/n/4) + v*sin(i*tau/n/4) for i in range(4*n)])
    rows = [(0, -4), (width*.1, lift), (width*.9, lift), (width, -4)] if lips else [(0, lift), (width, lift)]
    # A tight strap lies on the crests between two corners and spans the valleys.
    reach = np.max([girth(field, V(center) + V(axis).normalized()*t, rays) for t in (0, width/2, width)], axis=0)
    reach = np.max([np.roll(reach, k) for k in range(-1, 2)], axis=0)[::4]
    rings = [[V(center) + V(axis).normalized()*t + d*(q + up) for d, q in zip(dirs, reach)] for t, up in rows]
    a = V(axis).normalized()
    for k, (p, q) in enumerate(zip(rings, rings[1:])):
        lean = 0 if not lips else (-.8, 0, .8)[k]
        for i in range(n):
            ns = [(dirs[j] + a*lean).normalized() for j in (i-1, i, i, i-1)]
            face([p[i-1], p[i], q[i], q[i-1]], blend(color, "a9aba4", wear) if lean else color, ns)


def mark(p, w, h, color, u=X, v=Z):
    """A flat slot, stitch or label just above the part behind it."""
    p, a, b = V(p), u*w/2, v*h/2
    quad = [p-a-b, p+a-b, p+a+b, p-a+b]
    face(quad, color)


def ribbon(path, width, color, lift=0):
    """A flat strip through (point, outward normal) pairs. Two triangles for each step."""
    rows = []
    for i, (p, n) in enumerate(path):
        p, n = V(p), V(n).normalized()
        d = V(path[min(i+1, len(path)-1)][0]) - V(path[max(i-1, 0)][0])
        s = d.cross(n).normalized()
        w = width[i] if isinstance(width, tuple) else width
        rows.append((p + n*lift - s*w/2, p + n*lift + s*w/2, (n - s*.35).normalized(), (n + s*.35).normalized()))
    for a, b in zip(rows, rows[1:]):
        face([a[0], a[1], b[1], b[0]], color, [a[2], a[3], b[3], b[2]])


def webbing(p, size, color, inset, axes, wear, soft=True):
    """Leave a point in the middle of each long edge so the cloth can bend."""
    x, y, z = (k*.5 for k in size)
    rise = 4 if soft else 1
    rim = [(-x,-y), (0,-y-1), (x,-y), (x,y), (0,y+rise), (-x,y)]
    chamfer(rim, -z, z, color, inset, axes, p, wear, False, soft)


def pouch(p, size, color, lid=None, up=Z, out=Y, inset=12, pull=True):
    """Padded pocket with a flap and a pull tab. `size` is width, height, depth."""
    w, h, d = size
    side = up.cross(out)
    p = V(p)
    # The bottom corners draw in where the canvas wraps under the contents.
    first = len(verts)
    half = (.42 if lid else .44)*w
    rim = [(-half,-h/2), (half,-h/2), (w/2,h/2), (-w/2,h/2)]
    chamfer(rim, -d/2, d/2, color, inset, (side, up, out), p, .16, False, True)
    if lid:
        webbing(p + up*h*.3 + out*4, (w*1.05, h*.42, d+7), lid, inset*.8, (side, up, out), .14)
        if pull:
            tile(p + up*h*.06 + out*(d/2+6), (w*.26, h*.42, 5), strap, 2, (side, up, out), .1)
        drape(first, p, size, up, out)


def drape(first, p, size, up=Z, out=Y):
    """Curve the close flap around its load. A shared pouch keeps its original body."""
    w, h, d = size
    side = up.cross(out)
    for v in verts[first:]:
        q = v*1000-p
        edge = (2*q.dot(side)/w)**2
        weight = .5-q.dot(up)/h
        front = .5+q.dot(out)/d
        bend = 2*q.dot(side)*p.dot(side)/(95*w)
        v += (out*(6*weight-5*edge-bend)-up*(6*weight*(1-edge)))*(.001*front)


# --- Trousers and boots -------------------------------------------------------------------
def thigh(s):
    def field(p, detail=True):
        a = np.arctan2(p[:, 1], (p[:, 0]-108*s)*s)
        z = p[:, 2]
        form = tube(p - np.array([108*s, 0, 0]), [(440,66,70,6), (490,76,82,4), (560,84,92,2), (650,92,101,0),
                                                 (740,99,109,-3), (830,99,112,-6), (890,92,107,-6), (936,82,96,-4)])
        # The seat pulls the front diagonally. Compression at the knee is mostly behind it.
        front, out = np.sin(a), np.cos(a)
        pull = 13*np.sin(2*a + s) + 15*drift(p, 65, s)
        folds = 14*fold(z-515+25*out+pull, 13)*(.6-.4*front)
        folds += 8*fold(z-603-29*out+pull, 13)*(.6+.4*out)
        folds += 10*fold(z-731-65*out+pull, 18)*(.5+.5*front)
        folds += 14*fold(z-810-38*out+31*front-pull, 16)*(.6-.4*out)
        folds += 12*fold(z-875+39*out+pull, 13)*(.65-.35*front)
        if detail:
            # A stretched thigh has only one shallow crest across the front.
            folds *= 1-(.57+.18*s)*np.maximum(front, 0)*bump(z, 785, 127)
        form -= (folds+3*drift(p, 46, s))*(1-.88*bump(z, 637, 31)-.88*bump(z, 556, 24))
        q = p
        if detail:
            # Two straps pinch the trouser leg. A long fold runs from the seat
            # toward the lower corner of the cargo pocket.
            x = s*p[:, 0]-108
            draw = fold(x+(.39+.16*s)*(z-713)-22+11*s, 16)*np.maximum(front, 0)
            grip = 5*bump(z, 637, 23)+4*bump(z, 556, 17)
            form += np.clip((z-504)/36, 0, 1)*(grip+(2.3-10*draw)*bump(z, 724, 96)-2.3)
            # Let the fabric hang from the hip on the outside. The inside gathers above the knee.
            line = z-(.7+.26*s)*x+.12*p[:, 1]+23*s
            tension = fold(line-744, 17)*(.61+.39*front)+fold(line-814, 15)*(.61-.39*out)
            form -= 6*tension*bump(z, 760, 96)*(.6-.4*s*front)
            form += (3.5-8.4*fold(z+.37*x+pull-504, 13))*(.57-.43*front)*bump(z, 501, 40)
            # The flap rolls back at the stitched sides and dips in the middle.
            u = np.clip((p[:, 1]+8)/68, -1, 1)
            q = p.astype(float)
            q[:, 0] += 6*s*u*u
            q[:, 2] += 5*(1-u*u)+2*s*u
        pocket = slab(q, (108*s + 84*s, -8, 690), (26, 62, 84), 7 if detail else 12)
        lid = slab(q, (108*s + 88*s, -8, 748), (28, 68, 27), 5 if detail else 8)
        return join(join(form, pocket, 6 if detail else 16), lid, 3 if detail else 5)
    return field


def shin(s):
    def field(p, detail=True):
        a = np.arctan2(p[:, 1]+6, (p[:, 0]-108*s)*s)
        z = p[:, 2]
        form = tube(p - np.array([108*s, 0, 0]), [(188,60,66,2), (212,80,88,1), (246,88,97,-3), (300,83,95,-8),
                                                 (370,82,93,-9), (440,78,86,-2), (506,66,74,4)])
        front, out = np.sin(a), np.cos(a)
        pull = 12*np.sin(2*a-s)+12*drift(p, 55, 4+s)
        # One side hangs loose while the other pulls toward the strap.
        hang = z
        if detail:
            loose = np.clip(np.minimum((z-240)/42, (366-z)/50), 0, 1)
            hang = z+loose*(19*out-11*front+7*s)*(.6+.4*front)
        folds = 13*fold(hang-243+19*out+pull, 12)*(.65+.35*front)
        folds += 12*fold(hang-281-24*front+pull, 15)*(.65+.35*out)
        folds += 10*fold(hang-322+42*out-pull, 17)*(.5-.5*front)
        folds += 14*fold(z-437-25*out+pull, 14)*(.55-.45*front)
        form -= (folds+3*drift(p, 42, s))*(1-.9*bump(z, 378, 27))
        if detail:
            # Keep the boot opening and knee clear. Pull the cloth in above the
            # bloused hem, with a slanted crease from the edge of the knee pad.
            calf = np.clip(np.minimum((z-240)/(65+24*out+13*s*front), (448-z)/48), 0, 1)
            line = s*p[:, 0]-108+.53*(z-324)-12+13*s
            draw = fold(line, 17)*np.maximum(front, 0)*(1-bump(z, 378, 23))
            form += calf*(3+1.5*out*out+2*bump(z, 378, 25)-11*draw)-4*loose
            tuck = z-303+48*front-25*out-19*s+pull*.65
            form -= 10*loose*fold(tuck, 14)*(.65+.35*out)
            form -= 7*bump(z, 425, 52)*fold(z+.42*p[:, 1]-426+pull, 15)*(.5-.5*front)
        return form - 5*bump(z, 214, 29)*np.cos(a*6 + 2*s)
    return field


def boot(s):
    def field(p):
        x = 108*s
        foot = join(ball(p, (x,-28,72), (50,60,62)), rope(p, (x,2,112,52), (x,70,86,48), (x,128,64,43)), 26)
        toe = ball(p, (x+3*s,150,56), (57,72,43))
        form = join(foot, toe, 26)
        form -= 3*fold(p[:, 1]+s*.3*(p[:, 0]-x)-112, 11)*np.clip((p[:, 2]-68)/25, 0, 1)
        return np.maximum(form, 4 - p[:, 2])
    return field


def shaft(s):
    def field(p):
        x = 108*s
        form = tube(p - np.array([x, 0, 0]), [(62,54,62,2), (100,56,66,3), (140,60,68,-2), (190,64,72,-4), (232,68,76,-4)])
        a = np.arctan2(p[:, 1], p[:, 0]-x)
        z = p[:, 2]
        return form - 5*bump(z, 112, 26)*(pleat((z + 9*np.sin(a*2))/27) - .5) - 5*bump(z, 226, 9)
    return field


def mud(top, base):
    """Dirt and melted snow that climbs from the ground."""
    def color(p, n):
        t = np.clip((top - p[:, 2] + 26*drift(p, 34, 3))/90, 0, 1)[:, None]
        return rgb(base)*(1-t) + rgb("8d857a")*t
    return color


def scuffed(p, n):
    t = np.clip((p[:, 1] - 145)/65, 0, 1)*np.clip(1.25 - p[:, 2]/110, 0, 1)
    t = np.clip(t+.14*drift(p, 23, 2)+.12*np.maximum(n[:, 2], 0), 0, 1)
    return rgb(leather)*(1-t[:, None]) + rgb("4c4640")*t[:, None]


def pair(make, w, y0, y1, z0, z1):
    return [make(s) for s in sides], [((108*s-w, y0, z0), (108*s+w, y1, z1)) for s in sides]


# The leg panels cross a darker part of the print. Keep their original cloth tint.
trousers = "edeeed"
form("thigh", *pair(thigh, 150, -150, 150, 436, 940), 9, 76, 620, trousers, 9, lambda p: (p[:, 2] < 452) | (p[:, 2] > 926), fitted=True)
form("shin", *pair(shin, 120, -130, 130, 180, 512), 8, 56, 480, mud(290, trousers), 9, lambda p: p[:, 2] > 500, fitted=True)
form("shin", *pair(shaft, 90, -100, 100, 58, 240), 8, 40, 96, mud(120, leather), 4, lambda p: p[:, 2] > 226, surface="boot")
form("foot", *pair(boot, 80, -110, 236, 0, 180), 8, 70, 170, scuffed, 2, surface="boot")
for s in sides:
    # Moulded knee cap over a padded frame.
    chamfer([(-52,-66), (-36,-80), (36,-80), (52,-66), (56,30), (36,62), (-36,62), (-56,30)], 60, 112, rubber, 16,
            (X, Z, Y), (108*s, 0, 482), .1, False, True)
part("shin")
for s in sides:
    x = 108*s
    outline = [(-44,-84), (30,-90), (50,-62), (46,20), (62,110), (58,176), (30,222), (-14,224), (-48,184), (-60,116), (-46,20), (-54,-56)]
    chamfer([(x + s*a, b) for a, b in outline], 0, 34, sole, 7, (X, Y, Z), wear=.18, closed=False)
part("foot", True)
for s in sides:
    x = 108*s
    cap = [(-38,-46), (38,-46), (44,18), (24,46), (-24,46), (-44,18)]
    chamfer(cap, 104, 124, vest, 9, (X, Z, Y), (x, 0, 476), .3, False)
    for z in (450, 468, 486):
        mark((x, 124.6, z), 50, 7, black, -X)
    # Below the cloth that bends with the thigh.
    band(shin(s), (x, 0, 366), Z, 24, 3, strap, 14, False)
    # Laces cross over the tongue.
    def front(dx, h):
        ray = np.array([[0., 1, 0]])
        return (x+dx, max(girth(shaft(s), (x+dx, 0, h), ray)[0], girth(boot(s), (x+dx, 0, min(h, 150)), ray)[0]) + 4, h)
    for i in range(4):
        z = 122 + i*22
        for a in sides:
            ribbon([(front(24*a, z), (a*.5, 1, 0)), (front(0, z+8), Y), (front(-24*a, z+16), (-a*.5, 1, 0))][::a], 7, "6b6a5c")
part("shin", True)
for s in sides:
    x = 108*s
    # Welt between the upper and the tread.
    for y in (60, 90, 120, 150):
        dx, dy = (16, 90) if y < 110 else (-4, 66)
        edge_x = 62 + (y-110)*dx/dy
        mark((x + s*(edge_x+.6), y, 14), 12, 16, black, V((dx, dy*s, 0)).normalized())
    ribbon([((x-52, 132, 84), (-1, .2, .8)), ((x, 140, 103), (0, .3, 1)), ((x+52, 132, 84), (1, .2, .8))], 5, sole, 1)
part("foot", True)

# --- Hips, belt and drop pouches ----------------------------------------------------------
def seat(p):
    z = p[:, 2]
    form = tube(p, [(772,150,120,-8), (812,184,140,-8), (866,187,144,-6), (910,176,132,-2), (972,176,130,0)])
    a = np.arctan2(p[:, 1], p[:, 0])
    form -= 10*fold(z-864-28*np.cos(2*a)+12*drift(p, 60, 5), 15)
    return join(form, slab(p, (0, 118, 830), (9, 18, 62), 8), 16)


def waist(p):
    return tube(p, [(890,186,143), (920,187,145), (972,186,142)])


form("hip", seat, ((-220,-180,760), (220,180,980)), 9, 56, 270, cloth, 10, lambda p: p[:, 2] > 905)
band(waist, (0,0,896), Z, 58, 5, strap, 14, False)
for s in sides:
    pouch((s*186, 32, 902), (104, 116, 74), vest, out=X*s)
part("hip", surface="belt")
for s in sides:
    first = len(verts)
    webbing((s*190, 32, 937), (109, 48, 81), flap, 9, (Y*s, Z, X*s), .14)
    tile((s*231, 32, 909), (27, 48, 5), strap, 2, (Y*s, Z, X*s), .1)
    drape(first, V((s*186, 32, 902)), (104, 116, 74), out=X*s)
    pouch((s*150, -112, 902), (96, 104, 62), web, flap, out=V((s*.62,-.78,0)).normalized())
    ribbon([((s*160, 60, 930), (s, .9, 0)), ((s*192, -20, 938), X*s), ((s*165, -92, 930), (s, -.9, 0))], 16, web, 12)
tile((0, 152, 926), (66, 46, 14), steel, 5, (X, Z, Y), .4)
mark((0, 159.6, 926), 40, 24, rubber, -X)
for x in (-96, -62, 62, 96):
    tile((x, 151 - abs(x)*.16, 925), (13, 64, 8), web, 2, (X, Z, Y), 0)
# Dump pouch and knife at the back of the belt.
tile((0, -150, 905), (120, 96, 34), strap, 10, (-X, Z, -Y), .1, soft=True)
part("hip", True, "belt")
for s in sides:
    ribbon([((s*196, 40, 892), X*s), ((s*204, 44, 842), X*s), ((s*206, 30, 800), X*s)], 26, strap, 2)
    band(thigh(s), (108*s, 0, 622), Z, 30, 3, strap, 14, False)
    band(thigh(s), (108*s, 0, 545), Z, 22, 3, strap, 14, False)
    tile((s*206, 40, 638), (30, 34, 12), rubber, 3, (Y, Z, X*s), .3)
part("thigh", True)

# --- Jacket ---------------------------------------------------------------------------------
def jacket(p, detail=True):
    z = p[:, 2]
    a = np.arctan2(p[:, 1], p[:, 0])
    form = tube(p, [(918,166,126), (960,182,144), (1010,173,132), (1070,174,134), (1150,176,134), (1240,184,142),
                    (1350,186,146,2), (1420,164,126,4), (1470,122,102,6), (1500,100,90,8)], 2.35)
    for s in sides:
        form = join(form, rope(p, (s*62,6,1446,60), (s*172,8,1402,66)), 46)
    form -= 12*fold(z-1008+30*np.sin(a*3)+16*drift(p, 60, 6), 17)
    form -= 9*fold(z-1062-33*np.cos(a*2)+18*drift(p, 48), 14)*(.6+.4*np.cos(a))
    form -= 8*fold(np.abs(p[:, 0])+z*.8+12*drift(p, 60)-1280, 16)*bump(z, 1420, 80)
    if detail:
        # The belt holds the hem while the jacket hangs over it. The weight of
        # the front pockets draws the two waist folds in toward the chest.
        pull = np.abs(p[:, 0])+.55*(z-1020)+.12*p[:, 1]-96
        form += 6*bump(z, 961, 15)-4*bump(z, 982, 21)
        form += (1-16*fold(pull, 17))*bump(z, 1030, 57)
        # Compression directly under the carrier. The sides carry most of the fabric.
        under = z+.17*np.abs(p[:, 0])+.08*p[:, 1]-1098
        form += (7*bump(z, 1085, 16)-12*fold(under, 14))*bump(z, 1068, 65)
    # The collar stands open at the front.
    neck = tube(p, [(1440,112,104,2), (1480,98,94,12), (1522,92,90,20), (1546,95,94,24)])
    neck = np.maximum(neck, -tube(p, [(1500,72,74,24), (1560,80,82,26)]))
    neck = np.maximum(neck, -slab(p, (0, 130, 1540), (18, 60, 42), 8))
    return join(form, neck - 3*bump(z, 1490, 26)*pleat((z + 12*np.sin(a*3))/26), 18)


# The plate carrier has rigid front and back panels, a wide cummerbund and shoulder straps.
def carrier(p, detail=True):
    x = np.abs(p[:, 0])
    q = np.stack([x, p[:, 1], p[:, 2]], 1)
    # Plates curve around the ribs. The webbing holds the upper front flat.
    z = p[:, 2]
    front = back = p
    if detail:
        curve = np.minimum(1, (x/140)**2)
        front, back = p.astype(float), p.astype(float)
        front[:, 1] += 7*curve*(1-.94*bump(z, 1332, 92))
        back[:, 1] -= 8*curve
    front = slab(front, (0, 150, 1248), (142, 32, 176), 11 if detail else 24)
    back = slab(back, (0, -146, 1254), (146, 34, 182), 12 if detail else 24)
    # Cut the upper corners for the arms.
    bevel = (x*.74 + (p[:, 2] - 1430)*.67) - 72
    panels = np.maximum(np.minimum(front, back), bevel)
    side = np.maximum(tube(p, [(1094,188,154), (1170,190,156), (1262,195,162)], 2.5), np.abs(p[:, 2]-1172) - 74)
    straps = rope(q, (96,152,1392,20), (104,92,1476,17), (106,10,1500,17), (104,-80,1476,17), (98,-142,1400,20))
    straps = np.minimum(straps, rope(q, (74,152,1386,20), (82,92,1470,17), (84,10,1496,17), (82,-80,1470,17), (76,-142,1396,20)))
    if detail:
        # Shoulder webbing flattens under load. It bends across the collarbone.
        across = x-95+.065*np.abs(p[:, 1])
        crease = p[:, 1]-89+.55*across*np.sign(p[:, 0])
        straps -= np.clip((z-1400)/45, 0, 1)*(
            4*bump(across, 0, 8)+3*bump(np.abs(across), 23, 6)+4*bump(crease, -18, 22))
        # The broad belt pulls tight between its turned edges.
        side += 4*bump(z, 1170, 38)-2*bump(z, 1115, 12)-2*bump(z, 1231, 12)
    return join(join(panels, side, 6 if detail else 14), straps, 9 if detail else 16)


def canvas(p, n):
    # The magazine flaps shade the plate. The exposed shoulders take more wear.
    x, y, z = p.T
    shade = np.clip((y-110)/56, 0, 1)*bump(x, 0, 140)*bump(z, 1220, 72)
    wear = bump(z, 1480, 54)*np.maximum(n[:, 2], 0)
    return rgb(vest)*(1-.16*shade+.1*wear+.065*drift(p, 40, 1))[:, None]


torso = (-300,-190,910), (300,190,1560)
form("chest", jacket, torso, 9, 130, 530, cloth, 7,
     (lambda p: carrier(p, False) < -24, lambda p: (carrier(p) < -7) | (p[:, 2] < 928) | (np.abs(p[:, 0]) > 212)), fitted=True)
form("chest", carrier, ((-240,-200,1080), (240,200,1530)), 9, 110, 370, canvas, 6,
     (lambda p: jacket(p, False) < -4, lambda p: jacket(p) < -4), surface="vest", relief=.5, fitted=True)

# Front load: three magazine pouches, webbing rows, an admin pouch and a radio.
for x in (-88, 0, 88):
    pouch((x, 200, 1168), (78, 150, 52), web, inset=11)
part("chest", surface="pouch")
for x in (-88, 0, 88):
    first = len(verts)
    chamfer([(-37,-19), (-27,-30), (0,-32), (27,-30), (37,-19), (41,32), (0,36), (-41,32)], 175, 234, flap, 6,
            (X, Z, Y), (x, 0, 1213), .15, False, True)
    # The tab follows the slope from the padded flap to the front of the pouch.
    tab = (X, V((0,.12,.993)), V((0,.993,-.12)))
    tile((x, 233, 1178), (20, 72, 6), strap, 2, tab, .1)
    tile((x, 234, 1148), (24, 14, 6), rubber, 2, tab, .3)
    drape(first, V((x, 200, 1168)), (78, 150, 52))
    # Two magazines stand proud of each pocket.
    for dx in (-16, 16):
        tile((x+dx, 196, 1256), (26, 30, 34), rubber, 3, (X, Y, Z), .35)
for z in (1300, 1332, 1364):
    w = 232 - max(0, z-1325)*1.4
    tile((0, 184, z), (w, 17, 7), web, 2, (X, Z, Y), .1)
    for i in range(-2, 3):
        mark((i*w*.21, 188, z), 5, 13, strap, -X)
pouch((-34, 200, 1338), (112, 74, 26), vest, flap, inset=9, pull=False)
tile((62, 191, 1356), (64, 30, 6), red, 2, (X, Z, Y), 0)
mark((62, 194.6, 1356), 50, 7, snow, -X)
for s in sides:
    # Both elastic bands follow the curve of the side plate.
    first = len(verts)
    chamfer([(-75,-46), (-60,-61), (0,-66), (60,-61), (75,-46), (73,61), (0,66), (-73,61)], 174, 210, vest, 9,
            (Y, Z, X*s), (0, 0, 1172), .14, False, True)
    for z in (1150, 1194):
        webbing((s*210, 0, z), (134, 17, 5), web, 2, (Y, Z, X*s), .1, soft=False)
    for i in range(first, len(verts)):
        v, n = verts[i], normals[i]
        t = v.y/.075
        v.x -= s*.009*t*t
        v.z -= .0007*(1-t*t)
        normals[i] = (n + Y*((.24*s*n.x-.019*n.z)*t)).normalized()
    # Quick release on the shoulder.
    tile((s*92, 172, 1398), (62, 30, 14), rubber, 4, (X, Z, Y), .35)
    tile((s*92, 180, 1398), (30, 12, 6), steel, 2, (X, Z, Y), .4)
# Radio on the left side of the chest. The handset lead crosses the strap.
tile((-150, 160, 1300), (52, 128, 46), rubber, 7, (V((.86,.5,0)), Z, V((-.5,.86,0))), .3)
cord([(-166,160,1360), (-166,158,1400), (-172,146,1452), (-186,120,1500)], 4, black)
cord([(-134,172,1360), (-116,196,1392), (-94,190,1424), (-86,160,1456)], 4, black)
tile((-92, 166, 1448), (22, 34, 16), rubber, 4, (X, Z, Y), .3)
# Tourniquet on the right strap.
tile((104, 106, 1482), (30, 74, 20), black, 5, (X, V((0,.8,-.6)), V((0,.6,.8))), .1)
tile((104, 109, 1488), (13, 60, 18), red, 3, (X, V((0,.8,-.6)), V((0,.6,.8))), 0)
part("chest", True, "web")

# --- Packs ------------------------------------------------------------------------------------
def pack(p):
    z = p[:, 2]
    form = slab(p, (0, -226, 1262), (136, 62, 170), 43)
    form = join(form, slab(p, (0, -292, 1200), (104, 28, 92), 25), 17)
    form = join(form, slab(p, (0, -236, 1412), (142, 70, 34), 31), 14)
    return form - 8*fold(z-1330+26*np.sin(p[:, 0]/60)+14*drift(p, 60, 9), 21)


form("chest", pack, ((-170,-350,1070), (170,-150,1460)), 10, 60, 240, vest, 6, lambda p: p[:, 1] > -172, "patrol", "pack", .7)
for s in sides:
    ribbon([((s*78, -252, 1448), (0, -.4, 1)), ((s*78, -306, 1420), (0, -1, .3)), ((s*78, -300, 1350), (0, -1, 0)),
            ((s*78, -326, 1280), (0, -1, .2)), ((s*78, -326, 1120), (0, -1, 0))], 24, strap, 4)
    tile((s*78, -312, 1352), (38, 30, 10), rubber, 3, (-X, Z, -Y), .35)
    first = len(verts)
    chamfer([(-44,-51), (-30,-65), (0,-67), (30,-65), (44,-51), (45,65), (0,69), (-45,65)], 119, 145, web, 10,
            (Y, Z, X*s), (0, -232, 1190), .1, False, True)
    drape(first, V((132*s, -232, 1190)), (90, 130, 26), out=X*s)
tile((0, -319, 1236), (112, 34, 8), rubber, 3, (-X, Z, -Y), .1)
mark((0, -323.6, 1236), 86, 9, red)
cord([(-44,-214,1446), (-40,-206,1474), (40,-206,1474), (44,-214,1446)], 8, strap)
part("chest", True, "bag", "patrol")

# --- Arms -------------------------------------------------------------------------------------
# A jacket sleeve is about 140 mm thick. The shoulders are 565 mm wide, or 2.7 helmets.
arms = [((190,10,1404), (272,232,1194), (130,371,1344)), ((-190,10,1404), (-180,332,1220), (49,554,1365))]


def sleeve(points, seed):
    a, b, c = [np.array(q, float) for q in points]
    upper, lower = np.linalg.norm(b-a), np.linalg.norm(c-b)
    inner = (a+c)/2 - b
    inner /= np.linalg.norm(inner)
    turnaway = np.cross((c-a)/np.linalg.norm(c-a), inner)
    forearm = (c-b)/lower
    stops = np.array([-40, 0, 70, 160, 250, upper, upper+60, upper+130, upper+lower-46, upper+lower-20, upper+lower])
    sizes = np.array([60, 70, 71, 67, 64, 65, 64, 60, 53, 50, 45])

    def field(p, detail=True):
        found = []
        for q, r, start in ((a, b, 0), (b, c, upper)):
            d = r - q
            size = np.linalg.norm(d)
            d = d/size
            t = np.clip(np.sum((p-q)*d, axis=1), 0, size)
            off = p - q - t[:, None]*d
            found.append((np.linalg.norm(off, axis=1), start+t, off))
        first = found[0][0] < found[1][0]
        t = np.where(first, found[0][1], found[1][1])
        off = np.where(first[:, None], found[0][2], found[1][2])
        r = np.interp(t, stops, sizes)
        # Loose cloth hangs below the arm.
        under = np.clip(-off[:, 2]/np.maximum(np.linalg.norm(off, axis=1), 1), 0, 1)
        r = r + 11*under*(bump(t, upper*.62, 70) + .8*bump(t, upper + lower*.45, 60))
        form = join(found[0][0] - r, found[1][0] - r, 40)
        phi = np.arctan2(np.sum(off*turnaway, axis=1), np.sum(off*inner, axis=1))
        inside, side = np.cos(phi), np.sin(phi)
        lean = 10*np.sin(2*phi+seed)+14*drift(p, 55, seed)
        # The outer elbow stretches smooth. Folds on the two sides of the bend meet inside.
        folds = 8*fold(t-63+24*inside+lean, 13)*(.6+.4*side)
        folds += 10*fold(t-upper*.68+37*side+lean, 16)*(.65-.35*side)
        folds += 15*fold(t-upper+66-34*side+lean, 13)*(.6+.4*inside)
        folds += 14*fold(t-upper-65+36*side+lean, 15)*(.6+.4*inside)
        if detail:
            folds *= 1-.53*bump(t, upper-76, 67)*(.6-.4*inside)
        wrist = t-upper-lower
        folds += 9*fold(wrist+135-34*inside-lean, 16)*(.55+.45*side)
        folds += 10*fold(wrist+82+21*side+lean, 12)*(.6-.4*inside)
        if detail:
            folds *= 1-.51*bump(wrist, -124, 75)*(.7+.3*side)
        form -= (folds+2.5*drift(p, 41, seed))*(1-.92*bump(t, 133, 48))*(1-.8*bump(wrist, -48, 19))
        if detail:
            # A wrinkle runs from the shoulder to the upper edge of the armband.
            cap = np.clip((90-t)/40, 0, 1)
            form += cap*(1.6*under-8*fold(t-43-27*side-.55*lean, 15)-1.2)
            # A bent elbow puts the fabric on the outer arm in tension and
            # gathers it just inside the pad. Leave the armband and cuff fixed.
            free = np.clip(np.minimum((t-178)/42, (-wrist-62)/40), 0, 1)
            tuck = fold(np.abs(t-upper)-42+21*side+lean*.4, 14)
            form += free*(3*under-8*tuck*np.maximum(inside, 0)+1.5)
            # The seam draws the loose fabric into a chevron at the elbow.
            bend = t-upper+lean*.85+9*np.sin(phi*2+seed)
            corner = fold(bend+52*side+78, 14)*(.5+.5*side)
            corner += fold(bend-46*side-96+8*seed, 18)*(.65-.35*side)
            hinge = .75*fold(bend+28*side-18, 11)+fold(bend-26*side+16, 13)
            form += 4*free*bump(wrist, -158, 66)*(.5-.5*inside)
            form -= free*(7*corner*(.55+.45*inside)+4*hinge*np.maximum(inside, 0))
        # Round the cuff back onto the glove instead of clipping through the last row of faces.
        return -join(-form, -np.sum((p-c)*forearm, axis=1)-12, 10)
    return field


def support_cloth(p, n):
    # The pale part of the print runs over the front of the support sleeve.
    # Fade the correction around the elbow so its darker underside keeps its detail.
    pale = np.clip(.61+.7*n[:, 1]+.24*n[:, 2], 0, 1)
    bounce = np.clip(-n[:, 2]*1.3, 0, 1)
    return rgb(cloth)*(1-.34*pale+.18*bounce)[:, None]


sleeves = [sleeve(points, i*2.1) for i, points in enumerate(arms)]
bounds = [((80,-120,1090), (430,430,1550)), ((-330,-120,1110), (120,600,1550))]
for wide, count, detail in ((8, 92, False), (0, 682, True)):
    for field, (lo, hi), tone in zip(sleeves, bounds, ("e7e8e7", support_cloth)):
        sculpt(lambda p: field(p, detail) + wide, lo, hi, 13 if wide else 8, count, tone, relief=.5 if wide else 1.18, soft=13 if wide else 3.5)
    part("arms", detail, "fabric")
for points in arms:
    a, b, c = map(V, points)
    # The armband identifies the enemy. Keep it in the far mesh.
    turn(a, (b-a).normalized(), [(94,77), (128,75,snow), (138,75), (172,73)], red, 9, False)
part("arms")
for points in arms:
    a, b, c = map(V, points)
    turn(a, (b-a).normalized(), [(90,68), (94,80), (128,78,snow), (138,78), (172,76), (176,64)], red, 14, False)
part("arms", True, "band")
for field, points in zip(sleeves, arms):
    a, b, c = map(V, points)
    d, e = (b-a).normalized(), (c-b).normalized()
    band(field, c-e*58, e, 20, 4, strap, 12, False)
    # Elbow pad on the outside of the joint.
    out = (b - (a+c)/2).normalized()
    along = (e + d).normalized()
    across = along.cross(out).normalized()
    chamfer([(-34,-52), (34,-52), (44,0), (34,52), (-34,52), (-44,0)], 44, 82, rubber, 13, (across, along, out), b, .12, False, True)
part("arms", True)


def fist(p, detail=False):
    # The right hand holds the grip, with one finger on the trigger guard.
    if detail:
        # The palm stops behind the knuckles. Each finger turns back around the grip.
        form = join(ball(p, (120,381,1366), (30,35,49)), rope(p, (150,352,1330,36), (128,374,1350,36)), 24)
        for i in range(3):
            z, y = 1382 - 24*i, 405 - 4*i
            finger = rope(p, (129,y-7,z,13), (123,y+8,z,12.5), (111,y+13,z+2-2*i,12.2),
                          (87,y+14-i,z+3-3*i,11.7), (71,y+8,z+2-3*i,11.1), (64,y-3+i,z-2-2*i,10.5))
            form = join(form, finger, 3.5)
        index = rope(p, (130,402,1406,13), (132,425,1415,12.5), (129,443,1419,11.8),
                     (118,463,1408,11), (112,465,1402,10.5), (105,459,1399,10))
        form = join(form, index, 5)
        thumb = rope(p, (119,363,1388,17), (94,351,1401,15), (75,356,1407,14),
                     (60,379,1411,13), (58,397,1408,12), (65,411,1401,11))
        return join(form, thumb, 6)
    form = join(ball(p, (120,384,1366), (30,42,50)), rope(p, (150,352,1330,36), (128,374,1350,36)), 24)
    for i in range(3):
        z, y = 1382 - 24*i, 405 - 4*i
        form = join(form, rope(p, (128,y-6,z,13), (119,y+11,z-1,12.8), (92,y+13,z-3,12.5), (67,y+4,z-6,11.5)), 5)
    form = join(form, rope(p, (130,402,1406,13), (128,446,1412,12), (120,486,1410,10)), 6)
    return join(form, rope(p, (110,362,1396,15), (78,364,1406,14), (60,398,1408,11.5)), 9)


def support(p, detail=False):
    # The left hand cups the fore-end.
    form = join(ball(p, (78,602,1398), (41,58,28)), rope(p, (44,548,1362,37), (62,580,1382,32)), 26)
    if detail:
        # Keep each pad at the first bend. The index reaches forward along the stock.
        for i, (joint, tip) in enumerate((
            ((141,651,1443,12.5), (133,662,1459,11.4)),
            ((144,624,1449,12.7), (134,630,1471,11.3)),
            ((141,598,1444,12.4), (134,600,1461,11)),
            ((138,574,1436,11.7), (133,572,1444,10.3)),
        )):
            y = 650 - 25*i
            finger = rope(p, (88,y-3,1406-i,14), (115,y,1412-i,13), (128,y,1418,12.5),
                          (136,y,1429,12.2), joint, tip)
            form = join(form, finger, 3.5)
        thumb = rope(p, (50,586,1396,17), (40,605,1419,16), (41,616,1441,14),
                     (44,627,1458,13), (52,650,1464,11))
        return join(form, thumb, 8)
    for i, tip in enumerate((1460, 1465, 1459, 1448)):
        y = 648 - 25*i
        form = join(form, rope(p, (88,y,1403,13.5), (119,y+2,1411,13.5), (137,y+3,1430,12.5), (134,y+1,tip,11.5)), 5)
    return join(form, rope(p, (50,584,1396,16), (47,614,1424,14), (49,640,1462,12)), 10)


def grips(p, n):
    # Leather on the fingertips and palm. Knit on the back of the hand.
    t = np.clip(.12+.4*np.abs(n[:, 0])+.24*n[:, 2]+.16*drift(p, 16, 2), 0, .7)[:, None]
    return rgb(glove)*(1-t) + rgb("5d584e")*t


hands = [(fist, (40,290,1280), (200,510,1450)), (support, (0,490,1310), (170,680,1490))]
for hand, lo, hi in hands:
    sculpt(lambda p: hand(p) + 5, lo, hi, 8, 40, glove, relief=.4, soft=8)
part("arms")
for hand, lo, hi in hands:
    sculpt(lambda p: hand(p, True), lo, hi, 4, 406, grips, soft=2.5, relief=.7)
# Moulded knuckle guards.
for i in range(3):
    tile((138, 404-4*i, 1383-24*i), (20, 26, 8), strap, 4, (Z, Y, X), .2, soft=True)
for i in range(4):
    tile((145, 650-25*i, 1426), (18, 28, 8), strap, 4, (Y, Z, X), .2, soft=True)
part("arms", True, "glove")

# --- Carbine ----------------------------------------------------------------------------------
steelwork = (Y, Z, X)


def side_plate(path, half, color, inset=5, wear=.4, x=92):
    chamfer(path, x-half, x+half, color, inset, steelwork, wear=wear)


side_plate([(296,1424), (296,1500), (560,1500), (560,1436), (478,1424)], 27, strap, 6)
side_plate([(560,1424), (560,1498), (768,1498), (768,1430)], 32, rubber, 10)
side_plate([(112,1376), (112,1490), (140,1496), (300,1474), (300,1444), (196,1436), (146,1370)], 21, rubber, 7)
side_plate([(480,1430), (548,1430), (560,1338), (578,1252), (512,1240), (494,1330)], 16, vest, 5)
side_plate([(366,1426), (412,1426), (392,1300), (346,1308)], 18, rubber, 6)
turn((92,764,1460), Y, [(0,15), (150,15), (150,13), (232,13), (234,2)], rubber, 7, False)
part("arms", surface="steel")
turn((92,976,1460), Y, [(0,14), (0,21), (26,21), (26,17), (34,17), (34,21), (56,21), (58,10), (40,2)], black, 10, False)
part("arms", True, "steel", "patrol")
turn((92,960,1460), Y, [(0,16), (0,25,strap), (74,25), (80,12,black), (50,2)], black, 10, False)
part("arms", True, "steel", "heavy")
# Receiver details: rail teeth, ejection port, charging handle, selector and trigger guard.
tile((92, 431, 1505), (34, 262, 14), black, 3, (X, Y, Z), .35)
for i in range(7):
    tile((92, 308+i*40, 1514), (36, 19, 8), rubber, 2, (X, Y, Z), .45)
tile((120, 446, 1476), (92, 26, 4), steel, 2, (Y, Z, X), .4)
mark((122.6, 446, 1474), 64, 15, black, Y)
tile((66, 322, 1506), (40, 22, 14), rubber, 4, (Y, X, Z), .4)
tile((122, 392, 1448), (30, 10, 6), steel, 2, (Y, Z, X), .4)
for y, z in ((330,1440), (470,1440), (540,1486)):
    turn((119,y,z), X, [(0,5), (3,5)], edge, 6)
cord([(92,424,1424), (92,430,1394), (92,466,1390), (92,478,1424)], 4, rubber, 5)
tile((92, 100, 1432), (46, 122, 16), black, 5, (X, Z, -Y), .15)
for s in sides:
    # Vents and rail covers on the fore-end.
    for i in range(6):
        mark((92+s*32.6, 584+i*31, 1476), 17, 9, black, Y*s)
        mark((92+s*32.6, 584+i*31, 1452), 17, 9, black, Y*s)
tile((92, 664, 1502), (30, 200, 10), black, 3, (X, Y, Z), .35)
tile((92, 748, 1518), (20, 12, 26), rubber, 3, (X, Y, Z), .4)
part("arms", True, "steel")


def reflex(kit, color):
    """Compact sight for the short guns. The coating reflects the sky."""
    tile((92, 414, 1526), (38, 84, 26), rubber, 4, (X, Y, Z), .4)
    turn((92,372,1562), Y, [(0,24,black), (0,30), (86,30), (86,25,black), (78,25)], rubber, 12, False)
    turn((92,451,1562), Y, [(0,26), (1,1)], color, 12, False)
    tile((92, 414, 1594), (18, 24, 14), strap, 3, (X, Y, Z), .4)
    turn((122,420,1562), X, [(0,13), (12,13)], strap, 8)
    part("arms", True, "lens", kit)


reflex("patrol", blue)
reflex("heavy", blue)

# The scout rifle has a long scope, a folded bipod and a wrapped suppressor.
turn((92,900,1460), Y, [(0,22), (280,22), (281,2)], rubber, 7, False)
turn((92,300,1572), Y, [(0,24), (70,18), (150,18), (240,34), (249,2)], rubber, 8, False)
part("arms", surface="steel", kit="scout")
turn((92,900,1460), Y, [(0,13), (0,24), (4,28), (120,28), (120,30,"4a4b42"), (190,31), (190,28,strap), (278,28), (284,24), (284,12,black), (260,2)], strap, 12, False)
turn((92,300,1572), Y, [(0,28,black), (0,34), (44,34), (62,21), (148,21), (178,38), (262,41), (262,35,black), (250,35)], rubber, 14, False)
turn((92,550,1572), Y, [(0,35), (1,1)], blue, 14, False)
part("arms", True, "lens", "scout")
for y in (374, 440):
    tile((92, y, 1534), (46, 17, 44), steel, 5, (X, Y, Z), .4)
    turn((92,y-11,1572), Y, [(0,21), (0,26), (22,26), (22,21)], steel, 10, False)
turn((92,407,1590), Z, [(0,15), (20,15), (20,13)], strap, 8)
turn((110,407,1572), X, [(0,14), (18,14)], strap, 8)
for s in sides:
    cord([(92+s*20,760,1428), (92+s*26,600,1408)], 7, steel, 6)
    tile((92+s*20, 768, 1428), (20, 20, 22), rubber, 4, (X, Z, Y), .3)
for i, y in enumerate((610, 690, 934, 1010, 1128)):
    # Strips of burlap break up the outline.
    r = 44 if y < 800 else 33
    c = (92, y, 1462 if y < 800 else 1460)
    ring = [(V(c) + (X*cos(t) + Z*sin(t))*r + Y*(12*cos(t+i)), X*cos(t) + Z*sin(t)) for t in [j*tau/8 for j in range(9)]]
    ribbon(ring, 20, web if i % 2 else "4d4f45")
part("arms", True, kit="scout")

# --- Heads --------------------------------------------------------------------------------------
eye_line = 1657


def skull(p, detail=False):
    q = np.stack([np.abs(p[:, 0]), p[:, 1], p[:, 2]], 1)
    form = join(ball(p, (0,40,1682), (77,99,94)), ball(p, (0,69,1614), (63,71,64)), 34)
    if detail:
        form = join(form, ball(p, (0,119,1569), (30,22.5,20)), 25)
        form = join(form, ball(q, (44,101,1635), (23,28,18)), 17)
    else:
        form = join(form, ball(p, (0,119,1568), (33,23,20)), 25)
        form = join(form, ball(q, (46,101,1633), (22,29,16)), 18)
    form = join(form, rope(q, (0,124,1673,15), (26,123,1676,15), (54,101,1671,11)), 16)
    form = cut(form, ball(q, (33,143,1656), (23,18,13)), 13)
    if detail:
        # The bridge narrows between the eyes and widens at the tip above the wings.
        form = join(form, rope(p, (0,136,1668,7.5), (0,146,1646,7.3), (0,152,1631,9.3)), 9)
        return join(form, ball(q, (10,145,1627), (6.6,9,6)), 5)
    form = join(form, rope(p, (0,136,1668,8.5), (0,147,1645,9), (0,152,1630,10.5)), 12)
    form = join(form, ball(q, (11,145,1627), (8,10,7)), 7)
    return form


def features(p):
    # Lips, the fold beside the mouth and the lids around each eye.
    q = np.stack([np.abs(p[:, 0]), p[:, 1], p[:, 2]], 1)
    form = skull(p, True)
    # Support the lips across the jaw and turn the corners back into the cheeks.
    form -= 2.3*bump(p[:, 2], 1595, 14)*bump(q[:, 0], 0, 26)
    lip = p.astype(float)
    lip[:, 1] += 4*np.minimum(q[:, 0]/24, 1)**2
    lip[:, 2] -= mouth_line(p[:, 0])
    form = join(form, ball(lip, (0,134,4), (24,10.6,5.6)), 6)
    form = join(form, ball(lip, (0,134,-4.4), (20,10,6.2)), 6)
    form += .8*bump(lip[:, 2], 0, 2.4)*bump(q[:, 0], 0, 20)
    form = cut(form, rope(q, (15,148,1624,2.2), (28,135,1601,2.2)), 6)
    form = join(form, rope(q, (20,122,1661,4.7), (32,127,1664,5.3), (48,115,1660,4.5)), 6)
    return join(form, rope(q, (22,121,1649,4.5), (34,124,1648.5,4.8), (47,114,1651,4.5)), 7)


def flesh(base):
    def color(p, n):
        x, z = np.abs(p[:, 0]), p[:, 2]
        tone = np.tile(rgb(base), (len(p), 1))

        def mix(amount, shade):
            tone[:] = tone*(1-amount[:, None]) + rgb(shade)*amount[:, None]
        # The cheek rises towards the ear. Let the colour follow it into the temple.
        cheek = z-.2*(x-42)
        mix(.39*bump(z, 1630, 14)*bump(x, 0, 12) + .36*bump(cheek, 1631, 17)*bump(x, 42, 21), "aa503d")
        mix(.5*bump(z, eye_line+2, 12)*bump(x, 33, 20), "5d3a2f")
        jaw = np.clip((1621+.32*x-z)/31, 0, 1)
        mix(.43*jaw*jaw*(3-2*jaw)*(1 - .8*bump(x, 0, 24)*bump(z, 1597, 8)), "504943")
        mix(.55*bump(x, 0, 21)*bump(z, 1597, 7), "a74f44")
        mix(.43*bump(x, 0, 23)*bump(z, mouth_line(p[:, 0]), 2.4), "60382e")
        # Soften the sharp ridge of the nose and the transition below the cheekbone.
        bridge = bump(z, 1652, 20)*(bump(x, 13, 8)-bump(x, 0, 7))
        crest = bump(cheek, 1635, 9)*bump(x, 37, 17)
        hollow = bump(cheek, 1616, 12)*bump(x, 39, 17)
        hollow += np.clip((1580-z)/26, 0, 1)*np.maximum(-n[:, 2], 0)
        return tone*(1+.055*bridge+.05*crest-.065*hollow)[:, None]
    return color


def eyes(iris, scout=False):
    def on(x, z, lift):
        """A point just in front of the face."""
        y = 60 + girth(features, (x, 60, z), np.array([[0., 1, 0]]))[0]
        return V((x, y + lift, z))

    def ring(points, inner, colors, inside):
        for i in range(8):
            j = (i+1) % 8
            quad, tint = [points[i], points[j], inner[j], inner[i]], [colors[i], colors[j], inside[j], inside[i]]
            flat = (quad[1]-quad[0]).cross(quad[2]-quad[1]).y > 0
            face(quad if flat else quad[::-1], iris, [(Y*3 + X*q.x*.02).normalized() for q in (quad if flat else quad[::-1])],
                 tint if flat else tint[::-1])

    # The scout squints and focuses just below eye level.
    aperture = .85 if scout else 1
    offset = .35 if scout else 0
    level = eye_line - offset
    for s in sides:
        # The lids cover the top and bottom of the iris.
        opening = ((13.7,.8), (8,3.25), (0,3.9), (-8,3.05), (-13.7,-1.1), (-8,-3.35), (0,-4.1), (8,-3.2))
        rim = [on(s*(33+a), level+aperture*b, 1.6) for a, b in opening]
        c = V(((33-offset)*s, sum(q.y for q in rim)/8 + 2.5, level))
        arc = ((6,0), (4.5,2.7), (0,3.5*aperture), (-4.5,2.6), (-6,0), (-4.4,-2.9), (0,-3.7*aperture), (4.4,-2.9))
        disc = [c + V((s*x, 0, z)) for x, z in arc]
        core = [c + V((s*2.5*cos(i*tau/8), .2, 2.5*sin(i*tau/8))) for i in range(8)]
        # The upper lid shades the iris. The white of the eye darkens at both lids.
        ring(rim, [q + V((0,-.2,0)) for q in disc],
             ["896f63", "74645b", "6c584d", "745f54", "996f60", "a18a7b", "a78e7e", "a18a7b"],
             ["c6baae", "aa998b", "907f71", "aa998b", "c6baae", "b8a99a", "9e8979", "b8a99a"])
        rim_shade = [.36, .43, .5, .43, .36, .29, .22, .29]
        ring(disc, core, [blend(iris, black, t) for t in rim_shade], [iris]*8)
        pupil = core if s < 0 else core[::-1]
        face(pupil if (pupil[1]-pupil[0]).cross(pupil[2]-pupil[1]).y > 0 else pupil[::-1], black, [Y]*8)
        # Lash line and brow.
        lash = [(on(s*(33+a), level+aperture*b, 2.9), Y) for a, b in ((-14,-.9), (-8,3.35), (0,4.3), (8,3.6), (14,.95))]
        brow = [(on(s*x, z, 1.8), (s*x*.012, 1, .1)) for x, z in ((12,1669), (27,1672), (42,1674), (54,1669))]
        ribbon(lash[::s], (1.2, 2, 2.3, 2, .8)[::s], "281e19")
        ribbon(brow[::s], (5, 7, 5, 1.5)[::s], "392921")


def hood(opening):
    def field(p):
        z = p[:, 2]
        a = np.arctan2(p[:, 1]-20, p[:, 0])
        neck = tube(p, [(1420,74,74,6), (1480,64,66,10), (1540,64,68,22), (1600,68,78,36)])
        neck = neck - 6*bump(z, 1520, 40)*(pleat((z + 9*np.sin(a*2+1) + 5*np.sin(a*5))/25) - .4)
        form = join(skull(p) - 6, neck, 26)
        return cut(form, opening(p), 5)
    return field


def frame(p):
    # Open from the brow to the chin.
    return ball(p, (0,150,1626), (56,88,67))


def slit(p):
    return ball(p, (0,160,1659), (62,74,21))


helmet_rim = [(-110,1622), (-60,1630), (-22,1652), (4,1698), (50,1703), (110,1697), (190,1702)]


def helmet(p, grow=0, detail=False):
    # Flatten the crown and sweep it back above the short, stiff brow.
    rise = np.clip((p[:, 2]-1682)/(120+grow), 0, 1)
    q = p.astype(float)
    q[:, 1] += 8*rise*rise
    q[:, 2] -= 25*rise*(1-rise)
    form = ball(q, (0,36,1682), (111+grow, 133+grow, 120+grow))
    form = join(form, ball(p, (0,114,1719), (82+grow,60+grow,29)), 14)
    ys, zs = np.array(helmet_rim, float).T
    height = p[:, 2] - np.interp(p[:, 1], ys, zs)
    if detail:
        # Roll the bottom edge under the shell and recess the join above the trim.
        form -= 1.9*bump(height, 4, 4.3) - 1.1*bump(height, 12, 3.6)
        return -join(-form, height, 6)
    return np.maximum(form, -height)


def shell(base, trim):
    def color(p, n):
        ys, zs = np.array(helmet_rim, float).T
        t = np.clip((8+np.interp(p[:, 1], ys, zs)-p[:, 2])/5, 0, 1)[:, None]
        tone = rgb(base)*(1+.05*drift(p, 32, 2))[:, None]
        return tone*(1-t) + rgb(trim)*t
    return color


crown = ((-140,-120,1600), (140,190,1820))
face_box = ((-96,-90,1410), (96,190,1800))
for role, skin in (("patrol", "c18a63"), ("scout", "966047")):
    # The far face is one smooth form with the skin showing through the opening.
    opening = frame if role == "patrol" else slit
    sculpt(lambda p: skull(p) + 5, (-96,-80,1540), (96,190,1790), 12, 56,
           lambda p, n: np.where(((p[:, 1] > 66) & (p[:, 2] < 1700) & ((p[:, 2] > 1630) | (role == "patrol")))[:, None], rgb(skin), rgb(knit)), relief=0, soft=8, mirror=True,
           hide=lambda p: (p[:, 2] > 1730) | (p[:, 1] < -30))
    # The long triangles of the far face must stay behind the hollow of the cheek.
    for point in verts:
        if point.y > .08:
            point.y -= .003
    part("head", kit=role)
    if role == "patrol":
        sculpt(hood(opening), *face_box, 6, 430, knit, relief=.7, soft=3, mirror=True,
               hide=lambda p: (p[:, 2] > 1716) | (p[:, 2] < 1450) | (opening(p) < -1.5))
        part("head", True, "knit", role)
    sculpt(features, (-78,60,1550), (78,180,1716), 4, 786 if role == "patrol" else 486, flesh(skin), relief=.5, soft=2, mirror=True,
           hide=lambda p: (opening(p) > 4) | (p[:, 1] < 70) if role == "patrol" else (p[:, 2] < 1600) | (p[:, 1] < 52))
    part("head", True, "skin", role)
    eyes("584f3a" if role == "patrol" else "483423", role == "scout")
    part("head", True, kit=role)

for role in ("patrol", "heavy"):
    fabric = role == "patrol"
    grow = 0 if fabric else 6
    base = cloth if fabric else armour
    def cover(p, detail=False):
        crease = 2.5*fold(p[:, 2]+.7*np.abs(p[:, 0])+12*drift(p, 40)-1780, 14)
        return helmet(p, grow, detail) - fabric*crease
    surface = "fabric" if fabric else "shell"
    tone = shell(base, "3b3f42" if fabric else black)
    sculpt(lambda p: cover(p) + 6, *crown, 7*1.4, 64, tone, relief=.5, soft=13)
    part("head", surface=surface, kit=role)
    sculpt(lambda p: cover(p, True), *crown, 5.5, 312, tone, relief=.5, soft=3.3, mirror=True)
    part("head", True, surface, role)
    # Night vision mount, side rails, retention band, rear battery and patch.
    mount = (X, V((0,-.46,.888)), V((0,.888,.46)))
    tile((0, 169+grow, 1736), (52, 50, 22), rubber, 5, mount, .4)
    tile((0, 180.5+grow, 1742), (32, 30, 8), steel, 3, mount, .4)
    mark((0, 184.5+grow, 1744.1), 14, 24, black, -X, mount[1])
    tile((0, -90-grow, 1690), (70, 40, 26), rubber, 7, (-X, Z, -Y), .3)
    tile((0, -84-grow, 1738), (64, 26, 11), red, 2, (-X, V((0,.4,.916)), V((0,-.916,.4))), 0)
    for s in sides:
        # The ends of the rail turn in with the shell.
        chamfer([(88,-3), (106,-3), (114,41), (103,95), (88,95)], 1712, 1732, rubber, 4,
                (X*s, Y, Z), (s*grow, 0, 0), .4)
        for x, y, lean in ((110.5,14,.18), (114.5,42,0), (108,78,-.2)):
            along = V((s*lean,1,0)).normalized()
            tile((s*(x+grow), y, 1722), (16, 10, 5), steel, 2, (along, Z, V((s,-lean,0)).normalized()), .4)
        # Ear cup, headband arm and chin strap.
        chamfer([(-22,-38), (16,-40), (32,-22), (34,18), (18,38), (-18,38), (-32,16), (-32,-18)], 76, 112, vest, 9,
                (Y, Z, X*s), (0, 22, 1650), .25, False, True)
        chamfer([(-13,-22), (11,-24), (20,-8), (18,18), (-11,20), (-20,2)], 108, 119, strap, 4,
                (Y, Z, X*s), (0, 22, 1650), .3, False)
        cord([(s*104,22,1688), (s*114,24,1706), (s*112,30,1722)], 5, steel)
        jaw = [((s*88,52,1700), (s,.2,0)), ((s*79,70,1640), (s,.4,0)), ((s*66,92,1590), (s,.6,-.2)), ((s*36,126,1556), (s*.4,1,-.6)), ((0,140,1549), (0,1,-.8))]
        if fabric:
            ribbon(jaw, 13, strap, 5)
            ribbon([((s*84,-10,1660), (s,-.2,0)), ((s*80,20,1610), (s,0,0)), ((s*66,86,1592), (s,.4,-.2))], 11, strap, 7)
            tile((s*67, 95, 1590), (20, 20, 9), rubber, 3, (V((-.6*s,.8,0)), Z, V((.8*s,.6,0))), .3)
    if fabric:
        tile((0, 137, 1552), (38, 20, 12), strap, 5, (X, V((0,-.5,.87)), V((0,.87,.5))), .1, soft=True)
        cord([(-104,40,1628), (-90,96,1600), (-52,140,1594), (-26,152,1598)], 3, black)
        tile((-22, 154, 1598), (20, 11, 11), black, 4, (X, Z, Y), 0, soft=True)
    part("head", True, kit=role)


# Wrapped lenses follow the curve of the face. The game paints the sky on them.
def goggles(role, height, depth, curve, width):
    def rim(p):
        shift = p[:, 1] - depth + curve*p[:, 0]**2
        q = np.stack([p[:, 0], shift, p[:, 2] - height - np.abs(p[:, 0])*.085], 1)
        nose = ball(np.stack([p[:, 0], p[:, 1], p[:, 2]], 1), (0, depth, height-37), (20, 60, 26))
        return cut(slab(q, (0, -14, 0), (width+11, 18, 38), 15), nose, 6)
    n = 12
    def at(i, v):
        x = -width + 2*width*i/n
        low = -26 + 22*max(0, 1 - (x/26)**2)**1.6
        z = height + abs(x)*.085 + (27 if v else low)*(1-.25*(x/width)**6)
        normal = V((2*curve*x, 1, .18 if v else -.15)).normalized()
        return V((x, depth - curve*x*x + 6.5, z)), normal
    for i in range(n):
        (a, na), (b, nb), (c, nc), (d, nd) = at(i, 0), at(i+1, 0), at(i+1, 1), at(i, 1)
        face([b, a, d, c], amber, [nb, na, nd, nc])
    part("head", kit=role, surface="lens")
    sculpt(rim, (-width-24, depth-curve*(width+12)**2-44, height-46), (width+24, depth+12, height+56), 6, 160, black, relief=.3, soft=3, mirror=True,
           hide=lambda p: p[:, 1] < depth - curve*p[:, 0]**2 - 28)
    part("head", True, kit=role)


goggles("heavy", 1653, 158, .0078, 70)


def respirator(p):
    q = np.stack([np.abs(p[:, 0]), p[:, 1], p[:, 2]], 1)
    form = join(ball(p, (0,112,1592), (58,58,48)), ball(p, (0,150,1602), (30,28,32)), 18)
    form = join(form, rope(q, (28,140,1588,24), (52,142,1572,26)), 10)
    return cut(form, ball(p, (0,150,1652), (90,60,18)), 8)


sculpt(lambda p: join(skull(p) - 3, respirator(p) + 5, 10), (-96,-80,1530), (96,196,1790), 12, 72, "2c3132", relief=.3, soft=8, mirror=True,
       hide=lambda p: p[:, 2] > 1730)
part("head", kit="heavy")
sculpt(respirator, (-96,30,1530), (96,196,1660), 6, 180, "2c3132", relief=.45, soft=4, mirror=True, hide=lambda p: p[:, 1] < 60)
sculpt(hood(lambda p: np.full(len(p), 1e3)), *face_box, 7, 130, knit, relief=.6, soft=4, mirror=True,
       hide=lambda p: (p[:, 2] > 1700) | (p[:, 2] < 1450) | (respirator(p) < -2) | (p[:, 1] > 130))
for s in sides:
    d = V((s*.62, .74, -.26)).normalized()
    turn(V((s*50,140,1574)) + d*8, d, [(0,28,strap), (14,33,strap), (34,33,steel), (38,29), (38,24,black), (34,5)], strap, 12, False)
    ribbon([((s*52,112,1622), (s*.6,.8,0)), ((s*78,70,1640), (s,.4,0)), ((s*86,10,1660), (s,0,0))], 14, strap, 6)
turn((0,176,1604), Y, [(0,20), (7,19,steel), (7,14,black), (4,2)], strap, 12, False)
for z in (1597, 1604, 1611):
    mark((0, 183, z), 24, 3, steel, -X)
part("head", True, kit="heavy")

# --- Scout: hood, scarf, cape and bedroll ---------------------------------------------------------
goggles("scout", 1726, 158, .0085, 62)


def cowl(p):
    z = p[:, 2]
    a = np.arctan2(p[:, 1]-20, p[:, 0])
    # A deep hood rises to a soft point at the back and falls onto the shoulders.
    form = join(ball(p, (0,22,1690), (104,126,122)), rope(p, (0,-30,1740,62), (0,-86,1756,34)), 50)
    form = join(form, tube(p, [(1452,184,138,-6), (1484,146,128,-2), (1520,122,120,4), (1570,104,116,10), (1640,100,112,14)]), 44)
    # Cloth bunches over the shoulders. The back of the hood drapes down from the crown.
    pull = 39*np.cos(a)+17*drift(p, 55, 7)
    form -= 13*fold(z-1526+pull, 16)+11*fold(z-1587-pull, 14)*(.6-.4*np.sin(a))
    form -= 9*fold(z-1670+pull, 18)*(.6-.4*np.sin(a))
    form -= 7*fold(p[:, 0]+22*np.sin(z/52)+16, 23)*bump(z, 1685, 105)*np.maximum(-np.sin(a), 0)
    mouth = ball(p, (0,176,1640), (80,150,88))
    return cut(form, mouth, 14)


def scarf(p):
    # One continuous wrap sits under the nose, follows the jaw and tucks into the hood.
    x, z = p[:, 0], p[:, 2]
    form = tube(p, [(1462,92,80,6), (1510,90,86,15), (1538,82,90,22), (1553,76,95,34),
                    (1570,72,99,47), (1595,77,102,54), (1615,80,97,55), (1640,82,88,51)], 2.3)
    wrap = .29*x+6*np.sin(x/22)
    form -= 5*fold(z-1567+wrap, 11)+5*fold(z-1593-.65*wrap, 9)
    edge = 1615+16*np.minimum(np.abs(x)/60, 1)**1.5+.025*x + 5*bump(x, 0, 18)
    return -join(-form, edge-z, 9)


form("head", cowl, ((-190,-150,1450), (190,190,1830)), 9, 84, 376, cloth, 9, lambda p: ball(p, (0,176,1640), (80,150,88)) < -18, "scout")
sculpt(scarf, (-130,-100,1470), (130,190,1660), 7, 320, "5c5b4b", relief=.8, soft=4, hide=lambda p: (p[:, 1] < 10) | (cowl(p) < -12))
part("head", True, "scarf", "scout")


def rags(p):
    # Everything below the cape. A slim pack shows as a hump.
    base = join(tube(p, [(920,184,142), (1000,186,150), (1200,190,154), (1350,192,156), (1430,170,136), (1500,122,110)], 2.3),
                slab(p, (0,-190,1290), (118,58,136), 56), 90)
    for s in sides:
        base = join(base, rope(p, (s*70,4,1450,58), (s*174,6,1404,62)), 40)
    return base


def cape(p):
    x, z = p[:, 0], p[:, 2]
    fold = 15*(pleat((x + 26*np.sin(z/120) + 20*drift(p, 80, 3))/92) - .5)*np.clip((1480-z)/220, .1, 1)
    form = rags(p) - 24 - fold - np.clip((1300-z)/300, 0, 1)*20
    hem = 936 + 40*np.abs(np.sin(x/37)) + 30*np.sin(x/83 + 1) + np.clip(p[:, 1]+70, 0, 400)*1.7
    return np.maximum(form, hem - z)


form("chest", cape, ((-300,-370,880), (300,150,1560)), 11, 110, 420, cloth, 9,
     (lambda p: jacket(p, False) < -30, lambda p: (jacket(p) < 0) | (cowl(p) < -30)), "scout")
# Rows of torn strips hang from the cape. Each strip has two sides.
for i in range(27):
    row, k = divmod(i, 9)
    x, z = (k-4)*43 + 20*(row % 2) + 8*sin(i*2.4), 1392 - row*146 + 14*sin(i*1.9) - .16*abs(k-4)**2.4
    y = -345.
    for _ in range(30):
        y += cape(np.array([[x, y, z]]))[0]*.8
    a = V((x, y-2, z))
    n = V(slope(cape, np.array([a]), 8)[0])
    lean = V((sin(i*2.4)*.22, 0, -1))
    down = (lean - n*n.dot(lean)).normalized()
    side = n.cross(down)
    long, wide = 104 + 24*sin(i*1.7), 27
    corners = [a - side*wide, a + down*long - side*wide*.5 + n*5, a + down*long*.86 + side*wide*.7 + n*5, a + side*wide]
    tone = ["e4e6e3", "d0d3cf", "bcc0bb"][i % 3]
    for loop, d in ((corners, n), (corners[::-1], -n)):
        loop = loop if (loop[1]-loop[0]).cross(loop[2]-loop[1]).dot(d) > 0 else loop[::-1]
        face(loop, tone, [d]*4, [tone if q in (corners[1], corners[2]) else blend(tone, black, .15) for q in loop])
part("chest", True, "fabric", "scout")

# --- Heavy: layered plates widen the outline --------------------------------------------------------
def pauldron(s):
    a, b = [np.array(q, float) for q in arms[0 if s > 0 else 1][:2]]
    d = (b-a)/np.linalg.norm(b-a)

    def field(p):
        t = np.sum((p-a)*d, axis=1)
        r = np.linalg.norm(p - a - np.clip(t, 14, 300)[:, None]*d, axis=1)
        # A round cap over two overlapping plates.
        lip = 6*np.clip((t-14)/36 % 1, 0, 1)*(t > 14)
        return -join(-(r - 91 - lip), 84 - t, 8)
    return field


def away(p):
    # Skip the inner side, which the body hides.
    x = np.abs(p[:, 0])
    return (190 - x) - .1*(p[:, 1] - 10) + .1*(p[:, 2] - 1404) > 76


form("arms", [pauldron(s) for s in sides], [((min(s*60, s*420), -160, 1250), (max(s*60, s*420), 260, 1580)) for s in sides],
     9, 40, 156, armour, 7, away, "heavy", "shell", .5, 4)
for s in sides:
    a, b = map(V, arms[0 if s > 0 else 1][:2])
    d = (b-a).normalized()
    out = V((s, 0, 0)) - d*d.dot(V((s, 0, 0)))
    out.normalize()
    for t, r in ((28,94), (66,95)):
        for turn_to in (-.7, .7):
            v = (out*cos(turn_to) + d.cross(out)*sin(turn_to)).normalized()
            turn(a + d*t + v*(r-2), v, [(0,8), (6,6), (6.2,1)], steel, 6, False)
part("arms", True, kit="heavy")


def gorget(p):
    ring = tube(p, [(1430,150,128,4), (1470,132,122,10), (1530,122,124,20), (1562,126,130,24)], 2.3)
    ring = np.maximum(ring, -tube(p, [(1476,104,102,16), (1580,108,112,26)], 2.3))
    return np.maximum(ring, p[:, 2] - 1556 + np.clip(p[:, 1]-10, 0, 200)*.34)


sculpt(gorget, (-170,-140,1424), (170,170,1580), 9, 200, armour, relief=.5, soft=4, mirror=True,
       hide=lambda p: (jacket(p) < -6) | (p[:, 2] < 1436))
part("chest", True, "shell", "heavy")
chamfer([(-118,-142), (118,-142), (134,-60), (134,60), (88,132), (-88,132), (-134,60), (-134,-60)], 178, 214, armour, 16,
        (X, Z, Y), (0, 0, 1282), .34, False)
# Square radio pack.
tile((0, -240, 1262), (270, 330, 130), "41463e", 19, (-X, Z, -Y), .3, soft=True)
tile((0, -250, 1440), (238, 66, 100), rubber, 14, (-X, Z, -Y), .25, soft=True)
part("chest", surface="plate", kit="heavy")


def leg_plate(rows, x, z0, z1, w, thick=22):
    """A curved plate that follows the front of the leg."""
    def field(p):
        limb = tube(p - np.array([x, 0, 0]), rows)
        z = (p[:, 2] - (z0+z1)/2)/((z1-z0)/2)
        # Narrow at the foot of the plate, with rounded corners.
        reach = w*(1 - .1*z*z + .1*z)
        outline = (np.abs((p[:, 0]-x)/reach)**4 + np.abs(z)**6)**.25 - 1
        ridge = 7*np.clip(1 - np.abs(p[:, 0]-x)/30, 0, 1)
        return -join(-(limb - thick - ridge), -outline*w, 10)
    return field


thigh_rows = [(560,88,96), (650,96,104), (740,103,112), (850,103,115)]
shin_rows = [(210,86,94), (260,90,100,-3), (330,86,98,-8), (420,80,92,-4)]
form("thigh", [leg_plate(thigh_rows, 108*s, 602, 812, 74) for s in sides], [((108*s-130, 0, 570), (108*s+130, 180, 846)) for s in sides],
     8, 20, 84, armour, 5, lambda p: p[:, 1] < 40, "heavy", "shell", .5, 4)
form("shin", [leg_plate(shin_rows, 108*s, 224, 414, 62) for s in sides], [((108*s-110, 0, 200), (108*s+110, 180, 430)) for s in sides],
     8, 20, 80, armour, 5, lambda p: p[:, 1] < 40, "heavy", "shell", .5, 4)
form("hip", leg_plate([(740,184,136), (860,187,146), (930,186,146)], 0, 752, 896, 74), ((-120,60,730), (120,220,910)),
     8, 20, 66, armour, 5, lambda p: p[:, 1] < 100, "heavy", "shell", .5, 4)
for s in sides:
    for j in range(3):
        # Shotgun shells across the chest plate.
        turn((s*(26+j*30), 222, 1218), Z, [(0,12), (15,12,red), (62,11,red), (64,2)], "a37c40", 7, False)
    tile((s*56, 228, 1236), (96, 20, 24), strap, 5, (X, Z, Y), .1)
    for x, z in ((104,1174), (112,1330), (70,1392)):
        turn((s*x, 212, z), Y, [(0,8), (6,6), (6.2,1)], edge, 6, False)
    tile((s*72, -309, 1250), (92, 230, 14), rubber, 5, (-X, Z, -Y), .3)
    for i in range(5):
        mark((s*72, -316.6, 1180+i*28), 66, 9, black)
    tile((s*100, -308, 1410), (24, 60, 12), steel, 4, (-X, Z, -Y), .4)
turn((104,-250,1470), Z, [(0,13), (30,11), (34,5), (190,4), (191,1)], black, 6, False)
part("chest", True, kit="heavy")
for s in sides:
    band(thigh(s), (108*s, 0, 760), Z, 24, 4, strap, 12, False)
part("thigh", True, kit="heavy")

# Each form only receives shade from the parts that the game draws with it.
glass = (amber, blue)
for kit in ("all", "patrol", "scout", "heavy"):
    keep = ("all", kit)
    solid = [obj for k, obj in far if k in keep]
    occlude([obj for k, obj in far if k == kit], solid, keep=glass)
    occlude([obj for k, obj in near if k == kit], solid + [obj for k, obj in near if k in keep], keep=glass)
bake([obj for _, obj in near+far], arms)
export("guard")
