"""Blender terminals and fixtures. -Y faces the player. Parts match the collision blocks."""
from math import atan2, cos, radians, sin
from pathlib import Path
from random import Random
import sys

sys.path.insert(0, str(Path(__file__).parent))
from blender_mesh import (V, X, Y, Z, assemble, blend, block, chips, cord, cylinder, emit, export, face, finish,
                          lifted, loft, rod, rounded, split, stencil, tile, turn, weather)

finish("Painted metal", .18, .64, "")
ink, rubber, iron, steel, silver = "10161c", "272e32", "424b4c", "707c7b", "a4afa9"
slate, panel, olive, green = "414f55", "627276", "3e4c45", "5c6451"
chalk, orange, red, amber = "d3d9d8", "d2512a", "94301c", "e0a94e"
teal, warm = "67ffcd", "ffe0a0"
primer, rust = "8d948f", "5a3826"
sides = (-1, 1)
rng = Random(53)
queue = []


def late(make, *args):
    """Paint, labels and chips go on after the hidden faces are gone."""
    queue.append((make, args))


def decal(p, w, h, color, u=X, v=Z):
    """A flat slot, label or lamp just above the panel behind it."""
    p, a, b = V(p), u*w/2, v*h/2
    late(face, [p-a-b, p+a-b, p+a+b, p-a+b], color)


def vent(p, w, h, u=X, v=Z):
    # The lower edge of a punched slot catches some light.
    p, a, b = V(p), u*w/2, v*h/2
    lip = blend(ink, slate, .54)
    late(face, [p-a-b, p+a-b, p+a+b, p-a+b], ink, None,
         [lip, lip, ink, ink] if w > h else [lip, ink, ink, lip])


def worn(color, size):
    if max(size) < 220 or color not in (slate, panel, iron, green, steel, olive):
        return 0
    return .31 if max(size) > 790 else .14


def box(p, size, color, bevel=0, axes=(X, Y, Z)):
    block(p, size, color, bevel, axes, worn(color, size))


def plate(path, lo, hi, color, bevel=0, axes=(Y, Z, X), origin=(0, 0, 0)):
    rounded(path, lo, hi, color, bevel, axes, origin, worn(color, (hi-lo,)))


def pad(p, size, color, inset=5, axes=(X, Z, -Y)):
    """A pressed or screwed plate. By default it faces the player."""
    tile(p, size, color, inset, axes, worn(color, size), True)


def knocks(a, b, up, out=-Y, color=primer, count=6, size=7, spread=12):
    late(chips, rng, a, b, up, out, color, round(count*.5), size*1.25, spread)


def streak(x, y, z, w, h, base, color=rust):
    """Rust or dirt that runs down from a fitting."""
    late(face, [V((x-w*.3, y, z-h)), V((x+w*.2, y, z-h*.92)), V((x+w/2, y, z)), V((x-w/2, y, z))], base, None,
         [base, base, blend(base, color, .55), blend(base, color, .55)])


def hinge(x, y, z, h, r=9, color=steel):
    cylinder((x, y, z - h/2), Z, h, r, color, 6)


def paint():
    for make, args in queue:
        make(*args)
    queue.clear()


def prop(name, reach=.2, grid=850):
    split(grid)
    return assemble(name, paint, reach)


def lit(name):
    # The game draws these faces without shading, in one batch with its other lamps.
    lifted(paint, 1.6)
    emit(name + "Lit")


def screw(x, y, z, r=9, out=-Y):
    turn((x, y, z), out, [(0, r), (5, r*.6)], silver, 5)


# Both desk parts share this profile. The deck slopes 110 mm over 560 mm.
tilt = atan2(110, 560)
along, normal = V((0, cos(tilt), sin(tilt))), V((0, -sin(tilt), cos(tilt)))


def deck(x, s, size, color, lift=0, bevel=0):
    w, d, h = size
    box(V((x, -500, 890)) + along*s + normal*(lift + h/2), (w, d, h), color, bevel, (X, along, normal))


def key(x, s, w, color):
    # Taper the key into a shallow dish, with darker sides down in the gap.
    center = V((x, -500, 890)) + along*s + normal*13
    rim = [(-1, -1), (1, -1), (1, 1), (-1, 1)]
    base = [center + X*(a*w/2) + along*(19*b) for a, b in rim]
    top = [center + X*(a*(w/2-3)) + along*(16*b) + normal*16 for a, b in rim]
    face(base[::-1], color)
    face(top, color, [(normal - along*b*.14).normalized() for _, b in rim])
    shade = blend(color, ink, .57)
    for i in range(4):
        face([base[i-1], base[i], top[i], top[i-1]], color, None, [shade, shade, color, color])


def knob(x, s, r, h, color):
    p = V((x, -500, 890)) + along*s
    turn(p, normal, [(0, r*1.29, ink), (6, r*1.27, steel), (9, r*.94), (h, r*.82)], color, 12)
    deck(x, s + r*.4, (r*.24, r*.9, 4), chalk, h)


def carcass(half):
    plate([(-474, 70), (-474, 868), (-500, 868), (-500, 890), (60, 1000), (500, 1000), (500, 70)],
          -half, half, slate, 12)
    box((0, 0, 40), (2*half-70, 800, 84), ink)
    for s in sides:
        pad((s*(half-24), -485, 468), (44, 800, 32), iron, 6)
        for y in (-442, 442):
            cylinder((s*(half-70), y, -30), Z, 104, 32, steel, 6)
        # A pressed panel stiffens the side skin.
        tile((s*(half+1), -20, 470), (820, 680, 10), slate, 5, (Y, Z, X*s), 0, True)
        knocks((s*(half-22), -501.4, 90), (s*(half-22), -501.4, 850), X*s, -Y, primer, 7, 7, 16)
    knocks((-half+20, -500.2, 879), (half-20, -500.2, 879), Z, -Y, primer, 9, 7, 6)
    # Rear service panel.
    pad((0, 502, 530), (2*half-160, 700, 14), panel, 5, (-X, Z, Y))
    for s in sides:
        for z in (210, 850):
            screw(s*(half-110), 508, z, 11, Y)
    for i in range(6):
        vent((0, 510, 330 + i*38), half, 17, -X)


# Center section with the screen and keyboard.
carcass(550)
for x in (-255, 255):
    pad((x, -488, 470), (478, 742, 28), panel, 7)
    outer = x + (228 if x > 0 else -228)
    for z in (180, 760):
        hinge(outer, -503, z, 78)
    knocks((x-225, -502.4, 112), (x+225, -502.4, 112), Z, -Y, primer, 6, 8, 20)
    knocks((x-225, -502.4, 830), (x+225, -502.4, 830), -Z, -Y, primer, 4, 7, 14)
    for z in (150, 790):
        for s in sides:
            screw(x + 206*s, -500, z)
for i in range(9):
    vent((255, -504, 240 + i*36), 330, 17)
pad((255, -504, 690), (240, 84, 10), ink, 4)
decal((255, -509.4, 706), 208, 15, amber)
late(stencil, "DANGER", (255, -509.4, 676), 25, amber)
pad((-255, -503, 690), (300, 92, 12), iron, 5)
decal((-255, -509.4, 690), 262, 60, ink)
for x in (-365, -145):
    pad((x, -511, 690), (22, 34, 28), steel, 4)
rod((-365, -522, 690), (-145, -522, 690), 9, silver)
pad((-255, -504, 300), (330, 220, 12), slate, 5)
for x in (-400, -110):
    for z in (212, 388):
        screw(x, -508, z, 7)
late(stencil, "UNIT 07", (-255, -510.4, 345), 46, chalk)
for i in range(5):
    decal((-375 + i*60, -511, 245), 34, 24, orange if i == 4 else ink)
deck(-95, 205, (600, 262, 14), ink, 0)
for row in range(4):
    for i in range(14):
        special = i in (0, 13) or (row == 3 and i > 11)
        key(-95 + (i-6.5)*41 + row*4 - 6, 164 + row*47, 35, panel if special else "89918b")
for x, w in ((-338, 60), (-262, 70), (-95, 238), (72, 70), (146, 58)):
    key(x, 112, w, panel)
deck(305, 190, (158, 210, 16), rubber, 0)
turn(V((305, -500, 890)) + along*215 + normal*14, normal,
     [(0, 45), (14, 41), (26, 33), (34, 20), (38, 6)], orange, 14)
for x in (267, 343):
    deck(x, 118, (58, 34, 10), steel, 16)
for s in (128, 212, 296):
    knob(462, s, 22, 27, iron)
deck(-470, 215, (92, 240, 10), ink, 0)
for i in range(4):
    p = V((-492, -500, 890)) + along*(135 + i*54) + normal*9
    turn(p, normal, [(0, 12, steel), (6, 10, iron), (7, 4), (32, 7)], silver, 6)
# Screen case. The display sits 40 mm behind the front frame.
box((0, 45, 1344), (1090, 120, 712), rubber, 16)
box((0, 180, 1344), (850, 170, 520), slate, 40)
for z, h in ((1645, 72), (1036, 92)):
    box((0, -39, z), (1090, 62, h), iron, 9)
    for s in sides:
        screw(s*512, -69, z, 10)
for s in sides:
    # The posts stand behind the rails, so that no faces share a plane.
    box((s*511, -38, 1344), (62, 56, 640), iron, 9)
    # A dark lip leads down to the glass.
    decal((s*476, -20, 1344), 40, 536, ink, Y*-s)
    box((s*546, 40, 1344), (14, 150, 480), ink)
    plate([(-150, 1700), (-10, 1700), (-10, 1250), (-60, 1250)], s*536, s*551, rubber)
box((0, -80, 1700), (1104, 150, 16), rubber, 5)
for x in range(-420, -180, 52):
    decal((x, -74, 1036), 34, 26, ink)
for x in range(-280, 281, 70):
    vent((x, 269, 1344), 30, 330, -X)
for s in sides:
    box((s*170, 60, 1000), (120, 190, 40), iron)
for i, x in enumerate((-90, 0, 90)):
    # Keep one axis through each bend so the cable does not twist over the rear edge.
    r = 12 - i
    path = [(x, 255, 1210), (x*1.25, 330, 1196), (x*1.5, 384, 1130), (x*1.6, 405, 1051),
            (x*1.5, 437, 1010+r), (x*1.4, 476, 1005+r), (x*1.28, 504, 995+r),
            (x*1.16, 521, 972), (x*.8, 522, 855), (x*.6, 515, 800)]
    loft([(p, r, r) for p in path], X, orange if i == 1 else rubber, 5)
box((0, 512, 790), (210, 40, 74), iron)
weather(prop("Console"), -30, 330, "5a554c", .6)
decal((400, -74, 1036), 24, 16, teal)
for i, c in enumerate((teal, amber, amber, teal)):
    p = V((-448, -500, 890)) + along*(135 + i*54) + normal*12
    decal(p + normal*2, 15, 15, c, X, along)
lit("Console")


# Equipment bay, stretched to fill each end of a wide desk.
carcass(500)
for z, h in ((725, 226), (505, 180)):
    pad((0, -488, z), (886, h, 28), panel, 6)
    for s in sides:
        for q in sides:
            screw(s*425, -501, z + q*(h/2 - 22), 8)
    knocks((-430, -502.4, z-h/2+6), (430, -502.4, z-h/2+6), Z, -Y, primer, 6, 7, 14)
    for s in sides:
        rod((s*395, -522, z-h*.3), (s*395, -522, z+h*.3), 11, silver, 6)
        for q in sides:
            pad((s*395, -508, z+q*h*.3), (24, 20, 34), steel, 4)
for i in range(4):
    vent((-165, -503, 660 + i*42), 330, 20)
pad((190, -503, 725), (264, 164, 12), iron, 5)
decal((190, -509.4, 725), 244, 144, ink)
for x in (130, 250):
    turn((x, -505, 728), -Y, [(0, 54), (12, 53), (13, 46), (7, 44, chalk), (6.5, 2, chalk)], silver, 16)
    for i in range(7):
        a = radians(210 - i*40)
        decal((x + 36*cos(a), -512, 728 + 36*sin(a)), 9, 3, ink, V((cos(a), 0, sin(a))), V((-sin(a), 0, cos(a))))
    rod((x, -514, 716), (x+22, -514, 752), 2.4, orange, 4)
    turn((x, -511, 728), -Y, [(0, 6), (5, 4)], ink, 6)
for i in range(7):
    pad((-270 + i*70, -499, 505), (46, 108, 24), slate if i % 3 else iron, 4)
    decal((-270 + i*70, -511.6, 480), 24, 18, orange if i == 5 else ink)
pad((0, -487, 262), (886, 268, 26), iron, 6)
for s in sides:
    for z in (150, 374):
        screw(s*425, -499, z, 8)
for i in range(6):
    vent((0, -501, 172 + i*35), 730, 16)
deck(80, 232, (640, 310, 10), ink, 0)
for row in range(2):
    for i in range(7):
        p = V((-170 + i*83, -500, 890)) + along*(180 + row*94) + normal*9
        turn(p, normal, [(0, 15), (9, 12)], steel, 6)
        lever = (normal*36 + along*(13 if (i*3 + row) % 4 else -13)).normalized()
        turn(p, lever, [(0, 4, steel), (30, 7), (38, 5)], orange if i == 6 else silver, 5)
# Post for the status lamp, then a clipboard and a vent on the flat rear.
turn((-100, -180, 940), Z, [(0, 35), (26, 35, steel), (34, 27), (96, 27)], iron, 10)
tile((-330, 270, 1003), (230, 320, 18), olive, 4, wear=.12, closed=True)
box((-330, 262, 1014), (196, 270, 5), chalk)
box((-330, 412, 1020), (90, 34, 18), silver)
for i in range(5):
    decal((-335, 190 + i*38, 1019), 150 - i % 2 * 40, 8, steel, X, Y)
box((180, 280, 1003), (480, 300, 14), iron)
for i in range(6):
    vent((180, 175 + i*42, 1013), 420, 18, X, Y)
weather(prop("Bay"), -30, 330, "5a554c", .6)
turn((-100, -180, 1036), Z, [(0, 24), (35, 24), (46, 19), (52, 10)], teal, 12)
for i in range(7):
    decal(V((-170 + i*83, -500, 890)) + along*118 + normal*13, 20, 14, amber if i in (2, 6) else teal, X, along)
lit("Bay")


# Field radio on its transit case.
box((0, 0, 244), (1650, 750, 428), green, 24)
box((0, 0, 710), (1650, 750, 462), green, 24)
box((0, 0, 466), (1690, 790, 40), iron, 7)
box((0, 0, 948), (1700, 800, 46), blend(rubber, slate, .42), 10)
box((0, 0, 24), (1690, 790, 60), rubber, 12)
for s in sides:
    for y in sides:
        box((s*806, y*356, 484), (88, 88, 900), iron, 12)
        knocks((s*806-40*s, y*400.6, 60), (s*806-40*s, y*400.6, 900), X*s, Y*y, primer, 8, 8, 60)
        if y < 0:
            for z in (120, 420, 560, 880):
                screw(s*806, -399, z, 11)
        # Over-centre latch across the seam.
        pad((s*560, y*386, 440), (122, 110, 42), iron, 6, (X*-y, Z, Y*y))
        pad((s*560, y*407, 456), (74, 122, 20), steel, 4, (X*-y, Z, Y*y))
        rod((s*560-28, y*411, 500), (s*560-28, y*411, 540), 5, silver, 5)
        rod((s*560+28, y*411, 500), (s*560+28, y*411, 540), 5, silver, 5)
        pad((s*560, y*394, 552), (94, 36, 48), steel, 5, (X*-y, Z, Y*y))
        cylinder((s*600, y*250, -60), Z, 80, 60, rubber, 5)
    # Folding side handles.
    pad((s*834, 0, 700), (330, 130, 32), iron, 5, (Y, Z, X*s))
    for y in (-115, 115):
        pad((s*854, y, 700), (26, 40, 30), steel, 4, (Y, Z, X*s))
    rod((s*863, -115, 700), (s*863, 115, 700), 10, rubber, 7)
pad((0, -390, 680), (1420, 412, 30), iron, 6)
decal((0, -406, 680), 1360, 366, ink)
for i in range(9):
    pad((-440 + i*110, -374, 235), (60, 232, 32), green, 9)
decal((0, -376.4, 90), 1440, 22, orange)
knocks((-700, -377.4, 82), (700, -377.4, 82), Z, -Y, primer, 12, 9, 18)
late(stencil, "R-107 M", (610, -376.4, 330), 46, "b9bba6")
for i in range(9):
    decal((-440 + i*110, 376.4, 235), 40, 210, green, -X)
pad((0, 380, 700), (900, 260, 18), iron, 5, (-X, Z, Y))
# Receiver: display on the left and tuning controls on the right.
box((-50, 58, 1285), (1100, 260, 630), slate, 18)
for z, h in ((1569, 64), (1038, 134)):
    box((-50, -110, z), (1100, 84, h), panel, 9)
box((-586, -110, 1310), (32, 78, 560), panel, 6)
for x in (-586, 486):
    for z in (1562, 1052):
        screw(x + (8 if x < 0 else -10), -152, z, 9)
box((384, -110, 1310), (224, 78, 560), panel, 9)
for z, r in ((1440, 52), (1300, 37)):
    turn((386, -146, z), -Y, [(0, r*1.24, ink), (11, r, rubber), (40, r*.96, steel), (47, r*.81)], iron, 18)
    for i in range(9):
        a = radians(225 - i*33.75)
        decal((386 + r*1.55*cos(a), -152.6, z + r*1.55*sin(a)), 9, 3, chalk, V((cos(a), 0, sin(a))), V((-sin(a), 0, cos(a))))
    box((386, -193, z + r*.45), (7, 4, r*.8), chalk)
for i in range(4):
    pad((310 + i*50, -154, 1206), (34, 32, 20), orange if i == 3 else rubber, 4)
for i in range(4):
    vent((386, -156, 1145 - i*23), 166, 10)
for i in range(9):
    pad((-520 + i*48, -154, 1046), (33, 42, 20), rubber, 4)
for x in (-30, 60, 150):
    turn((x, -149, 1046), -Y, [(0, 22), (23, 21), (16, 13)], steel, 10)
    cylinder((x, -161, 1046), -Y, 8, 14, ink, 8)
for s in sides:
    x = -50 + s*572
    seat = -50 + s*532
    cord([(seat, -136, 1020), (x, -174, 1034), (x, -201, 1060), (x, -205, 1080),
          (x, -205, 1520), (x, -201, 1540), (x, -174, 1566), (seat, -136, 1580)], 12, steel, 6)
    rod((x*.62, 60, 1590), (x*.62, 60, 1650), 11, steel, 6)
rod((-385, 60, 1650), (324, 60, 1650), 17, rubber)
for i in range(7):
    vent((-350 + i*100, 192, 1300), 44, 420, -X)
# Handset and coiled lead.
receiver = blend(rubber, ink, .38)
loft([((-505 + x, -300, h), w, r) for x, h, w, r in
      [(-142, 1010, 28, 19), (-112, 1028, 26, 18), (-73, 1037, 21, 16),
       (73, 1037, 21, 16), (112, 1028, 26, 18), (142, 1010, 28, 19)]], Y, receiver, 8)
for x in (-650, -360):
    turn((x, -300, 970), Z, [(0, 49, ink), (13, 53), (33, 49), (54, 33), (61, 19)], receiver, 12)
# Each turn rests on the top of the flight case. The free end rises into the left socket.
lead = [(-322, -300, 999), (-307, -299, 988), (-297, -293, 980)]
for i in range(25):
    angle = radians(i*45)
    lead.append((-290 + i*6, -282 + i*2 + 16*sin(angle), 992 - 14*cos(angle)))
lead += [(-136, -222, 980), (-112, -216, 986), (-72, -217, 1010), (-45, -211, 1035), (-30, -194, 1046), (-30, -166, 1046)]
cord(lead, 7, receiver, 4)
# Whip antenna.
box((600, 0, 985), (170, 190, 40), iron)
turn((600, 0, 1000), Z, [(0, 58), (46, 58, rubber), (60, 40), (150, 34, steel), (160, 21), (228, 21, ink),
     (236, 12), (760, 9, orange), (820, 9, ink), (1240, 5)], rubber, 8)
weather(prop("Radio"), -20, 420, "5a554c", .7)
for i, c in enumerate((teal, amber)):
    decal((250, -155, 1064 - i*36), 18, 16, c)
turn((600, 0, 2234), Z, [(0, 13), (14, 17), (28, 8)], orange, 8)
lit("Radio")


# Wall cabinet. The back is at Y=0 and the sign covers the plate at the top.
# Each sheet ends a little inside the next one, so that no faces share a plane.
box((0, -12, 1170), (1196, 24, 2000), rubber)
for s in sides:
    box((s*590, -148, 1170), (24, 291, 1994), slate)
box((0, -148, 188), (1190, 286, 24), slate)
plate([(-5, 2160), (-5, 2226), (-60, 2226), (-336, 2182), (-336, 2160)], -622, 622, slate, 6)
box((-114, -140, 960), (24, 270, 1540), iron)
box((0, -140, 1950), (1160, 276, 420), slate, 5)
pad((0, -281, 1950), (1160, 376, 24), iron, 6)
for x in (-560, 560):
    for z in (1790, 2110):
        screw(x, -294, z)
# Closed section.
pad((240, -262, 960), (680, 1530, 24), panel, 7)
# A pressed border stiffens the door. A gasket shows around it.
for z in (218, 1702):
    decal((240, -274.6, z), 640, 5, ink)
for x in (-78, 562):
    decal((x, -274.6, 960), 5, 1484, ink)
knocks((-90, -275.4, 204), (570, -275.4, 204), Z, -Y, primer, 9, 9, 40)
knocks((-92, -275.4, 760), (-92, -275.4, 1200), X, -Y, primer, 9, 7, 22)
for x, z, h in ((50, 300, 90), (430, 300, 70), (76, 1390, 160), (404, 1390, 130)):
    streak(x, -275 if z > 700 else -281.6, z, 10, h, panel if z > 700 else slate)
late(stencil, "400 V", (240, -275.4, 1090), 58, ink)
late(stencil, "B 2", (240, -275.4, 742), 46, chalk)
for i in range(9):
    plate([(-272, 1390 + i*32), (-290, 1394 + i*32), (-276, 1412 + i*32)], 60, 420, iron)
pad((-40, -284, 960), (58, 220, 20), iron, 5)
decal((-40, -294.6, 948), 34, 176, ink)
turn((-40, -292, 1026), -Y, [(0, 22), (6, 22), (9, 16), (22, 15)], silver, 10)
box((-40, -311, 972), (22, 14, 132), silver, 5)
turn((-40, -294, 868), -Y, [(0, 11), (4, 11), (5, 3, ink)], steel, 8)
plate([(120, 1130), (360, 1130), (240, 1330)], -280, -274, amber, 0, (X, Z, Y))
plate([(252, 1294), (208, 1224), (236, 1224), (222, 1160), (276, 1238), (246, 1238), (264, 1294)], -286, -279, ink, 0, (X, Z, Y))
for i in range(3):
    turn((130 + i*110, -272, 860), -Y, [(0, 42), (12, 37)], steel, 16)
    decal((130 + i*110, -277.6, 800), 62, 22, chalk)
    decal((130 + i*110, -278.4, 800), 44, 5, ink)
pad((240, -277, 470), (440, 300, 9), slate, 4)
for z in (300, 640):
    for x in (50, 430):
        screw(x, -280, z)
for z in (330, 1600):
    hinge(586, -283, z, 118, 10)
    pad((556, -276, z), (44, 96, 8), steel, 3)
# Open section with three breaker rails, wiring and the main switch.
box((-350, -30, 960), (440, 14, 1500), iron)
for row, z in enumerate((1530, 1240, 950)):
    box((-350, -52, z), (430, 30, 46), silver)
    for i in range(5):
        x = -510 + i*80
        off = (row, i) in ((0, 3), (2, 1))
        pad((x, -99, z), (72, 156, 142), "929a92" if row != 1 else "818f8a", 7)
        decal((x, -170.8, z), 36, 74, ink)
        direction = -1 if off else 1
        axis = V((0, .36*direction, 1)).normalized()
        pad((x, -177, z + 18*direction), (26, 29, 36), orange if off else "c6cac0", 4, (X, axis, X.cross(axis)))
        bend = 12 if i % 2 else -10
        cord([(x, -80, z + 74), (x + bend*.4, -80, z + 108),
              (x + bend, -70, (1746, 1395, 1105)[row])], 8, (red, amber, ink)[(i + row) % 3], 5)
box((-350, -84, 1395), (430, 60, 34), ink)
box((-350, -84, 1105), (430, 60, 34), ink)
box((-350, -90, 610), (330, 130, 330), ink, 10)
pad((-350, -160, 610), (270, 270, 18), iron, 6)
late(stencil, "MAIN", (-350, -169.6, 520), 44, chalk)
for x in (-430, -270):
    lever = V((0, -91, 135))
    turn((x, -149, 555), lever.normalized(), [(0, 18, iron), (36, 20, steel), (41, 11), (lever.length, 11)], silver, 8)
loft([((x, -240, 690), r, r) for x, r in
      [(-460, 17), (-455, 25), (-444, 27), (-410, 23), (-290, 23), (-256, 27), (-245, 25), (-240, 17)]],
     Y, blend(red, orange, .28), 12)
for i, x in enumerate((-480, -410, -340, -270)):
    bend = [(x, -80, 454), (x, -93, 380), (x + 4 - 2*i, -96, 310),
            (x + 19 - 10*i, -79, 248), (x + 26 - 14*i, -70, 192)]
    cord(bend, 13, (red, amber, ink, orange)[i], 6)
# The door rests against the wall beside the case.
swing = radians(170)
across, out = V((cos(swing), -sin(swing), 0)), V((sin(swing), cos(swing), 0))
edge = V((-604, -296, 960))
box(edge + across*236, (464, 22, 1500), panel, 6, (across, out, Z))
for s in sides:
    box(edge + across*236 + Z*s*715 + out*15, (450, 16, 32), iron, 4, (across, out, Z))
box(edge + across*240 + out*15 - Z*190, (300, 24, 330), slate, 7, (across, out, Z))
box(edge + across*240 + out*20 - Z*60, (250, 19, 250), chalk, 0, (across, out, Z))
for i in range(4):
    decal(edge + across*240 + out*32 - Z*(20 + i*20), 200 - i % 2*50, 8, steel, -across)
box(edge + across*428 + out*20, (34, 34, 160), silver, 5, (across, out, Z))
for z in (330, 960, 1590):
    hinge(-606, -296, z, 130, 15)
# Conduits into the wall and floor.
for x in (-380, 60, 190):
    rod((x, -52, 2200), (x, -52, 2510), 27, steel)
    rod((x, -52, 2494), (x, 40, 2550), 27, steel)
    pad((x, -44, 2380), (92, 30, 90), iron, 5)
    turn((x, -52, 2222), Z, [(0, 40), (16, 40), (22, 32), (40, 32)], iron, 8)
for x in (-330, 330):
    rod((x, -80, -40), (x, -80, 180), 36, rubber)
weather(prop("Cabinet", .16), 150, 520, "5a4c40", .6)
for i, c in enumerate((teal, teal, orange)):
    turn((130 + i*110, -283, 860), -Y, [(0, 31), (10, 25)], c, 16)
for row, z in enumerate((1530, 1240, 950)):
    for i in range(5):
        if (row, i) not in ((0, 3), (2, 1)):
            decal((-510 + i*80, -173, z - 40), 18, 12, teal)
lit("Cabinet")


# Fixed door frame of the supply room.
for s in sides:
    box((s*930, 0, 1240), (120, 460, 2480), slate, 12)
    for y in sides:
        pad((s*930, y*232, 1240), (78, 2330, 16), iron, 5, (X*-y, Z, Y*y))
        knocks((s*930-36, y*240.8, 90), (s*930-36, y*240.8, 1300), X, Y*y, primer, 5, 9, 60)
        for z in (180, 900, 1560, 2260):
            screw(s*930, y*239, z, 13, Y*y)
        for i in range(4):
            decal((s*930, y*240.6, 460 + i*104), 66, 48, amber, -(X + Z*(.55*s))*y)
    box((s*872, 0, 1220), (10, 300, 2440), ink)
box((0, 0, 2490), (2100, 580, 160), slate, 14)
box((0, -292, 2446), (1830, 26, 26), iron)
box((0, -292, 2518), (1830, 26, 26), iron)
box((0, 292, 2490), (1700, 12, 86), iron)
for x in (-990, 990):
    screw(x, -290, 2490, 17)
tile((0, 0, 6), (1760, 330, 28), steel, 6, wear=.23, closed=True)
for x in range(-800, 801, 100):
    plate([(-20, 17), (-15, 26), (15, 26), (20, 17)], -145, 145, iron, 0, (X, Z, Y), (x, 0, 0))
weather(prop("Frame", .2, 900), 0, 420, "5a554c", .7)

# Sliding shutter, thinner than the wall that hides it.
for i in range(12):
    z = 60 + i*199
    # A 2 mm overlap keeps the sky out of the joints at grazing angles.
    plate([(-64, z), (-104, z+25), (-104, z+175), (-64, z+201), (64, z+201), (104, z+175), (104, z+25), (64, z)],
          -845, 845, panel if i % 4 else blend(slate, panel, .42))
for s in sides:
    box((s*862, 0, 1230), (76, 236, 2460), iron, 10)
    for y in sides:
        knocks((s*828, y*118.8, 90), (s*828, y*118.8, 1200), X*s, Y*y, primer, 6, 9, 40)
    for y in sides:
        for z in (240, 860, 1720, 2300):
            screw(s*862, y*118, z, 11, Y*y)
box((0, 0, 44), (1720, 230, 80), rubber, 8)
box((0, 0, 2420), (1720, 230, 72), iron, 8)
box((0, 0, 1420), (1330, 236, 530), iron, 9)
box((0, 0, 1420), (1262, 242, 462), ink)
for y in sides:
    pad((-640, y*98, 860), (174, 334, 36), iron, 7, (X*-y, Z, Y*y))
    decal((-640, y*117, 860), 116, 266, ink, X*-y)
    for z in (752, 968):
        pad((-640, y*121, z), (30, 34, 32), steel, 4, (X*-y, Z, Y*y))
    rod((-640, y*132, 760), (-640, y*132, 960), 9, silver, 8)
    pad((640, y*102, 880), (154, 214, 28), slate, 6, (X*-y, Z, Y*y))
    turn((640, y*112, 910), Y*y, [(0, 38), (9, 34)], silver, 16)
    box((640, y*120, 906), (9, 5, 32), ink)
    for i in range(14):
        decal((-780 + i*120, y*116.4, 44), 56, 40, amber, -X*y)
weather(prop("Shutter", .14, 1200), 20, 640, "5a554c", .7)

# Supply locker with a slotted back rack. The case rests on its top.
box((0, 14, 425), (2560, 950, 770), slate, 14)
box((0, 20, 44), (2440, 880, 90), ink)
box((0, 0, 856), (2680, 1040, 108), rubber, 13)
for s in sides:
    for y in (-456, 456):
        box((s*1262, y, 415), (84, 84, 800), iron)
for i, x in enumerate((-815, 0, 815)):
    for z, h in ((625, 290), (270, 370)):
        pad((x, -472, z), (780, h, 40), panel, 7)
        pad((x, -493, z+h*.2), (300, 70, 10), iron, 4)
        decal((x, -498.6, z+h*.2), 272, 46, ink)
        knocks((x-370, -492.8, z-h/2+8), (x+370, -492.8, z-h/2+8), Z, -Y, primer, 3, 9, 16)
        grip = -508 if z > 500 else -518
        cord([(x+a, y, z+h*.2) for a, y in [(-121, -490), (-110, grip), (110, grip), (121, -490)]], 10, silver, 6)
        decal((x-285, -492.8, z+h*.2), 120, 62, chalk)
        for j in range(2):
            decal((x-290, -493.6, z+h*.2 + 12 - j*22), 90 - j*34, 7, ink)
        pad((x+318, -491, z+h*.2), (46, 46, 18), orange if i == 1 and h > 300 else steel, 4)
pad((0, 460, 1300), (2640, 60, 100), iron, 8)
for z in (930, 1735):
    pad((0, 460, z), (2640, 70, 110), iron, 9)
for x in (-1290, -430, 430, 1290):
    pad((x, 460, 1300), (64, 900, 124), iron, 8)
for x in (-860, 0, 860):
    box((x, 478, 1320), (800, 40, 800), slate)
    for i in range(6):
        vent((x, 454, 1010 + i*55), 680, 20)
        vent((x, 454, 1390 + i*55), 680, 20)
weather(prop("Shelf", .2, 900), 0, 300, "5a554c", .6)

# Lamp post. The lens throws light toward -Y.
box((0, 0, 14), (330, 330, 68), "7c7f7b", 14)
box((0, 0, 50), (290, 290, 14), iron, 3)
for sx in sides:
    for sy in sides:
        turn((sx*122, sy*122, 56), Z, [(0, 19), (16, 18), (17, 9, steel), (30, 8)], silver, 6, smooth=False)
for u, v in ((X, Y), (Y, X)):
    plate([(-150, 46), (-60, 250), (60, 250), (150, 46)], -9, 9, iron, 0, (u, Z, v))
turn((0, 0, 40), Z, [(0, 92), (900, 88, iron), (915, 97), (965, 97, slate), (980, 80), (5180, 60, iron),
     (5190, 78), (5290, 78, slate), (5300, 56), (5500, 52)], slate, 10)
pad((0, -90, 640), (96, 280, 26), iron, 5)
for z in (524, 756):
    screw(0, -102, z, 8)
hinge(-46, -98, 640, 90, 6)
late(stencil, "17", (0, -103.6, 660), 60, amber)
# A conduit climbs the post to the lamp.
rod((96, 0, 60), (92, 0, 1500), 12, iron, 6)
rod((92, 0, 1500), (70, 0, 1560), 12, iron, 6)
for z in (300, 800, 1300):
    pad((92, 0, z), (40, 16, 34), steel, 3, (Y, Z, X))
knocks((-40, -93.4, 130), (40, -93.4, 460), Z, -Y, rust, 6, 9, 60)
rod((0, -30, 5290), (0, 153, 5484), 27, slate)
box((0, -40, 5560), (150, 300, 80), iron, 12)
# Hood: a sloped cover, side cheeks and cooling ribs around a recessed lens.
plate([(170, 5520), (170, 5640), (60, 5722), (-250, 5700), (-420, 5560), (-420, 5528)], -455, 455, slate, 14)
for s in sides:
    plate([(150, 5440), (150, 5600), (-400, 5560), (-400, 5490)], s*438-11, s*438+11, slate)
    rod((s*300, 151, 5462), (s*36, 16, 5350), 17, iron, 6)
box((0, 156, 5490), (880, 22, 110), slate)
box((0, -401, 5510), (906, 50, 76), slate)
for x in range(-320, 321, 80):
    plate([(110, 5660), (60, 5752), (-210, 5736), (-250, 5690)], x-8, x+8, iron)
weather(prop("Lamp", .2, 920), 0, 620, "5a4c40", .75)
# The steel lip covers the back of the lens and shades its perimeter.
rim = [(-1, 1), (1, 1), (1, -1), (-1, -1)]
lens = [V((x*372, -128 + y*224, 5490)) for x, y in rim]
lip = [V((x*429, 147 if y > 0 else -378, 5518)) for x, y in rim]
face(lens, warm)
for i in range(4):
    face([lip[i-1], lip[i], lens[i], lens[i-1]], warm, None, [amber, amber, warm, warm])
lit("Lamp")

export("props")
