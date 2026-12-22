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


def log(start, end, profile, sides):
    axis = end-start
    u, v = basis(axis.normalized())
    dirs = [u*cos(i*tau/sides)+v*sin(i*tau/sides) for i in range(sides)]
    rings = [[start+axis*t+d*r*rand(.94, 1.06) for d in dirs] for t, r in profile]
    for k, (a, b) in enumerate(zip(rings, rings[1:])):
        lo, hi = [profile[j][0]*axis.length/1700 for j in (k, k+1)]
        for i in range(sides):
            s, t = i/sides, (i+1)/sides
            panel([a[i-1], a[i], b[i], b[i-1]], [(s, lo), (t, lo), (t, hi), (s, hi)],
                  [dirs[i-1], dirs[i], dirs[i], dirs[i-1]])
    return rings[-1]


# The lower bole follows the solid trunk. Spare broken twigs leave sight lines open.
log(-450*Z, 13000*Z, [(0, 306), (.22, 229), (.56, 145), (1, 18)], 10)
for j in range(6):
    angle = j*2.4
    root = Z*rand(630, 3170)
    tip = root+(X*cos(angle)+Y*sin(angle))*rand(340, 790)+Z*rand(-210, 320)
    log(root, tip, [(0, 45), (1, 6)], 3)
    if j % 2:
        log(root.lerp(tip, .66), tip+Z*145+Y*90, [(0, 16), (1, 3)], 3)
finish_tree("Trunk")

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
