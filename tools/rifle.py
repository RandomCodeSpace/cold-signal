"""The SR4 carbine. Bore axis is +Y and the stock starts at 0. The player sees it from the left and above.

Run blender -b -t 2 --factory-startup -P tools/rifle.py.
"""
from math import cos, sin, tau
from pathlib import Path
import sys

sys.path.insert(0, str(Path(__file__).parent))
from hands import shadow
from weapon_mesh import (V, X, Y, Z, bake, block, drum, engrave, export, face, finish, lathe, phosphate, pin, rail, rounded,
                          screw, scuff, sides, solid, take, trim, turn, window, worn)

ink, dark, gun, steel, flank, edge, bare, brass = phosphate()
# The scope has a smooth anodised finish.
void, night, oxide, body, crest = finish("Black oxide", .46, .36, "101316 22272b 2b3035 3a4147 646d73")
iron, silver = finish("Machined steel", .72, .31, "4c555d b4bbbe")
orange, ember, chalk = finish("Enamel", .19, .42, "ff6821 c74114 e5e4d9")
black, rubber, ridge = finish("Elastomer", 0, .77, "0c0d0d 171918 252726")
poly, mould, rib = finish("Polymer", 0, .82, "171a1b 232626 292c2b")
glass, = finish("Coated optic", .26, .13, "071019")
worn += [bare, "858f94", silver, "f0c0a0", "363835", "383b39", "20405a"]
L, front = -X, (X, Z, Y)


def notches(p, d, r, count, long, color, wide=1, start=0):
    """Paint marks round a dial."""
    u = d.cross(Z if abs(d.z) < .9 else X).normalized()
    for i in range(count):
        e = start+i*tau/count
        out = u*cos(e)+d.cross(u)*sin(e)
        block(V(p)+out*r, (wide, long, .3), color, .05, .05, (d.cross(out), d, out))


# ---- Kestrel. Most of the stock is out of the picture.
solid(rounded([(18,8),(168,8),(150,-25),(30,-60)], 6), -14, 14, poly, 3)
drum((0, 80, -7), Y, 190, 15, gun, 20)
lathe((0, 250, -7), Y, [(0,18),(1.5,19.5),(11,19.5),(12.5,18)], steel, 24, .8)
for i in range(6):
    e = i*tau/6
    out = X*cos(e)+Z*sin(e)
    block(V((0, 252, -7))+out*18.5, (4, 4, 3.6), ink, .4, axes=(Y.cross(out), Y, out))
solid(rounded([(-22,-32),(-22,14),(-14,21),(14,21),(22,14),(22,-32)], [0,3,4,4,3,0]), 262, 272, gun, 2, front, wear=.8)
solid([(302,-47),(343,-46),(335,-71),(315,-157),(265,-146),(281,-121),(298,-67)], -16, 16, poly, 3)

# Lower receiver, with a deep panel in the magazine well.
lower = [(270,-12),(510,-12),(510,-57),(443,-75),(427,-70),(413,-37),(350,-37),(341,-58),(302,-52),(300,-32),(270,-26)]
solid(lower, -20, 20, gun, 2, wear=.8, holes=[(window((0, 386, -28), Y, Z, 44, 9, 0, .3), L, 1.2, dark, .5)])
well = [(window((0, 470, -42), Y, Z, 62, 26, -.16, .22), L, .75, dark, .7)]
solid([(414,-18),(511,-18),(513,-60),(435,-77)], -23.4, 23.4, gun, 1.8, wear=.85, holes=well)
solid([(431,-68),(514,-53),(516,-65),(435,-83)], -25.6, 25.6, steel, 1.6, wear=1)
for i in range(3):
    solid([(444+i*7,-51),(448+i*7,-51),(453+i*7,-36),(449+i*7,-36)], -22.4, -21.6, orange if i == 0 else crest, .2, wear=.2)
engrave('SR4', (-21.95, 496, -46.5), -Y, Z, 6.4, edge)
# One curved shell extends into the sloping well. The ribs and windows follow its bend.
spine = [(446,506,-76), (455,514,-112), (469,527,-150), (486,543,-190)]
shell = [(442,-60), (502,-60)] + [(b,z) for a,b,z in spine[1:]] + [(a,z) for a,b,z in spine[:0:-1]]
holes = []
for (a, b, z), (c, d, w) in zip(spine, spine[1:]):
    holes.append((window((0, (a+b+c+d)/4+6, (z+w)/2), Y, Z, 12, 24, -.3, .3), L, 1.8, brass, .5))
    for f in (.12, .6):
        solid([(a+(c-a)*f+2, z+(w-z)*f), (a+(c-a)*f+22, z+(w-z)*f), (a+(c-a)*f+24, z+(w-z)*f-5), (a+(c-a)*f+4, z+(w-z)*f-5)],
              -18.6, -16, rib, .7, wear=.6)
solid(shell, -17, 17, mould, 2, wear=.6, holes=holes)
# Selector, its two positions, bolt catch, magazine release and pins.
drum((-20, 344, -29), L, 3.4, 9, steel, 22, .9, .8)
solid(rounded([(341,-25),(343,-34),(318,-42),(313,-35)], 2.5), -26.6, -22.8, gun, .9, wear=.9)
block((-26.7, 320, -37), (.5, 7, 2.4), orange, .1, .1)
engrave('FIRE', (-20, 330, -15.5), -Y, Z, 4.4, chalk)
engrave('SAFE', (-20, 366, -15.5), -Y, Z, 4.4, chalk)
solid(rounded([(410,-31),(434,-31),(436,-22),(430,-2),(414,-2),(408,-20)], 2.5), -28, -20, steel, 1.2, wear=.9)
for i in range(6):
    block((-28.4, 422, -27+i*4), (1.4, 15, 1.7), dark, .45, .8)
drum((-20, 398, -27), L, 7, 6, gun, 20, .9, .8)
turn((-20, 398, -27), L, [(3,5.85),(3,6.4),(6,6.4),(6,5.85)], dark, 28, False, teeth=.6)
for t, z in ((304, -24), (378, -13), (492, -11)):
    pin((-20 if t < 414 else -23.4, t, z), L, 3.6)

# Upper receiver: flat sides, sloping shoulders and an open action with its bolt carrier.
shoulder = V((-9, 0, 9.6)).normalized()
rise = Y.cross(shoulder)
facet = V((-18.7, 0, 18))
holes = [(window((0, 391, -2), Y, Z, 166, 17, .35, .28), L, 3, ink, .9),
         (window((0, 392, -15.5), Y, Z, 224, 1.6, 0, .3), L, .9, ink, .3)]
holes += [(window(facet+Y*t, Y, rise, 44, 4, 0, .45), shoulder, 2.4, ink, .8) for t in (338, 396, 454)]
solid(rounded([(-23,-19),(-23,14),(-13.4,23),(13.4,23),(23,14),(23,-19)], [0,1.6,3,3,1.6,0], 2),
      270, 519, flank, 1.8, front, wear=.95, holes=holes)
solid([(317,-9),(326,4.5),(462,4.5),(467,1),(462,-9)], -22.4, -19, iron, .9, wear=.8,
      holes=[(window((0, 420, -2), Y, Z, 44, 6.5, .35, .3), L, 1.2, ink, .4)])
for t in (338, 344, 350, 356, 362):
    solid([(t,-8),(t+2.6,-8),(t+6.6,3.6),(t+4,3.6)], -22.9, -22, ink, .25, wear=.9)
engrave('CAL. 7.62', (-23, 510, 5), -Y, Z, 4.2, edge)
engrave('NO. 0417', (-23, 510, -2.5), -Y, Z, 3.4, crest)
for t, z in ((282, -6), (460, 10.5), (512, -11)):
    screw((-23, t, z), L, 2.9)
solid(rounded([(484,-14),(505,-14),(508,-4),(488,-4)], 2), -25, -22, gun, .8, wear=.8)
# Charging handle with a latch on each side.
solid(rounded([(-37,280),(37,280),(38,295),(17,302),(-17,302),(-38,295)], [4,4,3,4,4,3]), 7, 17, gun, 1.6, (X, Y, Z), wear=.9)
block((0, 292, 18), (22, 20, 5), dark, 1.2, .7)
for side in sides:
    solid(rounded([(side*19,281.5),(side*36,281.5),(side*36.5,294),(side*20,299)], 2.5), 16, 20.5, steel, 1.1, (X, Y, Z), wear=.9)
    for i in range(5):
        block((side*28.5, 283.6+i*2.45, 20.5), (8 if i == 4 else 12, 1.3, 1), ink, .35, .9)
    drum((side*22, 294.5, 20), Z, 1.2, 1.9, edge, 12, .4)
# Keep the lower bevel of each tooth inside the flat on the rail base.
rail(296, 523, 22.6, steel, root=8.2)

# Free-floating fore-end. The slots go through the wall to the dark barrel nut.
octagon = [(-27,-13),(-27,13),(-15,25.4),(15,25.4),(27,13),(27,-13),(15,-25.4),(-15,-25.4)]
slope = V((-12.4, 0, 12)).normalized()
climb = Y.cross(slope)
side = V((-21, 0, 19.2))
under = V((-12.4, 0, -12)).normalized()
holes = [(window((0, 565+i*31, 0), Y, Z, 23, 11, .4, .34), L, 6, ink, .8) for i in range(7)]
holes += [(window(side+Y*(570+i*31), Y, climb, 21, 6.6, .3, .42), slope, 5, ink, .6) for i in range(7)]
holes += [(window(V((-21, 562+i*31, -19.2)), Y, Y.cross(under), 21, 7, .3, .42), under, 5, ink, .6) for i in range(7)]
solid(rounded(octagon, 1.4, 1), 546, 777, flank, 1.3, front, wear=.95, holes=holes)
for a, b in ((516, 548), (775, 788)):
    solid(rounded([(x*1.05, z*1.05) for x, z in octagon], 1.6, 1), a, b, gun, 1.8, front, wear=1)
for t in (523, 781):
    screw((-28.35, t, -5), L, 2.9)
for t in (534, 541):
    block((-28.35, t, 0), (.6, 3, 19), orange, .15, .15)
rail(530, 786, 22.6, gun)

# Suppressor: a locking collar, a fluted tube and a deep end cap.
O = V((0, 0, 0))
lathe(O, Y, [(786,13),(796,13),(798,18),(799.5,19.4),(814,19.4),(815,20.6),(816,21),(822,21)], gun, 28, .9)
turn(O, Y, [(800,20.4),(801,21),(812,21),(813,20.4)], dark, 40, False, teeth=1.3)
lathe(O, Y, [(815,19,ink),(818,22),(819.5,23,ink),(823,23,orange),(829,23,ink),(832,22.6),(833.4,23.8),(835,24.4),(846,24.4,ink),
             (847,23.6,ink),(849,23.6),(850,24.4),(956,24.4),(957,23.4,ink),(960,23.4,ink),(961,24.4,gun),(990,24.4,gun),
             (996,21.6,gun),(1000,19,ink),(1000,9,ink),(992,8)], steel, 34, .9, False)
drum(O+Y*985, Y, 5, 10, void, 16)
for i in range(12):
    e = (i+.5)*tau/12
    out = X*cos(e)+Z*sin(e)
    # Each long edge of the flute and its bevel must share both endpoints.
    solid([(-2.4,-41),(0,-45),(2.4,-41),(2.4,41),(0,45),(-2.4,41)],
          24.1, 24.5, ink, .1, (Y.cross(out), Y, out), O+Y*903, .4, split_edges=False)
    block(O+Y*976+out*24.3, (5, 15, .7), ink, .2, .3, (Y.cross(out), Y, out))

# Cantilever mount. Each ring has a base, a cap and two screws on each side.
optic = V((0, 0, 73))
solid(rounded([(340,33),(482,33),(482,39),(474,44),(348,44),(340,39)], 2), -15, 15, gun, 1.6, wear=.9,
      holes=[(window((0, 411, 38.5), Y, Z, 62, 5, 0, .4), L, 2, ink, .5)])
for t in (362, 461):
    block((0, t, 34), (41, 30, 14), gun, 1.8, .9)
    lathe((-20.5, t, 34), L, [(0,7.4),(.8,8.2),(4,8.2),(5,7.2)], steel, 6, .9)
    screw((-25.5, t, 34), L, 3.4)
    solid([(-15,40),(-11,58),(11,58),(15,40)], t-10.5, t+10.5, gun, 1.6, front, wear=.8)
    lathe(optic, Y, [(t-11,18),(t-10.4,20.6),(t-9,22.4),(t+9,22.4),(t+10.4,20.6),(t+11,18)], gun, 34, .9)
    for s in sides:
        block((s*22.5, t, 78), (8, 19, 9), gun, 1.4, .9)
        block((s*22.5, t, 68), (8, 19, 9), gun, 1.4, .8)
        block((s*22.8, t, 73), (6.4, 18, 1.4), ink, .1, .1)
        for y in (t-5, t+5):
            screw((s*23, y, 82.5), Z, 2.3)

# Main tube and objective bell.
lathe(optic, Y, [(280,23),(284,26),(306,26),(312,24),(335,24),(345,17),(480,17),(484,18),(498,23),(500,23.8),(526,23.8),
                 (529,22.6),(530,21.6,void),(523,19)], oxide, 40, .8, False)
drum(optic+Y*521, Y, 1.5, 19.4, glass, 32, .2, .1)
lathe(optic, Y, [(502,24),(502.3,24.4),(504.6,24.4),(505,24)], orange, 40, .1, False)
turn(optic, Y, [(509,23.7),(510,24.6),(523,24.6),(524,23.9)], rubber, 56, False, teeth=.8)
# The eyepiece fills a large part of the picture: a soft rubber lip, a steel seat and a fine knurl.
lathe(optic, Y, [(283,19.6,void),(279,20.2,void),(277.4,21.2,iron),(276,21.8,iron),(275.4,22.6,rubber),(274.6,23.6,rubber),
                 (274.4,25.2,rubber),(275,26.8,rubber),(276.6,28,rubber),(279,28.5,rubber),(286,28.5,rubber),(288,28,rubber),
                 (289,27,void),(289.4,26)], rubber, 56, .5, False)
lathe(optic, Y, [(289.2,26),(289.8,26.8,orange),(292.6,26.8,orange),(293.2,26)], ember, 56, .05, False)
turn(optic, Y, [(293.6,26),(294.6,27),(305.4,27),(306.4,26)], night, 96, False, teeth=.8)
# The narrow glint at the seat and the light from below stay with the glass.
def lens(x, z):
    rim = max(0, .965*x-.26*z)**5 + .54*max(0, .89*z-.45*x)**8
    edge = .88-.04*max(0, .54*z-.84*x)
    for r in (.4, .68, edge-.016, edge, edge+.025, 1):
        lip = rim if r == edge else 0
        bounce = max(0, .50*x-.86*z)**2 * r**4
        rgb = (7+86*lip+24*bounce, 16+137*lip+31*bounce, 25+157*lip+67*bounce)
        color = ''.join('%02x' % round(v) for v in rgb)
        p = centre + V((x*21.5*r, 1.05*r*r, z*21.5*r))
        yield p, color, V((x*.098*r, -1, z*.098*r)).normalized()


centre = optic + Y*280.4
previous = None
for ring in zip(*(lens(sin(i*tau/40), cos(i*tau/40)) for i in range(40))):
    for i in range(len(ring)):
        patch = [ring[i], ring[i-1]]
        patch += [previous[i-1], previous[i]] if previous else [(centre, glass, -Y)]
        face([p for p,c,n in patch], glass, [n for p,c,n in patch], [c for p,c,n in patch])
    previous = ring

# Magnification dial with numbers and a throw lever.
lathe(optic, Y, [(306,24),(307,27),(308,27.6),(320,27.6),(321,28.6),(323,28.8),(334,28.8),(336,24)], night, 48, .8, False)
turn(optic, Y, [(323,28.65),(324,29.8),(332.6,29.8),(333.6,28.65)], oxide, 72, False, teeth=1.2)
notches(optic+Y*318, Y, 27.62, 24, 2.6, crest, .55)
notches(optic+Y*317.4, Y, 27.64, 6, 3.8, chalk, .9)
for i, text in enumerate(('18', '12', '9', '6', '4', '3')):
    e = -.35+i*tau/12
    out = X*-cos(e)+Z*sin(e)
    # engrave adds .07 mm. The tangent at 27.6 mm clears the nearest dial vertex by .025 mm.
    engrave(text, optic+Y*315.4+out*(27.6-.07)+Y.cross(out)*(1.6*len(text)), out.cross(Y), Y*-1, 3.4, chalk, .2)
axis = V((-.65, 0, .76)).normalized()
frame = (Y.cross(axis), Y, axis)
solid(rounded([(-5,321),(5,321),(5,334),(-5,334)], 1.6), 26, 41, body, 1.2, frame, optic, .9)
for i in range(4):
    block(optic+Y*(323.4+i*2.8)+axis*41, (7.4, 1.4, 1), night, .35, .8, frame)
block(optic+Y*320.8+axis*36, (4, .5, 6), orange, .1, .1, frame)

# Saddle and three dials.
solid(rounded([(-20,53.5),(-20,92.5),(20,92.5),(20,53.5)], 6), 391.5, 430.5, oxide, 2.4, front, wear=.9)
for d in (Z, -X, X):
    p = optic+411*Y
    lathe(p, d, [(18,18.4),(21,18.4),(22,17.6),(24,16.4,void),(26,16.4),(27,17.4),(34,17.4),(34.8,18.2),(35.4,18.6),(46,18.6),
                 (47.2,17.4,body),(47.4,14.6,void),(46.8,13.4,void)], night, 40, .85, False)
    drum(p+d*45, d, 1.9, 13.7, oxide, 32, .3, .4)
    turn(p, d, [(35.6,18.45),(36.4,19.7),(44.6,19.7),(45.4,18.45)], oxide, 60, False, teeth=1.1)
    # Follow the 40 dial flats and sink both edges of the stripe into the metal.
    lathe(p, d, [(24.2,16.38),(24.22,16.42),(25.98,16.42),(26,16.38)], orange, 40, .05, False)
    notches(p+d*32, d, 17.42, 40, 2.2, crest, .5)
    notches(p+d*31.4, d, 17.44, 10, 3.6, chalk, .8)
    u = d.cross(Z if abs(d.z) < .9 else X).normalized()
    # Centre each number on one of the 40 flats. engrave adds .07 mm, leaving .02 mm above the flat.
    half_step = tau/80
    radius = 17.4*cos(half_step)-.05
    for i in range(10):
        e = i*tau/10+half_step
        out = u*cos(e)+d.cross(u)*sin(e)
        across = d.cross(out)
        engrave(str(i), p+d*27.4+out*radius-across*(2.8/3), across, d, 2.8, chalk, .2)
    # Paired peaks cut into the cap.
    v = (Y, d.cross(Y), d)
    for i in (-4, 3):
        a, b = v[:2]
        for ring in ([(i-6,-4),(i,5),(i,.5),(i-3,-4)], [(i,5),(i+6,-4),(i+3,-4),(i,.5)]):
            points = [p+a*x+b*y+d*47 for x, y in ring]
            if (points[1]-points[0]).cross(points[2]-points[0]).dot(d) < 0:
                points.reverse()
            face(points, orange if i < 0 else crest)

scuff(46, 7, {0: "8d999f", 1: "66727c"})
trim()
# The hand is in another file. It only shades the fore-end here.
bake("Kestrel 04", take(), [shadow('Support', 'SR4')], limit=20300)
export("rifle")
