"""Winter spruce and scree. Dimensions in millimetres, +Z up."""
from math import cos, sin, tau
from pathlib import Path
from random import Random
import sys

sys.path.insert(0, str(Path(__file__).parent))
from blender_mesh import X, Y, Z, basis, emit, export, face

rng = Random(213)
rand = rng.uniform
uvs = []


def panel(points, uv, normals=None):
    face(points, "ffffff", normals)
    uvs.extend(uv)


def finish_tree(name):
    mesh = emit(name).data
    for loop, uv in zip(mesh.uv_layers.new().data, uvs):
        loop.uv = (uv[0], 1-uv[1])  # Textures are loaded separately, with Three.js vertical flip.
    uvs.clear()


def log(start, end, profile, sides, rng=rng, cut=False):
    axis = end-start
    u, v = basis(axis.normalized())
    dirs = [u*cos(i*tau/sides)+v*sin(i*tau/sides) for i in range(sides)]
    rings = [[start+axis*t+d*r*rng.uniform(.94, 1.06) for d in dirs] for t, r in profile]
    if cut:
        for i, (foot, rim) in enumerate(zip(*rings)):
            foot += (foot-start)*(.1*cos(3*i*tau/sides+.9))
            rim.z += .08*rim.x-.045*rim.y+11*sin(5*i*tau/sides)-12
    # Thin branches need only a narrow strip of bark.
    wrap = 1 if cut else tau*profile[0][1]/1500
    for k, (a, b) in enumerate(zip(rings, rings[1:])):
        lo, hi = [profile[j][0]*axis.length/1500 for j in (k, k+1)]
        for i in range(sides):
            s, t = i*wrap/sides, (i+1)*wrap/sides
            panel([a[i-1], a[i], b[i], b[i-1]], [(s, lo), (t, lo), (t, hi), (s, hi)],
                  [dirs[i-1], dirs[i], dirs[i], dirs[i-1]])
    return rings[-1]


# The lower bole follows the solid trunk. Its roots spread below the knee.
bole = Random(5)
flare = [(0, 338, .17), (.036, 306, .13), (.062, 256, .05), (.22, 225, .015), (.56, 145, .025), (1, 18, 0)]
spokes = [i*tau/11 for i in range(11)]
rings, centres, bark = [], [], []
for t, r, lobes in flare:
    # Three buttress roots taper out as the trunk rises.
    # Keep the original root footprint up to the third ring.
    ripple = .022 if t > .062 else 0
    spread = [r*(1+lobes*cos(3*a+.9+.5*sin(2*a))+ripple*sin(5*a+4*t))*bole.uniform(.95, 1.05) for a in spokes]
    lean = X*60*sin(t*5)+Y*45*sin(t*4)
    centre = Z*(13450*t-450)+lean
    centres.append(centre)
    ring = [centre+(X*cos(a)+Y*sin(a))*q for a, q in zip(spokes, spread)]
    rings.append(ring)
    # Follow the surface around the roots. Each loop still spans exactly one tile.
    run = [0]
    for i in range(11):
        run.append(run[-1]+(ring[i]-ring[i-1]).length)
    bark.append([(u/run[-1]+.045*sin(11*t), t*13450/1500+.03*sin(3*spokes[i-1]+6*t)) for i, u in enumerate(run)])
normals = [[(row[(i+1)%11]-row[i-1]).cross(rings[min(k+1, len(rings)-1)][i]-rings[max(k-1, 0)][i]).normalized()
            for i in range(11)] for k, row in enumerate(rings)]
for k, (a, b) in enumerate(zip(rings, rings[1:])):
    for i in range(11):
        panel([a[i-1], a[i], b[i], b[i-1]], [bark[k][i], bark[k][i+1], bark[k+1][i+1], bark[k+1][i]],
              [normals[k][i-1], normals[k][i], normals[k+1][i], normals[k+1][i-1]])
# Thin dead twigs droop from the bole. They leave sight lines open.
for j in range(7):
    angle = j*2.4 + .5
    out = X*cos(angle) + Y*sin(angle)
    root = Z*bole.uniform(800, 3300) + out*170
    knee = root + out*bole.uniform(150, 260) + Z*bole.uniform(-40, 60)
    tip = knee + (out + Z.cross(out)*bole.uniform(-.6, .6)).normalized()*bole.uniform(120, 330) - Z*bole.uniform(20, 150)
    log(root, knee, [(0, 26), (1, 15)], 4, bole)
    log(knee, tip, [(0, 15), (1, 3)], 3, bole)
finish_tree("Trunk")


def spray(root, tip, span, heavy, angle):
    lo, hi = (.47, 1) if heavy else (0, .46)
    # Allow a full span below the branch on the shortest tree. Keep each
    # low spray intact so its needles leave the same gaps on sloping ground.
    if .88*(min(root.z, tip.z)-span.z) <= 3250:
        points = [root-span*.75, tip-span*.75, tip+span*.25, root+span*.25]
        for p in points:
            p.z = max(2270, p.z)
        panel(points, [(0, lo), (1, lo), (1, hi), (0, hi)])
        return

    # Move the whole spray with the leaning trunk. Keep the original plane
    # so that a branch seen on edge fades as a unit.
    for low, high in zip(centres, centres[1:]):
        if root.z <= high.z:
            offset = low.lerp(high, (root.z-low.z)/(high.z-low.z))-root
            root, tip = root+offset, tip+offset
            break
    start = .77 if heavy else .81
    sway = sin(3*angle+root.z*.002)

    def section(p, width):
        return p-span*(width*start), p+span*(width*(1-start))

    a, d = section(root, .93+.08*sway)
    b, c = section(tip-span*(.08+.055*sway), .93-.12*sway)
    if not heavy or span.length < 1250:
        panel([a, b, c, d], [(0, lo), (1, lo), (1, hi), (0, hi)])
        return
    # The snow loads the outer half more heavily, bending the tip down.
    u = .54+.06*sway
    e, f = section(root.lerp(tip, u)+span*.105, 1.09+.08*sway)
    panel([a, e, f, d], [(0, lo), (u, lo), (u, hi), (0, hi)])
    panel([e, b, c, f], [(u, lo), (1, lo), (1, hi), (u, hi)])


# Start at the same point of the sequence as before, so the crowns keep their layout.
for _ in range(112):
    rng.random()
for variant in range(2):
    # Alternating heavy and light sprays span opposing angles around the leader.
    for j in range(68):
        t = j/68
        angle = j*2.4+rand(-.41, .41)
        radial = X*cos(angle)+Y*sin(angle)
        lateral = Z.cross(radial)
        length = (2650+variant*350)*rand(.69, 1.23)*(1-t)**.56
        root = Z*(3480+9470*t+rand(-220, 220))
        tip = root+radial*length+Z*length*(t*.33+rand(-.36, -.015))
        span = (Z+lateral*rand(-1.8, 1.8)).normalized()*length*.61
        spray(root, tip, span, rng.random() < .63, angle)
    finish_tree("Spruce"+str(variant))

# The rough outer bark meets a shallow sloping cut.
rim = log(-200*Z, 480*Z, [(0, 345), (1, 230)], 9, cut=True)
cut = [X*p.x*.88+Y*p.y*.88+Z*(482+.08*p.x-.045*p.y) for p in rim]
for i in range(9):
    s, t = i/9, (i+1)/9
    panel([rim[i-1], rim[i], cut[i], cut[i-1]], [(s, .45), (t, .45), (t, .48), (s, .48)])
# Two short passes across a pale strip of bark turn its fine breaks into
# weathered arcs around the off-centre heart of the cut.
heart = X*9-Y*8+Z*483.08
grain = [heart.lerp(p, .53+.035*sin(i*2)) for i, p in enumerate(cut)]
for i in range(9):
    s, t = (106+2*sin(i*3))/1024, (117+sin(i*2))/1024
    outer, inner = 1-500/1024, 1-461/1024
    panel([cut[i-1], cut[i], grain[i], grain[i-1]], [(s, outer), (t, outer), (t, inner), (s, inner)])
    panel([grain[i-1], grain[i], heart], [(t, inner), (s, inner), (114/1024, 1-494/1024)])
finish_tree("Stump")

# Most of the fragment lies under a drift. The snow line crosses both
# the broken shoulders and the edges that run down to the buried point.
stone = [
    (969, -215, 45), (212, 837, 82), (-974, 88, 74), (-102, -850, 58),
    (552, -97, 557), (396, 369, 633), (87, 499, 492), (-233, 406, 564),
    (-482, 96, 502), (-268, -305, 562), (324, -310, 568),
    (175, 111, 811), (-138, -81, 690), (0, 0, -700),
]
points = [X*x+Y*y+Z*z for x, y, z in stone]
facets = [((i+1)%4, i, 13) for i in range(4)]
facets.extend([
    (0, 1, 5), (0, 5, 4), (1, 6, 5), (1, 7, 6), (1, 2, 7),
    (2, 8, 7), (2, 9, 8), (2, 3, 9), (3, 10, 9), (3, 0, 10), (0, 4, 10),
    (4, 5, 11), (5, 6, 11), (6, 7, 11), (7, 8, 11), (8, 12, 11),
    (8, 9, 12), (9, 10, 12), (10, 4, 12), (4, 11, 12),
])
normals = []
fans = [[] for _ in points]
for tri in facets:
    a, b, c = [points[i] for i in tri]
    n = (b-a).cross(c-a).normalized()
    normals.append(n)
    for i in tri:
        fans[i].append(n)

# Cleaved faces keep their planes. Soften the worn edges between them.
for tri, n in zip(facets, normals):
    worn = []
    for i in tri:
        plane = sum((m for m in fans[i] if m.dot(n) > .85), Z*0).normalized()
        corner = sum(fans[i], Z*0).normalized()
        worn.append(plane.lerp(corner, .42).normalized())
    face([points[i] for i in tri], "ffffff", worn)
emit("Chip")
export("nature")
