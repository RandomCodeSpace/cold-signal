"""Blender scenery and equipment. +Y maps to north in game."""
from math import cos, sin, tau
from pathlib import Path
from random import Random
import sys

sys.path.insert(0, str(Path(__file__).parent))
from blender_mesh import (X, Y, Z, V, assemble, block, chips, cord, cylinder, emit, export, face, finish, loft,
                          oval, rod, rounded, split, stencil, tile, turn, weather)

finish("Painted metal", .18, .64, "")
ink, rubber, iron, steel, silver = "10161c", "272e32", "424b4c", "707c7b", "a4afa9"
olive, green, canvas, tan = "3e4c45", "5c6451", "898669", "bfae8d"
chalk, orange, red, amber = "e5edef", "d2512a", "94301c", "ffc258"
glass, primer, rust, letters = "233c49", "7e8580", "5a3826", "b9bba6"
sides = (-1, 1)
rng = Random(71)
queue = []


def late(make, *args):
    """Paint, labels and chips go on after the hidden faces are gone."""
    queue.append((make, args))


def decal(p, w, h, color, u=X, v=Z):
    p, a, b = V(p), u*w/2, v*h/2
    late(face, [p-a-b, p+a-b, p+a+b, p-a+b], color)


def worn(color):
    return .06 if color in (glass, amber, orange, tan, canvas, ink) else .4


def box(p, size, color, bevel=0, axes=(X, Y, Z)):
    block(p, size, color, bevel, axes, worn(color))


def plate(path, lo, hi, color, bevel=0, axes=(Y, Z, X), origin=(0, 0, 0)):
    rounded(path, lo, hi, color, bevel, axes, origin, worn(color))


def pad(p, size, color, inset=6, axes=(X, Y, Z), soft=False):
    tile(p, size, color, inset, axes, worn(color), True, soft)


def paint():
    for make, args in queue:
        make(*args)
    queue.clear()


def prop(name, reach=.2, grid=0, keep=(), lift=1.6):
    if grid:
        split(grid)
    return assemble(name, paint, reach, lift, 12, keep)


def snowfall(w, d, z, thick):
    """A drift on a flat lid, with a ragged edge. Its shade stays pale, because the game
    replaces pale colours with dust or a wet cover in chapters without snow."""
    steps = (-1, -.95, -.78, -.4, 0, .4, .78, .95, 1)
    rows = []
    for v in steps:
        row = []
        for u in steps:
            edge = max(abs(u), abs(v))
            pull = 1 - (rng.uniform(.0, .075) if edge == 1 else 0)
            high = 0 if edge == 1 else thick*(.62 if edge > .9 else 1)*rng.uniform(.74, 1)
            row.append(V((u*w/2*pull, v*d/2*pull, z + high)))
        rows.append(row)
    n = len(steps)
    normals = [[V() for _ in range(n)] for _ in range(n)]
    cells = [(i, j) for j in range(n-1) for i in range(n-1)]
    for i, j in cells:
        quad = [(j, i), (j, i+1), (j+1, i+1), (j+1, i)]
        flat = (rows[j][i+1] - rows[j][i]).cross(rows[j+1][i] - rows[j][i])
        for a, b in quad:
            normals[a][b] += flat
    for i, j in cells:
        quad = [(j, i), (j, i+1), (j+1, i+1), (j+1, i)]
        face([rows[a][b] for a, b in quad], chalk, [normals[a][b].normalized() for a, b in quad],
             ["d2dfe8" if 0 in q or n-1 in q else chalk for q in quad])


# Cargo cases, sized to stack at the existing collision bounds.
box((0,0,-20),(1436,1436,1090),green,30)
box((0,0,-532),(1478,1478,84),rubber,18)
for x in (-420,420):
    box((x,0,-576),(190,1450,32),ink,6)
box((0,0,462),(1452,1452,18),ink)
box((0,0,508),(1490,1490,86),olive,20)
box((0,0,560),(1430,1430,40),green,14)
for x in sides:
    for y in sides:
        # Angle posts between cast corners.
        box((x*700,y*700,-20),(92,92,960),iron,14)
        for z in (-518,498):
            box((x*694,y*694,z),(142,142,124),iron,20)
            for u in (X*x,Y*y):
                decal(V((x*694,y*694,z)) + u*72, 58, 40, ink, Z.cross(u))
for side in sides:
    front, right = Y*side, -X*side
    for x in (-390,-130,130,390):
        pad((x,side*722,-250),(104,400,24),green,12,(right,Z,front),True)
        pad((side*722,x,-250),(104,400,24),green,12,(front,Z,X*side),True)
    # Over-centre latches hold the lid on two sides.
    for x in (-400,400):
        pad((x,side*733,360),(112,150,30),rubber,8,(right,Z,front))
        pad((x,side*752,382),(66,128,16),steel,5,(right,Z,front))
        pad((x,side*750,498),(84,54,24),steel,6,(right,Z,front))
        for q in sides:
            box((x+q*24,side*757,470),(11,9,72),silver)
        decal((x,side*760.8,346),30,12,ink,right)
    late(stencil,"KT 207",(0,side*719.2,250),168,letters,right)
    if side < 0:
        late(stencil,"MAX 240 KG",(0,side*719.2,110),66,letters,right)
    decal((-560*side,side*719.2,250),110,150,orange,right)
    decal((-560*side,side*722,276),76,14,ink,right)
    decal((-560*side,side*722,236),76,40,ink,right)
    # Drop handles in a pressed recess on the other two sides.
    pad((side*724,0,190),(470,206,18),olive,8,(front,Z,X*side))
    decal((side*734,0,186),400,140,ink,front)
    for y in (-165,165):
        box((side*741,y,212),(26,42,64),steel,6)
    rod((side*749,-165,196),(side*749,165,196),15,rubber,8)
    decal((side*719.2,-490*side,200),150,110,tan,front)
    for i in range(3):
        decal((side*722,-490*side,232-i*32),110-i*24,10,ink,front)
    for q in sides:
        # Bare primer and rust along the edges that take the knocks.
        late(chips,rng,(q*640,side*718,440),(q*640,side*718,-460),X*-q,front,primer,5,10,30)
        late(chips,rng,(side*718,q*640,440),(side*718,q*640,-460),Y*-q,X*side,rust,4,10,30)
    late(chips,rng,(-690,side*745,478),(690,side*745,478),Z,front,primer,8,9,26)
    late(chips,rng,(side*745,-690,478),(side*745,690,478),Z,X*side,primer,8,9,26)
    late(chips,rng,(-640,side*718,-470),(640,side*718,-470),Z,front,rust,6,12,40)
snowfall(1474,1474,566,54)
weather(prop("Crate",.24,420,(chalk,"d2dfe8"),3.4),-592,-60,"4f4a42",.75)


def medkit(x):
    # A moulded case. The lid closes on a rubber seal.
    box((x,0,186),(548,380,360),red,36)
    box((x,0,352),(566,398,22),red,7)
    box((x,0,367),(552,384,12),ink)
    box((x,0,382),(566,398,22),red,7)
    box((x,0,414),(548,380,76),red,28)
    for side in sides:
        out = Y*side
        right = X*-side
        for q in sides:
            box((x+q*254,side*170,30),(62,62,66),rubber,14)
            box((x+q*262,side*178,367),(50,50,66),rubber,12)
        # White cross, painted across the front.
        arm, half = 118, 38
        cross = [(-half,-arm),(half,-arm),(half,-half),(arm,-half),(arm,half),(half,half),(half,arm),(-half,arm),
                 (-half,half),(-arm,half),(-arm,-half),(-half,-half)]
        late(face,[V((x,side*191.2,190)) + right*a + Z*b for a,b in cross],"dcdcd4")
        late(chips,rng,(x-230,side*199.5,352),(x+230,side*199.5,352),Z,out,primer,5,6,8)
        late(chips,rng,(x-225,side*191.2,24),(x+225,side*191.2,24),Z,out,primer,6,8,24)
    for q in sides:
        # Latches at the front, hinges at the rear.
        box((x+q*178,-204,364),(86,14,104),iron,5)
        box((x+q*178,-213,370),(56,10,80),silver,4)
        box((x+q*178,-216,335),(61,14,13),steel,3)
        decal((x+q*178,-218.6,384),26,10,ink)
        cylinder((x+q*160-56,207,367),X,112,11,steel,8)
        box((x+q*160,202,340),(104,8,48),iron)
        # Handle brackets.
        box((x+q*98,0,462),(40,54,34),rubber,8)
        rod((x+q*98,0,470),(x+q*72,0,488),11,rubber,6)
    rod((x-80,0,488),(x+80,0,488),12,rubber,8)
    late(stencil,"FIRST AID",(x,-191.2,42),36,"dcdcd4")


def grenade(x):
    # Cast body with a weld seam, then the fuse, the lever and the ring.
    turn((x,0,10),Z,[(0,52),(10,72),(42,95),(88,104),(116,105,iron),(124,105),(150,102),(190,86),(218,62),(232,46)],olive,14)
    turn((x,0,226),Z,[(0,58,amber),(9,53),(11,40,iron),(48,40,steel),(66,34),(74,22)],iron,12)
    box((x+4,0,292),(74,34,20),steel,5)
    lever = [(-20,300),(52,308),(86,286),(106,226),(112,150),(110,84),(104,84),(105,150),(98,222),(78,276),(50,296),(-20,290)]
    plate([(x+a,b) for a,b in lever],-15,15,iron,2,(X,Z,Y))
    ring = [V((x-46,0,296)) + (Y*cos(i*tau/10) + X*sin(i*tau/10)*.5 - Z*.7*sin(i*tau/10))*27 for i in range(11)]
    for a,b in zip(ring,ring[1:]):
        rod(a,b,3.4,silver,4)
    late(stencil,"HE 2",(x,-104.4,104),30,amber)


# Equipment on the supply room shelf.
medkit(-876)
box((73,0,284),(601,162,170),iron,11)
box((198,0,147),(127,96,274),rubber,9)
box((-115,0,155),(89,85,246),ink,6)
plate([(-166,253),(-432,141),(-483,151),(-483,341),(-166,341)],-62,62,olive,10,(X,Z,Y))
cylinder((305,0,293),X,438,31,ink)
cylinder((564,0,293),X,177,52,steel)
for i in range(9):
    box((113+28*i,-81,295),(11,9,62),ink)
cylinder((-134,0,430),X,238,52,rubber)
box((-57,0,393),(97,69,56),steel)
for x in (870,1112):
    grenade(x)
box((0,-510,-200),(2420,30,70),"56dfbf")
prop("Supplies",.16,240)

medkit(0)
weather(prop("medkit",.16,130),0,150,"5b5346",.55)
grenade(0)
prop("grenade",.08)
# Pressed steel can. The lid turns on one end and latches on the other.
box((0,0,104),(456,246,200),olive,15)
box((0,0,203),(470,260,14),olive,4)
box((0,0,213),(462,252,8),ink)
box((0,0,233),(488,274,36),olive,11)
for side in sides:
    out, right = Y*side, X*-side
    pad((0,side*124,92),(372,128,12),olive,6,(right,Z,out),True)
    late(stencil,"9 MM  BALL",(0,side*130.8,112),42,amber,right)
    if side < 0:
        late(stencil,"60 RDS",(0,side*130.8,64),30,amber,right)
    late(chips,rng,(-215,side*137.8,220),(215,side*137.8,220),Z,out,primer,8,6,14)
    late(chips,rng,(-205,side*123.8,14),(205,side*123.8,14),Z,out,rust,7,7,14)
    for q in sides:
        late(chips,rng,(q*210,side*123.8,20),(q*210,side*123.8,185),X*-q,out,primer,4,6,10)
    # Wire carrying handles at the ends.
    for y in sides:
        box((side*233,y*62,150),(16,26,26),steel,4)
    rod((side*240,-62,150),(side*243,-52,96),5,steel,6)
    rod((side*240,62,150),(side*243,52,96),5,steel,6)
    rod((side*243,-52,96),(side*243,52,96),6,rubber,6)
box((-240,0,206),(12,84,92),steel,4)
box((-245,0,196),(6,52,60),iron,2)
cylinder((236,-58,214),Y,116,9,steel,8)
box((0,-52,266),(318,12,18),iron,3)
for x in range(-140,141,40):
    turn((x,-66,268),Y,[(0,12),(3,16),(8,13),(11,16),(90,15),(102,9)],"a5842f",8)
    turn((x,36,268),Y,[(0,8),(16,7.4),(30,4.6),(37,1.4)],"9a5530",8)
weather(prop("ammo",.12,130),0,120,"5b5346",.7)

# Weapons lie on their sides. The first-person models include the player's hands.
flatwise = (X, Y, Z)


def bolt(x, y, r=7):
    turn((x,y,74), Z, [(0,r),(3,r),(4,r*.5)], silver, 6)


for name in ("K9","M12","SR4"):
    length = {"K9":405,"M12":515,"SR4":565}[name]
    stock = olive if name=="SR4" else rubber
    # Stock with a rubber pad and a cheek rest.
    plate([(-length,-72),(-length,52),(-length+60,56),(-196,40),(-196,-6),(-length+110,-34)],10,72,stock,9,flatwise)
    plate([(-length-14,-76),(-length-14,54),(-length+8,56),(-length+8,-76)],6,76,ink,7,flatwise)
    plate([(-length+70,50),(-length+76,66),(-236,58),(-226,40)],20,62,rubber,5,flatwise)
    # Receiver, grip, trigger and guard.
    plate([(-222,-28),(-222,38),(-196,52),(94,52),(100,-20),(88,-38),(-150,-38)],6,76,iron,8,flatwise)
    plate([(-196,-34),(-126,-34),(-150,-104),(-158,-146),(-214,-140),(-208,-92)],14,68,rubber,8,flatwise)
    for i in range(5):
        decal((-181-i*2,-66-i*14,68.8),44,4,ink,X,Y)
    loop = [(-128,-36,41),(-118,-76,41),(-66,-82,41),(-46,-38,41)]
    for a,b in zip(loop,loop[1:]):
        rod(a,b,6,iron,6)
    rod((-96,-34,41),(-86,-64,41),5,steel,5)
    pad((-24,24,77),(104,30,6),steel,2)
    decal((-22,22,80.6),76,18,ink,X,Y)
    turn((-128,2,74),Z,[(0,15),(6,15),(8,11)],steel,10)
    box((-118,2,83),(30,8,6),silver,2)
    for x,y in ((-196,8),(-60,-24),(78,30),(74,-22)):
        bolt(x,y)
    late(stencil,{"K9":"K9 - 0417","M12":"M12 - 2260","SR4":"SR4 - 1138"}[name],(24,-2,77.2),15,letters,X,Y)
    for y in (46,-32):
        late(chips,rng,(-200,y,76),(84,y,76),Y*(-1 if y>0 else 1),Z,primer,6,5,6)
    # Rail with open teeth.
    box((-62,58,41),(292,14,44),rubber,3)
    for i in range(9):
        box((-196+i*34,68,41),(18,9,44),rubber,2)
    cylinder((72,28,41),X,length-(80 if name=="K9" else 72),16,ink,10)
    if name=="M12":
        # Pump, tube magazine and a side saddle with spare shells.
        cylinder((84,-12,41),X,372,17,steel,10)
        turn((440,-12,41),X,[(0,20),(18,20),(22,14)],iron,10)
        plate([(110,-36),(110,30),(126,38),(268,38),(286,26),(286,-32)],0,82,rubber,10,flatwise)
        for x in range(128,276,20):
            box((x,0,41),(9,80,88),ink,3)
        box((430,8,41),(20,62,40),iron,4)
        box((496,50,41),(14,14,8),amber,2)
        box((-18,4,80),(152,74,8),rubber,3)
        for x in range(-82,54,33):
            turn((x,-30,96),Y,[(0,13),(3,16),(16,16),(16,15,red),(66,15),(69,8)],amber,9)
    else:
        # Curved magazine with a bright base.
        plate([(-6,-34),(74,-34),(82,-104),(100,-160),(26,-164),(4,-100)],16,66,ink,7,flatwise)
        for i in range(3):
            decal((40+i*4,-66-i*26,66.8),56,5,iron,X,Y)
        plate([(24,-146),(100,-142),(101,-150),(25,-154)],14,68,orange,0,flatwise)
        plate([(20,-154),(105,-150),(108,-162),(22,-170)],12,70,rubber,4,flatwise)
        if name=="SR4":
            plate([(96,-24),(96,44),(330,40),(330,-20)],4,78,stock,11,flatwise)
            for x in range(130,320,40):
                decal((x,10,78.8),24,12,ink,X,Y)
            # Scope with caps, turrets and rings.
            turn((-236,121,41),X,[(0,24,ink),(0,31),(58,31),(72,20),(196,20),(232,38),(330,42),(330,34,ink),(318,28,glass),(318,2)],rubber,14)
            for x in (-140,-44):
                box((x,92,41),(19,50,40),steel,5)
                turn((x-12,121,41),X,[(0,25),(24,25)],steel,12)
            turn((-92,121,41),Y,[(0,16),(36,16),(39,12)],iron,10)
            turn((-92,121,41),Z,[(0,16),(34,16),(37,12)],iron,10)
            # Suppressor with machined grooves.
            turn((411,28,41),X,[(0,22),(4,33),(34,33),(36,30),(42,30),(44,33),(120,33),(122,30),(128,30),(130,33),(154,33),(158,26),(158,12,ink)],iron,12)
        else:
            plate([(96,-28),(96,46),(262,42),(278,28),(278,-22)],6,76,stock,10,flatwise)
            for x in range(120,270,28):
                decal((x,18,76.8),14,20,ink,X,Y)
                decal((x,-8,76.8),14,12,ink,X,Y)
            # Folding front grip, sights and flash hider.
            plate([(196,-20),(236,-20),(230,-96),(200,-96)],20,62,rubber,8,flatwise)
            box((-150,82,41),(22,26,40),iron,4)
            box((258,58,41),(14,36,12),iron,3)
            turn((length-46,28,41),X,[(0,23),(20,23),(20,19),(26,19),(26,23),(46,23),(46,10,ink)],iron,10)
    prop(name,.12,170)


def zero(p, size, right):
    """Leave a stencil bridge at the top and bottom of the oval."""
    for side in sides:
        for i in range(13):
            a = side*tau/4 + .11 + i*(tau/2-.22)/12
            outer = V(p) + size*(right*.234*cos(a) + Z*.345*sin(a))
            inner = V(p) + size*(right*.145*cos(a) + Z*.258*sin(a))
            if i:
                late(face,[prev_outer,outer,inner,prev_inner],letters)
            prev_outer, prev_inner = outer, inner


# The tail, glass and engine fairings follow the shape of the fuselage.
loft([((0,-7220,893),89,133),((0,-6800,859),161,202),((0,-3510,427),391,370),
      ((0,-2360,222),591,540),((0,-1780,93),933,857),((0,-950,0),1157,1108),
      ((0,1385,0),1163,1167),((0,2359,-63),998,1015),((0,3070,-284),734,673),
      ((0,3460,-399),400,362),((0,3561,-450),98,125)],X,olive,18)
plate([(-7066,533),(-7550,2450),(-7140,2440),(-6370,986),(-6390,539)],-91,91,olive,45)
plate([(-7510,2240),(-7550,2452),(-7140,2444),(-7019,2242)],-99,99,orange)
box((0,-6010,824),(2920,582,94),green,32)
turn((0,0,991),Z,[(0,435),(220,363),(249,125),(636,125)],iron)
cylinder((0,0,1450),Z,88,426,rubber)
loft([((0,1443,231),1148,774),((0,1870,102),1142,924),((0,2495,28),1026,900),
      ((0,3038,-124),763,621),((0,3402,-290),489,356),((0,3501,-350),368,202)],X,glass,18)
# The centre post follows the glass all the way down to the nose.
cord([(0,1570,1020),(0,2050,1024),(0,2680,916),(0,3260,467),(0,3570,31),(0,3610,-203)],54,green,8)
turn((0,3210,-608),Y,[(0,211),(194,226),(255,186,iron),(273,144,silver),(291,133)],rubber,14)
for s in sides:
    # Rounded cabin windows, runners and engine exhausts.
    x=1140*s
    for t in (-900,-15,882):
        box((x,t,76),(104,803,1634),iron,41)
        box((x*1.042,t,120),(58,735,1510),olive,19)
        box((x*1.072,t,427),(99,640,606),rubber,48)
        box((x*1.089,t,427),(94,557,518),glass,44)
        box((x*1.08,t,0),(67,725,120),orange)
        box((x*1.088,t-171,-125),(41,161,42),silver,9)
    # Windscreen pillars, lower seal and wipers.
    cord([(0,2686,926),(s*356,2672,876),(s*599,2651,768),(s*795,2617,601),(s*979,2558,332),(s*1039,2493,27),
          (s*968,2429,-297)],53,green,8)
    cord([(s*939,1619,763),(s*1102,1530,491),(s*1156,1443,231),(s*1088,1366,-26),
          (s*1042,1355,-241)],52,olive,8)
    cord([(s*1035,1355,-241),(s*1094,1810,-238),(s*970,2437,-293),(s*754,2972,-327),
          (s*498,3382,-306),(s*351,3554,-283),(0,3620,-212)],49,green,8)
    rod((s*205,3601,-86),(s*564,3284,173),19,rubber)
    rod((s*346,3447,54),(s*662,3178,238),24,iron)
    box((s*579,2890,-621),(182,316,87),orange,18)
    for t in (-906,898):
        rod((s*1024,t,-670),(s*1364,t,-933),32,iron)
    rod((s*1364,-916,-933),(s*1364,911,-933),38,green)
    zero((s*1222,882-s*119,-421),411,s*Y)
    late(stencil,"7",(s*1222,882+s*119,-421),411,letters,s*Y)
    for t in (-900,-15,882):
        box((s*1217,t,-677),(34,653,48),green)
    for t in (-2180,1951):
        box((s*1166,t,-1418),(178,157,125),orange,14)
    turn((s*531,1122,954),-Y,[(0,169),(400,401),(2077,401),(2551,326),
         (2740,286,steel),(3045,286),(3065,222,ink),(2779,222)],olive,16)
    for i in range(7):
        box((s*924,334-i*112,1009),(16,52,177),ink)
    for t in (-1250,1445):
        rod((s*763,t,-660),(s*1166,t,-1418),63,iron)
    rod((s*1166,-2158,-1418),(s*1166,2012,-1418),84,rubber)
    rod((s*1166,2012,-1418),(s*1166,2509,-1200),83,rubber)
    rod((s*1031,-1318,-777),(s*1031,998,-777),47,steel)
    box((s*269,-4463,631),(97,436,273),chalk,9)
    box((s*217,-4935,675),(122,321,312),orange,6)
oval((0,2408,-1052),(312,322,271),ink)
prop("Kite",.54,700)
for s in sides:
    for u,v in ((X,Y),(Y,X)):
        rod((0,0,0),u*s*843,77,steel)
        box(u*s*3915, (6230,368,47),rubber,axes=(u,v,Z))
        box(u*s*7066, (218,367,46),amber,axes=(u,v,Z))
cylinder((0,0,-84),Z,195,319,iron,16)
emit("Rotor")
for s in sides:
    box((0,0,s*578),(57,135,1042),rubber)
    box((0,s*578,0),(52,1042,135),rubber)
cylinder((0,0,0),X,135,131,steel)
emit("Fan")


# Truck bed faces west. Its origin is below the center of the cargo floor.
box((0,0,641),(5040,3110,655),iron,44)
box((0,0,3730),(5100,3240,163),olive,47)
box((3941,0,1300),(2890,3016,1391),olive,65)
box((3860,0,2290),(2585,3000,2309),green,45)
box((3860,0,3022),(2438,3037,856),glass,51)
box((3820,0,3524),(2727,3165,129),iron,41)
for t in range(17):
    box((-2350+t*293,0,974),(282,2962,46),steel if t%3 else iron)
for x in (-2440,-1245,0,1245,2440):
    box((x,0,3580),(145,2950,135),iron,17)
for side in sides:
    y=side*1525
    # Steel uprights, tie-downs and canvas seats lining the cargo bay.
    box((0,y,2298),(5010,126,2718),green)
    for z in (1120,1690,2410,3114):
        box((0,y*.95,z),(5052,77,74),iron,8)
        box((0,y*.92,z+17),(5052,18,16),steel)
    for x in (-2440,-1245,0,1245,2440):
        box((x,y,2316),(132,355,2748),iron,16)
        box((x,y*.88,2324),(88,33,2593),steel,7)
        for z in (1310,2045,2808,3240):
            cylinder((x,y*.87,z),-side*Y,22,26,rubber,8)
        rod((x,side*1340,3121),(x,side*979,3532),49,steel)
    for x in (-1860,-610,600,1845):
        box((x,y*.89,1585),(1020,233,128),olive,43)
        box((x,y*.92,1962),(1009,117,527),canvas,48)
        for h in (-362,362):
            box((x+h,y*.861,2494),(82,25,1566),rubber,10)
            box((x+h,y*.849,2728),(128,40,154),steel,11)
            box((x+h,y*.834,2728),(88,24,87),ink)
            box((x+h,y*.817,2669),(84,17,293),tan)
        box((x,y*.86,1861),(1054,30,55),iron)
        box((x,y*.852,1838),(238,25,56),orange)
    for x in (-2280,-500,1470):
        box((x,y*.912,3305),(553,129,181),rubber,19)
        box((x,y*.863,3305),(468,42,113),silver,20)
    # Outside of the troop carrier. The top rail carries the rolled canvas.
    for z in (1070,3470):
        box((0,side*1608,z),(5074,102,112),iron)
    for x in (-1850,-620,620,1850):
        box((x,side*1596,1210),(990,44,111),olive)
        box((x,side*1592,3190),(994,39,293),canvas)
        for q in (-349,349):
            box((x+q,side*1612,3078),(81,53,401),rubber)
            box((x+q,side*1641,2940),(121,42,88),steel)
        box((x,side*1642,1070),(355,63,86),amber if x>0 else red)
    for text,x in (("B",1840),("W",620),("7",-1840)):
        late(stencil,text,(side*x,side*1590,2180),535,letters,-side*X)
    zero((-side*620,side*1590,2180),535,-side*X)
    for x in (-1420,41,4375):
        turn((x,side*1220,569),Y*side,[(0,436),(77,554),(378,554),(417,469),
             (429,373,steel),(454,352,olive),(472,154)],rubber,18)
        cylinder((x,y*1.11,569),side*Y,44,131,iron,12)
        for j in range(8):
            a=j*tau/8
            cylinder((x+251*cos(a),side*1682,569+251*sin(a)),Y*side,42,34,steel,6)
    for x in (-684,4375):
        box((x,side*1595,1173),(2704 if x<0 else 1370,335,103),iron,22)
    # Cab steps, mirror brackets, door seams and service panels.
    for z in (686,972):
        box((3065,side*1590,z),(822,289,93),steel,16)
    for x in (2711,5040):
        box((x,side*1501,2728),(54,67,1327),rubber)
    box((3860,side*1513,2531),(2274,50,94),olive)
    for i in range(6):
        box((4690,side*1512,1417+89*i),(855,48,48),rubber)
    for z in (2574,3203):
        rod((4970,side*1480,z),(4880,side*1840,z),30,iron)
    box((4880,side*1840,2880),(163,282,735),iron,45)
    box((4792,side*1840,2880),(31,212,625),steel,14)
    for t in (-1035,1057):
        box((t,y*.735,1034),(142,222,40),iron,8)
    box((4185,y,3032),(102,99,896),iron)
    box((3950,y,2105),(968,20,243),rubber)
    box((3900,y*1.012,2134),(408,47,58),steel,8)
    for x in (-2401,2401):
        for z in (1778,1918,2058,2198):
            box((x,y*.856,z),(103,36,55),amber)
    box((side*1182,0,3640),(70,2935,138),rubber,12)
    box((0,side*843,3617),(4800,95,120),steel,10)
    # Warning paint on the rear sill and ramp runners.
    box((-2446,side*804,1004),(132,1286,18),ink)
    for i in range(7):
        box((-2446,side*(247+174*i),1015),(129,72,10),amber)
# The cab front projects beyond the engine panel. Keep the grille outside it.
box((5390,0,1431),(97,1894,993),ink,35)
for i in range(8):
    box((5443,0,1048+i*107),(53,1826,42),steel)
box((5160,0,2984),(64,2880,829),glass,21)
box((5202,0,2983),(49,108,850),iron)
box((5419,0,712),(244,3198,253),iron,22)
for side in sides:
    rod((5222,side*226,2573),(5222,side*917,3027),26,rubber)
    box((5412,side*1218,1354),(148,513,652),rubber,31)
    turn((5480,side*1218,1431),X,[(0,202),(45,202),(61,155,tan),(78,145)],steel,14)
    box((5490,side*1218,1128),(62,346,89),orange,10)
    box((-2522,side*1510,1414),(87,174,442),rubber,18)
    for z,colour in ((1314,red),(1514,amber)):
        box((-2576,side*1510,z),(46,137,159),colour,12)
prop("Hauler",.6,700)
export("field")
