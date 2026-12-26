"""First-person weapons. Bore axis is +Y, relative to the stock of the SR4.

Run blender -b -t 2 --factory-startup -P tools/loadout.py.
"""
from math import cos, pi, sin, tan, tau
from pathlib import Path
import sys

sys.path.insert(0, str(Path(__file__).parent))
from hands import shadow
from weapon_mesh import (V, X, Y, Z, bake, block, drum, engrave, export, finish, hoop, lathe, phosphate, pin, rail,
                          rounded, screw, scuff, sides, solid, take, trim, turn, window, worn)

ink, dark, gun, steel, flank, edge, bare, brass, groove, rim = phosphate("76532a c49a58")
poly, mould, rib, orange, red, lime, lens, nylon = finish(
    "Polymer", 0, .82, "171a1b 232626 292c2b fb6a2c 771e1b d6f5ae 1c485d 352f28")
black, grip, pad = finish("Elastomer", 0, .77, "0c0d0d 171918 252726")
# The tone that shows through a worn edge of each finish.
worn += [bare, "383b39", "363835"]
L = -X
scars = {0: "8d999f", 1: "45494a"}


def paint(y, n, x, z):
    """Three slanted marks on a sloping face."""
    up = (Z-n*n.z).normalized()
    for i in range(3):
        solid([(0,-3.6),(3.4,-3.6),(6.4,3.6),(3,3.6)], -.1, .25, orange if i == 0 else edge, .1, (Y, up, n), (x, y+i*6.4, z), .2)


def pistol_grip(t):
    solid([(t-37,-23),(t+37,-30),(t+15,-132),(t-43,-132),(t-50,-107),(t-36,-62)], -19, 19, poly, 4, wear=.3)
    for side in sides:
        solid([(t-27,-46),(t+24,-46),(t+8,-122),(t-34,-122),(t-39,-104),(t-28,-66)],
              side*19.5-1.5, side*19.5+1.5, grip, 1.2, wear=.3)


# The hands are in another file. They only shade the weapons here.
support, pistol_hands = shadow('Support', 'K9'), [shadow('Right'), shadow('Left')]

# ---- V9. A suppressed pistol with a polymer frame and a milled steel slide.
pistol_grip(416)
# Dust cover with an accessory rail, and a tang above the hand.
cut = [(window((0, t, -24), Y, Z, 5, 9, 0, .2), L, 1.2, ink, .3) for t in (512, 526, 540, 554)]
solid([(352,-11.4),(578,-11.4),(578,-27),(568,-38),(470,-38),(452,-46),(372,-46),(352,-34)],
      -23, 23, poly, 1.6, wear=.55, holes=cut)
solid(rounded([(372,-12),(352,-12),(341,-17),(329,-25),(330,-32),(343,-39),(372,-46)], [0,8,9,3,5,5,0]), -15.5, 15.5, poly, 3.2, wear=.15)
solid([(372,-12),(354,-12),(347,-20),(352,-46),(372,-46)], -21, 21, poly, 3, wear=.5)
# Ribs on the slope, where the web of the hand holds the frame.
for i, (y, z) in enumerate(((331, -24.4), (334.2, -21.8), (337.4, -19.6), (340.6, -17.5), (343.8, -15.7), (347, -14.2))):
    block((0, y, z), (25-abs(i-2.5)*2.4, 1.8, 2.4), mould, .5, .15, (X, (Y+Z*.62).normalized(), (Z-Y*.62).normalized()))
hoop([(436,-40),(496,-40),(506,-50),(498,-74),(486,-84),(446,-84),(434,-74)],
     [(441,-44),(489,-44),(498,-52),(492,-70),(483,-78),(449,-78),(440,-71)], -7, 7, poly, (Y, Z, X), wear=.5)
solid([(446,-40),(458,-40),(463,-54),(471,-70),(464,-72),(454,-60)], -5, 5, mould, 1, wear=.5)
solid([(456,-44),(460,-44),(466,-60),(470,-68),(467,-70),(459,-58)], -1.6, 1.6, steel, .4)
# Slide stop, takedown lever, serial plate and pins.
solid([(394,-15),(441,-15),(449,-19),(449,-27),(436,-27),(430,-22),(394,-22)], -28, -22, steel, .9, wear=.8)
for i in range(6):
    block((-28.6, 398+i*4.2, -18.5), (1.6, 1.6, 5.4), dark, .3, .7)
pin((-23, 443, -31), L, 3.4)
solid([(462,-16),(484,-16),(484,-22),(476,-28),(466,-28),(462,-24)], -27, -22, steel, .9, wear=.8)
block((-27, 480, -19), (2, 2.4, 5), dark, .3)
pin((-23, 418, -34), L, 2.6)
block((-23, 494, -24), (1, 20, 7), flank, .3, .4)
solid([(455,30),(505,30),(505,34.6),(459,34.6),(455,33)], -8, 10, edge, .8, wear=.7)
block((1, 463, 34.7), (14, 1.2, .3), ink, .1)
# Thread protector, collar and suppressor.
bore = V((0, 0, 14))
lathe(bore, Y, [(560,13),(578,13),(579.5,14.5),(588,14.5),(589.5,13),(591,13),(591,18,gun),(592.2,19.2,gun),
                (609,19.2,gun),(610.5,17.6,gun),(612,17.6,ink),(614,17.6)], dark, 28, .7)
turn(bore, Y, [(593,19),(594,20.2),(606.5,20.2),(608,19)], gun, 40, False, teeth=1)
lathe(bore, Y, [(606,17,ink),(609,21.4),(612,21.6),(614,23.6),(626,23.6),(627,22.9,orange),(629.6,22.9,ink),(631,24.6),(633,25.4),(736,25.4),
                (738,24.6),(738.5,23,ink),(741,23,ink),(741.5,24.6,gun),(743,25.4,gun),(767,25.4,gun),
                (770,23,gun),(777,21,ink),(777,8,ink),(770,7)], steel, 30, .75, False)
for i in range(12):
    e = i*tau/12
    out = X*cos(e)+Z*sin(e)
    side = Y.cross(out)
    # Shallow flutes, then wrench flats in the end cap.
    solid([(-2.6,-34),(0,-38),(2.6,-34),(2.6,34),(0,38),(-2.6,34)],
          25.2, 25.55, dark, .12, (side, Y, out), bore+Y*684, .5)
    block(bore+Y*757+out*25.3, (5, 13, .7), ink, .2, .2, (side, Y, out))
trim()
frame = take()

# The slide. Its cocking grooves and ejection port are real pockets.
section = rounded([(-28,-11),(-28,13),(-17.7,36),(17.7,36),(28,13),(28,-11)], [0,1.8,5.5,5.5,1.8,0])
slant = V((-23, 0, 10.3)).normalized()
rise = Y.cross(slant)
facet = V((-23.4, 0, 23.3))
grooves = [(window((0, t, 1.5), Y, Z, 3.4, 18, 0, 0), L, 1.7, ink, .5) for t in range(359, 409, 7)]
grooves += [(window(facet+Y*t, Y, rise, 3.4, 13, 0, 0), slant, 1.7, ink, .5) for t in range(359, 409, 7)]
grooves += [(window((0, t, 1.5), Y, Z, 3.4, 18, 0, 0), L, 1.7, ink, .5) for t in range(528, 563, 7)]
grooves += [(window(facet+Y*t, Y, rise, 12, 8.5, .45, .3), slant, 6, bare, .6) for t in (524, 541, 558)]
grooves += [(window((x, 527, 36), Y, X, 22, 1.7, 0, 0), Z, .8, ink, .25) for x in (-8, -4, 0, 4, 8)]
grooves += [(window((0, 468, -6.5), Y, Z, 100, 1.8, 0, .3), L, .8, dark, .3)]
grooves += [(window((side*21.9, 346, z), X, Z, 5.8, 1.2, 0, 0), -Y, .55, steel, .14)
            for z in range(-5, 16, 5) for side in sides]
port = (window((1, 480, 0), Y, X, 58, 20, 0, .12), Z, 5, ink, .7)
# The rear plate fits inside a shallow seat in the slide.
cover = [(-17,-8),(-17,20),(-12,26),(12,26),(17,20),(17,-8)]
seat = ([V((x*1.03, 346, 9+(z-9)*1.03)) for x, z in cover], -Y, .45, dark, .22)
solid(section, 346, 572, flank, 1.5, (X, Z, Y), wear=.9, holes=grooves+[port, seat])
solid(rounded([(-25.6,-9),(-25.6,13),(-16,33),(16,33),(25.6,13),(25.6,-9)], [0,2.5,6,6,2.5,0]), 570, 578, steel, 2.6, (X, Z, Y), wear=1)
engrave('V9 SD', (-28, 511, -1), -Y, Z, 7, edge)
engrave('9MM CAL.', (-28, 476, -1), -Y, Z, 4, steel)
drum(facet+Y*452+rise*4-slant*.12, slant, 1.2, 3, dark, 12, .3)
# Rear plate: striker cover, cocking indicator and a retaining pin.
back = (X, Z, Y)
solid(cover, 344.4, 347, gun, .7, back, wear=.7)
solid([(-11,-4),(-11,15),(-8,19),(8,19),(11,15),(11,-4)], 343.3, 345, dark, .5, back, wear=.6)
lathe((0, 343.4, 9), -Y, [(0,5.2),(.4,5.2),(1,4.4),(1,3,ink),(.2,2.8,ink)], steel, 18, .9, False)
drum((0, 343.6, 9), -Y, 1, 2.2, orange, 12, .4, .1)
pin((0, 343.4, -1), -Y, 1.9)
# Optic cover plate, notch sight and front blade.
solid([(388,35),(446,35),(446,38),(390,38)], -15, 15, gun, .6, wear=.7)
for side in sides:
    for t in (396, 438):
        screw((side*10, t, 38), Z, 2.3)
solid([(-17,35),(-15,40),(-14,50),(-4.6,50),(-4.6,42),(4.6,42),(4.6,50),(14,50),(15,40),(17,35)],
      366, 384, dark, .8, back, wear=.7)
for side in sides:
    drum((side*9.3, 366.4, 45.6), -Y, .9, 2.7, ink, 14, .2)
    drum((side*9.3, 365.6, 45.6), -Y, .3, 2, lime, 14, .1, 0)
solid([(543,35),(562,35),(562,40),(556,49.5),(546,50.5)], -3.4, 3.4, dark, .6, wear=.7)
block((0, 545, 45.5), (3.4, 2, 5), orange, .4, .05)
scuff(26, 9, scars, (21, 0, 41))
trim(((0, 0, 0), (0, -38, 0)))
slide = take()
bake("V9", frame, [slide, *pistol_hands], 7200)
bake("Slide", slide, [frame, *pistol_hands], 4000)

# ---- K9. A compact automatic with a milled upper, a polymer lower and an open reflex sight.
pistol_grip(235)
solid([(20,8),(168,8),(168,-26),(60,-40),(44,-92),(20,-96)], -15, 15, poly, 3)
# A short, steep shoulder gives the top a crisp edge above the flat marked face.
section = [(-25,-8),(-25,19),(-18,31),(-14.5,35),(14.5,35),(18,31),(25,19),(25,-8)]
holes = [(window((0, 352, 10), Y, Z, 112, 7.5, 0, .4), L, 6, ink, .6)]
holes += [(window((0, t, 7), Y, Z, 9, 18, .42, .25), L, 2.2, gun, .5) for t in (206, 222, 238, 254, 270)]
holes += [(window((0, 352, -3), Y, Z, 108, 2, 0, .3), L, .8, ink, .25)]
slant = V((-12, 0, 7)).normalized()
rise = slant.cross(Y).normalized()
rise = rise if rise.z > 0 else -rise
facet = V((-21.5, 0, 25))
holes += [(window(facet+Y*t, Y, rise, 26, 5.5, 0, .4), slant, 1.6, dark, .4) for t in (226, 262, 392)]
solid(section, 184, 430, gun, .85, (X, Z, Y), wear=.6, holes=holes)
rail(188, 428, 33, dark, root=8.2)
paint(296, slant, *facet.xz)
engrave('K9', facet+Y*376-rise*3.4+slant*.05, -Y, rise, 6.4, edge)
engrave('AUTO 5.56', facet+Y*358-rise*2.6+slant*.05, -Y, rise, 4.4, edge)
# Charging handle in its slot, forward guide and gas seal.
block((-21, 352, 10), (4, 104, 5), dark, .5)
drum((-20, 392, 10), L, 9, 4.2, steel, 14, .7, .8)
lathe((-28, 392, 10), L, [(0,4.4),(1,6),(13,6),(14.4,4.6)], gun, 18, .8)
turn((-30, 392, 10), L, [(0,5.8),(0,6.6),(9,6.6),(9,5.8)], dark, 24, False, teeth=.8)
for t, z in ((196, 15), (290, 0), (420, 14), (420, -2)):
    screw((-25, t, z), L, 3)
# Lower receiver and magazine well.
holes = [(window((0, 318, -22), Y, Z, 40, 13, 0, .25), L, 1.4, mould, .5),
         (window((0, 390, -34), Y, Z, 40, 22, -.1, .22), L, 1.6, mould, .5)]
solid([(186,-7),(431,-7),(434,-26),(430,-58),(354,-66),(346,-36),(292,-36),(284,-40),(192,-34)],
      -22, 22, poly, 1.8, wear=.55, holes=holes)
solid([(350,-58),(434,-50),(436,-60),(350,-68)], -25, 25, poly, 1.6, wear=.6)
for i in range(4):
    solid([(374+i*9,-43),(377.5+i*9,-43),(382+i*9,-25),(378.5+i*9,-25)], -21.6, -20.6, rib, .3, wear=.4)
for t, z in ((204, -19), (300, -14), (342, -14), (424, -15)):
    pin((-22, t, z), L, 3.5)
# Fire selector, bolt catch and magazine release.
drum((-22, 262, -20), L, 3, 7.5, steel, 20, .7)
solid([(258,-24),(258,-16),(282,-13),(286,-16),(284,-21)], -29, -25, gun, .9, wear=.8)
drum((-22, 262, -31), L, .6, 1.8, orange, 10, .15, .05)
block((-22.2, 280, -7.6), (.5, 5, 2), "d6f5ae", .1, .05)
solid([(318,-28),(332,-28),(334,-20),(328,-10),(319,-10)], -26, -22, steel, .9, wear=.8)
for i in range(4):
    block((-26.2, 326, -25+i*3), (1, 9, 1.2), dark, .25, .6)
drum((-22, 356, -20), L, 4, 5, gun, 16, .7)
hoop([(284,-34),(350,-34),(350,-62),(336,-72),(296,-72),(284,-60)],
     [(288,-39),(345,-39),(345,-59),(333,-67),(299,-67),(288,-57)], -6, 6, poly, (Y, Z, X))
solid([(306,-36),(316,-36),(320,-48),(328,-60),(321,-62),(312,-50)], -4, 4, steel, .8)
# The magazine has one continuous shell. Its windows and ribs follow the curve.
spine = [(358, 423, -56), (362, 427, -92), (372, 436, -130), (388, 449, -166), (408, 465, -200)]
shell = [(b,z) for a,b,z in spine] + [(a,z) for a,b,z in reversed(spine)]
holes = []
for (a, b, z), (c, d, w) in zip(spine, spine[1:]):
    holes.append((window((0, (a+b+c+d)/4+4, (z+w)/2), Y, Z, 11, 24, -.2, .3), L, 1.6, brass, .5))
    for f in (.22, .72):
        y0, y1, h = a+(c-a)*f, b+(d-b)*f, z+(w-z)*f
        solid([(y0-1, h), (y0+22, h-1), (y0+22, h-5), (y0-1, h-4)], -17, -14, rib, .6, wear=.5)
        solid([(y1-14, h+2), (y1+1, h+1), (y1+1, h-3), (y1-14, h-2)], -17, -14, rib, .6, wear=.5)
solid(shell, -15, 15, mould, .8, wear=.4, holes=holes)
solid([(404,-198),(470,-190),(474,-202),(406,-212)], -19, 19, poly, 1.6)
# Fore-end: thin walls with slanted slots, a barrel nut and a rail.
lathe((0, 428, 6), Y, [(0,25),(2,27),(9,27),(11,25),(12.5,25)], gun, 24, .8)
turn((0, 431, 6), Y, [(0,26.6),(0,28),(4.6,28),(4.6,26.6)], gun, 40, False, teeth=1.2)
section = [(-27,-12),(-27,18),(-19,31),(-11,35),(11,35),(19,31),(27,18),(27,-12),(16,-29),(-16,-29)]
slant = V((-13, 0, 8)).normalized()
rise = Z-slant*slant.z
rise.normalize()
facet = V((-23, 0, 24.5))
under = V((-17, 0, -11)).normalized()
drop = (Z-under*under.z).normalized()
holes = []
for i in range(6):
    t = 459+i*33
    holes += [(window((0, t, 3), Y, Z, 24, 13, .4, .3), L, 7, ink, .7),
              (window(facet+Y*(t+3), Y, rise, 21, 6.5, .3, .4), slant, 5, ink, .5),
              (window(V((-21.5, t-3, -20.5)), Y, drop, 21, 9, .4, .3), under, 5, ink, .5)]
solid(section, 440, 652, flank, 1.2, (X, Z, Y), wear=.8, holes=holes)
rail(440, 652, 33, steel)
for t in (445.5, 646):
    screw((-27, t, 12), L, 2.6)
block((-27.1, 645, -4), (.5, 2.6, 11), orange, .1, .1)
block((-27.1, 639.6, -4), (.5, 2.6, 11), orange, .1, .1)
# Barrel, gas block and ported compensator.
axis = V((0, 0, 12))
lathe(axis, Y, [(640,10.5),(676,10.5),(677,12,gun),(684,12,gun),(685,10),(690,10),(691,13.4,gun),(693,15.4,gun),(701,15.4,gun),
                (702,14,ink),(704,14,ink),(705,15.4),(706.6,17),(747,17),(750,14.6),(750,6,ink),(742,6)], steel, 28, .8, False)
for i in range(3):
    for e in (.62, 1.57, 2.52, 3.3):
        out = X*cos(e)+Z*sin(e)
        solid([(-2.6,-3.4),(2.6,-3.4),(2.6,3.4),(-2.6,3.4)], 16.6, 17.15, ink, .15,
              ((Y+Y.cross(out)*.25).normalized(), Y.cross(out), out), axis+Y*(714+i*12), .9)
# Front sight between two ears.
solid([(624,42),(644,42),(642,49),(628,49)], -11, 11, dark, .8, wear=.6)
for side in sides:
    solid([(627,48),(642,48),(639,66),(632,66)], side*8.4-1.3, side*8.4+1.3, dark, .5, wear=.8)
drum((0, 635, 48), Z, 17, 1.5, steel, 8, .3)
block((0, 633.2, 62.4), (2.2, 1, 5), orange, .2, .05)
# Reflex sight. The foot rests on the rail teeth at z=42.6.
solid([(-14.5,47.9),(-14.5,44.6),(-10,42.6),(10,42.6),(14.5,44.6),(14.5,47.9)],
      317, 375, dark, .55, (X, Z, Y), wear=.2)
solid([(318,47),(376,47),(376,54),(364,58),(326,58),(322,56.8),(318,54)], -16, 16, dark, .95, wear=.55,
      holes=[(window((0, 341, 52.4), Y, Z, 20, 4.5, 0, .3), L, 1, ink, .3)])
for t in (330, 362):
    block((-17.4, t, 45.6), (5, 12, 8), gun, .9, .7)
    screw((-19.9, t, 45.6), L, 3)
for t in (336, 346):
    lathe((-16, t, 52.4), L, [(0,2.2,grip),(.4,2.6,grip),(1.2,2.6,pad),(1.6,2.2,pad)], pad, 10, .2)
lathe((16, 334, 52), X, [(0,8,dark),(1,9,gun),(9,9,steel),(10,8,dark)], gun, 20, .7)
solid(rounded([(-6.5,325),(-6.5,335),(6.5,335),(6.5,325)], 2, 1), 57.3, 58.8, grip, .4, (X, Y, Z), wear=.2)
block((0, 334, 59), (3, 2, .5), orange, .1, .05)
# Clip the outside shoulders. Split the straight inner edges to match without changing the opening.
frame_ = rounded([(-17.5,56),(-17.5,83),(-12.5,89.5),(12.5,89.5),(17.5,83),(17.5,56)],
                 [0, 1.6, 1.4, 1.4, 1.6, 0], 1)
glass = [(-14.8,59),(-14.8,82),(-11.4,86.9),(11.4,86.9),(14.8,82),(14.8,59)]
opening = [glass[0],(-14.8,80.4),glass[1],glass[2],(-10,86.9),(10,86.9),glass[3],glass[4],(14.8,80.4),glass[5]]
hoop(frame_, opening, 352, 367, steel, wear=.8)
hoop([(x*.995, z) for x, z in glass], [(x*.95, 59.7 if z < 60 else z-.7) for x, z in glass], 360, 361.4, lens, bevel=.1, wear=.2)
for side in sides:
    solid([(326,56),(352,56),(352,72),(347,66),(326,57.5)], side*16.2-1.3, side*16.2+1.3, gun, .65, wear=.8)
scuff(30, 4, scars)
trim()
bake("K9", take(), [support], 7600)

# ---- M12. A pump shotgun with a perforated heat guard and a side saddle.
pistol_grip(218)
solid([(20,2),(180,2),(180,-52),(60,-66),(20,-96)], -17, 17, poly, 3)
section = [(-24,-56),(-24,10),(-19,22),(-11,28),(11,28),(19,22),(24,10),(24,-56)]
holes = [(window((0, 215, -4), Y, Z, 30, 15, .35, .25), L, 1.6, gun, .5),
         (window((0, 286, -48), Y, Z, 150, 4, 0, .4), L, 1, ink, .3)]
slant = V((-12, 0, 5)).normalized()
rise = (Z-slant*slant.z).normalized()
holes += [(window(V((-21.5, t, 16)), Y, rise, 30, 5, 0, .4), slant, 1.4, dark, .4) for t in (216, 262, 308, 354)]
solid(section, 184, 380, steel, 1.5, (X, Z, Y), wear=.8, holes=holes)
solid([(-22,-54),(-22,9),(-17,19),(-10,25),(10,25),(17,19),(22,9),(22,-54)], 380, 388, gun, 2.2, (X, Z, Y), wear=.8)
rail(246, 380, 26, gun)
for t, z in ((200, -30), (232, -34), (372, -30)):
    pin((-24, t, z), L, 3.6)
screw((-24, 236, 12), L, 3)
# Tang safety, then a ghost ring between two wings.
solid([(196,27),(214,27),(212,31),(199,31)], -5, 5, gun, .7)
block((0, 209, 31.2), (4, 3, .6), orange, .15, .05)
solid([(222,27),(246,27),(246,34),(240,37),(226,37),(222,33)], -13, 13, dark, .9, wear=.7)
for side in sides:
    solid([(225,34),(243,34),(239,53),(231,53)], side*13-1.5, side*13+1.5, dark, .6, wear=.85)
ring = lambda r, z=48: [(r*cos(i*tau/16), z+r*sin(i*tau/16)) for i in range(16)]
hoop(ring(8.6), ring(5.6), 231, 236, gun, bevel=.5, wear=.8)
block((0, 233.5, 38), (7, 4, 5), gun, .5)
screw((-14.5, 234, 40), L, 2.4)
# Barrel, heat guard, magazine tube and clamp.
axis, tube = V((0, 0, 4)), V((0, 0, -38))
lathe(axis, Y, [(384,18),(396,18),(398,16),(420,16),(421,13.6),(944,13.6),(945,15.4,gun),(947,16.4,gun),(966,16.4,gun),
                (969,14.4,gun),(969,9.4,ink),(955,9.2)], steel, 28, .8, False)
turn(axis, Y, [(387,19),(395,19)], gun, 40, False, teeth=1.2)
lathe(axis, Y, [(432,17.6),(820,17.6)], ink, 20, 0, False)
for i in range(7):
    e = pi+(i-1)*pi/6
    out = X*cos(e)-Z*sin(e)
    across = Y.cross(out)
    wide = 2*21*tan(pi/12)+.2
    holes = [(window(axis+Y*(464+k*36+(18 if i % 2 else 0))+out*21, Y, across, 23, 5.4, 0, .42), out, 1.3, None, .3)
             for k in range(9 if i % 2 else 10)]
    solid([(434,-wide/2),(818,-wide/2),(818,wide/2),(434,wide/2)], 19.4, 21, steel, .25, (Y, across, out), axis, .65, holes)
for t in (430, 812):
    lathe(axis, Y, [(t,20.6,gun),(t+.8,22.4),(t+8.2,22.4,flank),(t+9,20.6)], steel, 24, .85)
    block((-20, t+4.5, -10), (7, 9, 9), steel, .8, .8)
    screw((-23.5, t+4.5, -10), L, 2.8)
lathe(tube, Y, [(384,14.6),(858,14.6),(859,16.6,steel),(861,17.6,gun),(884,17.6,gun),(888,14,gun),(890,8,gun)], dark, 24, .8)
turn(tube, Y, [(862.4,17.4),(863,18.2),(880,18.2),(880.6,17.4)], gun, 40, False, teeth=1)
solid([(-9,-24),(-18,-30),(-18,-46),(-9,-52),(9,-52),(18,-46),(18,-30),(9,-24),(17,-4),(17,12),(9,21),(-9,21),(-17,12),(-17,-4)],
      836, 850, steel, 1, (X, Z, Y), wear=.8)
screw((-18, 843, -38), L, 3)
# A low ramp carries the bead.
solid([(900,17),(936,17),(934,22),(928,24)], -4.6, 4.6, gun, .6, wear=.7)
solid([(916,22),(932,22),(931,33),(926,34)], -1.7, 1.7, dark, .4, wear=.7)
block((0, 924.6, 31), (2.8, 3.4, 4.6), orange, .4, .05)
# Side saddle. Each loop holds one shell with the brass up.
solid([(238,-32),(372,-32),(372,8),(366,14),(244,14),(238,8)], -29, -23, poly, 1.1, wear=.55)
for t in (243, 367):
    screw((-29, t, 6), L, 2.6)
for i, angle in enumerate((.32, -1.65, 2.39, -.61)):
    t = 262+i*28
    p = V((-41.5, t, 0))
    # Sample the plastic at the loops for the shadow bake.
    lathe(p, Z, [(-36,8.4),(-33,10),(-13.7,10),(-2,10),(7.2,10),(22,10)], red, 18, .12)
    # The brass turns in around the primer. The narrow seat catches light just below the stamped face.
    lathe(p, Z, [(21,10.3),(28,10.3,rim),(29,9.8,groove),(30.4,10.2),(31.2,11.4),
                 (32.8,11.4,rim),(33.6,10.6),(33.6,4.6,ink),(33.31,4.14,ink),
                 (33.31,3.83,edge),(33.48,3.24,steel)], brass, 26, .4)
    u = X*cos(angle)+Y*sin(angle)
    v = Z.cross(u)
    for text, y in (('12', 5.2), ('70', -8.4)):
        engrave(text, p-u*2.9+v*y+Z*33.6, u, v, 3, "5d4420", .2)
    for z in (-23, -2):
        lathe(p, Z, [(z,10.3),(z+.6,11.8),(z+1.9,12.4),(z+7.1,12.4),(z+8.4,11.8),(z+9,10.3)], poly, 18, .25)
        block((-31.5, t, z+4.5), (9, 15, 9), poly, .8, .5)
scuff(30, 5, scars)
trim()
m12 = take()

# The slide handle, with grip ribs and two action bars.
profile = [(-15,-11),(-30,-15),(-37,-26),(-38,-52),(-30,-70),(-16,-79),(16,-79),(30,-70),(38,-52),(37,-26),(30,-15),(15,-11)]
solid(profile, 484, 497, nylon, 3, (X, Z, Y), wear=.6)
solid([(x*.95, -42+(z+42)*.95) for x, z in profile], 494, 650, poly, 1, (X, Z, Y), wear=.5)
# Soften the upper corners. The glove wears the edges most under the thumb.
crest = rounded(profile, [0,3.2,0,0,0,0,0,0,0,0,3.2,0], 1)
for i in range(11):
    pressure = max(0, 1-((i-4)/5.5)**2)
    solid(crest, 500.5+i*12.6, 509+i*12.6, nylon, 1.7+.55*pressure, (X, Z, Y), wear=.5+.55*pressure)
solid(profile, 641, 656, nylon, 3, (X, Z, Y), wear=.6)
# The rear end has a steel plate, a bushing for the tube and two screws.
solid([(x*.8, -43+(z+43)*.76) for x, z in profile], 482, 485, dark, .8, (X, Z, Y), wear=.7)
lathe(tube, Y, [(479,17),(479.8,19.6,steel),(482.4,20.4)], gun, 26, .8)
for x, z in ((-24, -56), (24, -56), (-24, -26), (24, -26)):
    screw((x, 482, z), -Y, 2.4)
lathe(tube, Y, [(478,16.5),(479,18),(662,18),(663,16.5)], dark, 20)
block((-18.6, 434, -30), (3, 106, 9), steel, .7, .8)
trim(((0, 0, 0), (0, -105, 0)))
pump = take()
bake("M12", m12, [pump], 7400)
bake("Pump", pump, [m12, shadow('Support', 'M12')], 1500)
export("loadout")
