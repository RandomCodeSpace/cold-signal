"""Airfield and convoy models. Millimetres, +Y aft, +Z up."""
from math import cos, sin, tau, radians
from pathlib import Path
import sys

import bpy

sys.path.insert(0, str(Path(__file__).parent))
from blender_mesh import X, Y, Z, box, cylinder, emit, export, face, finish, loft, plate, rod, shade, turn

finish("Enamel", .19, .7, "")
ink, rubber, iron, steel, silver = "10161c", "242a30", "39464e", "65747b", "acb9b9"
olive, green, sage = "404e45", "717963", "939781"
glass, blue, ice = "305563", "528195", "dee7eb"
orange, amber, red = "ef5828", "ffd184", "b93021"
sides = (-1, 1)


def save(name, reach):
    obj = emit(name)
    shade([obj], reach)
    export(name)
    bpy.data.objects.remove(obj, do_unlink=True)


def beam(a, b, width, depth, color, normal=Y):
    direction = (b-a).normalized()
    box((a+b)/2, ((b-a).length, width, depth), color,
        axes=(direction, normal.cross(direction), normal))


# Kestrel radio truck. Keep the space below the chassis open between axles.
box((0,0,875),(1980,6800,390),rubber,31)
box((0,-3490,760),(2440,200,320),iron,32)
box((0,3410,760),(2440,200,320),iron,32)
box((0,-2780,1380),(2220,1510,790),green,96)
box((0,-2780,1764),(2000,1450,60),sage,22)
box((0,-3534,1330),(1230,70,540),ink,29)
for i in range(5):
    box((0,-3580,1130+i*100),(1160,56,32),steel)
for x in (-370,0,370):
    box((x,-3560,1340),(24,17,490),iron)
box((0,-1300,1330),(2270,1630,1020),olive,62)
box((0,-1260,2140),(2205,1400,680),glass,85)
# A reflection along the top of the windscreen.
face([x*X-1963*Y+z*Z for x,z in ((-1010,1845),(1010,1845),(1010,2410),(-1010,2410))],
     glass,tint=[ink,glass,blue,"7598a5"])
box((0,-1960,2130),(70,100,705),green)
box((0,-1280,2510),(2370,1640,140),olive,43)
box((0,-1280,2584),(2270,1540,56),ice,26)
box((0,1500,1980),(2320,3790,1770),olive,49)
box((0,1500,2900),(2390,3880,120),ice,48)
box((0,1500,1115),(2360,3790,70),iron)
turn((1180,-520,830),Z,[(0,67),(900,67,steel),(920,72,steel),(1750,72),
     (1760,57),(2110,57),(2160,67),(2160,52,ink),(2070,52)],iron,12)
for y in (-2570,1200,2520):
    cylinder((-1000,y,540),X,2000,120,iron,10)
    for s in sides:
        p = (844*s,y,540)
        turn(p,s*X,[(0,500),(38,540),(392,540),(430,491),(430,333,steel),
             (436,320,silver),(440,293,iron),(395,265,olive),(408,178),
             (455,148)],rubber,16)
        # Six recessed sockets around the hub.
        for i in range(6):
            a = tau*i/6
            centre = s*X*1256+Y*(y+216*cos(a))+Z*(540+216*sin(a))
            face([centre+Y*(31*cos(j*tau/6))+s*Z*(31*sin(j*tau/6)) for j in range(6)],ink)
        cylinder((1299*s,y,540),s*X,5,91,steel,10)
        cylinder((844*s,y,540),-s*X,25,191,iron,12)
for s in sides:
    for y in (-1890,-640):
        box((1070*s,y,2130),(90,112,750),green)
    face([1105*s*X+(y*s-1260)*Y+z*Z for y,z in ((-580,1850),(580,1850),(580,2400),(-580,2400))],
         glass,tint=[ink,glass,blue,"7598a5"])  # side glazing
    rod((s*1100,-1790,1980),(s*1290,-1790,1910),19,iron)
    box((s*1290,-1800,2070),(160,130,340),iron,30)
    box((s*1290,-1734,2070),(125,9,293),blue)
    rod((s*158,-1980,1860),(s*507,-1980,2030),13,rubber,6)
    rod((s*222,-1993,1990),(s*856,-1993,2100),15,ink,6)
    # Stamped doors, recessed pulls, step and marker lamps.
    box((s*1134,-1260,1355),(52,1340,951),ink,24)
    box((s*1158,-1260,1355),(39,1298,912),green,18)
    box((s*1174,-1260,1305),(13,1040,408),olive,5)
    box((s*1180,-1260,1312),(5,967,335),green)
    box((s*1184,-1510,1330),(14,358,138),olive)
    for i in range(3):
        box((s*1193,-1620+90*i,1330),(8,50,88),ice)
    box((s*1177,-1370,1660),(10,675,43),sage)
    box((s*1176,-830,1675),(12,285,107),rubber)
    box((s*1191,-830,1690),(23,236,33),silver)
    for h in (1080,1650):
        box((s*1176,-1882,h),(12,116,71),iron)
    box((s*1160,-1040,610),(260,860,105),steel,21)
    box((s*1084,-1040,762),(128,852,211),iron)
    box((s*1147,-2580,1160),(282,1330,116),olive,39)
    for d in sides:
        beam(s*X*1150+Y*(-2580+620*d)+Z*1160,s*X*1150+Y*(-2580+790*d)+Z*990,94,273,olive,X)
    for i in range(6):
        box((s*1113,-2370-83*i,1480),(27,47,290),iron)
    turn((s*870,-3500,1340),-Y,[(0,167,iron),(38,167,steel),(55,143,iron),
         (56,116,amber),(61,104,amber),(65,73)],amber,12)
    box((s*1060,-3534,1025),(168,84,84),orange,18)
    box((s*875,-3585,771),(257,40,92),ink)
    box((s*875,-3602,771),(161,12,37),silver)
    # Box body. Leave the rear centre clear for the camera relay.
    for i in range(6):
        y = 45+570*i
        box((1160*s,y,1970),(25,533,1670),green if i%3 else "68725f")
        box((1178*s,y,2560),(24,544,136),orange)
        box((1177*s,y,2448),(21,544,22),sage)
    for i in range(7):
        box((1163*s,-240+570*i,1990),(34,57,1820),iron)
    for y in (620,2330):
        box((1176*s,y,1830),(10,1018,785),olive)
        box((1179*s,y,1830),(6,970,737),sage)
        box((1181*s,y,1850),(4,835,494),ink)
        for i in range(6):
            box((1184*s,y,1680+i*78),(7,827,46),steel)
        for d in (-390,390):
            box((1179*s,y+d,1505),(8,94,48),iron)
    box((s*510,3420,1960),(940,60,1600),iron,22)
    box((s*510,3450,1960),(853,22,1510),green)
    box((s*510,3464,2560),(856,11,136),orange)
    box((s*300,3480,1960),(39,95,1460),steel)
    box((s*479,3510,1820),(404,32,61),iron)
    box((s*570,3525,1820),(219,16,47),silver)
    box((s*749,3462,2230),(260,15,163),olive)
    for z in (2195,2250):
        box((s*749,3472,z),(185,14,23),ice)
    for z in (1290,1960,2630):
        box((s*300,3482,z),(91,91,68),iron)
        box((s*951,3460,z),(220,59,81),steel)
    box((s*810,3530,780),(335,113,178),rubber,28)
    box((s*772,3583,780),(187,14,121),red)
    box((s*923,3583,780),(69,14,121),amber)
save("hauler",.34)


# Twin-fin interceptor. Keep the belly, wheel centres and wing plane at their
# original heights so prone shots pass below the aircraft.
alloy, slate, pearl = "9daeb7", "516675", "c8d2d5"
loft([((0,y,1450),r*1.14,r*.87,c) for y,r,c in (
    (-6630,25,iron),(-6460,68,slate),(-4810,483,iron),(-4770,485,pearl),
    (-4700,495,alloy),(-3820,630,steel),(-3788,635,alloy),(-3100,740,alloy),(-1200,840,alloy),(1600,880,alloy),
    (3400,741,slate),(3470,735,alloy),(4140,684,iron),(4190,680,slate),
    (4700,640,slate))],X,alloy,20)
# Smoked canopy, coaming and two flush frame bands.
loft([((0,y,1990),w,h) for y,w,h in (
    (-3970,14,20),(-3690,281,260),(-3210,444,362),(-2200,540,385),
    (-1150,459,307),(-600,281,222),(-330,30,74))],X,slate,16)
loft([((0,y,2060),w,h,c) for y,w,h,c in (
    (-3870,12,15,glass),(-3680,208,260,glass),(-3220,384,441,blue),
    (-3120,410,470,glass),(-2560,478,551,iron),(-2460,486,556,silver),
    (-2420,484,554,glass),(-1900,469,535,blue),(-1330,378,427,iron),
    (-1260,369,414,blue),(-916,227,268,blue),(-730,18,24,blue))],X,glass,20)
turn((0,4500,1450),Y,[(0,580),(280,580,silver),(320,580,steel),
     (710,570,iron),(760,536,silver),(760,450,ink),(470,450),
     (468,334,steel),(490,321,iron),(455,296)],ink,20)
turn((0,4960,1450),Y,[(0,155,iron),(100,136,steel),(153,44)],iron,12)
for i in range(16):
    v = X*cos(i*tau/16)+Z*sin(i*tau/16)
    box(Y*5030+Z*1450+v*566,(385,30,17),rubber,axes=(Y,v.cross(Y),v))
for s in sides:
    def wing(path, low, high, c, bevel=0):
        plate(path, low, high, c, bevel, (s*X,Y,Z))

    wing([(500,-2600),(1200,-1550),(5080,2240),(5080,2940),
          (2500,2810),(500,3550)],1400,1540,alloy,35)
    wing([(1440,-840),(4250,2040),(1550,1840)],1535,1555,slate)
    wing([(1670,1990),(4710,2220),(4710,2820),(2580,2710),(1670,3040)],1392,1547,steel,14)
    wing([(1740,2070),(4570,2280),(4570,2760),(2600,2660),(1740,2950)],1388,1551,alloy)
    wing([(460,3110),(1260,3320),(2840,4760),(2780,5240),(450,4770)],1460,1570,alloy,9)
    wing([(820,4250),(2710,4850),(2670,5140),(820,4750)],1454,1577,slate)
    box((5050*s,2580,1470),(170,860,179),orange,44)
    box((5050*s,2173,1470),(110,45,94),amber,17)
    # Canted rudder, access panel and high visibility flash.
    t = radians(16)
    axes = (Y, Z*cos(t)+s*X*sin(t), s*X*cos(t)-Z*sin(t))
    origin = (810*s,0,1570)
    plate([(1700,0),(3627,1947.2),(4401,1947.2),(4060,0)],-60,60,slate,25,axes,origin)
    plate([(3660,177),(4030,1810),(4340,1810),(4035,177)],-63,63,steel,0,axes,origin)
    plate([(3200,1470),(3420,1690),(4360,1690),(4320,1470)],-70,70,orange,0,axes,origin)
    plate([(3100,1360),(3150,1410),(4310,1410),(4300,1360)],-66,66,pearl,0,axes,origin)
    # Recessed intake vanes and a folded lip around the duct.
    x = 910*s
    box((x,840,1330),(860,5500,880),slate,107)
    box((x,-1912,1330),(700,104,672),ink,43)
    for i in range(5):
        box((x,-1968,1110+i*110),(590,23,36),iron)
    for d in sides:
        box((x+d*339,-1915,1330),(66,170,683),silver,21)
        box((x,-1915,1330+d*320),(644,170,58),alloy,18)
    box((x,-1908,1710),(715,126,55),orange)
    box((s*1340,732,1176),(20,4660,356),iron)
    for y in (-1190,-205,780,1765,2750):
        box((s*1350,y,1176),(12,952,325),alloy)
        box((s*1357,y-328,1240),(9,161,35),slate)
        for d in (-407,407):
            cylinder((1354*s,y+d,1057),s*X,7,16,iron,6)
    for i in range(6):
        box((s*1335,-1400+100*i,1638),(14,54,143),ink)
    box((s*1336,-441,1632),(12,436,86),orange)
    # A narrow access cover follows the taper of the nose.
    u = (Y+s*X*.175).normalized()
    axes = (u,Z,u.cross(Z))
    box((s*765,-3590,1450),(382,256,31),iron,11,axes)
    box((s*779,-3590,1450),(341,207,22),alloy,9,axes)
    for i in range(4):
        box((s*(776+i*11),-3690+i*62,1450),(32,113,14),slate,axes=axes)
    # Service markings under the canopy rail.
    plate([(-2800,1485),(-2470,1485),(-2635,1200)],750,891,orange,0,(Y,Z,s*X))
    plate([(-2730,1444),(-2540,1444),(-2635,1273)],891,895,iron,0,(Y,Z,s*X))
for x,y in ((-1340,1600),(1340,1600),(0,-3480)):
    turn((x-105,y,310),X,[(0,241),(36,310),(174,310),(210,241)],rubber,16)
    for s in sides:
        turn((x+s*99,y,310),X*s,[(0,161),(23,152,iron),(26,117,steel),
             (12,96),(25,56)],steel,12)
    turn((x,y,310),Z,[(0,70),(191,70,silver),(432,53,iron),(479,70,alloy),
         (644,70),(669,70),(1140,70)],steel,8)
    rod((x,y,591),(x*.82,y+344,1100),29,steel,6)
    box((x,y,848),(139,140,47),orange)
save("interceptor",.31)


# Reinforced tower. Cut only the vertical corners to keep the footprint.
def octagon(r, cut, low, high, c):
    path = [(r,r-cut),(r-cut,r),(cut-r,r),(-r,r-cut),
            (-r,cut-r),(cut-r,-r),(r-cut,-r),(r,cut-r)]
    plate(path,low,high,c,axes=(X,Y,Z))


octagon(1575,170,0,720,iron)
octagon(1577,172,584,668,steel)
octagon(1375,160,670,6630,"89989e")
octagon(1390,160,1200,1390,orange)
octagon(1400,170,5630,6020,orange)
octagon(1410,175,6020,6100,ice)
octagon(2305,490,6340,6670,iron)
octagon(2325,500,6660,6710,ice)
octagon(1730,430,6690,7510,steel)
octagon(1750,450,7280,7480,orange)
octagon(1680,400,7510,8750,"ad6033")
octagon(1690,410,8410,8463,iron)
octagon(2080,380,8740,9010,ink)
octagon(2100,390,9000,9120,ice)
for out in (X,Y,-X,-Y):
    along = Z.cross(out)

    def trim(x,y,z,w,d,h,c):
        box(x*along+y*out+z*Z,(w,d,h),c,axes=(along,out,Z))

    for x in (-1160,1160):
        trim(x,1372,4140,89,20,4340,steel)
        trim(x,1384,4140,37,25,4340,silver)
        beam(out*1390+along*x+Z*5920,out*2070+along*x+Z*6370,137,133,iron,along)
    for z in (2700,3950,5190):
        trim(0,1377,z,2250,16,32,steel)
    # Safety rails, toe boards and mullions.
    trim(0,2231,6771,3540,57,123,steel)
    for z in (7160,7600):
        trim(0,2231,z,3550,46,51,iron)
        beam(out*2231+along*1775+Z*z,out*1775+along*2231+Z*z,46,51,iron,Z)
    for x in (-1760,-590,590,1760):
        trim(x,2231,7140,52,51,933,steel)
    for x in (-1285,-642,0,642,1285):
        trim(x,1703,8120,95,84,1290,rubber)
        trim(x,1750,8120,38,15,1270,steel)
    for x in (-964,-321,321,964):
        # Warm interior light falls off under the eaves and across the sill.
        face([out*1682+along*(x+dx)+Z*z for dx,z in
              ((-274,7520),(274,7520),(274,8730),(-274,8730))],amber,
             tint=["bc622b","e89046","ffda89","ffbb63"])
        trim(x,1735,6990,590,28,435,iron)
    trim(0,2082,8840,3290,11,42,steel)
    if abs(out.x):
        for z in (2230,4710):
            trim(0,1390,z,1590,80,290,ink)
            trim(0,1435,z,1550,45,135,glass)
            for x in (-502,0,502):
                trim(x,1451,z,44,53,307,iron)
# Armoured door and louvred grille. The runway breaker mounts on this side.
box((0,-1470,1240),(1280,360,2480),rubber,34)
box((0,-1647,1160),(1070,60,2320),steel,24)
box((0,-1678,1030),(925,18,1660),iron,6)
box((0,-1691,811),(840,18,1084),olive,6)
box((0,-1693,1740),(897,16,645),ink)
for i in range(5):
    box((0,-1724,1520+110*i),(810,62,54),steel)
for z in (426,1210,2115):
    box((-525,-1678,z),(158,40,89),steel,12)
box((361,-1695,1050),(92,21,207),silver)
box((289,-1750,1058),(193,20,53),ink)
box((0,-1650,2360),(607,80,105),amber,16)
# Rear access ladder.
for x in (-290,290):
    box((x,1550,4180),(53,62,4400),iron)
    for h in (2230,4110,6120):
        box((x,1461,h),(64,197,62),steel)
for i in range(14):
    box((0,1550,2157+307*i),(558,44,44),silver)
turn((0,0,9120),Z,[(0,234),(145,202),(210,85),(789,85),(827,63),
     (2770,63),(2820,105,red),(3010,105,orange),(3040,81)],iron,10)
for x in (-1150,-830):
    cylinder((x,720,9095),Z,1690,50,steel,8)
for i in range(3):
    box((-990,720,9560+i*406),(750,40,45),iron)
save("watchtower",.42)


# Vaulted hangar. The game supplies the floor, signs and luminous strips.
wall = "81949f"
arch = [(-8180,4600),(-7180,5760),(-4080,6900),(-1000,7330),
        (1000,7330),(4080,6900),(7180,5760),(8180,4600),
        (7910,4440),(7000,5500),(4000,6610),(1000,7040),
        (-1000,7040),(-4000,6610),(-7000,5500),(-7910,4440)]
plate(arch,-8220,8220,ice,axes=(X,Z,Y))
spar = [(x*1.012,z*1.065-390) for x,z in arch]
for y in range(-8000,8001,2000):
    plate(spar,y-85,y+85,steel,axes=(X,Z,Y))
    for s in sides:
        box((8000*s,y,2355),(440,160,4710),iron)
        box((7782*s,y,2230),(24,225,4420),steel)
        box((8218*s,y,2230),(24,215,4420),steel)
for y in (-4000,0,4000):
    box((0,y,4510),(15970,125,200),iron)
    box((0,y,4424),(15970,179,32),steel)
    for s in sides:
        box((4000*s,y,4390),(2700,180,90),amber)
        box((4000*s,y,4460),(2820,248,125),iron)
        for x,h in ((0,7020),(3000,6770),(6000,5890)):
            beam(s*X*x+Y*y+Z*h,s*X*(x+1500)+Y*y+Z*4540,99,99,steel)
            if x < 6000:
                beam(s*X*(x+1500)+Y*y+Z*4540,s*X*(x+3000)+Y*y+Z*(6770 if x==0 else 5890),99,99,steel)
            box((s*(x+1500),y,4630),(296,149,301),iron)
for s in sides:
    for x,h in ((1100,7010),(3830,6600),(6760,5545)):
        box((x*s,0,h),(147,15990,148),steel)
    y = 8000*s
    plate([(-8000,4430),(-7030,5640),(-4000,6800),(-1000,7200),
           (1000,7200),(4000,6800),(7030,5640),(8000,4430)],
          y-100,y+100,iron,axes=(X,Z,Y))
    for i in range(-5,6):
        h = 2560-max(0,abs(i)-1)*271
        box((1080*i,y,4460+h/2),(68,244,h),steel)
    box((8000*s,0,2300),(300,16000,4600),wall)
    box((8000*s,0,440),(360,16040,880),steel)
    box((8000*s,0,3320),(370,16040,250),orange)
    box((8000*s,0,3130),(363,16040,46),ice)
    box((8000*s,0,933),(407,16040,103),iron)
    for i in range(-15,16,2):
        box((8000*s,i*500,2690),(335,49,3470),steel)
    # Sliding shutters. Keep the front sign faces at y = -8210 clear.
    x = 6800*s
    box((x,-8000,2205),(2400,320,4410),wall,29)
    for i in range(1,14):
        box((x,-8000,i*320),(2370,380,44),steel)
    box((5670*s,-8000,2185),(150,430,4370),orange,20)
    box((5800*s,-8000,2180),(89,397,4360),iron)
    box((7730*s,-8000,2180),(97,397,4360),iron)
    for i in range(8):
        box((5670*s,-8000,251+i*496),(155,438,152),ice)
    for j in (-1,1):
        box((x+819*j,-8000,1310),(93,395,497),rubber)
        box((x+819*j,-8000,1310),(46,434,365),silver)
box((0,-8090,4480),(16400,280,440),rubber,20)
box((0,-8090,4540),(16430,310,170),orange)
for i in range(-4,5):
    box((1100*i,-8000,5450),(1010,325,805),rubber)
    box((1100*i,-8000,5450),(930,364,720),amber)
    box((1100*i,-8000,5550),(972,390,45),steel)
box((0,-8000,5010),(10100,412,83),silver)
# 2.6 m service exit, lintel at 2.98 m. The number board sits at y = 7820.
box((5000,8000,3790),(2920,300,1620),wall)
for x,w in ((-2230,11540),(7230,1540)):
    box((x,8000,2300),(w,300,4600),wall)
    box((x,7960,440),(w,310,880),steel)
    box((x,7970,3320),(w,284,250),orange)
for x in (-7000,-4430,0,1900,3580,6420):
    box((x,7960,2200),(160,301,4400),iron)
    box((x,7960,2200),(77,337,4400),steel)
for x in (3620,6380):
    for j in range(6):
        box((x,7955,170+500*j),(160,390,340),orange)
        box((x,7955,420+500*j),(160,390,160),ice)
box((5000,8000,3100),(2920,437,240),iron)
box((5000,8000,3110),(1210,440,84),amber)
save("hangar",.56)
