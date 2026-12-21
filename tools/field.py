"""Blender scenery and equipment. +Y maps to north in game."""
from pathlib import Path
import sys

sys.path.insert(0, str(Path(__file__).parent))
from blender_mesh import X, Y, Z, box, cylinder, emit, export, finish, loft, oval, plate, rod, shade, turn

finish("Painted metal", .18, .64, "")
ink, rubber, iron, steel, silver = "10161c", "272e32", "424b4c", "707c7b", "adb9b3"
olive, green, canvas, tan = "3e4c45", "68705d", "898669", "bfae8d"
chalk, orange, red, amber = "e5edef", "e15428", "a43319", "ffc258"
sides = (-1, 1)


def prop(name, reach=.17):
    obj = emit(name)
    shade([obj], reach)


# Cargo cases, sized to stack at the existing collision bounds.
box((0,0,0),(1440,1440,1120),green,46)
for z in (-525,481):
    box((0,0,z),(1490,1490,133),rubber,23)
for x in (-524,524):
    box((x,0,0),(102,1490,1178),iron,12)
    box((0,x,0),(1490,102,1178),iron,12)
for side in sides:
    for x in (-524,524):
        box((x,side*741,240),(162,34,287),rubber,12)
        box((x,side*760,254),(112,25,183),steel,8)
        box((x,side*776,218),(77,11,38),ink)
        box((side*747,x,249),(38,149,237),steel,8)
    box((0,side*727,122),(486,31,226),olive,12)
    box((0,side*748,126),(360,37,99),ink,14)
    box((0,side*777,155),(301,35,37),steel)
    box((side*729,0,129),(34,441,162),olive,7)
    box((side*747,0,147),(22,328,53),rubber)
    for x in (-284,-146,0,146,284):
        box((x,side*718,-264),(54,33,350),olive,9)
        box((side*718,x,-264),(33,54,350),olive)
    for x in (-320,320):
        box((x,side*728,345),(155,20,67),orange)
        box((side*729,x,345),(19,166,63),tan)
box((0,0,576),(1485,1485,93),chalk,30)
prop("Crate")

def medkit(x):
    box((x,0,221),(570,401,449),red,49)
    for side in sides:
        box((x+191*side,0,233),(41,416,469),iron,8)
        box((x+191*side,-210,318),(60,26,57),silver,6)
        box((x,207*side,221),(273,19,80),chalk)
        box((x,207*side,221),(80,19,273),chalk)
    box((x,0,464),(217,73,74),rubber,9)


def grenade(x):
    turn((x,0,10),Z,[(0,66),(36,93),(138,105),(209,88),(239,51,iron),(284,48)],olive,12)
    for z in (66,113,159):
        cylinder((x,0,z),Z,7,104,rubber)
    box((x,0,301),(142,68,38),steel)
    rod((x+62,0,301),(x+99,0,84),13,iron)
    cylinder((x,0,238),Z,19,64,amber)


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
prop("Supplies")

medkit(0)
prop("medkit")
grenade(0)
prop("grenade")
box((0,0,118),(480,270,230),olive,12)
box((0,0,241),(495,278,48),green,9)
for side in sides:
    box((side*219,0,144),(30,284,248),iron,4)
    box((0,side*137,125),(240,6,42),amber)
for x in range(-140,141,40):
    cylinder((x,-64,275),Y,128,16,amber)
    cylinder((x,67,275),Y,13,11,orange)
prop("ammo")

# Weapons lie on their sides. The first-person models include the player's hands.
for name in ("K9","M12","SR4"):
    length = {"K9":405,"M12":515,"SR4":565}[name]
    stock = olive if name=="SR4" else rubber
    plate([(-length,-68),(-length,53),(-156,43),(-156,-8)],6,76,stock,7,(X,Y,Z))
    box((-length,0,41),(23,136,86),ink,4)
    box((-61,9,41),(310,98,83),iron,9)
    box((-62,61,41),(321,12,65),ink)
    plate([(-158,-20),(-113,-32),(-148,-146),(-201,-142)],12,70,rubber,5,(X,Y,Z))
    cylinder((72,28,41),X,length-72,18,ink)
    box((184,8,41),(213,72,74),stock,7)
    if name=="M12":
        cylinder((84,-12,41),X,344,15,steel)
        for x in range(102,282,20):
            box((x,-8,41),(11,74,84),ink)
        for x in range(-93,55,36):
            cylinder((x,-26,87),Y,69,15,red)
            cylinder((x,35,87),Y,10,16,amber)
    else:
        box((32,-83,41),(84,154,53),ink,6)
        box((32,-135,41),(86,19,56),orange)
        box((-98,84,41),(74,61,47),steel,5)
        if name=="SR4":
            cylinder((-210,121,41),X,289,31,rubber)
            cylinder((44,121,41),X,93,49,ink)
            cylinder((411,28,41),X,158,34,iron)
        else:
            box((-99,109,41),(90,23,56),ink)
            for x in range(107,274,22):
                box((x,4,41),(9,86,78),iron)
    prop(name)

# The tail, glass and engine fairings follow the shape of the fuselage.
glass = "233c49"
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
rod((0,1660,1060),(0,2761,792),56,iron)
rod((0,2761,792),(0,3540,-206),55,iron)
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
    rod((s*963,2451,433),(s*1031,2620,-462),60,olive)
    rod((s*1003,1360,554),(s*1123,1512,-574),61,olive)
    rod((s*1083,1353,-374),(s*858,2970,-440),44,iron)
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
prop("Kite",.54)
for s in sides:
    for u,v in ((X,Y),(Y,X)):
        rod((0,0,0),u*s*843,77,steel)
        box(u*s*3915, (6230,368,47),rubber,axes=(u,v,Z))
        box(u*s*7066, (218,367,46),amber,axes=(u,v,Z))
cylinder((0,0,-84),Z,195,319,iron,16)
emit("Rotor")
for s in sides:
    box((0,0,s*578),(57,135,1042),rubber)
    box((0,s*578,0),(57,1042,135),rubber)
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
        box((x,y*.88,2324),(78,33,2593),steel,7)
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
    for x in (-1420,41,4375):
        turn((x,side*1220,569),Y*side,[(0,436),(77,554),(378,554),(417,469),
             (429,373,steel),(454,352,olive),(472,154)],rubber,18)
        cylinder((x,y*1.11,569),side*Y,44,131,iron,12)
    for t in (-1035,1057):
        box((t,y*.735,1034),(142,222,40),iron,8)
    box((4185,y,2848),(138,99,1579),iron)
    box((3950,y,2105),(968,20,243),rubber)
    box((3900,y*1.012,2134),(408,20,58),steel)
    for x in (-2401,2401):
        for z in (1778,1918,2058,2198):
            box((x,y*.856,z),(103,36,55),amber)
    box((side*1182,0,3640),(70,2935,138),rubber,12)
    box((0,side*843,3617),(4800,95,120),steel,10)
    # Warning paint on the rear sill and ramp runners.
    box((-2446,side*804,1004),(132,1286,18),ink)
    for i in range(7):
        box((-2446,side*(247+174*i),1015),(129,72,10),amber)
for i in range(6):
    box((5243,0,1062+i*136),(82,2254,91),rubber)
box((5294,0,693),(182,3136,218),steel,19)
prop("Hauler",.54)
export("field")
