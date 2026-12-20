"""Build the Cold Signal carbine with blender -b --factory-startup -P tools/rifle.py."""
from math import cos, sin, pi, radians, tau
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


ink, dark, oxide, body, flank, crest = finish("Black oxide", .43, .39, "151b21 222a31 2f373f 404a54 505d67 626f7a")
iron, edge, silver = finish("Machined steel", .64, .31, "485562 8997a0 b3bdc2")
orange, ember, chalk = finish("Enamel", .19, .42, "ff6821 c74114 e5e4d9")
black, rubber, grip, pad = finish("Elastomer", .03, .67, "0e1318 20262c 32393e 444c52")
seam, weave, canvas, shell, fold = finish("Ripstop", 0, .87, "171f27 29333a 414f59 596c7b 384956")
glass, = finish("Coated optic", .35, .17, "061626")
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
    slots.append(shades[color])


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


def bolt(p, d, r=3.5):
    turn(p, d, [(0, r, ink), (.6, r, iron), (1.2, r * .78)], iron, 10)
    cylinder(V(p) + 1.18 * d, d, .08, r * .44, ink, 6)


def marks(p, d, radius, angle, length, width, color):
    u, v = basis(d)
    a = radians(angle)
    out = u * cos(a) + v * sin(a)
    box(V(p) + radius * out, (width, length, .32), color, axes=(d.cross(out), d, out))


# Folding stock, cheek riser, hinge and buffer tube.
plate([(0, 10), (20, 13), (31, -8), (22, -111), (0, -110)], -19, 19, rubber, 3)
plate([(18, 7), (168, 7), (156, -23), (39, -96), (20, -102)], -14, 14, oxide, 3)
plate([(30, -29), (117, -29), (44, -77), (30, -75)], -15, 15, ink)
plate([(30, -35), (98, -35), (44, -68), (30, -68)], -15.5, 15.5, dark)
cylinder((0, 80, -7), Y, 192, 15, iron, 16)
turn((0, 0, -7), Y, [(164, 19), (171, 19), (174, 17), (220, 17), (222, 16)], dark, 16)
for t in (226, 237, 248):
    cylinder((0, t, -7), Y, 8, 18, oxide, 16)
plate([(22, -25), (22, 9), (38, 17), (158, 17), (184, 7), (184, -15), (153, -25)], -22, 22, body, 4)
plate([(29, -4), (29, 12), (41, 19), (151, 19), (161, 15), (149, -2)], -23, 23, rubber, 2)
box((0, 264, -6), (46, 24, 54), dark, 3)
cylinder((-21, 265, -33), Z, 55, 7, iron)
for z in (-29, 6):
    cylinder((-21, 265, z), Z, 12, 8, oxide)

# Lower receiver, magwell and magazine.
plate([(270, 0), (510, 0), (510, -57), (443, -75), (427, -70), (413, -37),
       (350, -37), (341, -58), (302, -52), (300, -32), (270, -26)], -20, 20, body, 2.5)
plate([(416, -20), (511, -20), (513, -59), (435, -76)], -23, 23, oxide, 2)
plate([(432, -68), (513, -54), (515, -65), (436, -82)], -25, 25, iron, 1.5)
mag = [(441, -75), (507, -62), (514, -115), (544, -187), (481, -205), (454, -143)]
plate(mag, -17, 17, dark, 3)
for t in (451, 469, 487):
    plate([(t, -84), (t + 11, -82), (t+21, -136), (t+41, -184),
           (t+30, -187), (t+10, -139)], -18, 18, body, 1.5)
plate([(476, -197), (541, -179), (547, -192), (481, -211)], -20, 20, rubber, 2)
plate([(451, -113), (515, -105), (517, -114), (453, -122)], -19, 19, oxide, 1)
plate([(302, -47), (343, -46), (335, -71), (315, -157), (265, -146),
       (281, -121), (298, -67)], -16, 16, rubber, 3)
plate([(305, -66), (330, -70), (310, -144), (281, -139)], -17, 17, grip, 1.8)
for i in range(6):
    box((0, 310 - 3 * i, -78 - 10 * i), (35, 24, 3), rubber)
plate([(342, -60), (346, -74), (407, -74), (418, -40), (424, -40), (411, -80), (339, -80), (335, -60)], -7, 7, oxide, 1)
plate([(378, -35), (390, -35), (383, -53), (387, -64), (379, -59), (376, -50)], -4, 4, iron, 1)

# Split receiver shell, action, selector, charging handle.
plate([(269, -16), (269, 15), (286, 24), (513, 24), (519, 16), (519, -19), (282, -19)], -23, 23, flank, 3)
plate([(276, 9), (288, 21), (506, 21), (511, 16), (511, 6), (298, 6)], -24, 24, body, 1)
box((0, 395, -18), (45, 229, 2), ink)
plate([(307, -12), (324, 5), (465, 5), (472, 0), (467, -12)], -24.1, 24.1, ink)
plate([(323, -9), (333, 2), (460, 2), (463, -2), (459, -9)], -24.5, 24.5, iron)
for t in (332, 369, 453):
    box((0, t, -4), (49.3, 1.6, 10), ink)
box((0, 289, 12), (76, 18, 11), dark, 2)
for side in (-1, 1):
    box((side * 35, 287, 13), (14, 27, 14), oxide, 1.8)
    for t in (280, 285, 290, 295):
        box((side * 35, t, 20), (12, 2.5, 1.1), iron)
    for t, z in [(290, -5), (477, 12), (502, -6)]:
        bolt((side * 23.7, t, z), side * X)
    for t, z in [(304, -24), (394, -28), (490, -44)]:
        bolt((side * 20, t, z), side * X, 4)
    cylinder((side * 20, 344, -29), side * X, 4, 9, dark)
    bolt((side * 24, 344, -29), side * X)
plate([(342, -26), (343, -34), (316, -40), (314, -33)], -26, -22, orange, 1)
box((-24, 422, -18), (7, 13, 31), dark, 1)
box((-28, 421, -11), (5, 19, 14), iron, 1)
for t in range(415, 429, 4):
    box((-31, t, -11), (1, 2, 12), oxide)
for i in range(3):
    plate([(447 + i*8, -52), (452+i*8, -52), (459+i*8, -39), (454+i*8, -39)], -23.25, -23, orange if i==0 else crest)

# Octagonal free-floating fore-end. Open slots between the ribs reveal the barrel.
cylinder((0, 513, 0), Y, 302, 12, dark, 16)
for t in (521, 540, 691, 764, 797):
    cylinder((0, t, 0), Y, 9, 16, iron, 16)
cross = [(-27, -13), (-15, -26), (15, -26), (27, -13), (27, 13), (15, 25), (-15, 25), (-27, 13)]
for a, b in [(516, 548), (774, 787)]:
    plate(cross, a, b, oxide, 2, (X, Z, Y))
    for side in (-1, 1):
        bolt((side*27, a+7, -5), side*X)
box((0, 661, 22), (31, 230, 6), body, 1)
box((0, 661, -23), (31, 230, 6), body, 1)
for s in (-1, 1):
    for z in (-1, 1):
        plate([(s*27, z*6), (s*27, z*13), (s*15, z*25), (s*11, z*21), (s*21, z*11), (s*21, z*6)],
              545, 776, body, .9, (X, Z, Y))
    for t in range(548, 774, 38):
        plate([(t, -9), (t+10, -9), (t+17, 9), (t+7, 9)], min(20*s,27*s), max(20*s,27*s), body, .8)
    for t in range(552, 774, 19):
        box((s*20.8, t, 19.45), (7, 12, .45), ink, axes=((X*s-Z).normalized(), Y, (X*s+Z).normalized()))
    for t in (534, 541):
        box((s*27.1, t, 0), (.6, 3, 19), orange)
box((0, 535, 25), (18, 504, 6), dark)
for t in list(range(295, 523, 10)) + list(range(533, 786, 10)):
    plate([(-8, 26), (8, 26), (11, 29), (9, 32), (-9, 32), (-11, 29)],
          t, t+6, body if t < 523 else oxide, axes=(X, Z, Y))
box((0, 638, -27), (29, 114, 8), rubber, 1.5)

# Muzzle lock, heat shield and recessed end cap.
turn((0, 0, 0), Y, [(787, 13), (795, 13), (798, 19), (814, 19), (816, 22), (821, 22)], oxide, 18)
turn((0, 0, 0), Y, [(801, 20), (812, 20)], iron, 40, False, teeth=1.7)
turn((0, 0, 0), Y, [(815, 19), (818, 23, dark), (829, 23, orange), (832, 23, ink),
                    (834, 22), (844, 24), (958, 24), (965, 23, dark), (990, 23),
                    (997, 21, iron), (1000, 19, ink), (1000, 9), (992, 9)], oxide, 24, False)
cylinder((0, 991, 0), Y, 1, 10, black, 24)
for t in (845, 853, 951, 968, 977, 986):
    turn((0, 0, 0), Y, [(t, 24.4), (t+2.5, 24.4)], ink, 24, False)
for a in range(0, 360, 30):
    marks((0, 903, 0), Y, 24, a, 76, 6, dark)
    marks((0, 869, 0), Y, 24.2, a, 7, 3, iron)

# Low cantilever mount and split rings.
optic = V((0, 0, 73))
box((0, 409, 34), (32, 144, 10), dark, 1.5)
plate([(345, 38), (471, 38), (478, 54), (450, 54), (444, 46), (377, 46), (372, 54), (350, 54)],
      -12, 12, flank, 1.8)
for t in (362, 461):
    box((0, t, 33), (39, 29, 14), oxide, 1.5)
    bolt((-19.5, t, 33), -X, 5.6)
    box((0, t, 51), (29, 21, 16), body, 2)
    turn(optic, Y, [(t-11, 19), (t-9, 22), (t+9, 22), (t+11, 19)], body, 24)
    for s in (-1, 1):
        box((s*21, t, 73), (11, 20, 10), oxide, 1)
        box((s*23, t, 73), (7.2, 20.2, 1.1), ink)
        for y in (t-5, t+5):
            bolt((s*22, y, 78), Z, 2.9)

# Ocular, main tube and objective bell.
turn(optic, Y, [(280, 23), (284, 26), (306, 26), (312, 24), (335, 24), (345, 17),
                (480, 17), (498, 23), (526, 23), (530, 22), (530, 19, ink), (523, 19)], oxide, 32, False)
cylinder(optic+522*Y, Y, 1, 19.2, glass, 32)
turn(optic, Y, [(502, 23.5), (504, 23.5)], orange, 32, False)
turn(optic, Y, [(510, 23.6), (524, 23.6)], rubber, 48, False, teeth=.9)
turn(optic, Y, [(281, 21.4, ink), (277, 21.4, iron), (275, 22.2, rubber), (275, 26.7),
                (277, 28), (287, 28), (289, 27), (289, 25.8)], rubber, 40, False)
turn(optic, Y, [(289.2, 26), (291, 26.5, orange), (293.4, 26.5, ember), (294, 26)], dark, 32, False)
turn(optic, Y, [(295, 26.7), (306, 26.7)], dark, 72, False, teeth=1.4)
turn(optic, Y, [(280, 19.8, dark), (278, 20, iron), (278, 21.5, ink), (281, 22)], iron, 40, False)

# Opaque coated lens. The radial tint stays visible even with no environment map.
def lens(x, z):
    d = (x*x + z*z) ** .5
    sky = max(0, .38 + z*.62 - x*.16)
    shine = max(0, 1 - ((x+.54)**2 + (z-.47)**2) * 3) ** 2
    rim = max(0, (d-.68)*3) * max(0, x-z)
    rgb = (8+sky*18+shine*49+rim*36, 16+sky*53+shine*96+rim*24, 27+sky*74+shine*103+rim*43)
    return ''.join('%02x' % round(v) for v in rgb)


rings = []
for k in range(1, 7):
    ring = []
    for i in range(40):
        x, z = sin(i*tau/40) * k/6, cos(i*tau/40) * k/6
        ring.append((optic + V((x*21.5, 279.6 + .043*k*k, z*21.5)), lens(x, z), V((x*.15, -1, z*.15)).normalized()))
    for i in range(40):
        patch = [ring[i], ring[i-1]]
        if rings:
            patch += [rings[-1][i-1], rings[-1][i]]
        else:
            patch += [(optic + Y*279.6, lens(0, 0), -Y)]
        face([p for p,c,n in patch], glass, [n for p,c,n in patch], [c for p,c,n in patch])
    rings.append(ring)

# Magnification dial, throw tab and witness paint.
turn(optic, Y, [(310, 24), (311, 27), (320, 27), (321, 28), (334, 28), (336, 24)], dark, 32, False)
turn(optic, Y, [(322, 29.5), (333, 29.5)], grip, 64, False, teeth=1.7)
for i in range(32):
    marks(optic + Y*315, Y, 27.07, i*11.25, 6 if i%4==0 else 3, 1 if i%4==0 else .6, chalk if i%4==0 else edge)
marks(optic + Y*307, Y, 26.85, -45, 7, 2, orange)
axis = V((-.65, 0, .76)).normalized()
box(optic+Y*327+axis*33, (10, 12, 16), oxide, 1.5, (Y.cross(axis), Y, axis))
box(optic+Y*327+axis*40.8, (7, 9, 1.4), orange, .5, (Y.cross(axis), Y, axis))
box((0, 411, 73), (40, 39, 39), oxide, 4)
for d in (Z, -X, X):
    p = optic + 411 * Y
    turn(p, d, [(17, 17), (20, 18), (23, 18), (24, 16, ink), (26, 16), (27, 17),
                (34, 17), (35, 18), (45, 18), (46, 17, body), (46, 14, ink), (45.3, 13)], dark, 24, False)
    cylinder(p+d*44, d, 1.4, 13.3, oxide, 24)
    turn(p, d, [(35, 19.2), (44, 19.2)], iron, 56, False, teeth=1.3)
    turn(p, d, [(24.3, 16.3), (25.7, 16.3)], orange, 24, False)
    for i in range(24):
        marks(p+d*30, d, 17.1, i*15, 5.8 if i%3==0 else 2.9, .9, chalk if i%3==0 else edge)
    marks(p+d*21, d, 18.1, -45, 4, 2, orange)
    # Paired peaks milled into the cap.
    for i in (-4, 3):
        plate([(i-6, -4), (i, 5), (i+6, -4), (i+3, -4), (i, .5), (i-3, -4)],
              45.4, 45.6, orange if i < 0 else crest, axes=(Y, d.cross(Y), d), origin=p)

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


wrist = V((-70, 578, -84))
arm = V((.76, .32, .72)).normalized()
up = arm.cross(Y).normalized()
across = up.cross(arm)
loft([(wrist+arm*t, r*1.07, r, color) for t,r,color in [
    (-282,83,fold), (-220,80,shell), (-178,75,shell), (-151,80,fold), (-136,72,shell),
    (-122,70,shell), (-108,76,fold), (-94,64,shell), (-84,67,shell), (-66,64,fold),
    (-55,54,fold), (-50,58,shell), (-36,58,fold), (-29,45,weave)]], Y, shell, 20, True)
loft([(wrist+arm*t, r*1.06, r, color) for t,r,color in [
    (-45,50,seam), (-34,50,weave), (-29,45,rubber), (-25,46,grip), (-21,46,rubber),
    (-18,44,rubber), (1,42,seam), (5,42,weave), (9,40,weave), (18,35,weave)]], Y, weave, 20)
strap = (up * .7 - across * .71).normalized()
strap_x = strap.cross(arm)
box(wrist-arm*10+strap*43, (46, 24, 6), seam, 2, (strap_x, arm, strap))
box(wrist-arm*10+strap*46, (39, 17, 3), grip, 1.3, (strap_x, arm, strap))
for i in (-1, 0, 1):
    box(wrist-arm*10+strap*47.6+strap_x*(i*8), (4, 11, .8), orange if i==-1 else crest, axes=(strap_x,arm,strap))

# Heel, palm and reinforced web between thumb and index.
loft([((-79,574,-94),34,32), ((-62,584,-72),41,35), ((-50,598,-55),47,36),
      ((-35,609,-44),49,33), ((-18,620,-41),48,23), ((0,627,-42),44,18),
      ((16,629,-43),39,11)], Y, weave, 16)
loft([((-72,565,-69),21,17), ((-60,570,-51),30,23), ((-49,581,-32),33,22),
      ((-41,595,-18),34,19), ((-31,610,-14),27,15), ((-27,621,-13),18,11)], Y, grip, 14)
loft([((-54,575,-41),20,18), ((-48,583,-24),23,21), ((-43,594,-8),21,19),
      ((-40,607,4),18,17), ((-38,621,10),16,15,seam), ((-37,625,11),15,14),
      ((-35,640,14),15,14,grip), ((-32,653,15),14,13,rubber),
      ((-28,663,14),11,10,rubber), ((-26,669,13),5,5)], X, canvas, 14)
loft([((-52,585,-11),11,6), ((-53,593,1),13,9), ((-51,604,12),13,8),
      ((-48,615,18),11,7), ((-46,619,19),9,4)], (X+Z).normalized(), rubber)
loft([((-47,627,17),9,4), ((-46,633,20),11,6), ((-43,646,22),11,6),
      ((-40,651,22),8,3)], (X+Z).normalized(), rubber)
for i in range(4):
    # Fingers curl from the underside up the far side of the handguard.
    t = 662 - 22*i
    end = (9,13,7,-2)[i]
    loft([((-13,t-4,-46),11,12), ((8,t,-45),12,13), ((22,t,-41),12,13,grip),
          ((34,t,-31),11,12,seam), ((37,t,-25),10,11), ((39,t,-15),11,12),
          ((38,t,end-7),11,11,rubber), ((34,t,end),10,10,rubber), ((30,t,end+5),6,6)], Y, weave, 10)

mesh = bpy.data.meshes.new("Kestrel 04")
mesh.from_pydata(verts, [], faces)
mesh.update()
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
out = Path(__file__).resolve().parents[1] / 'assets' / 'rifle.glb'
out.parent.mkdir(exist_ok=True)
print(f"{len(verts)} vertices, {len(mesh.loop_triangles)} triangles")
bpy.ops.export_scene.gltf(filepath=str(out), export_format='GLB', export_yup=True,
                          export_animations=False, export_vertex_color='MATERIAL')
