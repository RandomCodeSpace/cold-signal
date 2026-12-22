"""Plane, olive and cypress trees with their leaf and bark images. Millimetres, +Z up."""
from math import cos, pi, sin, tau
from pathlib import Path
from random import Random
import sys

import bpy
from mathutils import Matrix, Vector as V

sys.path.insert(0, str(Path(__file__).parent))
from blender_mesh import X, Y, Z, basis, emit, export, face

ASSETS = Path(__file__).resolve().parents[1] / "assets"
rng = Random(407)
rand = rng.uniform
uvs = []


def panel(points, uv, normals=None):
    face(points, "ffffff", normals)
    uvs.extend(uv)


def finish_part(name):
    mesh = emit(name).data
    for loop, uv in zip(mesh.uv_layers.new().data, uvs):
        loop.uv = (uv[0], 1-uv[1])  # Textures are loaded separately, with Three.js vertical flip.
    uvs.clear()


def limb(points, radii, sides, wrap, lumps=0):
    """A bent branch. The bark repeats around it and keeps its scale along it."""
    rings, dirs, run = [], [], [0]
    for k, p in enumerate(points):
        axis = (points[min(k+1, len(points)-1)]-points[max(k-1, 0)]).normalized()
        u, v = basis(axis)
        if dirs:  # Carry the frame along the branch so that the bark does not twist.
            u = (dirs[-1][0]-axis*dirs[-1][0].dot(axis)).normalized()
            v = axis.cross(u)
        around = [u*cos(i*tau/sides)+v*sin(i*tau/sides) for i in range(sides)]
        dirs.append(around)
        rings.append([p+d*radii[k]*(1+lumps*(sin(i*tau/sides*3+k*.9)+.6*rand(-1, 1)))
                      for i, d in enumerate(around)])
        if k:
            run.append(run[-1]+(p-points[k-1]).length/1500)
    for k in range(len(rings)-1):
        a, b = rings[k], rings[k+1]
        for i in range(sides):
            j = (i+1) % sides
            s, t = i/sides*wrap, (i+1)/sides*wrap
            panel([a[i], a[j], b[j], b[i]], [(s, run[k]), (t, run[k]), (t, run[k+1]), (s, run[k+1])],
                  [dirs[k][i], dirs[k][j], dirs[k+1][j], dirs[k+1][i]])


def path(start, direction, length, steps, bend, lift):
    points, d = [start], direction.normalized()
    for _ in range(steps):
        d = (d+V((rand(-bend, bend), rand(-bend, bend), rand(-bend, bend)+lift))).normalized()
        points.append(points[-1]+d*length/steps)
    return points


def crown(tips, centre, size, low, half, wall=None):
    """Leaf cards around the branch tips. Outward normals light the crown as one soft volume."""
    for p, d in tips:
        a = (d+V((rand(-.7, .7), rand(-.7, .7), rand(-.5, .4)))).normalized()
        b = a.cross(V((rand(-1, 1), rand(-1, 1), rand(-1, 1)))).normalized()
        w = size*rand(.78, 1.22)
        base = p-a*w*.42
        card = [base-b*w/2, base+b*w/2, base+b*w/2+a*w, base-b*w/2+a*w]
        drop = max(0, low-min(q.z for q in card))
        card = [q+Z*drop for q in card]
        if wall:
            card = [q-X*max(0, max(q.x for q in card)-wall) for q in card]
        ns = [((q-centre).normalized()+Z*.35).normalized() for q in card]
        uv = [(half, 0), (half+.5, 0), (half+.5, 1), (half, 1)]
        panel(card, uv, ns)
        behind = a.cross(b)*2  # A back face needs its own points.
        panel([q+behind for q in card[::-1]], uv[::-1], ns[::-1])


def lean(points):
    """Bend branches away from the house wall on the +X side."""
    return [V((p.x if p.x < 700 else 700+(p.x-700)*.3, p.y, p.z)) for p in points]


def plane_tree():
    trunk = [V((0, 0, z)) for z in (-250, 60, 500, 1500, 2700)]
    trunk[3] += X*60
    trunk[4] += X*30+Y*70
    limb(trunk, [430, 345, 300, 262, 250], 14, 1, .035)
    tips = []
    for k in range(5):
        a = k*tau/5+rand(-.25, .25)
        out = X*cos(a)+Y*sin(a)
        main = lean(path(trunk[-1]-Z*120, out*rand(.75, 1)+Z*rand(.75, 1.1), rand(2300, 2900), 5, .16, .02))
        limb(main, [165, 135, 110, 88, 66, 42], 8, .5, .03)
        for j in (2, 3, 4, 5):
            for side in (-1, 1):
                turned = Matrix.Rotation(side*rand(.5, 1.1), 3, "Z") @ out
                twig = lean(path(main[j], turned+Z*rand(-.1, .75), rand(900, 1500), 3, .22, .03))
                limb(twig, [46, 32, 20, 8], 4, .25)
                for q in (1, 2, 3):
                    tips.append((twig[q], twig[q]-twig[q-1]))
    for k in range(16):  # Close the top, where the main limbs leave a gap.
        a, r = k*2.4, 1700*(k/16)**.5
        tips.append((V((cos(a)*r, sin(a)*r, rand(4900, 5900))), V((cos(a), sin(a), .8))))
    finish_part("PlaneTrunk")
    crown(tips, V((0, 0, 4000)), 1500, 2700, 0, 1800)
    finish_part("PlaneCrown")


def olive_tree():
    trunk = path(V((0, 0, -200)), Z+X*.12, 1450, 5, .2, .1)
    limb(trunk, [330, 270, 225, 205, 215, 190], 12, 1, .1)
    tips = []
    for k in range(4):
        a = k*tau/4+rand(-.4, .4)
        out = X*cos(a)+Y*sin(a)
        main = path(trunk[-1]-Z*110, out+Z*rand(.6, 1.1), rand(1000, 1350), 4, .3, .04)
        limb(main, [125, 95, 68, 46, 24], 7, .5, .08)
        for j in (2, 3, 4):
            for side in (-1, 1):
                turned = Matrix.Rotation(side*rand(.4, 1.2), 3, "Z") @ out
                twig = path(main[j], turned+Z*rand(-.1, .9), rand(420, 760), 2, .3, .04)
                limb(twig, [22, 14, 5], 3, .25)
                tips.extend((twig[q], twig[q]-twig[q-1]) for q in (1, 2))
    for k in range(9):
        a, r = k*2.4, 800*(k/9)**.5
        tips.append((V((cos(a)*r, sin(a)*r, rand(2500, 3000))), V((cos(a), sin(a), 1))))
    finish_part("OliveTrunk")
    crown(tips, V((0, 0, 2150)), 1050, 1800, .5)  # Leaves start above eye height.
    finish_part("OliveCrown")


def cypress():
    """A closed spindle, 8 m tall. The village scales the height."""
    tips = []
    for k in range(58):
        t = (k+.5)/58
        a = k*2.4
        r = 560*min(1, t*5)**.5*(1-t)**.62
        out = X*cos(a)+Y*sin(a)
        tips.append((out*r+Z*(350+7100*t), out*.25+Z*1.6))
    crown(tips, V((0, 0, 3000)), 1250, 240, .5)
    finish_part("Cypress")


def shader(name):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    return mat, mat.node_tree.nodes, mat.node_tree.links


def leaf_material(name, light, dark, vein):
    mat, nodes, links = shader(name)
    bsdf = nodes["Principled BSDF"]
    bsdf.inputs["Roughness"].default_value = .62
    info = nodes.new("ShaderNodeObjectInfo")
    mix = nodes.new("ShaderNodeMixRGB")
    mix.inputs[1].default_value, mix.inputs[2].default_value = (*dark, 1), (*light, 1)
    links.new(info.outputs["Random"], mix.inputs[0])
    paint = nodes.new("ShaderNodeVertexColor")
    paint.layer_name = "Vein"
    over = nodes.new("ShaderNodeMixRGB")
    over.inputs[2].default_value = (*vein, 1)
    links.new(paint.outputs[0], over.inputs[0])
    links.new(mix.outputs[0], over.inputs[1])
    links.new(over.outputs[0], bsdf.inputs["Base Color"])
    return mat


def leaf_mesh(name, outline, mat):
    """A folded leaf: a pale midrib, a darker middle and a raised rim. Unit length along +Y."""
    mesh = bpy.data.meshes.new(name)
    rib = [V((0, y, 0)) for y in (0, .33, .66, 1)]
    points, faces = list(rib), []
    for side in (-1, 1):
        start = len(points)
        points += [V((x*side, y, x*.42-.2*(y-.4)**2)) for x, y in outline]
        n = len(outline)
        near = 0
        for i in range(n-1):
            corners = [(near, start+i, start+i+1)]
            # Move up the midrib with the rim, and fill the wedge at each step.
            while near < 3 and outline[i+1][1] > rib[near+1].y-.12:
                corners.append((near, start+i+1, near+1))
                near += 1
            faces += corners if side > 0 else [c[::-1] for c in corners]
    mesh.from_pydata(points, [], faces)
    paint = mesh.color_attributes.new(name="Vein", type="FLOAT_COLOR", domain="POINT")
    for i, c in enumerate(paint.data):
        c.color = (.8,)*3+(1,) if i < 4 else (0, 0, 0, 1)
    mesh.materials.append(mat)
    return mesh


def spray(leaf, count, scale, twig, offset, spread):
    """One leafy twig seen from the front, one unit square, growing along +Y."""
    objects = []
    def place(mesh, matrix):
        obj = bpy.data.objects.new(mesh.name, mesh)
        obj.matrix_world = Matrix.Translation((offset, 0, 0)) @ matrix
        bpy.context.collection.objects.link(obj)
        objects.append(obj)
    stems = [(V((.5, .02, 0)), pi/2, .84)]
    for k in range(9):
        t = .12+k*.085
        side = -1 if k % 2 else 1
        stems.append((V((.5+.02*side, t, 0)), pi/2-side*rand(.65, 1.05), .43*(1-.42*t)))
    for start, angle, length in stems:
        d = V((cos(angle), sin(angle), 0))
        bpy.ops.mesh.primitive_cone_add(vertices=6, radius1=.007 if length > .6 else .004, radius2=.0015, depth=length)
        rod = bpy.context.object
        rod.data.materials.append(twig)
        rod.matrix_world = Matrix.Translation(start+d*length/2+V((offset, 0, -.03))) @ d.to_track_quat("Z", "Y").to_matrix().to_4x4()
        objects.append(rod)
        n = max(3, round(count*length))
        for i in range(n+1):
            along = start+d*length*(.12+.88*i/n)
            side = 1 if i % 2 else -1
            yaw = angle-pi/2+(0 if i == n else side*rand(*spread))
            tilt = Matrix.Rotation(rand(-.55, .55), 4, "X") @ Matrix.Rotation(rand(-.6, .6), 4, "Y")
            size = scale*rand(.72, 1.12)
            tip = along+Matrix.Rotation(yaw, 3, "Z") @ Y*size
            if not (.02 < tip.x < .98 and .01 < tip.y < .985):
                continue
            place(leaf, Matrix.Translation(along+Z*rand(0, .09)) @ Matrix.Rotation(yaw, 4, "Z") @ tilt @ Matrix.Scale(size, 4))
    return objects


def render(name, width, height, transparent, quality):
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.device = "CPU"
    scene.cycles.samples = 48
    scene.cycles.seed = 1
    scene.render.film_transparent = transparent
    scene.render.resolution_x, scene.render.resolution_y = width, height
    scene.view_settings.view_transform = "Standard"
    cam = bpy.data.objects.new("Camera", bpy.data.cameras.new("Camera"))
    cam.data.type = "ORTHO"
    cam.data.ortho_scale = max(width/height, 1)
    cam.location = (width/height/2, .5, 4)
    scene.collection.objects.link(cam)
    scene.camera = cam
    settings = scene.render.image_settings
    settings.file_format, settings.quality = "WEBP", quality
    settings.color_mode = "RGBA" if transparent else "RGB"
    scene.render.filepath = str(ASSETS/(name+".webp"))
    bpy.ops.render.render(write_still=True)
    bpy.data.objects.remove(cam)


def foliage():
    twig, nodes, _ = shader("Twig")
    nodes["Principled BSDF"].inputs["Base Color"].default_value = (.16, .1, .055, 1)
    # Half outlines from the stem to the tip: a five-lobed plane leaf and a narrow olive leaf.
    lobes = [(0, 0), (.13, .03), (.33, -.06), (.29, .09), (.5, .22), (.37, .3), (.56, .55), (.34, .5),
             (.24, .56), (.27, .74), (.13, .78), (0, 1)]
    blade = [(0, 0), (.05, .12), (.095, .35), (.1, .58), (.06, .82), (0, 1)]
    broad = leaf_mesh("Broad", lobes, leaf_material("Broad", (.2, .31, .055), (.06, .13, .022), (.34, .42, .14)))
    narrow = leaf_mesh("Narrow", blade, leaf_material("Narrow", (.32, .37, .24), (.1, .15, .065), (.42, .46, .3)))
    objects = spray(broad, 21, .145, twig, 0, (.5, 1.25))+spray(narrow, 62, .11, twig, 1, (.35, .95))
    world = bpy.data.worlds.new("Sky")
    world.use_nodes = True
    world.node_tree.nodes["Background"].inputs[0].default_value = (.92, .96, 1, 1)
    world.node_tree.nodes["Background"].inputs[1].default_value = .8
    bpy.context.scene.world = world
    sun = bpy.data.objects.new("Sun", bpy.data.lights.new("Sun", "SUN"))
    sun.data.energy, sun.data.angle = 2.1, .3
    sun.rotation_euler = (.5, -.5, 0)
    bpy.context.collection.objects.link(sun)
    render("foliage", 1024, 512, True, 82)
    for obj in objects+[sun]:
        bpy.data.objects.remove(obj)


def bark():
    """Plane bark sheds in plates. Four-dimensional noise on a torus repeats at every edge."""
    mat, nodes, links = shader("Mottle")
    nodes.clear()
    def math(kind, a, b=None):
        node = nodes.new("ShaderNodeMath")
        node.operation = kind
        for socket, value in zip(node.inputs, (a, b)):
            if value is None:
                continue
            if isinstance(value, (int, float)):
                socket.default_value = value
            else:
                links.new(value, socket)
        return node.outputs[0]
    split = nodes.new("ShaderNodeSeparateXYZ")
    links.new(nodes.new("ShaderNodeTexCoord").outputs["UV"], split.inputs[0])
    u, v = [math("MULTIPLY", split.outputs[i], tau) for i in (0, 1)]
    join = nodes.new("ShaderNodeCombineXYZ")
    links.new(math("COSINE", u), join.inputs[0])
    links.new(math("SINE", u), join.inputs[1])
    links.new(math("MULTIPLY", math("COSINE", v), .4), join.inputs[2])
    w = math("MULTIPLY", math("SINE", v), .4)
    def noise(scale, detail, shift):
        node = nodes.new("ShaderNodeTexNoise")
        node.noise_dimensions = "4D"
        node.inputs["Scale"].default_value = scale
        node.inputs["Detail"].default_value = detail
        node.inputs["Roughness"].default_value = .55
        links.new(join.outputs[0], node.inputs["Vector"])
        links.new(math("ADD", w, shift), node.inputs["W"])
        return node.outputs[0]
    def layer(under, colour, field, lo, hi):
        step = nodes.new("ShaderNodeMapRange")
        step.inputs[1].default_value, step.inputs[2].default_value = lo, hi
        links.new(field, step.inputs[0])
        mix = nodes.new("ShaderNodeMixRGB")
        links.new(step.outputs[0], mix.inputs[0])
        links.new(under, mix.inputs[1])
        mix.inputs[2].default_value = (*colour, 1)
        return mix.outputs[0]
    base = nodes.new("ShaderNodeRGB")
    base.outputs[0].default_value = (.42, .375, .275, 1)  # Fresh inner bark
    colour = layer(base.outputs[0], (.3, .275, .2), noise(1.15, 6, 3), .47, .5)
    colour = layer(colour, (.215, .19, .15), noise(1.4, 7, 7), .54, .565)
    colour = layer(colour, (.14, .12, .095), noise(1.9, 8, 13), .62, .645)
    grain = noise(9, 8, 21)
    shade = nodes.new("ShaderNodeMixRGB")
    shade.blend_type = "MULTIPLY"
    shade.inputs[0].default_value = 1
    links.new(colour, shade.inputs[1])
    links.new(math("ADD", math("MULTIPLY", grain, 1.1), .45), shade.inputs[2])
    glow, out = nodes.new("ShaderNodeEmission"), nodes.new("ShaderNodeOutputMaterial")
    links.new(shade.outputs[0], glow.inputs[0])
    links.new(glow.outputs[0], out.inputs[0])
    bpy.ops.mesh.primitive_plane_add(size=1.1, location=(.5, .5, 0))
    sheet = bpy.context.object
    for loop in sheet.data.uv_layers[0].data:  # Pass the image edge, so that no edge pixel is blended.
        loop.uv = [c*1.1-.05 for c in loop.uv]
    sheet.data.materials.append(mat)
    render("sycamore", 512, 512, False, 72)
    bpy.data.objects.remove(sheet)


foliage()
bark()
rng.seed(407)  # A change to the images must not change the trees.
plane_tree()
olive_tree()
cypress()
export("grove")
