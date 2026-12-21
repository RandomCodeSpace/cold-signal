"""Winter patrol, scout and heavy. Generate with Blender in background mode."""
from pathlib import Path
import sys

sys.path.insert(0, str(Path(__file__).parent))
from blender_mesh import X, Y, Z, V, box, face, cylinder, emit, export, finish, loft, oval, plate, rod, shade, turn

# All positions are in the bind pose used by the game's ten bones.
finish("Field kit", .1, .74, "")
rubber, black, steel, edge = "1c2126", "10151b", "49535b", "97a3aa"
strap, web, vest, flap = "383d42", "697372", "515d61", "85908c"
cloth, fold, snow, red = "edeeed", "b1b9ba", "fdecd8", "fa5024"
sides = (-1, 1)
common = []


def part(bone, detail=False, surface="paint", kit="all"):
    # The far mesh only draws the base groups. Equipment stays on the same bones.
    obj = emit(f"{bone}_{kit}_{'trim' if detail else 'base'}_{surface}")
    if kit == "all":
        common.append(obj)
    return obj


def stack(profile, color, x=0, y=0, n=12, fabric=False):
    loft([((x, y, z), w, d, *(c or [color])) for z, w, d, *c in profile], X, color, n, fabric)


# Insulated trousers. Narrow under the belt and cuffs, bunch above the knee pads.
for s in sides:
    x = 108*s
    stack([(449,56,63), (489,77,78), (541,83,86), (567,83,99,fold), (586,91,92),
           (599,84,88), (621,99,104), (664,93,104), (738,103,116), (801,97,116),
           (873,88,105), (931,81,85)], cloth, x, n=12, fabric=True)
part("thigh", surface="fabric")
for s in sides:
    x = s*108
    stack([(102,56,59), (199,68,79), (237,75,78,fold), (250,71,77), (278,82,92),
           (301,74,83), (316,80,92), (359,84,89), (404,79,84), (473,76,86),
           (503,66,76)], cloth, x, n=10, fabric=True)
part("shin", surface="fabric")
for s in sides:
    x = s*108
    stack([(67,63,73), (160,71,80), (186,74,84), (219,76,85)], strap, x, n=10)
    oval((x,68,477), (85,57,102), strap, 10, 5)
part("shin")
for s in sides:
    x = s*108
    loft([((x,-82,63),51,51), ((x,-63,62),68,58), ((x,26,61),72,61),
          ((x,121,59),71,45), ((x,184,47),66,36), ((x,219,44),43,24)], X, strap, 10)
    box((x,64,20), (145,307,40), rubber, 12)
part("foot")
for s in sides:
    x = s*108
    for z in (120, 145, 170, 195):
        for a in sides:
            rod((x+34*a,70,z), (x-34*a,75,z+18), 5, web, 5)
    box((x,112,479), (115,38,138), vest, 15)
    box((x,130,479), (79,14,81), web, 5)
    for z in (463,482,501):
        box((x,138,z), (52,5,6), strap)
    stack([(389,86,95), (421,83,95)], strap, x)
part("shin", True)
for s in sides:
    x = s*108
    for z in (634, 762):
        stack([(z,102,113), (z+31,102,113)], strap, x)
    box((s*193,-8,711), (69,146,182), vest, 15)
    box((s*201,-8,768), (71,152,66), web, 10)
    box((s*237,-8,733), (9,30,93), strap)
part("thigh", True)

stack([(779,157,125),(810,186,143),(862,185,143),(893,169,126),(966,180,134)],
      cloth, fabric=True)
part("hip", surface="fabric")
stack([(903,188,148),(956,190,146)], rubber)
part("hip")
for s in sides:
    for i in range(2):
        box((s*(188-22*i), -61+i*128, 919), (76,98,118), vest, 10)
        box((s*(190-22*i), -61+i*128, 957), (84,106,48), web, 6)
    for x in (44,86,126):
        box((s*x,154-x*.28,929), (24,27,63), strap)
box((0,149,930), (73,18,44), steel, 4)
box((0,159,930), (45,4,21), rubber)
part("hip", True)

# Tapered parka, raised collar and a separate load bearing harness.
stack([(926,165,120), (979,191,139), (1011,172,114,fold), (1032,193,147),
       (1078,183,135), (1137,163,124), (1237,200,138), (1366,220,161),
       (1435,216,136), (1470,151,113)], cloth, fabric=True)
stack([(1384,146,125), (1442,168,134), (1471,171,147), (1493,155,132,fold),
       (1511,156,144), (1535,128,118)], cloth, y=-18, fabric=True)
part("chest", surface="fabric")
stack([(1065,185,143),(1118,213,161),(1332,218,167),(1401,187,145),
       (1457,135,116)], vest)
box((0,136,1252), (307,86,307), strap, 28)
box((0,-189,1247), (304,144,405), vest, 33)
stack([(1431,97,99),(1527,99,96),(1576,65,66)], rubber, y=42)
part("chest")
for s in sides:
    x = s*138
    rod((x,171,1336), (x,73,1457), 38, web)
    rod((x,73,1457), (x,-130,1449), 39, web)
    box((x,159,1380), (71,32,57), rubber, 6)
    box((x,177,1380), (43,6,36), steel)
    box((x,181,1380), (31,6,16), black)
    box((s*169,113,1193), (79,84,142), web, 10)
    box((s*169,129,1238), (81,63,63), vest, 7)
    box((s*169,166,1210), (25,10,89), strap)
    box((s*95,-292,1240), (31,29,338), strap, 4)
    box((s*95,-309,1310), (48,16,64), black, 4)
    box((s*95,-318,1310), (33,4,33), steel)
for z in (1297,1326,1355):
    box((0,182,z), (228,15,17), web)
    for i in range(-2,3):
        box((i*43,191,z), (6,5,18), strap)
for x in (-87,0,87):
    box((x,202,1176), (81,76,162), vest, 10)
    box((x,201,1263), (65,42,39), black, 5)
    box((x,215,1227), (84,68,62), flap, 6)
    box((x,249,1196), (25,12,79), strap, 3)
    box((x,256,1175), (31,5,17), rubber)
    box((x,242,1127), (71,5,14), web)
box((0,-244,1377), (312,128,117), web, 19)
box((0,-244,1190), (286,114,202), vest, 28)
box((0,-298,1229), (129,16,48), rubber)
box((0,-309,1229), (96,7,19), red)
box((162,-153,1337), (72,107,198), rubber, 10)
rod((182,-168,1399), (211,-228,1688), 5, black, 6)
part("chest", True)


# Fleece hood and molded face mask. Leave the eye sockets visible on the light kits.
stack([(1510,67,79),(1547,82,104),(1598,100,119),(1644,107,114),
       (1686,108,118),(1720,98,111),(1769,66,76)], rubber, y=45, n=16)
stack([(1523,69,86),(1555,87,116),(1586,96,125),(1603,96,132),
       (1615,94,128),(1623,86,120)], strap, y=61, n=16, fabric=True)
oval((0,173,1612), (32,32,35), strap)
part("head")
for side in sides:
    for i in range(3):
        rod((side*17,191-i*3,1607-i*14), (side*68,154-i*3,1593-i*14), 3, rubber, 5)
    rod((side*71,86,1514), (side*107,15,1633), 15, web)
    oval((side*116,19,1623), (26,57,69), black, 10, 5)
    box((side*134,19,1627), (33,80,100), vest, 13)
    cylinder((side*145,19,1627), X*side, 10, 30, strap)
    box((side*157,19,1627), (5,41,15), steel)
rod((-142,41,1602), (-129,123,1579), 5, black)
rod((-129,123,1579), (-60,193,1577), 5, rubber)
oval((-56,193,1576), (24,15,13), rubber, 8, 5)
part("head", True)

for role, skin in [('patrol','c18a63'), ('scout','966047')]:
    # Upper cheeks, eyes, brows and the bridge rising above the mask.
    oval((0,147,1650), (89,38,42), skin, 18)
    oval((0,175,1644), (15,17,26), skin)
    for side in sides:
        x = side*37
        oval((x,179,1653), (25,7,12), '613b32', 12, 5)
        oval((x,184,1654), (18,5,6), 'd3c4ab', 12, 5)
        cylinder((x,188,1654), Y, 2, 6, '403a29')
        cylinder((x,190,1654), Y, 1, 4, black)
        oval((x-2,191,1656), (1.6,1,1.6), snow, 6, 4)
        rod((side*14,185,1662),(side*48,179,1670), 6, '3e2e29')
        rod((side*48,179,1670),(side*67,167,1665), 4, '3e2e29')
        rod((side*15,190,1629),(side*71,169,1631),9,rubber)
        rod((side*70,169,1631),(side*88,139,1660),9,rubber)
    part("head", True, kit=role)

for role, color in [('patrol',cloth), ('heavy',vest)]:
    stack([(1683,131,147), (1693,137,158), (1732,130,151), (1765,113,134),
           (1793,80,91), (1808,43,51),(1812,9,11)], color, y=43, n=18)
    part("head", surface="fabric" if role=='patrol' else "paint", kit=role)
    stack([(1677,134,154), (1684,137,160), (1695,139,159)], rubber, y=43, n=20)
    box((0,200,1722), (70,20,65), rubber, 7)
    box((0,212,1720), (53,11,43), steel, 4)
    box((0,218,1720), (38,3,26), black)
    for side in sides:
        box((side*128,30,1713), (26,157,43), strap, 5)
        for j in (-1,0,1):
            cylinder((side*141,30+48*j,1713), X*side, 4, 8, edge, 8)
        rod((side*124,78,1712), (side*147,22,1641), 8, steel)
        rod((side*116,-43,1717), (side*60,-73,1764), 6, web)
        rod((side*118,75,1741), (side*57,93,1795), 7, web)
    box((0,-110,1704),(92,10,32),red,3)
    part("head", True, kit=role)

# Wrapped visor follows the curve of the face rather than two flat panes.
def goggles(role, height, depth):
    stack([(height-15,132,156),(height+16,132,156)], black, y=43, n=16)
    for side in sides:
        for r, color in [(1, black),(.8,'e59337')]:
            for i in range(6):
                def corners(j):
                    x = 55+(j-3)*16*r
                    z = height + x*.085
                    y = depth-x*x*.005+(1-r)*49
                    return [V((x*side,y,z+v*34*r+(14 if j==0 and v<0 else 0))) for v in [-1,1]]
                a, b = corners(i), corners(i+1)
                quad = [a[0],a[1],b[1],b[0]]
                face(quad if side>0 else quad[::-1], color)
    box((0,depth+5,height+13),(22,16,42),rubber,5)
    part("head", kit=role, surface="lens")


goggles("heavy",1653,222)
stack([(1521,52,83),(1555,89,118),(1615,88,146),(1649,55,111)], rubber, y=66)
for side in sides:
    turn((side*62,175,1570), V((side*.36,.932,0)).normalized(),
         [(0,35),(17,42,steel),(24,41,strap),(36,39),(40,33)], rubber, 12)
    for j in range(-2,3):
        box((side*77,216,1570+j*9), (47,4,5), black)
box((0,205,1591), (53,26,54), steel, 6)
part("head", True, kit="heavy")

stack([(1680,123,152),(1722,135,157),(1768,111,137),(1801,67,83),(1811,15,18)],
      cloth, y=37, fabric=True)
part("head", surface="fabric", kit="scout")
goggles("scout",1726,212)
for side in sides:
    loft([((side*105,65,1498),67,104), ((side*126,57,1551),47,126),
          ((side*128,53,1620),41,121), ((side*126,47,1695),36,99),
          ((side*101,63,1759),35,87), ((side*52,51,1790),32,67)], X, cloth, 12, True)
oval((0,-48,1643),(158,114,184),cloth,14,9)
part("head", True, "fabric", "scout")
turn((-193,-249,1441), X, [(0,53),(17,74),(129,76),(256,73),(369,77),(386,57)], web, 12)
for x in (-127,98):
    cylinder((x,-249,1441), X, 30,78, rubber)
part("chest",kit="scout")


# The right hand wraps the grip. The left hand supports the fore-end.
for shoulder, elbow, wrist in [((206,11,1424),(315,235,1204),(130,371,1344)),
                               ((-206,11,1424),(-186,336,1238),(49,554,1365))]:
    a, b, c = map(V, (shoulder, elbow, wrist))
    d, e = (b-a).normalized(), (c-b).normalized()
    loft([(a+d*t, r, r*.94, color) for t,r,color in [
        (-77,39,cloth),(-46,76,cloth),(2,101,cloth),(46,106,cloth),(97,97,cloth),
        (135,90,cloth),(177,89,fold),(190,84,cloth),(218,94,fold),(236,87,cloth),
        (262,90,cloth),((b-a).length,79,cloth),((b-a).length+49,53,cloth)]], X, cloth, 12, True)
    loft([(b+e*t, r, r*.97, color) for t,r,color in [
        (-46,50,cloth),(0,83,cloth),(42,88,fold),(63,75,cloth),(79,80,cloth),
        (113,73,cloth),(147,77,fold),(158,69,cloth),(185,72,cloth),
        ((c-b).length-30,55,cloth),((c-b).length,51,cloth)]], Z, cloth, 12, True)
    part("arms", surface="fabric")
    turn(a,d,[(97,100),(102,104),(149,99,snow),(156,97,red),(164,96)],red,14)
    cylinder(c-e*30,e,39,60,rubber)
    part("arms")
    oval(b,(81,82,85),vest,10,6)
    cylinder(c-e*24,e,8,63,steel)
    part("arms", True)
    turn(a,d,[(-47,81),(-20,111),(23,126),(53,127),(91,116)],vest,14)
    cylinder(a+55*d,d,9,128,web)
    part("arms",kit="heavy")

oval((116,396,1373),(62,71,63),rubber)
oval((73,598,1398),(65,77,54),rubber)
part("arms")
for i in range(4):
    t = 650-22*i
    loft([((66,t,1385),14,23),((100,t,1396),13,18),((128,t,1412),11,16),
          ((135,t,1448),10,14),((128,t,1462),9,10)],Y,strap,8)
    rod((122,420,1335+18*i),(72,440,1335+18*i),10,strap)
rod((55,555,1392),(51,614,1463),19,strap)
rod((132,409,1394),(122,476,1397),12,strap)
part("arms",True)

# Carbine with an extended optic and suppressor on the scout variant.
box((92,205,1446),(57,194,91),strap)
box((92,408,1461),(62,342,105),rubber,7)
box((92,659,1461),(70,225,81),steel,6)
turn((92,753,1460),Y,[(0,18),(120,18),(120,14),(202,14),(202,23),(292,23)],black,10)
box((92,390,1351),(42,53,124),black)
plate([(478,1425),(549,1425),(567,1260),(502,1246)],64,120,vest,4)
cylinder((92,312,1563),Y,180,35,rubber)
box((92,390,1527),(53,94,54),black)
part("arms")
box((92,526,1269),(61,76,19),black)
box((92,466,1470),(65,109,31),steel)
for i in range(10):
    box((92,531+i*23,1506),(64,11,14),rubber)
    box((92,540+i*23,1467),(73,11,16),black)
for t in (330,462):
    cylinder((92,t,1563),Y,21,42,steel)
turn((92,461,1563),Y,[(0,38),(19,47),(58,47),(65,41)],strap,12)
cylinder((92,527,1563),Y,2,35,"399ad3")
cylinder((92,395,1592),Z,28,19,strap)
cylinder((92,1044,1460),Y,3,13,"080b11")
part("arms", True, "lens")
cylinder((92,909,1460),Y,273,31,rubber)
cylinder((92,1181,1460),Y,3,14,"080b11")
turn((92,451,1563),Y,[(0,42),(66,46),(88,54),(130,54)],rubber,12)
cylinder((92,582,1563),Y,1,46,"399ad3")
part("arms",surface="lens",kit="scout")
box((0,222,1305),(271,48,143),steel,12)
for s in sides:
    for j in range(3):
        cylinder((s*(41+j*33),254,1269),Z,75,14,strap,8)
        cylinder((s*(41+j*33),254,1344),Z,9,14,"cba85e",8)
part("chest",True,kit="heavy")

shade(common)
export("guard")
