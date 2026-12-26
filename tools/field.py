"""Blender scenery and equipment. +Y maps to north in game. Requires cwebp on PATH."""
from math import atan2, cos, sin, tau
from pathlib import Path
from random import Random
import sys

sys.path.insert(0, str(Path(__file__).parent))
import blender_mesh as kit
import coachwork
from blender_mesh import (X, Y, Z, V, assemble, blend, block, chips, cord, cylinder, emit, export, face, finish, loft,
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


def canopy():
    """Carry the wraparound panes down to the sill. Each rail follows a glass edge."""
    # Centre, half width, tilt of the crown, sweep, shoulder and sill.
    sections = [
        (1443,231,1148,224,741,90,(1169,1380,-12),(1128,1355,-241)),
        (1870,102,1118,175,907,90,(1107,1840,-61),(1064,1810,-238)),
        (2495,28,1026,171,884,90,(1008,2465,-133),(945,2437,-293)),
        (3038,-124,778,190,591,90,(773,3005,-224),(762,2972,-310)),
        (3210,-202,633,206,451,84,(657,3195,-246),(659,3170,-306)),
        (3412,-290,485,167,317,76,(491,3412,-259),(491,3382,-306))]
    panes = []
    for y,z,w,dy,dz,arc,shoulder,sill in sections:
        row = []
        for i in range(10):
            a = tau*arc*i/(360*9)
            row.append(V((w*sin(a),y+dy*cos(a),z+dz*cos(a))))
        panes.append(row+[V(shoulder),V(sill)])
    # Turn the rear edge back onto the cabin skin.
    for p,x in zip(panes[0][5:10],(892,962,1037,1107,1139)):
        p.x = x
    # The last row wraps along the front of the sill, below both wipers.
    nose = [V(p) for p in ((0,3610,-211),(120,3598,-224),(240,3565,-247),
                           (310,3541,-273),(380,3505,-293))]
    panes.append([a.lerp(b,i/n) for a,b,n in zip(nose,nose[1:],(3,3,3,2)) for i in range(n)]+[nose[-1]])
    rows = [[V((-x,y,z)) for x,y,z in row[:0:-1]]+row for row in panes]
    normals = []
    for j,row in enumerate(rows):
        back, front = rows[max(0,j-1)], rows[min(len(rows)-1,j+1)]
        normals.append([(row[min(i+1,len(row)-1)]-row[max(0,i-1)]).cross(front[i]-back[i]).normalized()
                        for i in range(len(row))])
    # Keep the reflection smooth as the glass turns into the faceted sill.
    for j in (-4,-3,-2,-1):
        for k,p in enumerate(rows[j]):
            x,y,z = p*.001
            slope = .38+1.19*z-.365*x*x/(.12+x*x)
            normals[j][k] = V((1.24*x,.96+.43*(y-3.57)-.49*x*x,slope)).normalized()
    for j,(a,b) in enumerate(zip(rows,rows[1:])):
        n,m = normals[j:j+2]
        for i in range(1,len(a)):
            face([a[i-1],a[i],b[i],b[i-1]],glass,[n[i-1],n[i],m[i],m[i-1]],["102c46"]*4)
    # Close the glazing inside the hull so hidden-face removal sees a solid.
    rim = rows[0]+[r[-1] for r in rows[1:-1]]+rows[-1][::-1]+[r[0] for r in rows[-2:0:-1]]
    for i,p in enumerate(rim):
        face([p,rim[i-1],V((0,2040,-350))],rubber)
    return panes, nose+[row[-1] for row in panes[-2::-1]]


def cabin_door(x, y):
    """Cut a well for the grip in the outer face of the door."""
    side = 1 if x > 0 else -1
    out, along = X*side, Y*side
    enamel = "485746"
    box((x,y,76),(104,803,1634),iron,41)
    panel = len(kit.faces)
    box((x*1.042,y,120),(58,735,1510),enamel,19)
    block((x*1.072,y,427),(99,640,606),"283332",48,wear=.13)
    cap = next(i for i in range(panel,len(kit.faces)) if kit.slots[i] == kit.shades[enamel]
               and all(kit.normals[v].dot(out) > .999 for v in kit.faces[i]))
    corners = [kit.verts[v]*1000 for v in kit.faces.pop(cap)]
    kit.slots.pop(cap)
    corners.sort(key=lambda p: atan2(p.z-120,side*(p.y-y)))
    centre = V((corners[0].x,y-171,-125))

    def rim(w,h,r,depth):
        path = [(-w+r,-h),(w-r,-h),(w,-h+r),(w,h-r),
                (w-r,h),(-w+r,h),(-w,h-r),(-w,-h+r)]
        return [centre + along*u + Z*v - out*depth for u,v in path]

    edge, well = rim(101,44,18,0), rim(85,28,10,16)
    for i in range(4):
        face([corners[i],corners[(i+1)%4],edge[2*i+1],edge[2*i]],enamel)
        face([corners[i],edge[2*i],edge[2*i-1]],enamel)
    shade = blend(enamel,ink,.29)
    for i in range(8):
        face([edge[i-1],edge[i],well[i],well[i-1]],enamel,tint=[enamel,enamel,shade,shade])
    face(well,enamel,tint=[shade]*8)
    # Both ends of the silver grip turn back into the floor of the recess.
    pull = [(-21,-73),(15,-70),(30,-53),(30,53),(15,70),(-21,73)]
    cord([centre + out*d + along*u for d,u in pull],14,silver,6)
    decal((centre.x,y,0),694,120,orange,along,Z)

    first = len(kit.verts)
    box((x*1.089,y,427),(94,557,518),glass,44)
    for i,p in enumerate(kit.verts[first:],first):
        n = kit.normals[i]
        u, v = (1000*p.y-y)/279, (1000*p.z-427)/259
        color = ink
        if n.x*x > 0:
            kit.normals[i] = (n + Y*(.11*u) + Z*(.09*v)).normalized()
            color = "102c46"
        kit.colors[i] = tuple(c/255 for c in bytes.fromhex(color))+(1,)


def frame(path, center, color, depth=48, blade=False):
    """Bend a flat strip across the glazing. The dark sides seat in the rubber."""
    line = [V(p) for p in path]
    rim = [(-52,-depth),(52,-depth),(38,13),(-38,13)]
    if blade:
        rim = [(-21,-13),(21,-13),(16,20),(-16,20)]
    rows = []
    for i,p in enumerate(line):
        along = line[min(i+1,len(line)-1)]-line[max(0,i-1)]
        across = (p-V(center)).cross(along).normalized()
        out = along.cross(across).normalized()
        rows.append(([p+across*u+out*v for u,v in rim],across,out))
    face(rows[0][0][::-1],rubber)
    face(rows[-1][0],rubber)
    for (a,u,v),(b,s,t) in zip(rows,rows[1:]):
        for i,(x,y) in enumerate(rim):
            points = [a[i-1],a[i],b[i],b[i-1]]
            if i == 3:
                # Roll the edge normals over the gasket.
                face(points,color,[(v+.28*u).normalized(),(v-.28*u).normalized(),
                                   (t-.28*s).normalized(),(t+.28*s).normalized()])
            else:
                dx,dy = x-rim[i-1][0],y-rim[i-1][1]
                m,n = (u*dy-v*dx).normalized(),(s*dy-t*dx).normalized()
                face(points,rubber,[m,m,n,n])


def hoop(path, center):
    frame([(-x,y,z) for x,y,z in path[:0:-1]]+path,center,green)


# Separate finishes during the bake. The exported helicopter uses a single material.
finish("Canopy",.03,.22,glass)
finish("Fuselage",.18,.53,olive)
finish("Door",.18,.54,"485746")
# The tail, glass and engine fairings follow the shape of the fuselage.
loft([((0,-7220,893),89,133),((0,-6800,859),161,202),((0,-3510,427),391,370),
      ((0,-2360,222),591,540),((0,-1780,93),933,857),((0,-950,0),1157,1108),
      ((0,1385,0),1163,1167),((0,2359,-63),998,1015),((0,3070,-284),713,673),
      ((0,3460,-399),400,362),((0,3561,-450),98,125)],X,olive,18)
# The wreck treats the first 392 triangles as fixed. Put the end caps after the
# skin so the cabin triangles behind the doors stay with the hull.
for stream in (kit.faces,kit.slots):
    stream[:] = stream[2:]+stream[:2]
plate([(-7066,533),(-7550,2450),(-7140,2440),(-6370,986),(-6390,539)],-91,91,olive,45)
plate([(-7510,2240),(-7550,2452),(-7140,2444),(-7019,2242)],-99,99,orange)
box((0,-6010,824),(2920,582,94),green,32)
turn((0,0,991),Z,[(0,435),(220,363),(249,125),(636,125)],iron)
cylinder((0,0,1450),Z,88,426,rubber)
panes, sill = canopy()
frame([row[0] for row in panes],(0,2200,0),green)
hoop(panes[2],(0,2180,25))
hoop(sill,(0,2250,145))
turn((0,3210,-608),Y,[(0,211),(194,226),(255,186,iron),(273,144,silver),(291,133)],rubber,14)
doors = (-900,-15,882)
for s in sides:
    for t in doors:
        cabin_door(1140*s,t)
    # The rear edge of the glazing turns into the fuselage.
    frame([(s*x,y,z) for x,y,z in panes[0][5:]],(0,1420,150),olive,78)
    # The arm rises from the sill and meets the blade at its centre.
    loft([((s*155,3598,-225),18,18),((s*204,3584,-89),18,18),((s*292,3557,-25),18,18),
          ((s*407,3443,48),18,18),((s*490,3335,139),18,18)],Z,rubber,6)
    frame([(s*346,3456,56),(s*490,3310,139),(s*575,3212,189),(s*649,3111,232)],
          (0,2750,-330),iron,blade=True)
    box((s*579,2890,-621),(182,316,87),orange,18)
    for t in doors:
        box((s*1217,t,-677),(34,653,48),green)
    for t in (-2180,1951):
        box((s*1166,t,-1418),(178,157,125),orange,14)
    # A dark exhaust wraps inside the rolled lip of the fairing.
    turn((s*531,1122,954),-Y,[(0,169),(400,401),(2077,401),(2551,326),
         (2740,286,"555a54"),(2950,283,"484843"),(3044,278,"898981"),
         (3060,269,"5e625f"),(3061,251,"272829"),(3017,239,ink),(2779,229)],olive,18)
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
kite = prop("Kite",.54,700)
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


def fabric(rows):
    """Give both sides of a narrow fold equal weight in the surface normal."""
    def tangent(a, b, c):
        return (b-a).normalized() + (c-b).normalized()

    normals = []
    for j, row in enumerate(rows):
        line = []
        for i, (p, _) in enumerate(row):
            across = tangent(row[max(i-1,0)][0], p, row[min(i+1,len(row)-1)][0])
            up = tangent(rows[max(j-1,0)][i][0], p, rows[min(j+1,len(rows)-1)][i][0])
            line.append(across.cross(up).normalized())
        normals.append(line)
    for j in range(1,len(rows)):
        for i in range(1,len(rows[j])):
            corners = ((j-1,i-1),(j-1,i),(j,i),(j,i-1))
            face([rows[a][b][0] for a,b in corners],canvas,[normals[a][b] for a,b in corners],
                 [rows[a][b][1] for a,b in corners])


def curtains(side):
    """The lining stays flat. The outer canvas is tight at the posts and rails."""
    def rim(y):
        return [V((-side*x,side*y,z)) for x,z in ((-2505,939),(2505,939),(2505,3657),(-2505,3657))]

    back, front = rim(1462), rim(1588)
    face(back[::-1],green)
    for i in range(4):
        face([back[i-1],back[i],front[i],front[i-1]],green)

    def point(x, depth, z, shade):
        return V((-side*x,side*(1588+depth),z)), shade

    edges = (-2505,-1245,0,1245,2505)
    for bay,(left,right) in enumerate(zip(edges,edges[1:])):
        phase = 2.37*bay + side
        lean, bend = .08*cos(phase), sin(phase)
        # The end posts sit 65 mm in from the ends. Turn the hem at the steel.
        lo = left + (131 if bay == 0 else 66) + 8
        hi = right - (131 if bay == 3 else 66) - 8
        cloth = []
        for z in (939,1236,1450,1890,2470,2920,3130,3657):
            v = max(0,min(1,(z-1236)/1894))
            slack = min(1,6*v,6*(1-v))
            # Each pull starts at a corner, widens and loses height across the sheet.
            t, pull = (v,slack) if bend > 0 else (1-v,-slack)
            arc = sin(tau*t/2)
            a = .075 + (.36+lean)*t + (.09+.056*bend)*arc
            b = .925 - (.35-lean)*(1-t) - (.12-.068*bend)*arc
            wa, wb = .026+.068*t, .026+.068*(1-t)
            pa, pb = pull*(1.1-t)*(.83+.21*bend), pull*(.1+t)*(.8-.22*bend)

            edge = blend(green,"333a32",.4-.35*slack)
            hem = 5 if 1236 <= z <= 3130 else 0
            row = [point(left,0,z,edge), point(lo,-hem,z,"394333"), point(lo+28,hem,z,edge)]
            for u, ridge in ((a-wa,pa), (a+wa,-pa), (b-wb,pb), (b+wb,-pb)):
                sag = 4*u*(1-u)*slack
                depth = (14+6*bend)*sag + 20*ridge
                shade = blend(edge,"949274" if ridge>0 else "303931",.42*abs(ridge))
                row.append(point(lo+(hi-lo)*u,depth,z-(29+12*bend)*sag,shade))
            row.extend((point(hi-28,hem,z,edge), point(hi,-hem,z,"394333"), point(right,0,z,edge)))
            cloth.append(row)
        fabric(cloth)


def roll(x, side):
    """The overlap casts a narrow shadow under the lip of the rolled canvas."""
    phase = x*.004+side
    rows = []
    for z,depth,shade in ((-82,-6,"424632"),(-54,30,"65644b"),(-29,34,"434733"),
                          (-17,48,"8b8767"),(33,38,"96916e"),(73,-6,"65674e")):
        row = []
        for u in (0,.065,.33,.67,.935,1):
            sag = sin(tau*u/2)
            fold = sin(7*u+phase+.006*z)
            drop = sag*(36+17*cos(phase)+10*fold)+7*(2*u-1)*sin(phase)
            y = -6 if u in (0,1) or depth < 0 else depth+5*fold
            h = 3260+z*(.86+.22*sag+.075*fold)-drop
            p = V((x-side*994*(u-.5),side*(1588+y),h))
            row.append((p,blend(shade,"454c38",.12*(1-fold))))
        rows.append(row)
    fabric(rows)


def road_film(obj):
    """A fan of road dirt fades above the sills. Keep the shadows in the wheel wells."""
    paint = obj.data.color_attributes["Enamel"].data
    for v in obj.data.vertices:
        x,y,z = v.co
        if z > 2.1:
            continue
        t = min(1,max(0,(2.01-z)/1.43))
        grain = .62+.16*sin(x*17-y*28+z*3)+.15*sin(x*31+y*36)+.07*sin(x*71+z*18)
        spray = max(0,1-min(abs(x-c+.38*z) for c in (-1.42,.041,4.375))/1.1)
        dust = min(.54,t*grain*(.38+.7*spray))*min(1,z*4)
        if z < 1.14 and 1.22 <= abs(y) < 1.75:
            dust *= .28
        pixel = paint[v.index]
        rgb = pixel.color_srgb[:3]
        light = min(1,6*max(rgb))
        pixel.color_srgb = [a*(1-dust)+b*light*dust for a,b in zip(rgb,(.51,.45,.37))]+[1]


# Keep the original hub centres. An odd number of facets puts a flat section on the road.
axle = 554*cos(tau/38)
tread = {}


def wheel(x, side):
    """Round the shoulder into a loaded sidewall and roll the rim back into the dish."""
    first = len(kit.verts)
    profile = [(0,435,"15191b"),(76,554,"202426"),(358,554,"2a2e2e"),
               (414,528,"272c2e"),(447,467,"24282a"),(455,404,"1c2223"),
               (438,350,"151a1d"),(452,335,"70766f"),(453,313,"4f5c50"),
               (425,291,"3e4b3e"),(448,154)]
    turn((x,side*1220,axle),side*Y,profile,"323d34",27)
    for i in range(first,len(kit.verts)):
        p = kit.verts[i]
        radial = X*(1000*p.x-x)+Z*(1000*p.z-axle)
        r = radial.length
        width = 1000*side*p.y-1220
        load = max(0,1-p.z/.22)
        if r > 350:
            # Keep a short, flat contact patch. The tread carries dust higher than the sidewall.
            if p.z < .01:
                p.x = x*.001+(.128 if radial.x > 0 else -.128)
                p.z = 0
            else:
                p.z -= .018*load
            if side*p.y > 1.57:
                if r < 550:
                    p.y += side*.023*load
                a = min(1.31,.0068*(r-441)+.000031*max(0,r-441)**2-.17*load)
                kit.normals[i] = Y*(side*cos(a))+radial.normalized()*sin(a)
                base = blend("191e20","343739",max(0,1-abs(r-458)/95))
                dust = max(0,(r-460)/100)*(.155+.056*sin(p.x*31+p.z*19))
                shade = blend(base,"897762",dust)
                kit.colors[i] = tuple(c/255 for c in bytes.fromhex(shade))+(1,)
        if r > 338:
            v = 10+min(width,358)*.15
            if width > 358:
                v += min(56,width-358)*.13 + (554-r)*.17
            tread[tuple(p)] = (atan2(side*radial.x,radial.z)/tau, v)
        light = min(1,.46+2.5*p.z)
        kit.colors[i] = tuple(c*light for c in kit.colors[i][:3])+(1,)


def headlamp(side):
    """A dished reflector sits behind the rounded lens and the dark rubber seal."""
    first = len(kit.verts)
    turn((5480,side*1218,1431),X,[(0,202,iron),(42,202,steel),(57,177,"263033"),
         (55,152),(70,117),(78,57)],tan,16)
    for i, p in enumerate(kit.verts[first:],first):
        u, v = (1000*p.y-side*1218)/152, (1000*p.z-1431)/152
        radius = u*u + v*v
        if radius > 1.001:
            continue
        shine = max(0,1-6*((u+.24)**2+(v-.66)**2))
        color = blend("49473d","d8c598",max(0,min(1,.8-radius-.6*v)))
        color = blend(color,"fff8e5",shine)
        kit.colors[i] = tuple(c/255 for c in bytes.fromhex(color)) + (1,)


def mudguard(x, side, half):
    """Press one rolled section around the tread. Bridge the tandem axles."""
    step, crown = tau/32, 707
    if half > crown:
        span = half - crown*sin(4*step)
        path = [(-span,i*step) for i in range(-4,1)] + [(0,0)] + [(span,i*step) for i in range(5)]
    else:
        path = [(0,i*step) for i in range(-7,8)]

    # Distance from centre, radius from axle, normal angle and finish.
    # The lower return catches dust. The inner side seats inside the body.
    section = [(1720,631,-1.86,"333b3c"), (1741,614,-1.55,"444741"),
               (1760,622,-.48,"646964"), (1762.5,674,.34,iron),
               (1741,697,1.19,"626c68"), (1480,crown,tau/4,iron), (1480,631,-tau/4,"333b3c")]
    angle = path[-1][1]-.28*step
    path.insert(1,(path[0][0],-angle))
    path.insert(-1,(path[-1][0],angle))
    rows = []
    out = Y*side
    for end, (offset, angle) in enumerate(path):
        radial = X*sin(angle) + Z*cos(angle)
        centre = X*(x+offset) + Z*axle
        row = []
        for y, r, tilt, color in section[::side]:
            # The rolled lip turns under at the two free ends.
            if end == 0 or end == len(path)-1:
                y -= max(0,y-1694)*.55
                r = 650+.54*(r-650)
            p = centre + out*y + radial*r
            n = out*cos(tilt) + radial*sin(tilt)
            dust = (.14+.14*abs(sin(angle))) if r < 628 else 0
            row.append((p,n,blend(kit.scuff(p,color,.22),tan,dust)))
        rows.append(row)

    for a, b in zip(rows,rows[1:]):
        for i in range(len(section)):
            points, normals, shades = zip(a[i-1],a[i],b[i],b[i-1])
            face(points,iron,normals,shades)
    for rim in (rows[0][::-1],rows[-1]):
        face([p for p,_,_ in rim],iron)


def chassis():
    """The folded side of the bed rolls into the darker underside."""
    rim = [(1506,335),(1535,366),(1553,503),(1555,742),(1549,908),(1511,968.5)]
    first = len(kit.verts)
    kit.chamfer(rim+[(-y,z) for y,z in reversed(rim)],-2520,2520,iron,28,wear=worn(iron),soft=True)
    for i, p in enumerate(kit.verts[first:],first):
        light = .75+.31*min(1,max(0,(p.z-.34)/.21))-.17*max(0,(p.z-.7)/.27)
        kit.colors[i] = tuple(c*light for c in kit.colors[i][:3])+(1,)


def cab_panel(x, half, depth, radius, color, profile):
    """Rounded corners carry each fold of the steel around the cab."""
    arc = ((1,0),(.7071,.7071),(0,1))
    rows = []
    for z,inset,tilt,light,*press in profile:
        row = []
        for a,b in ((1,1),(-1,1),(-1,-1),(1,-1)):
            for u,v in arc if a == b else reversed(arc):
                p = V((x+a*(half-radius+u*(radius-inset)), b*(depth-radius+v*(radius-inset)), z))
                if press and u == 0:
                    p.x -= a*press[0]
                n = V((a*(u+.08*v), b*(v+.07*u), tilt)).normalized()
                dust = max(0,1-z/1550)*(.57+.18*sin(p.x*.013+p.y*.017+z*.006))
                shade = blend(color,"a4967f",dust)
                if u and v:
                    shade = kit.scuff(p,shade,.17)
                row.append((p,n,blend("000000",shade,light)))
        rows.append(row)
    face([p for p,n,c in reversed(rows[0])],color)
    face([p for p,n,c in rows[-1]],color)
    for low,high in zip(rows,rows[1:]):
        for i in range(len(low)):
            points,normals,tints = zip(low[i-1],low[i],high[i],high[i-1])
            # Sample the shade close to the handle, where it falls off quickly.
            if abs(points[1].x-points[0].x)>2000 and 1940 < points[0].z < 2370:
                def edge(row, t):
                    (a,n,c),(b,m,d) = row[i-1],row[i]
                    return a.lerp(b,t), n.lerp(m,t).normalized(), blend(c,d,t)

                left = 0
                for right in (.24,.34,.41,.5,.59,.66,.76,1):
                    p,n,c = zip(edge(low,left), edge(low,right), edge(high,right), edge(high,left))
                    face(p,color,n,c)
                    left = right
            else:
                face(points,color,normals,tints)


def cab_window(path, lo, hi, axes):
    """A rubber lip turns back onto the glass at each horizontal edge."""
    first = len(kit.verts)
    plate(path,lo,hi,glass,0,axes)
    bottom,top = min(z for a,z in path),max(z for a,z in path)
    for i,p in enumerate(kit.verts[first:],first):
        if min(1000*p.z-bottom,top-1000*p.z) < 30:
            color = blend(ink,"445055",.41+.37*kit.normals[i].z)
            kit.colors[i] = tuple(c/255 for c in bytes.fromhex(color))+(1,)


def door_edge(x, side):
    """Narrow shadow between the folded edges, level with the window seal."""
    first = len(kit.verts)
    rim = [(-27,-45),(27,-45),(27,-4),(16,0),(8,-6),(-8,-6),(-16,0),(-27,-4)]
    plate(rim,2038,3416,rubber,axes=(X,side*Y,Z),origin=(x,side*1540,0))
    for i,p in enumerate(kit.verts[first:],first):
        p.y -= side*.015*(3.416-p.z)
        edge = abs(1000*p.x-x)
        color = ink if edge < 9 else blend(olive,rubber,.55 if edge < 18 else .14)
        kit.colors[i] = tuple(c/255 for c in bytes.fromhex(color))+(1,)


# Truck bed faces west. Its origin is below the center of the cargo floor.
chassis()
box((0,0,3730),(5100,3240,163),olive,47)
# Height, inset, tilt, tint and optional end of the pressing. The sill turns
# inward at the bottom. The cowl rolls out below the windscreen.
cab_panel(3941,1445,1508,112,olive,[
    (605,65,-2,.69),(671,9,-.39,.86),(763,1,.22,1.09),(825,8,.12,.91,95),
    (1158,9,-.03,.95,95),(1350,10,.03,.97,95),(1785,8,-.12,.97,95),(1871,-7,-.16,1.03),(1931,0,.32,1.1),(1995,65,2,.93)])
# The upper skin starts inside the shoulder of the lower one.
cab_panel(3860,1292.5,1500,96,green,[
    (1945,18,-.28,.84),(2012,1,-.17,.94),(2109,-3,-.04,.98),(2252,-6,.04,1),(2375,-7,.08,1.04),
    (2476,-4,.2,1.08),(3394,9,.06,.9),(3465,45,2,.8)])
# A slight bow in the windows catches the sky above the belt line.
pane = [(1494,2594),(1526,2598),(1528,2617),(1516,2625),(1523,2928),(1524,3000),
        (1523,3072),(1515,3420),(1527,3434),(1525,3447),(1494,3463)]
cab_window(pane+[(-y,z) for y,z in reversed(pane)],2641,5079,(Y,Z,X))
box((3820,0,3524),(2727,3165,129),iron,41)
for t in range(17):
    box((-2350+t*293,0,974),(282,2962,46),steel if t%3 else iron)
for x in (-2440,-1245,0,1245,2440):
    box((x,0,3580),(145,2950,135),iron,17)
for side in sides:
    y=side*1525
    # Steel uprights, tie-downs and canvas seats lining the cargo bay.
    curtains(side)
    for z in (1120,1690,2410,3114):
        box((0,y*.95,z),(5052,77,74),iron,8)
        box((0,y*.92,z+17),(5052,18,16),steel)
    for x in (-2440,-1245,0,1245,2440):
        # End the two posts over the rear wheels inside the crown of the wing.
        bottom = 1170 if x in (-1245,0) else 942
        box((x,y,(3690+bottom)/2),(132,355,3690-bottom),iron,16)
        box((x,y*.88,2324),(88,33,2593),steel,7)
        for z in (1310,2045,2808,3240):
            cylinder((x,y*.87,z),-side*Y,22,26,rubber,8)
        rod((x,side*1340,3121),(x,side*979,3532),49,steel)
    for x in (-1860,-610,600,1845):
        pad((x,y*.89,1585),(1020,233,128),olive,40,soft=True)
        pad((x,y*.92,1962),(1009,527,117),canvas,44,(side*X,Z,-side*Y),True)
        for h in (-362,362):
            box((x+h,y*.861,2494),(82,25,1566),rubber)
            pad((x+h,y*.849,2728),(128,154,40),steel,9,(side*X,Z,-side*Y))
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
        pad((x,side*1596,1210),(990,111,44),olive,12,(-side*X,Z,side*Y))
        roll(x,side)
    for x in (-1420,41,4375):
        wheel(x,side)
        turn((x,side*1666,axle),side*Y,[(0,131),(56,131,"59635f"),(69,113)],iron,16)
        for j in range(8):
            a=j*tau/8
            turn((x+251*cos(a),side*1646,axle+251*sin(a)),Y*side,
                 [(0,34,"515955"),(45,34,"81867d"),(52,27)],steel,6,smooth=False)
    mudguard(-684,side,1352)
    mudguard(4375,side,685)
    # Mirror brackets, door seams and service panels.
    for x in (2711,5040):
        door_edge(x,side)
    box((3860,side*1513,2531),(2274,50,94),olive)
    for i in range(6):
        plate([(-24,-24),(24,-24),(24,-8),(-12,24)],-427,427,rubber,
              axes=(side*Y,Z,X),origin=(4690,side*1524,1417+89*i))
    for z in (2574,3203):
        rod((4970,side*1480,z),(4880,side*1840,z),30,iron)
    box((4880,side*1840,2880),(163,282,735),iron,45)
    box((4792,side*1840,2880),(31,212,625),glass,14)
    for t in (-1035,1057):
        box((t,y*.735,1034),(142,222,40),iron,8)
    box((4185,y,3032),(102,99,896),iron)
    # The ends of the handle turn into the rubber surround.
    kit.chamfer([(-311,-45),(-274,-89),(188,-89),(250,-55),(262,41),(215,91),(-264,91),(-311,56)],
                1496,1525,rubber,10,(X,Z,side*Y),(3950,0,2115),.2)
    kit.chamfer([(-164,0),(-123,0),(-101,26),(99,26),(124,0),(165,0),(155,44),
                 (118,59),(-128,59),(-159,44)],2113,2154,"808781",6,(X,side*Y,Z),(3900,side*1518,0))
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
    plate([(-26,-21),(14,-21),(26,-11),(26,8),(11,21),(-26,21)],-913,913,steel,
          axes=(X,Z,Y),origin=(5443,0,1048+i*107))
cab_window([(5128,2570),(5190,2570),(5203,2583),(5202,2598),(5195,2606),(5197,2888),
            (5196,2960),(5192,3032),(5180,3364),(5189,3373),(5187,3388),(5160,3399),(5128,3399)],
           -1440,1440,(X,Z,Y))
box((5202,0,2983),(49,108,850),iron)
# Pressed channel in the face of the bumper.
plate([(5297,586),(5521,586),(5541,606),(5541,638),(5525,654),(5525,771),
       (5541,787),(5541,818),(5521,838),(5297,838)],-1599,1599,iron,axes=(X,Z,Y))
for side in sides:
    rod((5210,side*226,2573),(5215,side*917,3027),26,rubber)
    box((5412,side*1218,1354),(148,513,652),rubber,31)
    headlamp(side)
    pad((5490,side*1218,1128),(346,89,62),orange,13,(Y,Z,X),True)
    box((-2522,side*1510,1414),(87,174,442),rubber,18)
    for z,colour in ((1314,red),(1514,amber)):
        box((-2576,side*1510,z),(46,137,159),colour,12)
truck = prop("Hauler",.6,700)
road_film(truck)
coachwork.finish(truck,tread,kite,doors)
export("field")
