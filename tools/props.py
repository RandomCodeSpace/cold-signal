"""Blender terminals and fixtures. -Y faces the player. Parts match the collision blocks."""
from math import atan2, cos, radians, sin
from pathlib import Path
import sys

sys.path.insert(0, str(Path(__file__).parent))
from mathutils.bvhtree import BVHTree
from blender_mesh import (V, X, Y, Z, box, cylinder, emit, export, face, faces, finish, plate,
                          rod, shade, slots, turn, verts)

finish("Painted metal", .18, .64, "")
ink, rubber, iron, steel, silver = "10161c", "272e32", "424b4c", "707c7b", "adb9b3"
slate, panel, olive, green = "414f55", "627276", "3e4c45", "68705d"
chalk, orange, red, amber = "e5edef", "e15428", "a43319", "ffc258"
teal, warm = "67ffcd", "ffe0a0"
sides = (-1, 1)


decals = []


def decal(p, w, h, color, u=X, v=Z):
    """A flat slot, label or lamp just above the panel behind it."""
    p, a, b = V(p), u*w/2, v*h/2
    decals.append(([p-a-b, p+a-b, p+a+b, p-a+b], color))


def paint():
    for points, color in decals:
        face(points, color)
    decals.clear()


def buried(tree, indices):
    """Test whether a face lies inside the other closed forms, by winding number."""
    points = [verts[i] for i in indices]
    center = sum(points, V())/len(points)
    d = (points[1]-points[0]).cross(points[2]-points[1]).normalized()
    samples = [center]
    for a, b in zip(points, points[1:] + points[:1]):
        steps = int((b-a).length/.04) + 1
        samples += [a.lerp(b, i/steps).lerp(center, t) for i in range(steps) for t in (.02, .2, .45, .7)]
    for p in samples:
        depth = 0
        p = p + d*.0004
        while (hit := tree.ray_cast(p, d))[1]:
            depth += 1 if hit[1].dot(d) > 0 else -1
            p = hit[0] + d*.00001
        if depth < 1:
            return False
    return True


def prop(name, reach=.17):
    # Fittings overlap the panels that carry them. Drop the faces nobody can see.
    tree = BVHTree.FromPolygons(verts, faces)
    keep = [not buried(tree, f) for f in faces]
    for data in (faces, slots):
        data[:] = [item for item, seen in zip(data, keep) if seen]
    paint()
    shade([emit(name)], reach)


def lit(name):
    # The game draws these faces without shading, in one batch with its other lamps.
    paint()
    emit(name + "Lit")


def screw(x, y, z, r=9):
    cylinder((x, y, z), -Y, 6, r, silver, 6)


# Both desk parts share this profile. The deck slopes 110 mm over 560 mm.
tilt = atan2(110, 560)
along, normal = V((0, cos(tilt), sin(tilt))), V((0, -sin(tilt), cos(tilt)))


def deck(x, s, size, color, lift=0, bevel=0):
    w, d, h = size
    box(V((x, -500, 890)) + along*s + normal*(lift + h/2), (w, d, h), color, bevel, (X, along, normal))


def knob(x, s, r, h, color):
    p = V((x, -500, 890)) + along*s
    turn(p, normal, [(0, r*1.35, ink), (6, r*1.35, color), (6, r), (h, r*.86)], color, 10)
    deck(x, s + r*.4, (r*.24, r*.9, 4), chalk, h)


def carcass(half):
    plate([(-474, 70), (-474, 868), (-500, 868), (-500, 890), (60, 1000), (500, 1000), (500, 70)],
          -half, half, slate, 10)
    box((0, 0, 40), (2*half-70, 800, 84), ink)
    for s in sides:
        box((s*(half-22), -486, 468), (44, 30, 800), iron)
        for y in (-442, 442):
            cylinder((s*(half-70), y, -30), Z, 104, 32, steel, 6)
    # Rear service panel.
    box((0, 502, 530), (2*half-160, 14, 700), panel)
    for i in range(6):
        decal((0, 512, 330 + i*38), half, 17, ink, -X)


# Center section with the screen and keyboard.
carcass(550)
for x in (-255, 255):
    box((x, -487, 470), (478, 26, 742), panel)
    for z in (150, 790):
        for s in sides:
            screw(x + 212*s, -500, z)
for i in range(9):
    decal((255, -504, 240 + i*36), 330, 17, ink)
box((255, -501, 690), (240, 8, 84), ink)
box((255, -505, 690), (212, 8, 18), amber)
box((-255, -501, 690), (300, 10, 92), ink)
rod((-375, -516, 690), (-135, -516, 690), 13, silver)
box((-255, -501, 300), (330, 8, 220), slate)
for i in range(5):
    decal((-375 + i*60, -508, 225), 34, 24, orange if i == 4 else ink)
deck(-95, 205, (600, 262, 14), ink, 0)
for row in range(4):
    for i in range(14):
        special = i in (0, 13) or (row == 3 and i > 11)
        deck(-95 + (i-6.5)*41 + row*4 - 6, 164 + row*47, (33, 38, 15), panel if special else steel, 14)
for x, w in ((-338, 60), (-262, 70), (-95, 238), (72, 70), (146, 58)):
    deck(x, 112, (w, 38, 15), panel, 14)
deck(305, 190, (158, 210, 16), rubber, 0)
turn(V((305, -500, 890)) + along*215 + normal*14, normal, [(0, 46), (14, 44), (28, 32), (35, 13)], orange, 12)
for x in (267, 343):
    deck(x, 118, (58, 34, 10), steel, 16)
for s in (128, 212, 296):
    knob(462, s, 22, 27, iron)
deck(-470, 215, (92, 240, 10), ink, 0)
for i in range(4):
    cylinder(V((-492, -500, 890)) + along*(135 + i*54) + normal*10, normal, 32, 6, silver, 6)
# Screen case. The display sits 40 mm behind the front frame.
box((0, 45, 1344), (1090, 120, 712), rubber, 16)
box((0, 180, 1344), (850, 170, 520), slate, 40)
for z, h in ((1645, 72), (1036, 92)):
    box((0, -39, z), (1090, 62, h), iron, 8)
for s in sides:
    box((s*512, -39, 1344), (66, 62, 640), iron)
    box((s*546, 40, 1344), (14, 150, 480), ink)
    plate([(-150, 1700), (-10, 1700), (-10, 1250), (-60, 1250)], s*546-6, s*546+6, rubber)
box((0, -80, 1700), (1104, 150, 16), rubber)
for x in range(-420, -180, 52):
    decal((x, -74, 1036), 34, 26, ink)
for x in range(-280, 281, 70):
    decal((x, 269, 1344), 30, 330, ink, -X)
for s in sides:
    box((s*170, 60, 1000), (120, 190, 40), iron)
for i, x in enumerate((-90, 0, 90)):
    path = [(x, 255, 1210), (x*1.5, 372, 1130), (x*1.6, 400, 1012), (x*1.3, 512, 960), (x*.6, 520, 800)]
    for a, b in zip(path, path[1:]):
        rod(a, b, 15 - i*2, rubber if i != 1 else orange, 6)
box((0, 512, 790), (210, 40, 74), iron)
prop("Console")
decal((400, -74, 1036), 24, 16, teal)
for i, c in enumerate((teal, amber, amber, teal)):
    p = V((-448, -500, 890)) + along*(135 + i*54) + normal*12
    decal(p + normal*2, 15, 15, c, X, along)
lit("Console")


# Equipment bay, stretched to fill each end of a wide desk.
carcass(500)
for z, h in ((725, 226), (505, 180)):
    box((0, -486, z), (886, 26, h), panel)
    for s in sides:
        rod((s*395, -522, z-h*.3), (s*395, -522, z+h*.3), 11, silver, 6)
        for q in sides:
            box((s*395, -508, z+q*h*.3), (22, 34, 18), silver)
for i in range(4):
    decal((-165, -503, 660 + i*42), 330, 20, ink)
box((190, -501, 725), (250, 10, 150), ink)
for x in (130, 250):
    turn((x, -505, 728), -Y, [(0, 53), (9, 53), (9, 44, chalk), (6, 44, chalk)], silver, 14)
    rod((x, -514, 716), (x+22, -514, 752), 3, orange, 4)
for i in range(7):
    box((-270 + i*70, -501, 505), (42, 10, 104), slate if i % 3 else iron)
    decal((-270 + i*70, -510, 480), 24, 18, orange if i == 5 else ink)
box((0, -486, 262), (886, 24, 268), iron)
for i in range(6):
    decal((0, -502, 172 + i*35), 730, 16, ink)
deck(80, 232, (640, 310, 10), ink, 0)
for row in range(2):
    for i in range(7):
        p = V((-170 + i*83, -500, 890)) + along*(180 + row*120) + normal*10
        cylinder(p, normal, 7, 15, steel, 6)
        rod(p, p + normal*36 + along*(13 if (i*3 + row) % 4 else -13), 6, orange if i == 6 else silver, 5)
# Post for the status lamp, then a clipboard and a vent on the flat rear.
turn((-100, -180, 940), Z, [(0, 46), (24, 46), (34, 27), (96, 27)], iron, 10)
box((-330, 270, 1006), (230, 320, 12), olive)
box((-330, 262, 1014), (196, 270, 5), chalk)
box((-330, 412, 1020), (90, 34, 18), silver)
for i in range(5):
    decal((-335, 190 + i*38, 1019), 150 - i % 2 * 40, 8, steel, X, Y)
box((180, 280, 1003), (480, 300, 14), iron)
for i in range(6):
    decal((180, 175 + i*42, 1013), 420, 18, ink, X, Y)
prop("Bay")
turn((-100, -180, 1036), Z, [(0, 24), (36, 24), (52, 12)], teal, 10)
for i in range(7):
    decal(V((-170 + i*83, -500, 890)) + along*118 + normal*13, 20, 14, amber if i in (2, 6) else teal, X, along)
lit("Bay")


# Field radio on its transit case.
box((0, 0, 244), (1650, 750, 428), green, 24)
box((0, 0, 710), (1650, 750, 462), green, 24)
box((0, 0, 466), (1690, 790, 40), iron)
box((0, 0, 948), (1700, 800, 46), rubber)
box((0, 0, 24), (1690, 790, 60), rubber, 12)
for s in sides:
    for y in sides:
        box((s*806, y*356, 484), (88, 88, 900), iron)
        for z in (120, 420, 560, 880):
            screw(s*806, y*398 if y < 0 else 392, z, 11)
        box((s*560, y*392, 455), (118, 34, 124), steel)
        box((s*560, y*408, 470), (62, 16, 78), ink)
        cylinder((s*600, y*250, -60), Z, 80, 60, rubber, 8)
    # Folding side handles.
    box((s*838, 0, 700), (24, 330, 130), iron)
    rod((s*846, -115, 700), (s*846, 115, 700), 14, rubber, 6)
box((0, -388, 680), (1420, 26, 412), iron)
box((0, -399, 680), (1360, 14, 366), ink)
for i in range(9):
    box((-440 + i*110, -378, 235), (56, 22, 230), olive)
box((0, -379, 90), (1440, 12, 26), orange)
for i in range(9):
    box((-440 + i*110, 378, 235), (56, 22, 230), olive)
box((0, 379, 700), (900, 14, 260), iron)
# Receiver: display on the left and tuning controls on the right.
box((-50, 58, 1294), (1100, 260, 612), slate, 18)
for z, h in ((1569, 64), (1046, 118)):
    box((-50, -110, z), (1100, 84, h), panel, 9)
box((-586, -110, 1310), (32, 84, 560), panel)
box((386, -110, 1310), (228, 84, 560), panel, 9)
for z, r in ((1440, 52), (1300, 37)):
    turn((386, -150, z), -Y, [(0, r*1.35, ink), (7, r*1.35, iron), (7, r), (42, r*.88)], iron, 14, teeth=3)
    box((386, -193, z + r*.45), (7, 4, r*.8), chalk)
for i in range(4):
    box((310 + i*50, -155, 1206), (32, 12, 30), orange if i == 3 else ink)
for i in range(4):
    decal((386, -156, 1145 - i*23), 166, 10, ink)
for i in range(9):
    box((-520 + i*48, -154, 1046), (31, 12, 40), ink)
for x in (-30, 60, 150):
    cylinder((x, -152, 1046), -Y, 18, 21, silver, 8)
    cylinder((x, -166, 1046), -Y, 8, 13, ink, 8)
for s in sides:
    x = -50 + s*572
    for a, b in (((x, -150, 1020), (x, -205, 1060)), ((x, -205, 1060), (x, -205, 1540)), ((x, -205, 1540), (x, -150, 1580))):
        rod(a, b, 13, steel, 6)
    rod((x*.62, 60, 1590), (x*.62, 60, 1650), 11, steel, 6)
rod((-385, 60, 1650), (324, 60, 1650), 17, rubber)
for i in range(7):
    decal((-350 + i*100, 192, 1300), 44, 420, ink, -X)
# Handset and coiled lead.
rod((-650, -300, 1012), (-360, -300, 1012), 25, ink)
for x in (-650, -360):
    turn((x, -300, 970), Z, [(0, 48), (34, 52), (62, 34)], ink, 10)
lead = [(-318, -300, 1000)] + [(-290 + i*24, -262 + i*14 + (22 if i % 2 else -22), 992) for i in range(7)] + [(-30, -166, 1046)]
for a, b in zip(lead, lead[1:]):
    rod(a, b, 9, rubber, 5)
# Whip antenna.
box((600, 0, 985), (170, 190, 40), iron)
turn((600, 0, 1000), Z, [(0, 58), (46, 58, rubber), (60, 40), (150, 34, steel), (160, 21), (228, 21, ink),
     (236, 12), (760, 9, orange), (820, 9, ink), (1240, 5)], rubber, 8)
prop("Radio")
for i, c in enumerate((teal, amber)):
    decal((250, -155, 1064 - i*36), 18, 16, c)
turn((600, 0, 2234), Z, [(0, 13), (14, 17), (28, 8)], orange, 8)
lit("Radio")


# Wall cabinet. The back is at Y=0 and the sign covers the plate at the top.
box((0, -12, 1170), (1200, 24, 2000), rubber)
for s in sides:
    box((s*590, -148, 1170), (24, 296, 2000), slate)
box((0, -148, 182), (1200, 296, 24), slate)
plate([(0, 2160), (0, 2226), (-60, 2226), (-336, 2182), (-336, 2160)], -622, 622, slate, 6)
box((-114, -140, 960), (24, 270, 1540), iron)
box((0, -140, 1950), (1160, 276, 420), slate, 5)
box((0, -283, 1950), (1160, 22, 376), iron)
for x in (-560, 560):
    for z in (1790, 2110):
        screw(x, -294, z)
# Closed section.
box((240, -262, 960), (680, 24, 1530), panel)
for i in range(9):
    plate([(-272, 1390 + i*32), (-290, 1394 + i*32), (-276, 1412 + i*32)], 60, 420, iron)
box((-40, -284, 960), (52, 22, 210), ink)
turn((-40, -292, 1000), -Y, [(0, 20), (24, 20)], silver, 8)
box((-40, -312, 966), (24, 18, 124), silver)
plate([(120, 1130), (360, 1130), (240, 1330)], -280, -274, amber, 0, (X, Z, Y))
plate([(252, 1294), (208, 1224), (236, 1224), (222, 1160), (276, 1238), (246, 1238), (264, 1294)], -286, -279, ink, 0, (X, Z, Y))
for i in range(3):
    box((130 + i*110, -278, 860), (76, 12, 76), ink)
box((240, -277, 470), (440, 8, 300), slate)
for z in (300, 640):
    for x in (50, 430):
        screw(x, -280, z)
for z in (330, 1600):
    box((584, -270, z), (22, 34, 90), silver)
# Open section with three breaker rails, wiring and the main switch.
box((-350, -30, 960), (440, 14, 1500), iron)
for row, z in enumerate((1530, 1240, 950)):
    box((-350, -52, z), (430, 30, 46), silver)
    for i in range(5):
        x = -510 + i*80
        off = (row, i) in ((0, 3), (2, 1))
        box((x, -110, z), (70, 120, 156), steel if row != 1 else panel, 5)
        box((x, -178, z + (-22 if off else 22)), (26, 40, 34), orange if off else chalk)
        rod((x, -80, z + 78), (x + (12 if i % 2 else -10), -70, z + 145), 8,
            (red, amber, ink)[(i + row) % 3], 5)
box((-350, -84, 1395), (430, 60, 34), ink)
box((-350, -84, 1105), (430, 60, 34), ink)
box((-350, -90, 610), (330, 130, 330), ink, 10)
box((-350, -160, 610), (270, 18, 270), iron)
for x in (-430, -270):
    rod((x, -166, 560), (x, -240, 690), 13, silver, 6)
rod((-450, -240, 690), (-250, -240, 690), 26, red)
for i, x in enumerate((-480, -410, -340, -270)):
    rod((x, -80, 440), (x + 18, -70, 205), 13, (red, amber, ink, orange)[i], 5)
# The door rests against the wall beside the case.
swing = radians(170)
across, out = V((cos(swing), -sin(swing), 0)), V((sin(swing), cos(swing), 0))
hinge = V((-604, -296, 960))
box(hinge + across*236, (464, 22, 1500), panel, 0, (across, out, Z))
for s in sides:
    box(hinge + across*236 + Z*s*715 + out*15, (450, 16, 32), iron, 0, (across, out, Z))
box(hinge + across*240 + out*18 - Z*190, (300, 26, 330), slate, 0, (across, out, Z))
box(hinge + across*240 + out*24 - Z*60, (250, 10, 250), chalk, 0, (across, out, Z))
for i in range(4):
    decal(hinge + across*240 + out*32 - Z*(20 + i*20), 200 - i % 2*50, 8, steel, -across)
box(hinge + across*428 + out*20, (34, 34, 160), silver, 0, (across, out, Z))
for z in (330, 960, 1590):
    cylinder((-606, -296, z - 60), Z, 120, 15, steel, 8)
# Conduits into the wall and floor.
for x in (-380, 60, 190):
    rod((x, -52, 2200), (x, -52, 2510), 27, steel)
    rod((x, -52, 2494), (x, 40, 2550), 27, steel)
    box((x, -40, 2380), (92, 60, 30), iron)
for x in (-330, 330):
    rod((x, -80, -40), (x, -80, 180), 36, rubber)
prop("Cabinet", .13)
for i, c in enumerate((teal, teal, orange)):
    decal((130 + i*110, -287, 860), 46, 46, c)
for row, z in enumerate((1530, 1240, 950)):
    for i in range(5):
        if (row, i) not in ((0, 3), (2, 1)):
            decal((-510 + i*80, -173, z - 40), 18, 12, teal)
lit("Cabinet")


# Fixed door frame of the supply room.
for s in sides:
    box((s*930, 0, 1240), (120, 460, 2480), slate, 12)
    for y in sides:
        box((s*930, y*232, 1240), (74, 14, 2330), iron)
        for z in (180, 900, 1560, 2260):
            screw(s*930, y*239 if y < 0 else 234, z, 13)
        for i in range(4):
            decal((s*930, y*243, 460 + i*104), 74, 52, amber, -X*y, Z + X*(.65*s))
    box((s*872, 0, 1220), (10, 300, 2440), ink)
box((0, 0, 2490), (2100, 580, 160), slate, 14)
box((0, -292, 2446), (1830, 26, 26), iron)
box((0, -292, 2518), (1830, 26, 26), iron)
box((0, 292, 2490), (1700, 12, 86), iron)
for x in (-990, 990):
    screw(x, -290, 2490, 17)
box((0, 0, 6), (1760, 330, 28), steel)
for x in range(-800, 801, 100):
    box((x, 0, 22), (40, 290, 8), iron)
prop("Frame")

# Sliding shutter, thinner than the wall that hides it.
for i in range(12):
    z = 60 + i*199
    plate([(-46, z), (-104, z+34), (-104, z+158), (-46, z+192), (46, z+192), (104, z+158), (104, z+34), (46, z)],
          -845, 845, panel if i % 4 else slate)
for s in sides:
    box((s*862, 0, 1230), (76, 236, 2460), iron, 9)
    for y in sides:
        for z in (240, 860, 1720, 2300):
            screw(s*862, y*118 if y < 0 else 114, z, 11)
box((0, 0, 42), (1720, 236, 84), rubber, 8)
box((0, 0, 2424), (1720, 236, 72), iron, 8)
box((0, 0, 1420), (1330, 236, 530), iron, 9)
box((0, 0, 1420), (1262, 242, 462), ink)
for y in sides:
    box((-640, y*92, 860), (170, 46, 330), iron)
    box((-640, y*104, 860), (112, 28, 262), ink)
    rod((-640, y*112, 760), (-640, y*112, 960), 14, silver)
    box((640, y*100, 880), (150, 38, 210), slate)
    turn((640, y*112, 910), Y*y, [(0, 38), (9, 34)], silver, 10)
    box((640, y*120, 906), (9, 5, 32), ink)
    for i in range(14):
        decal((-780 + i*120, y*121, 44), 56, 40, amber, -X*y)
prop("Shutter", .1)

# Supply locker with a slotted back rack. The case rests on its top.
box((0, 14, 425), (2560, 950, 770), slate, 14)
box((0, 20, 44), (2440, 880, 90), ink)
box((0, 0, 848), (2680, 1040, 74), rubber, 13)
for s in sides:
    for y in (-456, 456):
        box((s*1262, y, 415), (84, 84, 800), iron)
for i, x in enumerate((-815, 0, 815)):
    for z, h in ((625, 290), (270, 370)):
        box((x, -470, z), (780, 40, h), panel)
        box((x, -492, z+h*.2), (300, 12, 66), ink)
        rod((x-120, -506, z+h*.2), (x+120, -506, z+h*.2), 12, silver, 6)
        decal((x-285, -495, z+h*.2), 120, 62, chalk)
        box((x+318, -492, z+h*.2), (46, 10, 46), orange if i == 1 and h > 300 else steel)
box((0, 460, 1300), (2640, 100, 60), iron, 8)
for z in (930, 1735):
    box((0, 460, z), (2640, 110, 70), iron, 9)
for x in (-1290, -430, 430, 1290):
    box((x, 460, 1300), (64, 124, 900), iron, 8)
for x in (-860, 0, 860):
    box((x, 478, 1320), (800, 40, 800), slate)
    for i in range(6):
        decal((x, 454, 1010 + i*55), 680, 20, ink)
        decal((x, 454, 1390 + i*55), 680, 20, ink)
prop("Shelf")

# Lamp post. The lens throws light toward -Y.
box((0, 0, 14), (330, 330, 68), iron, 8)
for sx in sides:
    for sy in sides:
        cylinder((sx*125, sy*125, 44), Z, 26, 17, silver, 6)
for u, v in ((X, Y), (Y, X)):
    plate([(-150, 46), (-60, 250), (60, 250), (150, 46)], -9, 9, iron, 0, (u, Z, v))
turn((0, 0, 40), Z, [(0, 92), (900, 88, iron), (915, 97), (965, 97, slate), (980, 80), (5180, 60, iron),
     (5190, 78), (5290, 78, slate), (5300, 56), (5500, 52)], slate, 10)
box((0, -90, 640), (92, 24, 270), iron)
screw(0, -100, 740, 8)
rod((0, 30, 5290), (0, -210, 5590), 34, slate)
box((0, -40, 5560), (150, 300, 80), iron, 12)
# Hood: a sloped cover, side cheeks and cooling ribs around a recessed lens.
plate([(170, 5520), (170, 5640), (60, 5722), (-250, 5700), (-420, 5560), (-420, 5528)], -455, 455, slate, 14)
for s in sides:
    plate([(150, 5440), (150, 5600), (-400, 5560), (-400, 5490)], s*438-11, s*438+11, slate)
    rod((s*300, 120, 5590), (s*90, 40, 5480), 17, iron, 6)
box((0, 156, 5490), (880, 22, 110), slate)
box((0, -414, 5520), (906, 24, 56), slate)
for x in range(-320, 321, 80):
    plate([(110, 5660), (60, 5752), (-210, 5736), (-250, 5690)], x-8, x+8, iron)
prop("Lamp")
box((0, -128, 5508), (830, 500, 36), warm)
lit("Lamp")

export("props")
