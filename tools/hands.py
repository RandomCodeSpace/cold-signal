"""The gloved hands and sleeves that hold the first-person weapons.

A real hand from `hand.json` is bent into a grip. A cloth solver puts the glove and the sleeve on it, so that
the folds come from the pose. The detailed surface is then baked to a light mesh with one texture atlas.

Run blender -b -t 2 --factory-startup -P tools/hands.py.
"""
import json
from math import pi
from pathlib import Path
import sys

import bpy
import numpy as np
from mathutils import Vector as V
from mathutils.bvhtree import BVHTree

sys.path.insert(0, str(Path(__file__).parent))
from weapon_mesh import exposed, export

FINGERS = ('index', 'middle', 'ring', 'little')
LIMBS = ('palm', 'thumb', *FINGERS)
# The rest hand is a right hand with the fingers along +Y and the back along +Z. Joint centres in millimetres:
# knuckle, two joints and tip. The first joint of the thumb is near the wrist.
JOINTS = {name: np.array(points, float) for name, points in dict(
    thumb=[(-23, 28, -13), (-55, 63, -17), (-75, 91, -22), (-93, 112, -25)],
    index=[(-33, 99, 2), (-45, 142, 1), (-51, 167, -6), (-54, 190, -12)],
    middle=[(-10, 104, 3), (-14, 149, 1), (-17, 180, -7), (-18, 205, -13)],
    ring=[(10, 102, 1), (14, 146, -3), (13, 170, -12), (12, 194, -20)],
    little=[(30, 93, -5), (44, 129, -11), (48, 146, -16), (53, 166, -20)]).items()}
NAILS = dict(thumb=(-.62, -.33, .71), index=(.05, .1, 1), middle=(.1, .1, 1), ring=(.17, .1, 1), little=(.32, .1, .95))

# Grips. Fingers have spread, knuckle, middle joint and end joint in degrees. The thumb has across, down, twist and
# two joints. `at` is the wrist, `along` points to the knuckles and `back` out of the back of the hand.
GRIPS = dict(
    Support=dict(side=-1, t=478, thumb=(22, 32, -6, -14, -24), index=(22, 4, 8, 49), middle=(6, 13, 41, 32),
                 ring=(-8, 28, 22, 30), little=(-5, 24, 36, 16), cup=22, wrist=(-31, 13), reach=300,
                 at=(-85.7, -25.2, -36.8), along=(0.73, 0.674, -0.116), back=(-0.338, 0.208, -0.918)),
    Right=dict(side=1, t=416, thumb=(38, 55, -18, -12, -24), index=(8, 6, 22, 24), middle=(10, 17, 33, 56),
               ring=(4, 14, 30, 38), little=(-10, 7, 15, 30), cup=9, wrist=(-26, 30), reach=290,
               at=(4.8, -128.5, -75.5), along=(.314, .945, -.084), back=(.921, -.282, .267)),
    Left=dict(side=-1, t=416, thumb=(15, -22, 8, -4, -11), index=(17, 4, 34, 14), middle=(7, 9, 41, 22),
              ring=(-1, 5, 36, 18), little=(-16, 10, 38, 7), cup=-5, wrist=(-12, 30), reach=290,
              at=(-84.0, -78.7, -95.8), along=(0.453, 0.866, -0.212), back=(-0.882, 0.399, -0.251)))


# ---- Small tools for arrays of points
def unit(v):
    v = np.asarray(v, float)
    return v/np.maximum(1e-9, np.linalg.norm(v, axis=-1, keepdims=True))


def step(a, b, x):
    t = np.clip((x-a)/(b-a), 0, 1)
    return t*t*(3-2*t)


def bump(x, wide):
    return np.exp(-(x/wide)**2)


def mingle(a, b, t):
    return a+(b-a)*np.asarray(t)[:, None]


def tone(color):
    """A colour in linear light."""
    return ((np.array(list(bytes.fromhex(color)))/255+.055)/1.055)**2.4


def cells(P, seed):
    """Random numbers for the corners of a grid."""
    P = P.astype(np.int64)
    h = (P[..., 0]*374761393+P[..., 1]*668265263+P[..., 2]*2147483647+seed*1274126177) & 0xffffffff
    h = ((h ^ (h >> 13))*1274126177) & 0xffffffff
    return ((h ^ (h >> 16)) & 0xffff)/65535


def noise(P, size, seed=0):
    """Smooth noise from -1 to 1."""
    P = P/size+seed*7.31
    base = np.floor(P)
    t = P-base
    t = t*t*(3-2*t)
    total = 0
    for i, j, k in np.ndindex(2, 2, 2):
        corner = np.array((i, j, k))
        total = total+cells(base+corner, seed)*np.prod(np.where(corner, t, 1-t), 1)
    return total*2-1


def cloudy(P, size, seed=0):
    return noise(P, size, seed)*.6+noise(P, size*.47, seed+1)*.3+noise(P, size*.22, seed+2)*.15


def pebbles(P, size, seed=0):
    """The distance to the border of a cell, from 0 to about 1. It makes the grain of leather."""
    P = P/size
    base = np.floor(P)
    near, next_ = np.full(len(P), 9.), np.full(len(P), 9.)
    for shift in np.ndindex(3, 3, 3):
        cell = base+np.array(shift)-1
        spot = cell+np.stack([cells(cell, seed+i) for i in range(3)], 1)
        far = np.linalg.norm(P-spot, axis=1)
        next_ = np.minimum(next_, np.maximum(near, far))
        near = np.minimum(near, far)
    return next_-near


# ---- Meshes of quads
def edges(Q):
    pairs = np.sort(np.stack([Q, np.roll(Q, -1, 1)], -1).reshape(-1, 2), 1)
    keys, back = np.unique(pairs[:, 0]*(Q.max()+1)+pairs[:, 1], return_inverse=True)
    return np.stack(np.divmod(keys, Q.max()+1), 1), back.reshape(-1, 4)


def gather(index, values, n):
    return np.stack([np.bincount(index, column, n) for column in values.T], 1)


def refine(C, Q):
    """One Catmull-Clark step for points with any number of channels. The old points keep their numbers."""
    n = len(C)
    pairs, back = edges(Q)
    face, middle = C[Q].mean(1), C[pairs].mean(1)
    uses = np.bincount(back.ravel())
    around = gather(back.ravel(), np.repeat(face, 4, 0), len(pairs))
    edge = np.where((uses == 2)[:, None], (middle*2+around)/4, middle)
    count = np.maximum(1, np.bincount(Q.ravel(), minlength=n))[:, None]
    links = np.maximum(1, np.bincount(pairs.ravel(), minlength=n))[:, None]
    moved = (gather(Q.ravel(), np.repeat(face, 4, 0), n)/count
             + 2*gather(pairs.ravel(), np.repeat(middle, 2, 0), n)/links+(count-3)*C)/count
    rim = pairs[uses == 1]
    # Two borders can touch in one point, which then has four neighbours on them.
    beside = np.bincount(rim.ravel(), minlength=n)[:, None]
    moved = np.where(beside > 0, C*.75+gather(rim.ravel(), C[rim[:, ::-1].ravel()], n)*.25/np.maximum(1, beside), moved)
    back, centre = back+n, np.arange(len(Q))+n+len(pairs)
    return np.r_[moved, edge, face], np.concatenate([np.stack([Q[:, i], back[:, i], centre, back[:, i-1]], 1) for i in range(4)])


def normals(P, Q):
    n = np.cross(P[Q[:, 2]]-P[Q[:, 0]], P[Q[:, 3]]-P[Q[:, 1]])
    return unit(gather(Q.ravel(), np.repeat(n, 4, 0), len(P)))


def diffuse(values, Q, rounds):
    """Average each point with its neighbours."""
    a, b = edges(Q)[0].T
    flat, ends, others = values.reshape(len(values), -1), np.r_[a, b], np.r_[b, a]
    count = np.maximum(1, np.bincount(ends, minlength=len(values)))[:, None]
    for _ in range(rounds):
        flat = (flat+gather(ends, flat[others], len(flat))/count)/2
    return flat.reshape(values.shape)


# ---- The hand and its pose
def rest():
    """The points of the rest hand with their share in each limb, and the quads."""
    data = json.loads((Path(__file__).parent/'hand.json').read_text())
    P, Q = np.array(data['points']).reshape(-1, 3)/10, np.array(data['quads']).reshape(-1, 4)
    share = np.zeros((len(P), len(LIMBS)))
    for ring, limb in zip(Q, data['limbs']):
        share[ring, limb] = 1
    share[:, 0] *= share[:, 1:].sum(1) == 0
    return np.c_[P, share/share.sum(1, keepdims=True)], Q


def bend(P, pivot, axis, degrees):
    axis, o = unit(axis), P-pivot
    c, s = (f(np.asarray(degrees)*pi/180)[..., None] for f in (np.cos, np.sin))
    return pivot+o*c+np.cross(axis, o)*s+axis*(o@axis)[..., None]*(1-c)


def rig(P, share, Q):
    """How much each point follows each joint, from 0 to 1. The angle changes smoothly, so a joint keeps its volume."""
    follow, palm = {}, share[:, 0]
    beside = {f: bump((P-JOINTS[f][0])@unit(np.cross(JOINTS[f][1]-JOINTS[f][0], (0, 0, 1))), 10)+1e-9 for f in FINGERS}
    total = sum(beside.values())
    for i, f in enumerate(LIMBS[1:], 1):
        J, own = JOINTS[f], share[:, i]
        for k in range(3):
            d = unit(J[k+1]-J[k])
            if k:
                d = unit(d+unit(J[k]-J[k-1]))
            soft = ((22, 11, 10) if f == 'thumb' else (15, 9, 8))[k]
            w = step(-soft, soft, (P-J[k])@d)
            if k:
                w = w*step(0, .6, own)
            elif f == 'thumb':
                bone = J[1]-J[0]
                t = np.clip((P-J[0])@bone/(bone@bone), 0, 1)
                far = np.linalg.norm(P-J[0]-t[:, None]*bone, axis=1)
                w = np.maximum(own, palm*step(40, 15, far)*step(-14, 20, (P-J[0])@d))
            else:
                w = w*np.maximum(own, palm*beside[f]/total)
            follow[f, k] = diffuse(w, Q, 4 if k else 30)
    follow['wrist'] = step(14, -24, P[:, 1])
    follow['cup'] = step(2, 40, P[:, 0])*step(8, 60, P[:, 1])
    return follow


def hinge(f, k):
    return np.cross(unit(JOINTS[f][k+1]-JOINTS[f][k]), NAILS[f])


def articulate(P, follow, grip):
    """Bend from the tips to the wrist, so that each joint is still at its rest position."""
    for f in LIMBS[1:]:
        J, (*root, a, b) = JOINTS[f], grip[f]
        P = bend(P, J[2], hinge(f, 2), -follow[f, 2]*b)
        P = bend(P, J[1], hinge(f, 1), -follow[f, 1]*a)
        if f == 'thumb':
            across, down, twist = root
            P = bend(P, J[0], J[1]-J[0], follow[f, 0]*twist)
            P = bend(P, J[0], (0, 0, 1), -follow[f, 0]*across)
            P = bend(P, J[0], (-.75, .65, 0), follow[f, 0]*down)
        else:
            spread, knuckle = root
            P = bend(P, J[0], hinge(f, 0), -follow[f, 0]*knuckle)
            P = bend(P, J[0], (0, 0, 1), -follow[f, 0]*spread)
    P = bend(P, np.array((0, 30, -6.)), (0, 1, 0), follow['cup']*grip['cup'])
    for axis, angle in zip(((1, 0, 0), (0, 0, 1)), grip['wrist']):
        P = bend(P, np.array((0, -4, 2.)), axis, follow['wrist']*angle)
    return P


def place(P, grip):
    """Move a bent hand to the gun. A left hand is a mirrored right hand."""
    y = unit(grip['along'])
    z = unit(np.array(grip['back'])-y*(y@np.array(grip['back'])))
    return np.array(grip['at'])+P@np.stack([np.cross(y, z)*grip['side'], y, z])


def skeleton(grip):
    """The joints of a bent hand."""
    out = {}
    for f in LIMBS[1:]:
        follow = {(g, k): np.array([float(g == f and i > k) for i in range(4)]) for g in LIMBS[1:] for k in range(3)}
        follow.update(wrist=np.zeros(4), cup=np.full(4, step(2, 40, JOINTS[f][0, 0]) if f != 'thumb' else 0.))
        out[f] = place(articulate(JOINTS[f], follow, grip), grip)
    follow = {(g, k): np.zeros(2) for g in LIMBS[1:] for k in range(3)}
    follow.update(wrist=np.ones(2), cup=np.zeros(2))
    out['arm'] = place(articulate(np.array([(0, -44, 4), (0, -300, 4.)]), follow, grip), grip)
    return out


# ---- Plain shapes of the weapons. They stop the fingers, hide polygons and shade the hands.
class Prism:
    """A convex outline in two axes, extruded along the third."""
    def __init__(self, outline, axes, lo, hi):
        a = np.array(outline, float)
        b = np.roll(a, -1, 0)
        if (a[:, 0]*b[:, 1]-b[:, 0]*a[:, 1]).sum() < 0:
            a = a[::-1]
            b = np.roll(a, -1, 0)
        self.a, self.d, self.axes, self.lo, self.hi = a, b-a, axes, lo, hi
        self.n = unit(np.stack([self.d[:, 1], -self.d[:, 0]], 1))

    def push(self, P, out, gap):
        """Move points out of the shape, against the direction `out` in which the skin looks."""
        u, v, w = self.axes
        N = np.zeros((len(self.n)+2, 3))
        N[:-2, (u, v)] = self.n
        N[-2, w], N[-1, w] = -1, 1
        depth = P@N.T-np.r_[(self.a*self.n).sum(1), -self.lo, self.hi]
        side = (depth-14*(out@N.T)).argmax(1)
        lift = np.minimum(0, np.where(depth.max(1) < gap, depth[np.arange(len(P)), side]-gap, 0))
        return P-N[side]*lift[:, None]

    def core(self):
        """A smaller shape. It never hides a polygon that a real weapon shows."""
        centre, middle, long = self.a.mean(0), (self.lo+self.hi)/2, self.hi-self.lo
        return Prism(centre+(self.a-centre)*.82, self.axes, middle-long*.36, middle+long*.36)

    def mesh(self):
        u, v, w = self.axes
        n = len(self.a)
        P = np.zeros((2*n, 3))
        P[:, (u, v)] = np.r_[self.a, self.a]
        P[:n, w], P[n:, w] = self.lo, self.hi
        rings = [list(range(n)), list(range(n, 2*n))]+[[i, (i+1) % n, (i+1) % n+n, i+n] for i in range(n)]
        centre = P.mean(0)
        for ring in rings:
            a, b, c = P[ring[:3]]
            if np.cross(b-a, c-a)@(P[ring].mean(0)-centre) < 0:
                ring.reverse()
        return P, rings


# Both rifles are 54 mm wide. The sides of the SR4 extend farther down when the undersides line up.
FORE = [Prism([(-27.1, -16.6), (-27.1, 18), (-19, 31), (19, 31), (27.1, 18), (27.1, -16.6), (16, -29.1), (-16, -29.1)], (0, 2, 1), -38, 174)]
# The tops of the M12 ribs in the same hand coordinates. The hand moves with the pump.
PUMP = Prism([(-15, 39), (-30, 35), (-37, 24), (-38, -2), (-30, -20), (-16, -29),
              (16, -29), (30, -20), (38, -2), (37, 24), (30, 35), (15, 39)], (0, 2, 1), -21, 151)
PISTOL = [Prism([(-37, -23), (37, -30), (15, -132), (-43, -132), (-50, -107), (-36, -62)], (1, 2, 0), -20.6, 20.6),
          Prism([(-87, -25), (-66, -12), (162, -12), (162, -27), (54, -38), (36, -46), (-44, -46), (-86, -32)], (1, 2, 0), -23, 23),
          Prism([(-64, -12), (170, -12), (170, 24), (-64, 24)], (1, 2, 0), -17, 17)]


class Bones:
    """A hand as round bones, so that the other hand can lie on it."""
    def __init__(self, grip):
        size = dict(thumb=(15, 10.5, 10, 9.5), index=(12, 11.5, 11, 10.5), middle=(12, 11.5, 11, 10.5),
                    ring=(12, 11, 10.5, 10), little=(11, 10.5, 9.8, 9.2))
        J = skeleton(grip)
        self.parts = [(J[f][i], J[f][i+1], size[f][i]+1.5, size[f][i+1]+1.5) for f in size for i in range(3)]

    def push(self, P, out, gap):
        for a, b, r, q in self.parts:
            t = np.clip((P-a)@(b-a)/((b-a)@(b-a)), 0, 1)
            o = P-a-t[:, None]*(b-a)
            far = np.linalg.norm(o, axis=1)
            P = P+unit(o)*np.maximum(0, r+(q-r)*t+gap-far)[:, None]
        return P


# ---- Cloth
def drape(P, body, out, flat, Q, thick, room, solids=(), rounds=160, slack=1., stiff=.3):
    """Put cloth on a body. Edges keep the length that they have in `flat`, so spare cloth makes folds.

    Point i of the cloth stays between `thick` and `thick+room` above point i of the body.
    """
    pairs, back = edges(Q)
    across = [np.c_[Q[:, i], Q[:, i+2]] for i in (0, 1)]
    # Two points on opposite sides of an edge resist a sharp fold.
    order = np.argsort(back.ravel(), kind='stable')
    owner = back.ravel()[order]
    twin = np.flatnonzero(owner[1:] == owner[:-1])
    quad, corner = np.divmod(order, 4)
    first = Q[quad[twin], (corner[twin]+2) % 4]
    second = Q[quad[twin+1], (corner[twin+1]+3) % 4]
    links = np.concatenate([pairs, *across, np.c_[first, second]])
    pull = np.r_[np.ones(len(pairs)), np.full(2*len(Q), .35), np.full(len(first), stiff)]
    a, b = links.T
    slack = np.broadcast_to(slack, len(P))
    long = np.linalg.norm(flat[a]-flat[b], axis=1)*(slack[a]+slack[b])/2
    ends, n = np.r_[a, b], len(P)
    total = np.bincount(ends, np.r_[pull, pull], n)[:, None]
    last = P
    for k in range(rounds):
        d = P[b]-P[a]
        move = d*((1-long/np.maximum(1e-6, np.linalg.norm(d, axis=1)))*pull*.5)[:, None]
        ahead = P+(P-last)*.86
        last = P
        P = ahead+gather(ends, np.r_[move, -move], n)/total*1.5
        high = ((P-body)*out).sum(1)
        P = P+out*(np.clip(high, thick, thick+room)-high)[:, None]
        P = P+(body+out*np.asarray(thick).reshape(-1, 1)-P)*.004
        if k % 4 == 3 or k > rounds-4:
            for solid in solids:
                P = solid.push(P, out, .25)
    return P


# ---- The glove, designed on the rest hand
def limb(R, f):
    """Coordinates on a finger: millimetres from the knuckle, millimetres round it from the back, and its length."""
    J, nail, best = JOINTS[f], np.array(NAILS[f]), np.full(len(R), 1e9)
    s, side, start = np.zeros(len(R)), np.zeros(len(R)), 0
    for k in range(3):
        bone = J[k+1]-J[k]
        long = np.linalg.norm(bone)
        d = bone/long
        t = (R-J[k])@d
        o = R-J[k]-np.clip(t, -99 if k == 0 else 0, 99 if k == 2 else long)[:, None]*d
        up = unit(nail-d*(nail@d))
        far = np.linalg.norm(o, axis=1)
        win = far < best
        best[win] = far[win]
        s[win] = (start+t)[win]
        side[win] = (np.arctan2(o@np.cross(d, up), o@up)*9.5)[win]
        start += long
    return s, side, start


def box(x, y, wide, long, corner):
    """The distance to a rounded rectangle: negative inside."""
    a, b = np.abs(x)-wide+corner, np.abs(y)-long+corner
    return np.hypot(np.maximum(a, 0), np.maximum(b, 0))+np.minimum(np.maximum(a, b), 0)-corner


def to_path(P, path):
    """The distance to a line through points."""
    best = np.full(len(P), 1e9)
    for a, b in zip(np.array(path, float), np.array(path, float)[1:]):
        t = np.clip((P-a)@(b-a)/((b-a)@(b-a)), 0, 1)
        best = np.minimum(best, np.linalg.norm(P-a-t[:, None]*(b-a), axis=1))
    return best


class Paint:
    """Height, colour and gloss of the points of one surface."""
    def __init__(self, n):
        self.h, self.tint, self.rough = np.zeros(n), np.zeros((n, 3)), np.full(n, .8)

    def lay(self, mask, tint, rough, high=0):
        """Cover a part of the surface with another material."""
        mask = np.clip(mask, 0, 1)
        self.tint = mingle(self.tint, tint, mask)
        self.rough = self.rough+(rough-self.rough)*mask
        self.h = self.h+high*mask

    def seam(self, d, along, thread, on=1., rows=(-2.7, 2.7), deep=1.):
        """A sewn seam where `d` is zero: a groove between two soft rolls, with a row of stitches on each."""
        self.h = self.h+on*deep*(.25*bump(np.abs(d)-2.8, 2.)-1.1*bump(d, .95))
        self.tint = self.tint*(1-.5*on*bump(d, 1.1))[:, None]
        for row in rows:
            # Most of the thread sits in the groove. A few loops catch the light.
            lift = step(.35, .95, np.sin(along*.38+row+np.sin(along*.21)))
            dash = step(-.1, .35, np.cos(along*2*pi/3.7))
            stitch = on*bump(d-row, .46)*dash
            self.h += (.25+.14*lift)*stitch-.19*on*bump(d-row, 1.1)
            self.tint = mingle(self.tint, thread, stitch*(.48+.4*lift))


def compression(P, R, Q):
    """Leather can gather in one direction even as it stretches across the joint."""
    a, b = edges(Q)[0].T
    length = np.linalg.norm(R[a]-R[b], axis=1)
    short = step(1, .78, np.linalg.norm(P[a]-P[b], axis=1)/np.maximum(.001, length))
    ends = np.r_[a, b]
    count = np.bincount(ends, minlength=len(P))
    return np.minimum(1, 2*np.bincount(ends, np.r_[short, short], len(P))/np.maximum(1, count))


def tailor(R, share, up, pinch, look, protect=True):
    """The panels of the glove. `R` are points of the rest hand and `up` are their normals."""
    x, y, z = R.T
    p, tones = Paint(len(R)), {key: tone(color) for key, color in look.items()}
    fingers = {f: limb(R, f) for f in LIMBS[1:]}
    own = {f: step(.25, .75, share[:, i]) for i, f in enumerate(LIMBS)}
    # Leather lies where this distance is positive: the palm, the thumb with its base, and the sides of the fingers.
    edge = unit(np.array((6., 86, 0)))
    leather = np.maximum(-(z+5), -((x+27)*edge[1]-(y-8)*edge[0]))
    leather = np.minimum(leather, y+3)
    for f in FINGERS:
        s, side, long = fingers[f]
        cap = s-(long-21)
        leather = leather*(1-own[f])+np.maximum(np.abs(side)-15, cap)*own[f]
    leather = leather*(1-own['thumb'])+np.maximum(leather, 9)*own['thumb']
    skin = step(-.5, .5, leather)

    # Materials: a fine knit on the back, goat leather with a pebbled grain and long soft creases on the rest.
    grain, fine = pebbles(R, 3.1, 3), noise(R, 1.1, 5)
    worn = cloudy(R, 21, 11)
    crease = bump(noise(R+cloudy(R, 12, 2)[:, None]*3, 11, 21), .09)*step(0, .6, noise(R, 15, 23))
    pore = 1-step(0, .38, grain)
    # The main fold wraps around the heel of the thumb. A shorter one fans out into the palm.
    pad = step(-9, -22, z)*step(3, 22, y)*step(78, 53, y)*(.6+.4*pinch)
    across = x-11+.54*(y-29)+.0035*(y-34)**2+2.7*worn
    branch = y-46+.52*(x-6)+.006*x*x+2*worn
    tip = bump(x-16, 11)*step(1, 11, x)
    fold = pad*(bump(across, 1.85)+.8*tip*bump(branch, 1.5))
    roll = pad*(bump(across+4.3, 3.6)+.75*tip*bump(branch-3.6, 3.1))
    # Raised areas polish with handling. The grain stays coarse in folds.
    tips = sum(own[f]*step(-54, -8, fingers[f][0]-fingers[f][2]) for f in LIMBS[1:])
    s, side, _ = fingers['thumb']
    crown = own['thumb']*bump(side+13, 5.5)*bump(s-57, 35)
    rubbed = np.maximum(tips, crown)*step(-.75, .38, noise(R, 10, 45))
    dirt = step(0, .7, cloudy(R, 27, 46))*(1-rubbed)
    thread = tones['thread']*(1.23+.33*worn+.18*fine)[:, None]
    knit = np.sin(x*2*pi/2.1)*np.sin((y+.35*np.sin(x*3))*2*pi/2.3)
    p.lay(np.ones(len(R)), tones['cloth']*(1+.16*worn+.18*knit+.09*fine)[:, None], .97)
    p.h += (1-skin)*(.13*knit+.25*cloudy(R, 15, 31))
    hide = (1+.4*worn)*(1-.38*pore)*(1-.31*crease)*(1+.1*fine)*(1+.3*rubbed)*(1-.29*dirt)
    p.lay(skin, tones['leather']*(hide*(1-.1*pinch-.28*fold+.15*roll))[:, None], .52, .55)
    p.h += skin*(.55*np.minimum(grain, .38)-.025+.04*fine+.5*cloudy(R, 13, 41)-.52*crease+.78*roll-.85*fold)
    p.rough += skin*(.16*pore+.1*crease+.09*dirt-.09*worn-.12*rubbed-.06*crown+.06*fold-.055*roll)
    del pad, across, branch, tip, fold, roll, tips, crown, rubbed, dirt, hide, knit, pore

    # Reinforced suede on the thumb web and the heel of the thumb.
    web = to_path(R, [(-66, 84, -14), (-53, 75, -12), (-46, 78, -4), (-41, 96, 2)])-15
    heel = np.where(z < -4, np.linalg.norm((R-(-27, 38, -33))/(20, 27, 25), axis=1)*22-22, 30)
    patch = np.minimum(web, heel)
    on = step(.6, -.6, patch)*skin
    nap, fuzz = cloudy(R, 9, 51), noise(R, 1.5, 52)
    # The suede gathers against its sewn edge as the thumb closes.
    slack = on*bump(x+23, 13)*step(-17, -28, z)*(.65+.35*pinch)
    for at, slope, depth in ((51, .77, 1.), (54, .27, .78)):
        d = y-at-slope*(x+10)+2*nap
        p.h += slack*depth*(.78*bump(d+3.4, 2.9)-1.05*bump(d, 1.55))
    rim = bump(patch+2.9, 2.6)
    suede = (1+.48*nap+.32*fuzz)*(1-.14*crease-.17*pinch+.19*rim)
    p.lay(on, tones['patch']*suede[:, None], .91-.08*nap-.11*rim, .6)
    p.h += on*skin*(.32*crease-.42*np.minimum(grain, .38)+.1*fuzz+.39*bump(heel+3.7, 2.4))
    p.seam(patch, fingers['thumb'][1]+.6*fingers['thumb'][0], thread, skin*(web <= heel), rows=(-2.,), deep=.42)
    p.seam(patch, np.arctan2(y-38, (x+27)*1.35)*24, thread, skin*(heel < web), rows=(-2.,), deep=.78)
    del web, heel, patch, on, nap, fuzz, slack, rim, suede, crease, grain

    # Seams between the panels, along the fingers and round the caps.
    p.seam(leather, y*.9+x*.5+z*.3, thread, (1-own['thumb'])*step(-1, 4, y)*step(.99, .7, sum(own[f] for f in FINGERS)))
    for f in FINGERS:
        s, side, long = fingers[f]
        part = own[f]*step(.8, 1, own[f])
        p.seam(np.maximum(np.abs(side)-15, s-(long-21)), s+np.abs(side), thread, part, deep=.8)
        for at in (45, 45+27):
            # The stretch cloth on a joint has pleats. The leather below it folds.
            j = s-at*(.84 if f == 'little' else 1)
            p.h += part*step(12, 8, np.abs(side))*bump(j, 9)*.5*np.cos(j*2*pi/4.6)
            p.h -= part*step(13, 18, np.abs(side))*.8*(bump(j-1, 1.1)+.6*bump(j+4.5, .9)+.5*bump(j-6, .9))
    s, side, long = fingers['thumb']
    thumb = own['thumb']
    p.seam(side-9, s, thread, thumb*step(40, 50, s)*step(long-15, long-19, s), deep=.8)
    p.seam(side+19, s, thread, thumb*step(20, 34, s)*step(long-15, long-19, s), deep=.55)
    p.seam(s-(long-18), side, thread, thumb, rows=(-2.7,), deep=.9)
    p.seam(s-50, side, thread, thumb*step(-15, -10, side)*step(17, 12, side), rows=(2.7,), deep=.7)
    joint = s-1.6*np.sin(side*.2)-2.5*noise(R, 9, 95)
    slack = thumb*step(-.65, .42, noise(R, 8, 96))*(.75+.45*pinch)
    for at, deep in ((45, .68), (76, .55), (83, .88)):
        d = joint-at
        p.h += slack*deep*(.52*bump(d-2.7, 2.2)-bump(d, 1.45))

    # Moulded rubber: one guard on the knuckles, a small one on each finger and one on the thumb.
    flat, guard = step(.15, .5, up[:, 2]), np.full(len(R), 30.)
    for f in FINGERS:
        s, side, long = fingers[f]
        guard = np.minimum(guard, np.where(up[:, 2] > 0, box(side*1.05, s-1, 9.2, 13.5, 5), 30))
    bar = np.interp(x, [-44, -33, -10, 10, 30, 40], [96, 98, 103, 101, 92, 86])
    guard = np.minimum(guard, np.where((x > -41) & (x < 38), np.abs(y-bar)-6.5, 30))
    rise = step(.2, -3, guard)
    ribs = .5+.5*np.cos((y-bar)*2*pi/5.2)
    rubber = tones['rubber']*(1+.18*worn+.08*fine)[:, None]
    p.lay(step(.4, -.4, guard)*flat, rubber, .72-.07*worn)
    p.h += flat*(rise*(3.1+.5*ribs*step(-3, -4.5, guard))-1.1*bump(guard-1, 1))
    for f, at, wide, long, high in (('index', 24, 6.6, 9.5, 1.9), ('middle', 25, 6.6, 10, 1.9), ('ring', 24, 6.4, 9.5, 1.9),
                                    ('little', 20, 5.6, 8, 1.8), ('thumb', 61, 8., 10.5, 1.5)):
        if f == 'thumb' and not protect:
            continue
        s, side, _ = fingers[f]
        d = np.where(own[f] > .3, box(side+(9 if f == 'thumb' else 0), s-at, wide, long, 3.2), 30)
        ribs = .5+.5*np.cos((s-at)*2*pi/4.6)
        p.lay(step(.4, -.4, d)*own[f], rubber, .57-.07*worn)
        p.h += own[f]*(step(.2, -1.8, d)*(high-.5*ribs**3*step(-1.8, -2.8, d))-.8*bump(d-.9, .9))

    # The cuff: a soft knit edge under a strap with a pull tab.
    turn = np.arctan2(x, z*1.2)*30
    cuff = step(-1, -4, y)
    strap = np.abs(y+22)-11.5
    rows = np.cos((turn+.6*worn)*2*pi/3.4)*step(-1, 1, strap)
    p.lay(cuff*(1-step(-.5, .5, leather+2)), tones['knit']*(1+.14*rows+.18*worn+.09*fine)[:, None], .95)
    p.h += cuff*(1.2+.21*rows+.5*cloudy(R, 12, 61))
    # The strap compresses the knit under its turned edge. The ribs spring back on either side.
    tuck = bump(strap-1.1, 1.9)*(.88+.25*worn)
    lip = bump(strap+1.55, 1.45)
    weave = np.sin(turn*86/30+y*.7)*np.sin(y*2*pi/2.2)
    p.h += step(-43, -38, y)*(.62*bump(strap-4.5, 2.7)-.89*tuck)
    p.tint *= ((1-.44*tuck)*(1-.62*step(-34, -44, y)))[:, None]
    p.lay(step(.35, -.8, strap), tones['strap']*(1+.17*weave+.23*worn+.18*lip)[:, None], .87-.07*lip)
    p.h += step(.7, -1.65, strap)*(1.97+.54*lip+.11*weave)
    p.seam(strap+2.6, turn, thread, rows=(0,), deep=0)
    middle = turn+52
    tab = box(middle, y+22, 17, 9.3, 4)
    p.lay(step(.4, -.4, tab), rubber, .71-.07*worn)
    grip = .5+.5*np.cos((middle-9)*2*pi/3.6)
    p.h += step(.3, -1.3, tab)*2.-.8*bump(tab-1, 1)-.9*grip*step(1, 3, middle)*step(-1.8, -2.6, tab)
    mark = box(middle+9, y+22, 3.1, 5.2, 1)
    p.lay(step(.3, -.3, mark), tones['mark'], .55, .35)
    return p


def dust(p, P, Q, scale, look):
    """Wear on the raised places, dirt in the low ones."""
    N = normals(P, Q)
    high = ((P-diffuse(P, Q, 14))*N).sum(1)
    p.tint = p.tint*np.clip(1+high*scale, .55, 1.28)[:, None]
    wear = np.clip(high*scale*.32-.035, 0, .1)+.012+.035*np.maximum(0, cloudy(P, 34, 71))
    p.tint = mingle(p.tint, tone(look['dust']), wear)
    p.rough = np.clip(p.rough-high*scale*.12, .3, 1)
    return p


def hand(grip):
    """The posed hand with its rest points: three levels of quads."""
    C, Q = rest()
    for _ in range(2):
        C, Q = refine(C, Q)
    R, share = C[:, :3], C[:, 3:]
    # A glove hides the nails and the small forms of the skin.
    soft = diffuse(R, Q, 8)
    tips = np.max([step(12, 4, np.linalg.norm(R-J[3]-unit(J[3]-J[2])*-6, axis=1)) for J in JOINTS.values()], 0)
    R = mingle(R, soft, .35+.6*tips)
    P = place(articulate(R, rig(R, share, Q), grip), grip)
    return R, share, P, Q if grip['side'] > 0 else Q[:, ::-1]


def pump_grip(P):
    """Open the thumb and turn the fingers up around the wider pump. The cuff keeps its width."""
    x, y, z = P.T
    thumb = step(-90, -45, x)*step(7, -23, x)
    spread = 10.4*step(-53, 23, x)-13*thumb*step(-46, -1, z)
    lift = 8*(step(8, 27, x)+thumb*step(-17, 0, z))
    # Press the pad against the ribs and let the tip bend down beyond the last joint.
    pad = step(42, 74, y)*step(-15, 1, z)*step(0, -27, x)
    bend = step(68, 102, y)
    spread += pad*4.5*(1-bend)
    lift += pad*(2-7*bend)
    # Seat the web of the thumb against the pump. Leave the wrist and tip free.
    web = thumb*step(10, 39, y)*step(69, 47, y)*step(-35, -16, z)
    spread += 4.2*web
    hand = step(-23, 17, y)
    return np.stack([x+spread*hand, y, z+lift*hand], 1)


def contact(P, T, solid):
    """Keep the glove clear of the fore-end after simplification. Long edges can cut across a corner."""
    P = solid.push(P, np.zeros_like(P), .3)
    a, b = T.ravel(), np.roll(T, 1, 1).ravel()
    for t in np.arange(1, 16)/16:
        mid = P[a]*(1-t)+P[b]*t
        lift = solid.push(mid, np.zeros_like(mid), .3)-mid
        hit = np.linalg.norm(lift, axis=1) > 0
        ends = np.r_[a[hit], b[hit]]
        count = np.maximum(1, np.bincount(ends, minlength=len(P)))
        P += gather(ends, np.tile(lift[hit], (2, 1)), len(P))/count[:, None]
    return P


def shadow(name, gun=None):
    """A plain hand at its place on a weapon, as a part that shades the weapon in bake()."""
    _, _, P, Q = hand(GRIPS[name])
    P = P+normals(P, Q)*2.4
    if name == 'Support':
        if gun == 'M12':
            P = pump_grip(P)
        P = P+HOLD[gun]
    P = P+(0, GRIPS[name]['t'], 0)
    return [[V(p)*.001 for p in P.tolist()], Q.tolist()]


def thumb_pressure(P, thumb):
    """Flatten the end of the support thumb. Keep the pad on the fore-end."""
    x, y, z = P.T
    tip = thumb*step(55, 76, y)
    # The last joint slopes down. The leather spreads at its free edge under pressure.
    height = z+.2*(y-84)
    crown = height-15.7
    spread = 1.35*step(-29, -39, x)*bump(height-13, 5)
    return np.stack([x-tip*spread, y, z-tip*.38*(crown+np.hypot(crown, 1.5))], 1)


def glove(grip, solids):
    """The glove before its details, on the third level."""
    R, share, P, Q = hand(grip)
    C, Q = refine(np.c_[R, share, P], Q)
    R, share, P = C[:, :3], C[:, 3:9], C[:, 9:]
    out = normals(P, Q)
    turned = Q if grip['side'] > 0 else Q[:, ::-1]
    up = normals(R, turned)
    leather = step(4, -8, R[:, 2])
    thick = 1.5+.5*leather+.5*share[:, 1]
    room = 2.2+2.4*step(14, -6, R[:, 1])+1.5*share[:, 2:].sum(1)*step(.2, -.6, up[:, 2])-1.5*share[:, 1]
    start = P+out*(thick+.35+.3*noise(R, 5, 81))[:, None]
    # Spare leather at the wrist and round the base of the thumb. The back of the hand is tight.
    base = np.linalg.norm((R-(-36, 52, -12))/(1, 1.2, 1), axis=1)
    slack = 1.015+.07*step(14, -4, R[:, 1])+.05*step(40, 14, base)*(1-share[:, 1])-.02*share[:, 1]+.03*step(0, -14, R[:, 2])
    P = drape(start, P, out, R, Q, thick, room, solids, slack=slack, stiff=1.8, rounds=200)
    # Leather that a weapon squeezes gets flat.
    squeezed = step(3, 7, np.linalg.norm(P-start, axis=1))
    P = mingle(P, diffuse(P, Q, 24), squeezed)
    P = mingle(P, diffuse(P, Q, 2), np.full(len(P), .7))
    if grip is GRIPS['Support']:
        P = thumb_pressure(P, share[:, 1])
    return R, share, P, Q


def sleeve(grip):
    """A winter sleeve that is too long for the arm, so that it folds above the cuff. It also gives its cloth coordinates."""
    J = skeleton(grip)['arm']
    d = unit(J[1]-J[0])
    v = unit(np.array(grip['back'])-d*(d@np.array(grip['back'])))
    u = np.cross(d, v)
    around, rows, long, spare = 144, 132, grip['reach'], 1.15
    # The first rows go back into the sleeve, so that the hem has a thickness.
    t, e = (a.ravel() for a in np.meshgrid(np.linspace(0, 1, rows), np.arange(around)*2*pi/around, indexing='ij'))
    wide, deep = 37+23*t**.8, 31+24*t**.8
    axis = J[0]+d*(t*long)[:, None]
    body = axis+u*(np.cos(e)*wide)[:, None]+v*(np.sin(e)*deep)[:, None]
    j = np.arange(around)
    Q = np.concatenate([np.stack([i*around+j, i*around+(j+1) % around, (i+1)*around+(j+1) % around, (i+1)*around+j], 1)
                        for i in range(rows-1)])
    out = normals(body, Q)
    if ((body-axis)*out).sum() < 0:
        Q, out = Q[:, ::-1], -out
    flat = np.c_[np.cos(e)*wide*1.1, np.sin(e)*deep*1.1, t*long*spare]
    hem = step(27, 20, t*long)
    room = 2+12*step(0, 60, t*long)*(1-hem)
    seed = np.c_[np.cos(e)*40, np.sin(e)*40, (t*long+22*np.cos(e+grip['t']))*1.6]
    # The cloth pulls diagonally across the arm and gathers more on one side.
    bias = t*long+25*np.sin(e+.8)+7*np.sin(2*e+11*t)
    folds = noise(np.c_[22*np.cos(e), 22*np.sin(e), 1.8*bias], 28, grip['side']+5)
    start = body+out*(2.2+(1-hem)*(3+.7*np.sin(e+.8))*(1+folds))[:, None]
    P = drape(start, body, out, flat, Q, 1.6, room, rounds=260, stiff=1.6, slack=1+.1*(1-hem)*folds)
    # The wrist draws the hem up on one side. The cloth puckers where it leaves the seam.
    length = t*long
    P = mingle(P, .7*start+.3*diffuse(P, Q, 8), step(20, 36, length))
    pull = 2.6*np.sin(e+.3)+1.1*np.sin(3*e-.5)+.8*noise(seed, 30, 9)
    pucker = noise(np.c_[40*np.cos(e), 40*np.sin(e), length*.35], 7, 96)
    loft = 1.6+1.7*bump(length-11, 6)-.7*bump(length-20, 2.6)+.55*pucker
    P = mingle(P, body+out*loft[:, None], hem*.9)
    P += d*(pull*step(70, 9, length))[:, None]+out*(2.3*pucker*bump(length-28, 11))[:, None]
    # A short tuck at the wrist opens into a broad fold. The loose side hangs over it.
    for at, angle, tilt, span, height in ((35, -1.82, 34, 1.09, 6.2), (29, -.58, -11, .83, 4.3),
                                         (77, -1.62, -36, 1.35, 7.1), (105, -.43, 22, 1.12, 4.)):
        fade = step(np.cos(span), 1, np.cos(e-angle))*step(20, 30, length)
        x = (length-at-tilt*np.sin(e-angle)-pull)/(height*(.68+.65*fade))
        roll = bump(x-1.1, 1.4)-.57*bump(x+.33, .57)
        P += out*(fade*height*roll)[:, None]
    P = mingle(P, diffuse(P, Q, 2), np.full(len(P), .8))
    lip = [P[:around]-out[:around]*a+d*b for a, b in ((1.5, -1.5), (3.6, -1.1), (5.6, 1.8), (9, 9))]
    P = np.r_[P, *lip]
    k = rows*around
    rims = [j, *(k+i*around+j for i in range(4))]
    turn = [np.stack([b_, np.roll(b_, -1), np.roll(a_, -1), a_], 1) for a_, b_ in zip(rims, rims[1:])]
    more = np.concatenate(turn)
    if (Q[0, 1]-Q[0, 0]) not in (1, 1-around):
        more = more[:, ::-1]
    ring = e*40
    flat = np.c_[ring, t*long*spare, t*long]
    return P, np.r_[Q, more], np.r_[flat, *([flat[:around]*(1, 0, 0)-(0, b, b) for b in (1., 3., 8., 16.)])]


def weave(F, P, look):
    """Ripstop cloth with a sewn hem. `F` are cloth coordinates: round the arm, along the cloth and along the arm."""
    p, tones, (a, b, length) = Paint(len(F)), {key: tone(color) for key, color in look.items()}, F.T
    grid = np.maximum(bump((a+2.6) % 5.2-2.6, .5), bump((b+2.6) % 5.2-2.6, .5))
    # The fine ribs follow the cloth. The folded edge presses the nap flat.
    grain = noise(P, 1.6, 94)
    twill = np.sin((a+.65*b+.3*grain)*2*pi/3.1)
    nap = (.55+.45*step(2, 10, length))*(.14*twill+.11*grain)
    dye = .88+.095*cloudy(P, 40, 91)+.15*grid+nap
    p.lay(np.ones(len(F)), tones['shell']*dye[:, None], .91-.06*grid-.16*nap)
    p.h += .13*grid+.5*nap+.11*cloudy(P, 11, 92)
    for at in (4.5, 20.):
        p.seam(length-at, a, tones['thread'], 1., rows=(0,), deep=.35)
    p.h -= .8*bump(length-20.1, 1.25)
    p.tint *= (.18+.82*step(-2, 2, length))[:, None]
    return p


# ---- From the detailed surface to the light mesh
LOOK = dict(leather='44342a', patch='232323', cloth='2b2f35', rubber='141618', thread='555451', knit='1c2024', strap='212225',
            mark='e0561f', dust='797975', shell='44515d')
# The shapes that each hand holds, and where the game shows it, relative to its place in the model.
HOLD = dict(K9=(0, 0, 0), SR4=(0, 90, 3.6), M12=(0, 27, -50))
SUPPORT = (*HOLD.values(), (0, -78, -50))
HELD = dict(Support=(FORE, SUPPORT), Right=(PISTOL, ((0, 0, 0),)), Left=(PISTOL, ((0, 0, 0),)))
ATLAS, APART, BUDGET = 1024, 2000., dict(Support=4900, Right=2950, Left=2950)


def solids(name):
    return HELD[name][0]+([Bones(GRIPS['Right'])] if name == 'Left' else [])


def pick(C, Q, keep):
    """Keep some quads and only their points."""
    used, index = np.unique(Q[keep], return_inverse=True)
    return C[used], index.reshape(-1, 4)


def surfaces(name):
    """The visible part of a glove and its sleeve before the details, as (points with channels, quads)."""
    grip, (shapes, shifts) = GRIPS[name], HELD[name]
    R, share, P, Q = glove(grip, solids(name))
    S, W, F = sleeve(grip)
    m = len(Q)//4
    coarse = np.stack([Q[i*m:(i+1)*m, 0] for i in range(4)], 1)
    points, polygons = [], []
    others = [shape.core().mesh() for shape in shapes]
    if name != 'Support':
        # The other pistol hand hides polygons too.
        _, _, H, O = hand(GRIPS['Left' if name == 'Right' else 'Right'])
        others.append((H, O.tolist()))
    for A, rings in ((P, coarse.tolist()), (S, W.tolist()), *others):
        polygons += [[i+len(points) for i in ring] for ring in rings]
        points += (A+(0, grip['t'], 0)).tolist()
    tree = BVHTree.FromPolygons(points, polygons)
    points = [V(p) for p in points]
    own = polygons[:m+len(W)]
    N = np.r_[normals(P, coarse)[coarse].mean(1), normals(S, W)[W].mean(1)]
    seen = exposed([([points[i] for i in ring], V(n)) for ring, n in zip(own, unit(N))], tree, shifts, 2.5)
    print(f"  {name}: {seen.sum()} of {len(seen)} polygons can be seen")

    def border(quads, seen, rounds):
        for _ in range(rounds):
            near = np.zeros(quads.max()+1, bool)
            near[quads[seen]] = True
            seen = near[quads].any(1)
        return seen
    parts = dict(glove=pick(np.c_[P, R, share], Q, np.tile(border(coarse, seen[:m], 6), 4)))
    if seen[m:].any():
        parts['sleeve'] = pick(np.c_[S, F], W, border(W, seen[m:], 6))
    return parts


def finish_surface(name, part, C, Q):
    """The surface with all details, two levels finer. The first points are those of the coarse one."""
    side = GRIPS[name]['side']
    if part == 'glove':
        C = np.c_[C, compression(C[:, :3], C[:, 3:6], Q)]
    for _ in range(2):
        C, Q = refine(C, Q)
    P = C[:, :3]
    if part == 'glove':
        R = C[:, 3:6]
        p = tailor(R, C[:, 6:-1], normals(R, Q if side > 0 else Q[:, ::-1]), C[:, -1], LOOK, side < 0)
    else:
        p = weave(C[:, 3:], P, LOOK)
    P = P+normals(P, Q)*p.h[:, None]
    return P, Q, dust(p, P, Q, .75 if part == 'glove' else .3, LOOK)


def mesh_object(name, P, Q):
    mesh = bpy.data.meshes.new(name)
    mesh.vertices.add(len(P))
    mesh.vertices.foreach_set('co', P.astype('f', copy=False).ravel())
    mesh.loops.add(Q.size)
    mesh.loops.foreach_set('vertex_index', Q.astype('i', copy=False).ravel())
    mesh.polygons.add(len(Q))
    mesh.polygons.foreach_set('loop_start', np.arange(0, Q.size, Q.shape[1]).astype('i'))
    mesh.update(calc_edges=True)
    mesh.shade_smooth()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    return obj


def lighten(P, Q, count):
    """Fewer triangles for the same form."""
    obj = mesh_object('light', P, Q)
    less = obj.modifiers.new('less', 'DECIMATE')
    less.ratio = count/(2*len(Q))
    low = obj.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh()
    low.calc_loop_triangles()
    p, t = np.zeros(len(low.vertices)*3), np.zeros(len(low.loop_triangles)*3, 'i')
    low.vertices.foreach_get('co', p)
    low.loop_triangles.foreach_get('vertices', t)
    bpy.data.objects.remove(obj)
    return p.reshape(-1, 3), t.reshape(-1, 3)


def islands(part, C, Q, P, T):
    """For each light triangle: its limb, on which side of the limb it lies, and if a UV cut can pass there."""
    tree = BVHTree.FromPolygons(C[:, :3].tolist(), Q.tolist())
    found = Q[[tree.find_nearest(p)[2] for p in P[T].mean(1).tolist()], 0]
    if part == 'sleeve':
        a = C[found, 3]/40
        return np.full(len(T), len(LIMBS)), a > pi, np.abs(a-pi) > pi*.6
    R, limbs = C[found, 3:6], C[found, 6:].argmax(1)
    side, free = R[:, 2] < -4, R[:, 0] > 5
    for i, f in enumerate(LIMBS[1:], 1):
        around = limb(R, f)[1]
        side, free = np.where(limbs == i, around > 0, side), np.where(limbs == i, np.abs(around) > 14, free)
    return limbs, side, free


def cuts(T, limbs, side, free):
    """The edges where two limbs meet, or where the two sides of a limb meet away from the eye."""
    pairs = np.sort(np.stack([T, np.roll(T, -1, 1)], -1).reshape(-1, 2), 1)
    order = np.lexsort(pairs.T[::-1])
    same = np.flatnonzero((pairs[order][1:] == pairs[order][:-1]).all(1))
    a, b = order[same]//3, order[same+1]//3
    split = (limbs[a] != limbs[b]) | ((side[a] != side[b]) & (free[a] | free[b]))
    return {tuple(e) for e in pairs[order[same]][split].tolist()}


def unwrap(obj, seams, scale):
    """Flatten the light mesh and pack all islands into one atlas. `scale` is the wanted size of each triangle."""
    mesh = obj.data
    for edge in mesh.edges:
        edge.use_seam = tuple(sorted(edge.vertices)) in seams
    mesh.uv_layers.new(name='UVMap')
    bpy.context.view_layer.objects.active = obj
    obj.select_set(True)
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.select_all(action='SELECT')
    bpy.ops.uv.unwrap(method='ANGLE_BASED', margin=0)
    bpy.ops.uv.average_islands_scale()
    bpy.ops.object.mode_set(mode='OBJECT')
    uv = np.zeros(len(mesh.loops)*2)
    mesh.uv_layers[0].data.foreach_get('uv', uv)
    mesh.uv_layers[0].data.foreach_set('uv', (uv.reshape(-1, 3, 2)*scale[:, None, None]).ravel())
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.uv.select_all(action='SELECT')
    bpy.ops.uv.pack_islands(rotate=True, margin_method='FRACTION', margin=7/ATLAS, shape_method='CONCAVE')
    bpy.ops.object.mode_set(mode='OBJECT')


# ---- The bake
def glowing(name):
    """A material that shows one attribute of the detailed surface as light."""
    material = bpy.data.materials.new(name)
    material.use_nodes = True
    nodes, links = material.node_tree.nodes, material.node_tree.links
    nodes.clear()
    out, light, value = (nodes.new('ShaderNode'+kind) for kind in ('OutputMaterial', 'Emission', 'Attribute'))
    value.attribute_name = name
    links.new(value.outputs['Color'], light.inputs['Color'])
    links.new(light.outputs[0], out.inputs[0])
    return material


def bake(low, high, kind, image, samples=1):
    """Write this hand's islands into the common map. The other hands keep their pixels."""
    material = low.data.materials[0]
    node = material.node_tree.nodes.get('target') or material.node_tree.nodes.new('ShaderNodeTexImage')
    node.name, node.image = 'target', image
    material.node_tree.nodes.active = node
    scene = bpy.context.scene
    scene.render.engine, scene.cycles.device, scene.cycles.samples = 'CYCLES', 'CPU', samples
    for obj in scene.objects:
        obj.select_set(obj in (low, high))
    bpy.context.view_layer.objects.active = low
    bpy.ops.object.bake(type=kind, use_selected_to_active=True, cage_extrusion=1.6, max_ray_distance=4, margin=0,
                        use_clear=False, normal_space='TANGENT')


def read_pixels(image):
    pixels = np.zeros(ATLAS*ATLAS*4, 'f')
    image.pixels.foreach_get(pixels)
    bpy.data.images.remove(image)
    return pixels.reshape(ATLAS, ATLAS, 4)


def spread(pixels, mask):
    """Fill the free area from the borders of the islands, so that mipmaps show no seam."""
    levels, value, weight = [], pixels*mask[..., None], mask.astype('f')
    while len(weight) > 1:
        levels.append((value, weight))
        value, weight = (a.reshape(len(a)//2, 2, len(a)//2, 2, -1).sum((1, 3)) for a in (value, weight))
        weight = weight[..., 0]
    value = value/np.maximum(weight, 1e-6)[..., None]
    for old, share in reversed(levels):
        value = value.repeat(2, 0).repeat(2, 1)
        for axis in (0, 1):
            value = (np.roll(value, 1, axis)+2*value+np.roll(value, -1, axis))/4
        full = np.minimum(1, share)[..., None]
        value = old/np.maximum(share, 1e-6)[..., None]*full+value*(1-full)
    return value


def picture(name, pixels, quality):
    """Save a map as WebP. The exporter keeps the file as it is."""
    size = len(pixels)
    image = bpy.data.images.new(name, size, size)
    image.pixels.foreach_set(np.dstack([np.clip(pixels, 0, 1), np.ones((size, size))]).astype('f').ravel())
    path = Path(bpy.app.tempdir)/(name+'.webp')
    image.filepath_raw, image.file_format = str(path), 'WEBP'
    image.save(filepath=str(path), quality=quality)
    print(f"  {name}: {path.stat().st_size} bytes")
    return bpy.data.images.load(str(path))


def gloves(maps):
    """The material for the game."""
    material = bpy.data.materials.new('Glove')
    material.use_nodes = material.use_backface_culling = True
    nodes, links = material.node_tree.nodes, material.node_tree.links
    shader = nodes['Principled BSDF']
    color, normal, rough = (nodes.new('ShaderNodeTexImage') for _ in maps)
    for node, image in zip((color, normal, rough), maps):
        node.image = image
        if node != color:
            image.colorspace_settings.name = 'Non-Color'
    links.new(color.outputs[0], shader.inputs['Base Color'])
    bend_, parts = nodes.new('ShaderNodeNormalMap'), nodes.new('ShaderNodeSeparateColor')
    links.new(normal.outputs[0], bend_.inputs['Color'])
    links.new(bend_.outputs[0], shader.inputs['Normal'])
    links.new(rough.outputs[0], parts.inputs[0])
    links.new(parts.outputs['Green'], shader.inputs['Roughness'])
    links.new(parts.outputs['Blue'], shader.inputs['Metallic'])
    return material


def assemble():
    """Build all hands, far from each other, in millimetres. Returns the light and the detailed parts and the UV data."""
    low, detailed, seams, scale, owner, points = [], [], set(), [], [], 0
    join = lambda rows: [np.concatenate(a) for a in zip(*rows)]
    for k, (name, grip) in enumerate(GRIPS.items()):
        high, dots = [], 0
        parts = surfaces(name)
        area = {part: len(Q)*(1 if part == 'glove' else .42) for part, (_, Q) in parts.items()}
        for part, (C, Q) in parts.items():
            P, F, paint = finish_surface(name, part, C, Q)
            p, t = lighten(P[:len(C)], Q, round(BUDGET[name]*area[part]/sum(area.values())))
            if name == 'Support' and part == 'glove':
                p = contact(p, t, FORE[0])
            C = np.c_[P[:len(C)], C[:, 3:]]
            seams |= {(a+points, b+points) for a, b in cuts(t, *islands(part, C, Q, p, t))}
            low.append((p+(k*APART, 0, 0), t+points))
            full, gloss = np.ones(len(P)), paint.rough
            # Store each finished part at Blender precision before joining the hand.
            high.append(((P+(k*APART, 0, 0)).astype('f'), (F+dots).astype('i'),
                         np.c_[paint.tint, full].astype('f'), np.stack([gloss, gloss, gloss, full], 1).astype('f')))
            # The support hand is farther from the eye, and the sleeve has less detail.
            scale.append(np.full(len(t), (.8 if name == 'Support' else 1)*(1 if part == 'glove' else .66)))
            owner.append(np.full(len(t), k))
            points, dots = points+len(p), dots+len(P)
            del P, F, paint, full, gloss
        detailed.append(join(high))
    return join(low), detailed, seams, np.concatenate(scale), np.concatenate(owner)


def neighbours():
    """The weapon and the other pistol hand shade each hand in the bake."""
    for k, name in enumerate(GRIPS):
        for solid in HELD[name][0]:
            P, rings = solid.mesh()
            block = bpy.data.meshes.new('weapon')
            block.from_pydata((P+(k*APART, 0, 0)).tolist(), [], rings)
            bpy.context.collection.objects.link(bpy.data.objects.new('weapon', block))
    for k, other in ((1, 'Left'), (2, 'Right')):
        _, _, P, Q = hand(GRIPS[other])
        mesh_object('other', P+(k*APART, 0, 0), Q)


def atlas(light, detailed, p, T, owner):
    """Pack all hands together but give Cycles only one detailed hand at a time."""
    uv = np.zeros((len(T), 3, 2), 'f')
    light.data.uv_layers[0].data.foreach_get('uv', uv.ravel())
    light.hide_render = True
    target = bpy.data.materials.new('low')
    target.use_nodes = True
    world = bpy.context.scene.world = bpy.data.worlds.new('world')
    world.light_settings.distance = 55
    maps = [bpy.data.images.new(name, ATLAS, ATLAS, alpha=True, float_buffer=True) for name in ('tint', 'shade', 'normal', 'gloss')]
    for image in maps:
        image.generated_color = (0, 0, 0, 0)
        image.colorspace_settings.name = 'Non-Color'
    for k in range(len(detailed)):
        P, F, tint, rough = detailed.pop(0)
        low = mesh_object('target', p, T[owner == k])
        low.data.uv_layers.new(name='UVMap').data.foreach_set('uv', uv[owner == k].ravel())
        low.data.materials.append(target)
        dense = mesh_object('dense', P, F)
        for name, values in (('tint', tint), ('rough', rough)):
            dense.data.attributes.new(name, 'FLOAT_COLOR', 'POINT').data.foreach_set('color', values.ravel())
        # Blender now owns a copy. Release the arrays before Cycles builds its scene.
        del P, F, tint, rough, values
        dense.data.materials.append(glowing('tint'))
        bake(low, dense, 'EMIT', maps[0])
        bake(low, dense, 'AO', maps[1], 48)
        bake(low, dense, 'NORMAL', maps[2])
        dense.data.materials[0] = glowing('rough')
        bake(low, dense, 'EMIT', maps[3])
        for obj in (low, dense):
            mesh = obj.data
            bpy.data.objects.remove(obj)
            bpy.data.meshes.remove(mesh)
    color, shade, normal, gloss = map(read_pixels, maps)
    shade, normal, gloss = shade[..., :1], normal[..., :3], gloss[..., :1]
    mask = color[..., 3] > .5
    print(f"  {mask.mean():.0%} of the atlas is used")
    # Occlusion darkens the colour, but some light always comes through cloth and leather.
    lit = color[..., :3]*(.07+.93*shade**1.35)
    srgb = np.where(lit < .0031308, lit*12.92, 1.055*np.maximum(lit, 1e-6)**(1/2.4)-.055)
    gloss = spread(gloss, mask).reshape(ATLAS//2, 2, ATLAS//2, 2).mean((1, 3))[..., None]*(0, 1, 0)
    return [picture('color', spread(srgb, mask), 86), picture('normal', spread(normal, mask), 86), picture('rough', gloss, 78)]


def emit(light, T, owner, maps):
    """Replace the scene with one object for each hand, in metres at its place on the gun."""
    mesh = light.data
    p, uv, n = np.zeros(len(mesh.vertices)*3), np.zeros(len(mesh.loops)*2), np.zeros(len(mesh.vertices)*3)
    mesh.vertices.foreach_get('co', p)
    mesh.vertices.foreach_get('normal', n)
    mesh.uv_layers[0].data.foreach_get('uv', uv)
    p, n, uv = p.reshape(-1, 3), n.reshape(-1, 3), uv.reshape(-1, 3, 2)
    for obj in list(bpy.context.scene.objects):
        bpy.data.objects.remove(obj)
    material = gloves(maps)
    for k, (name, grip) in enumerate(GRIPS.items()):
        used, index = np.unique(T[owner == k], return_inverse=True)
        local, at = p[used]-(k*APART, 0, 0), (0, grip['t'], 0)
        obj = mesh_object(name, (local+at)*.001, index.reshape(-1, 3))
        if name == 'Support':
            # Both poses use the same triangles and atlas.
            wide = contact(pump_grip(local), index.reshape(-1, 3), PUMP)
            obj.shape_key_add(name='Basis')
            key = obj.shape_key_add(name='M12')
            key.data.foreach_set('co', ((wide+at)*.001).astype('f').ravel())
        obj.data.normals_split_custom_set_from_vertices(n[used].tolist())
        obj.data.uv_layers.new(name='UVMap').data.foreach_set('uv', uv[owner == k].ravel())
        obj.data.materials.append(material)
        print(f"  {name}: {(owner == k).sum()} triangles")


def main():
    (p, T), detailed, seams, scale, owner = assemble()
    neighbours()
    light = mesh_object('light', p, T)
    unwrap(light, seams, scale)
    emit(light, T, owner, atlas(light, detailed, p, T, owner))
    export('hands')


if __name__ == '__main__':
    main()
