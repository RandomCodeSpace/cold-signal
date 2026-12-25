"""Seated Aurel Dane for the mill. Millimetres, looking along +Y."""
from math import atan2, cos, exp, pi, sin, tau
from pathlib import Path
from random import Random
import sys

from mathutils import Matrix, Vector as V
from mathutils.bvhtree import BVHTree

sys.path.insert(0, str(Path(__file__).parent))
from blender_mesh import X, Y, Z, emit, export, face, finish, normals, rod, turn, verts

finish("Wool", .04, .85, "")
coat, lining, waist, scarf = "5d5449", "3a332c", "59603f", "bf4f24"
trousers, leather, sole, linen = "45474a", "4a3022", "1d1816", "c9bfa8"
skin, blush, socket, hair, grey = "d39d78", "c0705a", "8d5b4a", "6f6962", "bdb9b1"
wool, brass, black, dial = "40352f", "d9a552", "1b1716", "efe6cd"
rng = Random(1906)


def clamp(x, lo=0, hi=1):
    return max(lo, min(hi, x))


def mix(a, b, t):
    """A colour between two colours."""
    t = clamp(t)
    return "".join(f"{round(p+(q-p)*t):02x}" for p, q in zip(bytes.fromhex(a), bytes.fromhex(b)))


def sheet(grid, paint, loop=True, ns=None):
    """A smooth surface through rows of points. Paint is a colour or a function of point, row and column."""
    rows, cols = len(grid), len(grid[0])
    if ns is None:
        ns = []
        for k, row in enumerate(grid):
            line = []
            for i in range(cols):
                a = row[(i+1) % cols]-row[i-1] if loop else row[min(i+1, cols-1)]-row[max(i-1, 0)]
                line.append(a.cross(grid[min(k+1, rows-1)][i]-grid[max(k-1, 0)][i]).normalized())
            ns.append(line)
        for k in (0, -1):  # The points of a closed end share one normal.
            if (grid[k][0]-grid[k][cols//2]).length < .01:
                ns[k] = [sum(ns[1 if k == 0 else -2], V()).normalized()]*cols
    tone = [[paint(p, k, i) if callable(paint) else paint for i, p in enumerate(row)] for k, row in enumerate(grid)]
    for k in range(rows-1):
        for i in range(cols if loop else cols-1):
            j = (i+1) % cols
            corners = []
            for r, c in ((k, i), (k, j), (k+1, j), (k+1, i)):
                if all((grid[r][c]-grid[q][d]).length > .01 for q, d in corners):
                    corners.append((r, c))
            if len(corners) > 2:
                face([grid[r][c] for r, c in corners], "", [ns[r][c] for r, c in corners], [tone[r][c] for r, c in corners])


def curve(keys, t):
    """A smooth line through lists of numbers, with t from 0 to 1."""
    t *= len(keys)-1
    k = min(int(t), len(keys)-2)
    t -= k
    a, b, c, d = keys[max(k-1, 0)], keys[k], keys[k+1], keys[min(k+2, len(keys)-1)]
    return [q+.5*t*(r-p+t*(2*p-5*q+4*r-s+t*(3*(q-r)+s-p))) for p, q, r, s in zip(a, b, c, d)]


def tube(keys, count, n, paint, out=X, drift=.5, lean=.7, close=False):
    """A sleeve or a limb. Each key is x, y, z, the half width along `out`, the half depth, the fold depth
    and the side of the folds. Every second ring lies in a valley of the cloth."""
    line = [curve(keys, k/(count-1)) for k in range(count)]
    centres = [V(p[:3]) for p in line]
    grid = []
    for k, (_, _, _, a, b, fold, side) in enumerate(line):
        d = (centres[min(k+1, count-1)]-centres[max(k-1, 0)]).normalized()
        u = (V(out)-d*d.dot(V(out))).normalized()
        v = d.cross(u)
        deep = fold*(1 if k % 2 else -1)*rng.uniform(.6, 1.35)
        side += drift*sin(k*1.7)
        ring = []
        for i in range(n):
            t = i*tau/n
            near = .5+.5*cos(t-side)
            ring.append(centres[k]+u*(a+deep*near)*cos(t)+v*(b+deep*near)*sin(t)+d*fold*lean*sin(t*2+k*1.3))
        grid.append(ring)
    if close:
        grid = [[centres[0]]*n]+grid+[[centres[-1]]*n]
    sheet(grid, paint)


def cloth(colour, spread=.07):
    """Woven cloth with uneven dye."""
    return lambda p, k, i: mix(colour, "000000" if i*7 % 5 < 2 else "ffffff", rng.random()*spread)


def blob(p, centre, radii):
    q = V((a-b for a, b in zip(p, centre)))
    far = V((a/r for a, r in zip(q, radii))).length
    slope = V((a/r/r for a, r in zip(q, radii))).length
    return far*(far-1)/slope if slope else -min(radii)


def bone(p, a, b, r0, r1):
    a, b = V(a), V(b)
    t = clamp((p-a).dot(b-a)/(b-a).length_squared)
    return (p-a-(b-a)*t).length-(r0+(r1-r0)*t)


def join(a, b, k):
    return min(a, b)-max(k-abs(a-b), 0)**2/(4*k)


def carve(a, b, k):
    return -join(-a, b, k)


def beard(p):
    """How much of the short beard covers this point."""
    x = abs(p.x)
    line = 1047+clamp((x-12)/12)*28+max(0, x-34)*1.1
    return clamp((line-p.z)/9+.5)*clamp((p.y-20)/20)


def skull(p):
    """Distance to the face of a lean old man."""
    s = V((abs(p.x), p.y, p.z))
    d = blob(s, (0, 48, 1172), (75, 94, 88))
    d = join(d, blob(s, (0, 84, 1100), (58, 62, 70)), 26)
    d = join(d, blob(s, (0, 128, 1040), (22, 18, 17)), 24)
    d = join(d, blob(s, (45, 110, 1109), (20, 24, 15)), 16)
    d = join(d, bone(s, (56, 52, 1072), (24, 118, 1040), 13, 13), 18)
    d = join(d, bone(s, (0, 30, 1090), (0, 18, 985), 50, 56), 22)
    d = join(d, bone(s, (12, 140, 1160), (46, 120, 1162), 9, 8), 14)
    d = carve(d, blob(s, (32, 156, 1141), (20, 19, 13)), 13)
    d = carve(d, bone(s, (50, 142, 1088), (42, 140, 1072), 6, 8), 18)
    d = join(d, blob(s, (31, 129, 1140), (14, 12, 10)), 3)
    d = join(d, blob(s, (0, 142, 1078), (26, 13, 18)), 12)
    d = join(d, bone(s, (0, 142, 1152), (0, 163, 1110), 7, 10), 12)
    d = join(d, blob(s, (0, 167, 1103), (12.5, 13, 11.5)), 8)
    d = join(d, blob(s, (12, 157, 1098), (8.5, 11, 8)), 6)
    d = carve(d, bone(s, (21, 160, 1097), (36, 146, 1070), 3, 3), 9)
    d = join(d, blob(s, (0, 143, 1059), (19, 9, 6)), 6)
    for z in (1176, 1187):
        d += 1.6*exp(-((p.z-z+abs(p.x)*.1)/2.6)**2)*clamp((p.y-100)/20)
    hairy = beard(p)
    return d-hairy*(8+1.7*sin(atan2(p.x, p.y-60)*22+p.z*.02))


def complexion(p, k, i):
    x = abs(p.x)
    tone = mix(skin, blush, .75*exp(-((x-45)/17)**2-((p.z-1105)/15)**2)+.7*exp(-(x/15)**2-((p.z-1100)/13)**2)*clamp((p.y-150)/12))
    tone = mix(tone, socket, .95*exp(-((x-31)/19)**2-((p.z-1141)/12)**2))
    tone = mix(tone, socket, .55*exp(-((p.z-1096+x*.8-17)/5)**2)*clamp((44-x)/12)*clamp((x-17)/5))
    tone = mix(tone, "e2b08c", .5*exp(-(x/6)**2)*clamp((p.z-1100)/20)*clamp((1160-p.z)/10))
    tone = mix(tone, blush, .8*exp(-(x/19)**2-((p.z-1059)/6)**2))
    return mix(tone, mix(hair, grey, .35+.6*((i*5+k*3) % 7)/6), beard(p)*1.3)


def head():
    """Cast rays from the middle of the head. Most columns and rows lie on the face."""
    centre = V((0, 66, 1120))
    grid, ns = [], []
    turns = [sum(3.6+max(0, abs(j-17.5)-5)*.8 for j in range(i)) for i in range(37)]
    for k in range(25):
        rise = (-62+k*4.15-3*sin(k*tau/24))*pi/180
        row, line = [], []
        for t in turns:
            a = (turns[-1]/2-t)*pi/180
            d = V((sin(a)*cos(rise), cos(a)*cos(rise), sin(rise)))
            far = 170
            for _ in range(48):
                step = skull(centre+d*far)
                far -= step*.8
                if step < .05:
                    break
            p = centre+d*far
            row.append(p)
            line.append(V((skull(p+e*1.5)-skull(p-e*1.5) for e in (X, Y, Z))).normalized())
        grid.append(row)
        ns.append(line)
    sheet(grid, complexion, False, ns)


def eye(s):
    """The ball looks a little up, to the person at the door."""
    d = V((-s*.03, 1, .06)).normalized()
    c = V((s*31, 130, 1139))
    turn(c, d, [(5, 12.4, "b3a89c"), (10.2, 6.6, "43342a"), (11.6, 3.2, black), (12, .2)], black, 8, False)
    for line, tones in ((((13.4, 2.2, 5), (13, 5.4, 5), (9, 10.5, 7)), (black, mix(skin, socket, .45), socket)),
                        (((8, -11, -4), (12.2, -7.4, -4), (12.4, -5.2, -3)), (skin, mix(skin, blush, .5), socket))):
        lids = [[V((s*31+x*15.5, 130+y-x*x*9-(x*s > 0)*x*x*2, 1139+z-x*x*drop-(x*s > 0)*x*x*2.4))
                 for x in (1, .55, 0, -.55, -1)] for y, z, drop in line]
        sheet(lids, lambda p, k, i: tones[k], False)


def tuft(a, b, c, width):
    """A lock of hair with a pointed end."""
    tube([(*a, width*.8, width*.45, 0, 0), (*b, width, width*.55, 0, 0), (*c, .8, .8, 0, 0)], 4, 5,
         lambda p, k, i: mix(hair, grey, .5+.5*((i+k) % 3)/2), Z, 0, 0)


def spectacles():
    for s in (-1, 1):
        c = V((s*33, 163, 1138))
        ring = []
        for i in range(18):
            a = i*tau/18
            out = V((cos(a), -.12*s*cos(a), sin(a)))
            ring.append([c+out*(22.5+2.4*cos(b))+Y*2.4*sin(b) for b in (0, tau/4, tau/2, tau*3/4)])
        sheet([[row[j] for row in ring[::-1]] for j in (0, 1, 2, 3, 0)], brass)
        rod((s*55, 160, 1143), (s*77, 118, 1144), 2.2, brass, 4)
        rod((s*77, 118, 1144), (s*83, 52, 1137), 2.2, brass, 4)
    tube([(x, 164+3*(1-x*x/140), 1143+4*(1-x*x/140), 2.2, 2.2, 0, 0) for x in (-12, 0, 12)], 4, 4, brass, Z)
    # The loupe is folded up from the frame to the forehead.
    d = V((.06, 1, .5)).normalized()
    turn(V((42, 142, 1172)), d, [(0, 11), (18, 16, brass), (21, 16), (21, 13), (13, 10, "37505a"), (13, .2)], black, 10, False)
    rod((46, 162, 1160), (45, 156, 1174), 2.4, brass, 4)


def ear(s):
    rows = []
    for size, out in ((.98, -9), (1, 7), (.76, 9), (.55, 1), (.0, 0)):
        rows.append([V((s*(76+out+10*max(0, cos(a))*size), 50-cos(a)*17*size-sin(a)*5*size, 1118+sin(a)*(31 if sin(a) > 0 else 27)*size))
                     for a in (-i*tau/9*s for i in range(9))])
    sheet(rows, lambda p, k, i: mix(skin, (skin, blush, skin, socket, socket)[k], .8))


def cap():
    """A soft beret, with puckers at the band and its weight on one side."""
    rows = []
    for k, (z, r, puck) in enumerate(((1181, .93, 0), (1185, 1, 0), (1200, 1.01, 0), (1206, .97, 2), (1220, 1.2, 5), (1243, 1.3, 4),
                                      (1268, 1.2, 4), (1290, .86, 3), (1301, .4, 1), (1303, 0, 0))):
        row = []
        for i in range(24):
            a = i*tau/24
            soft = clamp((k-3)/3)
            slump = soft*(1-clamp((k-6)/4))
            rr = r+slump*.09*cos(a-.7)+puck*.006*(1 if i % 2 else -1)
            row.append(V((82*rr*cos(a)+soft*9, 47+98*rr*sin(a)-soft*8,
                          z-(k < 4)*(2-10*sin(a))-soft*(16*cos(a-.5)*r+7*sin(a*3)*.4*r)+soft*3)))
        rows.append(row)
    sheet(rows, lambda p, k, i: mix(leather if k < 4 else wool, "8d7a68", .1*(i % 2)+rng.random()*.08))
    rod((9, 38, 1300), (12, 35, 1310), 3, wool, 5)


def mane():
    """Combed grey hair between the beret and the neck."""
    rows = []
    for k in range(5):
        row = []
        for i in range(25):
            a = (-6+i*192/24)*pi/180
            z = 1192-k*(22+6*clamp(sin(a)))-(k == 4)*(i % 2)*11
            r = (1.01, 1.1, 1.11, 1.06, .95)[k]+(.028 if i % 2 else -.016)
            row.append(V((-78*r*cos(a), 46-(95-k*2)*r*sin(a), z)))
        rows.append(row)
    sheet(rows[::-1], lambda p, k, i: mix(hair, grey, .25+.7*(i % 2)+rng.random()*.2), False)


def hand(wrist, along, palm, thumb, bends):
    """A hand with four fingers and a thumb. Bends are the angles of the three joints of each finger."""
    d, n = V(along).normalized(), V(palm)
    n = (n-d*n.dot(d)).normalized()
    side = d.cross(n)*thumb
    wrist = V(wrist)
    def tone(p, k, i):
        return mix(skin, blush, .22+.3*(k % 2)+rng.random()*.12)
    tube([(*(wrist+d*t+n*h), w, b, 0, 0) for t, w, b, h in ((-12, 25, 19, 0), (22, 31, 19, 1), (55, 39, 18, 1), (82, 38, 13, -2), (90, 30, 6, -3))],
         6, 9, tone, side)
    for i, joints in enumerate(bends):
        place = 1.5-i
        p = wrist+d*(80-abs(place-.4)*5)+side*place*18.5-n*2
        q = (d+side*.12*place).normalized()
        keys, angle = [(*(p-q*8), 10, 10.5, 0, 0)], 0
        for length, bend, r in zip((40, 25, 19), joints, (10.4, 9.4, 7)):
            angle += bend
            p = p+(q*cos(angle)+n*sin(angle))*length*(1, 1.08, 1, .82)[i]
            keys.append((*p, r, r, 0, 0))
        tube(keys, 6, 5, tone, side, close=True)
    p = wrist+d*20+side*22+n*6
    a = p+(d*.55+side*.62+n*.42).normalized()*36
    b = a+(d*.92+side*.1+n*.4).normalized()*30
    c = b+(d*.95-side*.12+n*.3).normalized()*20
    tube([(*p, 15, 14, 0, 0), (*a, 12, 12, 0, 0), (*b, 10.5, 10, 0, 0), (*c, 7, 6, 0, 0)], 6, 6, tone, n, close=True)


BODY = [(440, 0, 188, 142), (540, 2, 190, 146), (640, 8, 170, 146), (740, 10, 166, 138), (830, 6, 184, 134), (895, 4, 194, 124),
        (944, 6, 188, 112), (980, 12, 152, 92), (1003, 20, 92, 76)]


def body(z, a, out=0):
    """A point on the trunk. The angle starts at the front and turns to -X."""
    for lo, hi in zip(BODY, BODY[1:]):
        if z <= hi[0] or hi is BODY[-1]:
            t = clamp((z-lo[0])/(hi[0]-lo[0]))
            t = t*t*(3-2*t)*.5+t*.5
            _, y, w, d = [p+(q-p)*t for p, q in zip(lo, hi)]
            return V((-(w+out)*sin(a), y+(d+out)*cos(a), z))


def reach(z, x, out=0):
    """The point on the trunk front with this x."""
    lo, hi = -pi/2, pi/2
    for _ in range(24):
        mid = (lo+hi)/2
        if body(z, mid, out).x > x:
            lo = mid
        else:
            hi = mid
    return body(z, lo, out)


def edge(z):
    """Half of the coat opening."""
    return 60+max(0, 780-z)*.24+max(0, z-780)*.24-max(0, z-900)*.4


def jacket():
    rows = []
    for k in range(17):
        row = []
        for i in range(27):
            u = i/26-.05*sin(i/26*tau)
            back = sin(u*pi)
            low = 598-150*clamp(back*1.35)**.8
            v = max(0, k-1)/15
            z = low+(992-low)*v
            start = abs(atan2(*reach(z, -edge(z))[:2]))
            a = start+(tau-2*start)*u
            drape = 6*sin(a*7+v*2.2)*(1-v)+5*sin(a*4-v*9)*(1-v*.6)+6*(1 if k % 2 else -1)*(.15+.85*max(0, sin(a*2+2.4)))*sin(v*pi)
            drape *= min(1, 5*u, 5*(1-u))  # The front edges lie flat below the lapels.
            p = body(z, a, drape-(11 if i in (0, 26) or k == 0 else 0)+4*(k == 1))
            row.append(p+Z*(4*sin(a*5+k)*(0 < k < 14)))
        rows.append(row)
    sheet(rows, lambda p, k, i: lining if i in (0, 26) or k == 0 else cloth(coat)(p, k, i), False)
    for s in (-1, 1):
        # A lapel with a notch, turned back over the coat front.
        flap = []
        for z, w in ((752, 3), (800, 27), (850, 45), (898, 60), (906, 63), (911, 42), (921, 44), (926, 58), (952, 50), (974, 30)):
            x = edge(z)-3
            inner, middle = reach(z, s*x, 15), reach(z, s*(x+w*.5), 20)
            outer, tuck = reach(z, s*(x+w), 13), reach(z, s*(x+w+1), 3)
            flap.append([tuck, outer, middle, inner][::s])
        sheet(flap, lambda p, k, i: mix(cloth(coat)(p, k, i), "a39781", .16), False)
        for z in (690, 734):
            a, b = reach(z, s*(edge(z)+17), 4), reach(z, s*(edge(z)+17), 12)
            turn(a, (b-a).normalized(), [(0, 11), (5, 10), (3.5, 5)], "2e2621", 7, False)
        flap = [[reach(z+x*.05, s*(118+x), out) for x in (-36, -12, 12, 36)[::-s]] for z, out in ((668, 6), (672, 13), (700, 12), (704, 5))]
        sheet(flap, cloth(mix(coat, "000000", .12)), False)
    # The breast pocket holds tweezers and two screwdrivers.
    p = [[reach(z+x*.12, -118+x, out) for x in (28, 10, -10, -28)] for z, out in ((846, 5), (849, 12), (864, 12), (867, 4))]
    sheet(p, cloth(mix(coat, "000000", .15)), False)
    for x, top, tone in ((-104, 46, brass), (-116, 38, scarf), (-128, 42, "9aa0a2")):
        a = reach(856, x, 7)
        turn(a, V((.05, .02, 1)).normalized(), [(0, 4), (top-16, 4), (top, 5.5)], tone, 5, False)


def vest():
    """Shirt, waistcoat and watch chain between the coat fronts."""
    chest = [[reach(z, x*(64-abs(z-930)*.1), -9) for x in (1, .5, .1, -.1, -.5, -1)] for z in (838, 880, 925, 965, 1000)]
    sheet(chest, cloth(linen, .05), False)
    rows = []
    for k in range(11):
        row = []
        for i in range(13):
            x = (6-i)/6
            wide = 118 if k < 6 else 104
            low, top = 585-14*(1-abs(x)*2 if abs(x) < .5 else 0), 826+abs(x)*150
            z = low+(top-low)*k/10
            pull = 5*(1 if k % 2 else -1)*(1-abs(x))**.7*(k < 9)
            pull += 3*(k in (1, 10))-5*(k == 0)-20*max(0, abs(x)-.5)
            row.append(reach(min(z, 985), x*wide, pull-4))
        rows.append(row)
    sheet(rows, lambda p, k, i: mix(cloth(waist)(p, k, i), "23251a", .55*(i == 6)*(k < 10)), False)
    for z in (622, 664, 706, 748, 790):
        turn(reach(z, 3, -2), Y, [(0, 8), (4, 7.5), (6, 4)], brass, 7, False)
    a, b = reach(706, 3, 6), reach(672, -74, 9)
    links = [a.lerp(b, t/6)-Z*30*sin(t/6*pi) for t in range(7)]
    for p, q in zip(links, links[1:]):
        rod(p, q, 2.7, brass, 4)
    for s in (-1, 1):  # Shirt collar with two points, over a dark tie.
        wing = [[V((s*x, y, z)) for x, y, z in line][::-s] for line in (
            ((5, 104, 995), (30, 99, 1000), (58, 72, 1008), (72, 20, 1014)),
            ((4, 98, 1018), (30, 92, 1024), (55, 68, 1032), (68, 20, 1036)))]
        wing.insert(0, [V((s*x, y, z)) for x, y, z in ((26, 121, 962), (42, 112, 972), (64, 78, 994), (76, 20, 1004))][::-s])
        sheet(wing, cloth(linen, .05), False)
    tube([(0, 122, 838, 19, 5, 0, 0), (0, 121, 900, 17, 6, 1, 0), (0, 116, 960, 12, 7, 1, 0), (0, 112, 982, 15, 10, 0, 0), (0, 104, 996, 12, 8, 0, 0)],
         6, 6, cloth("4a2b27"), X)


def muffler():
    """A long scarf round the neck. Both ends hang inside the lapels."""
    keys = []
    for z, x, y, w, d in ((778, -54, 6, 26, 8), (862, -61, 6, 28, 10), (936, -74, 17, 32, 15)):
        keys.append((*reach(z, x, y), w, d, 3))
    for a in range(-4, 5):
        t = a*pi/6.2
        keys.append((92*sin(t), 6-86*cos(t), 1018-abs(a)*2-(abs(a) == 4)*14, 35, 25-abs(a), 5))
    for z, x, y, w, d in ((936, 74, 17, 32, 15), (862, 61, 6, 28, 10), (744, 55, 6, 26, 8)):
        keys.append((*reach(z, x, y), w, d, 3))
    count, n = 29, 9
    line = [curve(keys, k/(count-1)) for k in range(count)]
    centres = [V(p[:3]) for p in line]
    grid = []
    for k, (x, y, z, w, d, fold) in enumerate(line):
        ahead = (centres[min(k+1, count-1)]-centres[max(k-1, 0)]).normalized()
        out = V((x, y-10, 0 if z < 980 else (z-980)*1.1)).normalized() if z > 940 else V((x*.35, y, 0)).normalized()
        out = (out-ahead*out.dot(ahead)).normalized()
        across = ahead.cross(out)
        # Long folds follow the scarf round the neck.
        grid.append([centres[k]+across*(w+fold*.7*sin(k*1.9))*cos(a)+out*(d*sin(a)+fold*sin(a*4+k*.45)*(1 if sin(a) > -.2 else 0))
                     for a in (i*tau/n for i in range(n))])
    sheet(grid, lambda p, k, i: mix(cloth(scarf, .1)(p, k, i), "d9a04a", .55*(k in (2, 26))))
    for ring in (grid[0], grid[-1]):  # Fringe
        lo, hi = ring[n//2], ring[0]
        for j in range(5):
            p = lo.lerp(hi, (j+.5)/5)
            rod(p+Z*3, p+V((rng.uniform(-3, 3), 2, -21)), 2.6, scarf, 3)


def sleeve(s):
    lift = 6 if s > 0 else 0
    tube([(s*132, 4, 926, 42, 50, 0, 0), (s*180, 8, 914, 54, 62, 5, 2), (s*213, 26, 862, 57, 64, 8, 2), (s*233, 52, 780, 55, 60, 9, 2.6),
          (s*245, 86, 700, 58, 59, 14, 3), (s*221, 142, 654, 54, 54, 15, 2.2), (s*178, 210, 652+lift, 49, 50, 12, 1.6),
          (s*136, 272, 660+lift, 45, 45, 9, 1.6), (s*104, 312, 664+lift, 47, 44, 1, 0)],
         19, 13, cloth(coat))
    a, b = V((s*106, 309, 664+lift)), V((s*86, 334, 666+lift))
    d = (b-a).normalized()
    turn(a, d, [(4, 44, lining), (-2, 30, linen), (19, 31, linen), (20, 27)], linen, 11, False)


def leg(s):
    tube([(s*88, 10, 525, 88, 92, 0, 0), (s*120, 120, 540, 90, 87, 9, 1.5), (s*150, 260, 534, 81, 81, 8, 1.5), (s*174, 372, 506, 73, 75, 11, 4.4),
          (s*187, 424, 446, 68, 73, 13, 3.4), (s*196, 425, 360, 62, 67, 9, 3.2), (s*203, 420, 270, 59, 63, 8, 3), (s*207, 416, 190, 57, 62, 12, 1),
          (s*208, 415, 150, 58, 64, 10, 1), (s*208, 416, 122, 61, 67, 0, 0)],
         18, 13, lambda p, k, i: mix(cloth(trousers)(p, k, i), "8b93a0", .22*exp(-((p.y-440)/60)**2-((p.z-520)/60)**2)))


def boot(s):
    """A worn leather boot with a toe cap, a welt and laces."""
    keys = [(342, 28, 29), (343, 28, 96), (358, 38, 140), (400, 43, 162), (458, 44, 136), (498, 47, 106), (532, 50, 84), (568, 51, 74), (600, 44, 62),
            (619, 28, 47), (624, 26, 29)]
    def shift(y):
        return s*(205+(y-343)*.045)
    rows, rim = [], []
    for k, (y, w, h) in enumerate(keys):
        crease = -4*(k in (5, 7))
        rows.append([V((shift(y)-w*(abs(cos(a))**.6)*(1 if i < 4 else -1), y, 27+(h-27+crease)*max(0, sin(a))**.75))
                     for i, a in enumerate(i*pi/8 for i in range(9))])
        if k > 1:
            rim.append((shift(y), y, w))
    rim[0] = (shift(340), 340, 27)
    sheet(rows, lambda p, k, i: mix(leather, "a77c57", .42*(k in (4, 6, 8))*(1 < i < 7)+.3*(k == 8)+rng.random()*.08), False)
    outline = [V((x-w-3, y, 0)) for x, y, w in rim]+[V((x+w+3, y, 0)) for x, y, w in rim[::-1]]
    centre = sum(outline, V())/len(outline)
    slab = [[centre+(p-centre)*f+Z*z for p in outline[::-1]] for z, f in ((5, .985), (25, 1), (30, .93))]
    sheet(slab, lambda p, k, i: (sole, sole, "4b3a2d")[k])
    for y, w, z in ((462, 15, 137), (480, 16, 122), (498, 17, 107), (515, 17, 96)):
        rod((shift(y)-w, y-4, z-3), (shift(y)+w, y+4, z+1), 3, "8a7a62", 3)


def watch(c, up):
    """An open pocket watch with a dial, two hands and a crown."""
    c, up = V(c), V(up).normalized()
    turn(c-up*8, up, [(0, 20), (4, 29), (15, 30), (13, 25.5, dial), (13.2, .2)], brass, 16, False)
    side = up.cross(X).normalized()
    across = side.cross(up)
    for t, length in ((.6, 20), (2.5, 14)):
        q = c+up*6.2
        rod(q, q+(side*cos(t)+across*sin(t))*length, 1.5, black, 3)
    for i in range(0, 12, 3):
        q = c+up*5.4+(side*cos(i*tau/12)+across*sin(i*tau/12))*20.5
        rod(q, q+(q-c-up*5.4).normalized()*3.6, 1.3, black, 3)
    rod(c+side*30, c+side*42, 4.5, brass, 6)


def weather(obj):
    """Tint the vertices: soft occlusion in the folds, light wear on the edges. Works in linear light."""
    mesh = obj.data
    points = [v.co.copy() for v in mesh.vertices]
    tree = BVHTree.FromPolygons(points, [list(p.vertices) for p in mesh.polygons])
    where, bend = {}, {}
    keys = [tuple(round(c*1e5) for c in p) for p in points]
    for v, key in zip(mesh.vertices, keys):
        where[key] = where.get(key, V())+v.normal
    for e in mesh.edges:
        a, b = e.vertices
        if keys[a] == keys[b]:
            continue
        d = (points[b]-points[a]).normalized()
        for key, along in ((keys[a], d), (keys[b], -d)):
            total = bend.setdefault(key, [0, 0])
            total[0] += along.dot(where[key].normalized())
            total[1] += 1
    rays = []
    for i in range(48):  # Even directions, denser along the normal.
        h = ((i+.5)/48)**.5
        rays.append(V((cos(i*2.399963)*(1-h*h)**.5, sin(i*2.399963)*(1-h*h)**.5, h)))
    done = {}
    for key, p in zip(keys, points):
        if key in done:
            continue
        n = where[key].normalized()
        frame = n.to_track_quat("Z", "Y").to_matrix()
        light = 0
        for ray in rays:
            far = tree.ray_cast(p+n*.0016, frame @ ray, .22)[3]
            light += 1 if far is None else (far/.22)**.8
        light /= len(rays)
        slope, count = bend.get(key, (0, 1))
        done[key] = light, clamp(-slope/count*2, -.55, .34)
    for v, key in zip(mesh.color_attributes["Enamel"].data, keys):
        light, wear = done[key]
        tone = []
        for c in v.color[:3]:
            c = clamp(c*(1.06+wear)+max(0, wear)*.018)
            tone.append(clamp(c*light/(1-c*(1-light))*(.5+.5*light)))  # Light that the surface reflects keeps deep folds warm.
        v.color = tone+[1]


for side in (-1, 1):
    leg(side)
    boot(side)
    sleeve(side)
tube([(-150, 40, 500, 60, 90, 0, 0), (0, 70, 520, 60, 96, 0, 0), (150, 40, 500, 60, 90, 0, 0)], 4, 8, trousers, Z)
jacket()
vest()
muffler()

start = len(verts)
head()
for side in (-1, 1):
    eye(side)
    ear(side)
    tuft((side*2, 158, 1086), (side*24, 156, 1079), (side*52, 134, 1066), 11)
    tuft((side*3, 158, 1078), (side*20, 154, 1070), (side*42, 140, 1054), 9)
    tuft((side*12, 147, 1158), (side*32, 147, 1164), (side*56, 121, 1155), 7)
    tuft((side*70, 92, 1188), (side*78, 82, 1150), (side*75, 82, 1108), 12)
    tuft((side*78, 70, 1186), (side*86, 58, 1168), (side*88, 36, 1146), 12)
for x, drop in ((-52, 14), (-34, 20), (-16, 13), (3, 18)):
    tuft((x, 134-abs(x)*.35, 1192), (x-5, 144-abs(x)*.4, 1184), (x-15, 141-abs(x)*.45, 1184-drop), 8)
spectacles()
mane()
cap()
# He turns his head a little and looks up.
pivot = V((0, 40, 1050))*.001
pose = Matrix.Rotation(.05, 3, "X") @ Matrix.Rotation(-.09, 3, "Z") @ Matrix.Rotation(.035, 3, "Y")
for i in range(start, len(verts)):
    verts[i] = pivot+pose @ (verts[i]-pivot)
    normals[i] = pose @ normals[i]

# The left hand holds the watch, the right hand a screwdriver above it.
hand((-86, 334, 666), (.62, .66, -.1), (.1, .1, 1), 1, [(.35, .5, .45), (.32, .5, .45), (.36, .55, .5), (.45, .6, .5)])
watch((-32, 402, 684), (.05, .5, 1))
hand((86, 334, 672), (-.6, .66, .12), (-.55, -.25, -.7), 1, [(.55, .7, .4), (.75, .9, .6), (.95, 1.1, .7), (1.1, 1.1, .7)])
turn(V((18, 398, 700)), V((.45, -.25, .86)).normalized(), [(-14, 1.4, "b9bcbc"), (12, 1.6, brass), (13, 5), (46, 5.5), (52, 3), (53, 6), (57, 6), (58, .2)], brass, 6, False)
model = emit("Aurel")
weather(model)
export("aurel")
