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


def log(start, end, profile, sides, rng=rng):
    axis = end-start
    u, v = basis(axis.normalized())
    dirs = [u*cos(i*tau/sides)+v*sin(i*tau/sides) for i in range(sides)]
    rings = [[start+axis*t+d*r*rng.uniform(.94, 1.06) for d in dirs] for t, r in profile]
    for k, (a, b) in enumerate(zip(rings, rings[1:])):
        lo, hi = [profile[j][0]*axis.length/1700 for j in (k, k+1)]
        for i in range(sides):
            s, t = i/sides, (i+1)/sides
            panel([a[i-1], a[i], b[i], b[i-1]], [(s, lo), (t, lo), (t, hi), (s, hi)],
                  [dirs[i-1], dirs[i], dirs[i], dirs[i-1]])
    return rings[-1]


# The lower bole follows the solid trunk. Its roots spread below the knee.
bole = Random(5)
flare = [(0, 338, .17), (.036, 306, .13), (.062, 256, .05), (.22, 229, 0), (.56, 145, 0), (1, 18, 0)]
spokes = [i*tau/11 for i in range(11)]
rings = []
for t, r, lobes in flare:
    # Three buttress roots fade into the round trunk.
    spread = [r*(1 + lobes*cos(3*a + .9 + .5*sin(2*a)))*bole.uniform(.95, 1.05) for a in spokes]
    lean = X*60*sin(t*5) + Y*45*sin(t*4)
    rings.append(([Z*(13450*t - 450) + lean + (X*cos(a) + Y*sin(a))*q for a, q in zip(spokes, spread)], t*13450/1700))
outward = [(X*cos(a) + Y*sin(a)).normalized() for a in spokes]
for (a, lo), (b, hi) in zip(rings, rings[1:]):
    for i in range(11):
        s, t = i/11, (i+1)/11
        panel([a[i-1], a[i], b[i], b[i-1]], [(s, lo), (t, lo), (t, hi), (s, hi)],
              [outward[i-1], outward[i], outward[i], outward[i-1]])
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
        points = [root-span*.75, tip-span*.75, tip+span*.25, root+span*.25]
        # Even on the shortest tree (.88 scale) foliage starts above standing eyes.
        for p in points:
            p.z = max(2270, p.z)
        lo, hi = (.47, 1) if rng.random() < .63 else (0, .46)
        panel(points, [(0, lo), (1, lo), (1, hi), (0, hi)])
    finish_tree("Spruce"+str(variant))

rim = log(-200*Z, 480*Z, [(0, 345), (1, 230)], 9)
panel(rim, [(.5+p.x/540, .5+p.y/540) for p in rim])
finish_tree("Stump")

for i in range(6):
    a, b = i*tau/6, (i+1)*tau/6
    p, q = (X*cos(a)+Y*sin(a))*1000, (X*cos(b)+Y*sin(b))*1000
    face([p, q, Z*810+X*280], "ffffff")
    face([q, p, -Z*700], "ffffff")
emit("Chip")
export("nature")
