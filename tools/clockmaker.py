"""Seated Aurel Dane for the mill. Millimetres, looking along +Y."""
from pathlib import Path
import sys

sys.path.insert(0, str(Path(__file__).parent))
from blender_mesh import X, Y, Z, box, cylinder, emit, export, finish, loft, oval, rod, shade

finish("Wool", .04, .85, "")
coat, seam, cuffs, scarf = "595147", "322e29", "807664", "9e4122"
wool, trousers, boots = "413934", "35414b", "2b231f"
skin, shadow, hair, grey = "d6a27b", "a56d52", "635c56", "a8a5a0"
brass, black = "daa258", "211c1a"


def stack(y, sections, colour, cloth=False):
    loft([((0, y, z), w, d) for z, w, d in sections], X, colour, 16, cloth)


# Overcoat, scarf, lapels and a pocket watch.
stack(0, [(444,177,131),(552,196,144),(710,160,124),(845,190,143),
          (922,208,124),(972,188,116),(1008,118,101)], coat, True)
stack(30, [(942,132,117),(970,148,122),(1002,145,113),(1040,117,103)], scarf, True)
for z in (697,754,811):
    cylinder((0,136,z),Y,13,10,brass,10)
for i in range(8):
    rod((16+i*13,147,811-i*(8-i)*2),(29+i*13,147,811-(i+1)*(7-i)*2),2,brass,5)
for s in (-1,1):
    rod((s*130,118,965),(s*25,150,807),18,cuffs)
    box((s*112,124,833),(87,26,24),seam,5)
    loft([((s*94,42,533),99,107),((s*112,154,546),98,94),
          ((s*154,381,520),87,86),((s*178,423,482),75,80),
          ((s*190,420,343),72,79),((s*213,427,238),68,75),
          ((s*205,420,138),64,60)],X,trousers,12,True)
    oval((s*211,478,87),(77,143,60),boots)
    oval((s*211,483,44),(80,147,39),black)
    oval((s*205,423,143),(72,85,102),boots)
    for z in (119,137,155):
        rod((s*211-40,503,z),(s*211+40,503,z),5,wool)
    loft([((s*153,9,933),80,85),((s*222,34,904),76,83),
          ((s*242,81,767),69,75),((s*231,112,682),60,69),
          ((s*207,160,655),60,66),((s*159,237,670),69,65),
          ((s*93,328,665),51,50)],X,coat,12,True)
    rod((s*112,300,669),(s*88,330,662),54,cuffs)
    oval((s*61,367,651),(51,65,39),skin)
    for i in range(4):
        rod((s*(24+i*21),392,650),(s*(25+i*20),418,594+i*4),11,skin)
    oval((s*28,376,672),(21,42,20),skin)

# Lined face, moustache, wool cap and the clockmaker's round spectacles.
stack(64, [(1017,47,60),(1044,68,82),(1106,86,94),(1158,91,101),
           (1220,85,91),(1258,54,69)], skin)
oval((0,134,1055),(65,33,46),hair)
oval((0,167,1062),(24,6,4),black)
oval((0,161,1115),(15,24,32),skin)
for s in (-1,1):
    oval((s*90,65,1115),(17,22,36),shadow)
    oval((s*79,84,1157),(17,37,49),grey)
    oval((s*35,154,1141),(23,7,9),shadow)
    oval((s*35,161,1142),(15,4,5),black)
    rod((s*16,165,1158),(s*60,145,1165),8,hair)
    oval((s*23,161,1080),(31,13,11),grey)
    oval((s*36,161,1076),(17,9,12),hair)
    rod((s*64,161,1137),(s*95,64,1146),3,brass)
    cylinder((s*36,162,1138),Y,5,29,brass,20)
    cylinder((s*36,167,1138),Y,5,25,"485862",20)
    rod((s*36-14,173,1145),(s*36+8,173,1151),3,"afc4c2")
rod((-14,165,1140),(14,165,1140),3,brass)
stack(41, [(1170,96,113),(1231,108,117),(1281,85,93),(1305,42,55)], wool, True)
stack(43, [(1170,105,121),(1183,111,126),(1216,108,121)], cuffs, True)
box((-45,157,1194),(34,12,26),seam,3)
shade([emit("Aurel")], .072)
export("aurel")
