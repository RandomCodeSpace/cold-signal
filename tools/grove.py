"""Plane, olive and cypress trees with their leaf and bark images. Millimetres, +Z up."""
from math import atan2, cos, pi, sin, tau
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
splits = Random(11)  # Bark cracks have their own numbers, so that they do not change the branches.
uvs = []


def panel(points, uv, normals, tint):
    face(points, "", normals, tint)
    uvs.extend(uv)


def finish_part(name):
    mesh = emit(name).data
    for loop, uv in zip(mesh.uv_layers.new().data, uvs):
        loop.uv = (uv[0], 1-uv[1])  # Textures are loaded separately, with Three.js vertical flip.
    uvs.clear()


def grey(light):
    return f"{round(255*max(0, min(1, light))):02x}"*3


def limb(points, radii, sides, wrap, form=None, light=(1, 1), cracks=0, olive=False):
    """A bent branch. The bark repeats around it and keeps its scale along it.
    The form changes the radius: it takes the angle and the point on the axis.
    Cracks are ridges along the bark that break off and start again beside the old line."""
    rings, frame, run, tints, offsets = [], None, [0], [], []
    # A whole tile closes the seam on the trunk and the main branches.
    trunk, fork = wrap == 1, wrap == .5
    turns = 1 if trunk or fork else wrap
    scale = 1360 if trunk else 990 if fork else 860
    for k, p in enumerate(points):
        axis = (points[min(k+1, len(points)-1)]-points[max(k-1, 0)]).normalized()
        # Carry the frame along the branch so that the bark does not twist.
        u = (frame-axis*frame.dot(axis)).normalized() if frame else basis(axis)[0]
        frame, v = u, axis.cross(u)
        swell = [form(i*tau/sides, p) if form else 1 for i in range(sides)]
        if cracks:
            swell = [s+cracks*splits.uniform(.3, 1)*(1 if (i+(k+i//4)//3) % 2 else -1) for i, s in enumerate(swell)]
        if olive:
            # Twisting flutes run up the trunk and become shallower at the forks.
            depth = .078*min(1, max(0, p.z)/280) if trunk else .059
            swell = [s+depth*sin(4*i*tau/sides+p.z*.0063) for i, s in enumerate(swell)]
        directions = [u*cos(i*tau/sides)+v*sin(i*tau/sides) for i in range(sides)]
        # The collar is thicker below the fork. The inner crease receives less light.
        foot = (1, .32)[k] if fork and k < 2 else 0
        ring = [p+d*radii[k]*s*(1+foot*(.03-.09*d.z)) for d, s in zip(directions, swell)]
        rings.append(ring)
        base = light[0]+(light[1]-light[0])*k/(len(points)-1)
        if trunk:
            base *= .76+.24*min(1, max(0, p.z)/420)
        mean = sum(swell)/sides

        def bark_tint(s, d):
            depth = 1.8 if olive else 1.4
            level = base*(1+depth*(s-mean))*(1-foot*(.09+.14*d.z))
            if not trunk and not (fork and foot):
                return grey(level)
            # Pale exposed wood on the outer collar. The inner crease stays shaded.
            level += foot*.07
            tint = (1.08, 1.055, 1.015) if olive else (1.11, 1.02, .93)
            # Ease the brightest ridges toward white without flattening them.
            channels = (level*c for c in tint)
            return bytes(round(255*max(0, min(1, v, .7+.25*v))) for v in channels).hex()

        tints.append([bark_tint(s, d) for s, d in zip(swell, directions)])
        # Keep the bark in proportion across the root flares and along the taper.
        arc = [0]
        for i in range(sides):
            arc.append(arc[-1]+(ring[(i+1)%sides]-ring[i]).length)
        drift = .035*sin(p.z*.003)
        if trunk and olive:
            drift += .00016*(p.z-points[-2].z)
        offsets.append([t/arc[-1]*turns+drift for t in arc])
        if k:
            run.append(run[-1]+(p-points[k-1]).length/scale)
    ns = [[(ring[(i+1) % sides]-ring[i-1]).cross(rings[min(k+1, len(rings)-1)][i]-rings[max(k-1, 0)][i]).normalized()
           for i in range(sides)] for k, ring in enumerate(rings)]
    # At a main fork the bark turns smoothly from the upright trunk onto the limb.
    if fork:
        # Line up the bark with the trunk at the collar. Let the grain fan
        # out onto the limb, then follow the limb's own axis.
        seam = rings[0][0]-points[0]
        turn = atan2(seam.y, seam.x)/tau
        axis = (points[1]-points[0]).normalized()
        for k, weight in enumerate((1, .5)):
            run[k] -= weight*radii[0]*.9/scale
            for i, q in enumerate(rings[k]):
                fan = (q-points[k]).normalized().cross(axis).z
                offsets[k][i] += weight*(1.1*turn+.14*fan)
            offsets[k][-1] = offsets[k][0]+1
        for k, weight in enumerate((.55, .14)):
            for i, q in enumerate(rings[k]):
                out = q-points[0]
                out.z = 0
                ns[k][i] = ns[k][i].lerp(out.normalized(), weight).normalized()
    for k in range(len(rings)-1):
        for i in range(sides):
            j = (i+1) % sides
            corners = (k, i), (k, j), (k+1, j), (k+1, i)
            uv = [(offsets[r][c], run[r]) for r, c in ((k, i), (k, i+1), (k+1, i+1), (k+1, i))]
            panel([rings[r][c] for r, c in corners], uv, [ns[r][c] for r, c in corners], [tints[r][c] for r, c in corners])


def path(start, direction, length, steps, bend, lift):
    points, d = [start], direction.normalized()
    for _ in range(steps):
        d = (d+V((rand(-bend, bend), rand(-bend, bend), rand(-bend, bend)+lift))).normalized()
        points.append(points[-1]+d*length/steps)
    return points


def jitter(k):
    return V((rand(-k, k), rand(-k, k), rand(-k, k)))


def spray_card(p, grow, facing, size, half, soft, low=0, wall=None):
    """A leafy twig on a card with a fold along the middle, so that no view shows it as a line. The sides
    bend outward: leaves make the outline, not the fold. `soft` gives the light normal and the brightness."""
    a = grow.normalized()
    n = (facing-a*facing.dot(a)).normalized()
    b = a.cross(n)
    w = size*rand(.82, 1.2)
    card = [p+b*c*w*.46+a*(v-.46)*w+n*w*(.32*abs(c)-.18-.06*v) for v in (0, 1) for c in (-1, 0, 1)]
    lift = low-min(q.z for q in card)
    if lift > 0:
        lift += rand(0, .16)*w
        card = [q+Z*lift for q in card]
    # Mirror some high sprays. Preserve the low gaps in the foliage.
    flip = min(q.z for q in card) > 2050 and sin(p.x*.005+p.y*.003+p.z*.007) < 0
    if wall:
        card = [q-X*max(0, max(q.x for q in card)-wall) for q in card]
    columns = (2, 1, 0) if flip else (0, 1, 2)
    uv = [(half+.25*c, v) for v in (0, 1) for c in columns]
    ns, tint = zip(*[soft(q, i > 2) for i, q in enumerate(card)])
    # The back uses the same points. It is cut in triangles, because Blender refuses the same face twice.
    for f in ((0, 1, 4, 3), (1, 2, 5, 4), (3, 4, 1), (3, 1, 0), (4, 5, 2), (4, 2, 1)):
        panel([card[i] for i in f], [uv[i] for i in f], [ns[i] for i in f], [tint[i] for i in f])


def crown(lobes, count, size, half, low, wall=None):
    """Leaves on several round clumps. Each clump has a light top, a dark underside and a dark middle."""
    centre = sum((c for c, _ in lobes), V())/len(lobes)
    for c, r in lobes:
        sun = .045*sin(.002*c.x+.003*c.y)
        def soft(q, tip):
            out = V((x/s for x, s in zip(q-c, r)))
            depth = max(0, min(1, (out.length-.35)/.75))
            n = out.normalized()+(q-centre).normalized()*.55+Z*.4
            n = (n.normalized()*depth-Z*.52*(1-depth)).normalized()
            return n, grey(.59+.3*depth+.09*n.z+sun+(.09 if tip else -.06))
        turned = rand(0, tau)
        for i in range(count):
            h = 1-2*(i+.5)/count
            a = turned+i*2.399963
            o = V((cos(a)*(1-h*h)**.5, sin(a)*(1-h*h)**.5, h))
            p = c+V((x*s for x, s in zip(o, r)))*rand(.72, .98)
            if any(c is not d and V((x/s for x, s in zip(p-d, e))).length < .68 for d, e in lobes):
                continue  # Another clump hides this place.
            away = (p-centre).normalized()
            if i % 3 or h < .3:  # Most cards lie on the clump, so that they show their face from below.
                facing = V((o.x, o.y, max(o.z, -.55)))  # No card is level. The player sees the lowest leaves from the side.
                spray_card(p, away*.6+Z*.3+jitter(.6), facing+jitter(.22), size, half, soft, low, wall)
            else:  # The others stand out and break the outline.
                spray_card(p, o+jitter(.35), away.cross(o+jitter(1)), size, half, soft, low, wall)
        spray_card(c-Z*r.z*.2, X+jitter(.6), jitter(.6)-Z, size*1.1, half, soft, low, wall)


def lean(points):
    """Bend branches away from the house wall on the +X side."""
    return [V((p.x if p.x < 700 else 700+(p.x-700)*.3, p.y, p.z)) for p in points]


def roots(places, height, spread, *flutes):
    """Roots at some angles that grow out near the ground, and flutes (count, depth, twist, start) along the trunk."""
    def form(t, p):
        near = 2.718281828**(-max(0, p.z)/height)
        out = sum(max(0, cos(t-a))**6*k for a, k in places)*spread*near
        return 1+out+sum(depth*sin(t*n+p.z*twist+start) for n, depth, twist, start in flutes)
    return form


def plane_tree():
    trunk = [V((60*sin(z*.0011), 26*sin(z*.0023), z)) for z in (-250, -10, 70, 190, 420, 850, 1450, 2050, 2450, 2640)]
    bark = roots([(.3, 1), (1.7, .8), (2.7, 1.1), (4.1, .9), (5.3, .7)], 190, .62, (3, .045, .0009, 0), (7, .028, -.0016, 1), (5, .03, .0031, 2))
    limb(trunk, [385, 365, 345, 325, 300, 280, 262, 262, 262, 90], 16, 1, bark, (.92, .98), .018)
    lobes = []
    for k in range(5):
        a = k*tau/5+rand(-.2, .2)
        out = X*cos(a)+Y*sin(a)
        rise = rand(.8, 1.15)
        main = lean(path(trunk[-2]+out*60-Z*60, out*1.1+Z*rise, rand(2650, 3150), 6, .15, .02))
        # The foot of each limb is wide, so that the fork grows out of the trunk.
        limb(main, [205, 150, 122, 98, 74, 48, 14], 8, .5, lambda t, p: 1+.07*sin(t*3+p.z*.004), (.9, .75))
        for j, side in ((2, 1), (3, -1), (4, 1), (4, -1), (5, 1)):
            turned = Matrix.Rotation(side*rand(.5, 1.1), 3, "Z") @ out
            # The parent has already bent away from the wall. Keep the joint on it.
            twig = path(main[j], turned+Z*rand(.1, .8), rand(850, 1350), 3, .25, .03)
            twig[1:] = lean(twig[1:])
            limb(twig, [52, 34, 20, 5], 3, .25, None, (.75, .75))
        lobes.append((main[5]*.7+main[4]*.3+Z*100, V((1, 1, .76))*rand(1380, 1560)))
    lobes.append((V((-250, 60, 5150)), V((1500, 1500, 850))))
    finish_part("PlaneTrunk")
    crown(lobes, 23, 1620, 0, 2700, 1800)
    finish_part("PlaneCrown")


def olive_tree():
    trunk = [V((z*.1+35*sin(z*.006), 45*sin(z*.0042), z)) for z in (-265, -10, 70, 170, 310, 500, 750, 1010, 1170)]
    bark = roots([(.2, .9), (1.5, .8), (2.6, 1), (3.9, .9), (5.2, .8)], 190, .46, (3, .11, .0019, 1), (5, .06, -.0023, 0), (2, .07, .0024, 2))
    limb(trunk, [290, 280, 262, 244, 224, 212, 214, 222, 80], 14, 1, bark, (.92, .98), .05, olive=True)
    lobes = []
    for k in range(4):
        a = k*tau/4+rand(-.35, .35)
        out = X*cos(a)+Y*sin(a)
        main = path(trunk[-2]+out*40-Z*40, out*.85+Z*rand(1, 1.3), rand(1300, 1550), 5, .24, 0)
        foot = main[0].z
        reach = max(1, (2350-foot)/(main[-1].z-foot))  # Each limb ends in the leaves.
        main = [V((p.x, p.y, foot+(p.z-foot)*reach)) for p in main]
        limb(main, [158, 116, 84, 60, 38, 9], 7, .5, lambda t, p: 1+.12*sin(t*3+p.z*.008), (.9, .75), .04, olive=True)
        for j, side in ((3, 1), (3, -1), (4, 1), (4, -1)):
            turned = Matrix.Rotation(side*rand(.4, 1.2), 3, "Z") @ out
            twig = path(main[j], turned+Z*rand(.3, .9), rand(420, 700), 2, .3, .04)
            if main[j].z > 1750:  # No bare twigs below the leaves.
                limb(twig, [26, 15, 3], 3, .25, None, (.75, .75))
        lobes.append((main[4]+out*160+Z*(2330-main[4].z)*.8, V((1, 1, .66))*rand(740, 860)))
    lobes.append((V((60, 0, 2700)), V((880, 880, 480))))
    finish_part("OliveTrunk")
    crown(lobes, 15, 1000, .5, 1800)  # Leaves start above eye height.
    finish_part("OliveCrown")


def cypress():
    """A closed spindle, 8 m tall. The village scales the height."""
    count = 52
    for k in range(count):
        t = (k+.5)/count
        a = k*2.399963
        r = 640*min(1, t*6)**.5*(1-t)**.6*rand(.86, 1.1)
        out = X*cos(a)+Y*sin(a)
        def soft(q, tip):
            n = (V((q.x, q.y, 0)).normalized()+out*.6+Z*(.55 if tip else -.52)).normalized()
            return n, grey((.94 if tip else .64)+.055*sin(17*t+a)+t*.045)
        spray_card(out*r+Z*(760+6700*t), Z+out*.22+jitter(.18), out+jitter(.3), 1280, .5, soft, 240)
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
    # The central rib and the folds towards each lobe catch light at different widths.
    ribs = nodes.new("ShaderNodeSeparateColor")
    links.new(paint.outputs[0], ribs.inputs[0])
    rib = nodes.new("ShaderNodeMath")
    rib.operation = "MAXIMUM"
    for i, exponent in enumerate((8, 14)):
        sharp = nodes.new("ShaderNodeMath")
        sharp.operation = "POWER"
        sharp.inputs[1].default_value = exponent
        links.new(ribs.outputs[i], sharp.inputs[0])
        links.new(sharp.outputs[0], rib.inputs[i])
    strength = nodes.new("ShaderNodeMath")
    strength.operation = "MULTIPLY_ADD"
    links.new(info.outputs["Random"], strength.inputs[0])
    strength.inputs[1].default_value = .65
    strength.inputs[2].default_value = .23
    shade = nodes.new("ShaderNodeMath")
    shade.operation = "MULTIPLY"
    links.new(strength.outputs[0], shade.inputs[0])
    links.new(rib.outputs[0], shade.inputs[1])
    over = nodes.new("ShaderNodeMixRGB")
    over.inputs[2].default_value = (*vein, 1)
    links.new(shade.outputs[0], over.inputs[0])
    links.new(mix.outputs[0], over.inputs[1])
    links.new(over.outputs[0], bsdf.inputs["Base Color"])
    return mat


def leaf_mesh(name, outline, mat, lobes=()):
    """A folded leaf: a pale midrib, a darker middle and a raised rim. Unit length along +Y."""
    mesh = bpy.data.meshes.new(name)
    rib = [V((0, y, 0)) for y in (0, .33, .66, 1)]
    if lobes:
        # Shallow teeth between the lobes soften the long straight sides.
        edge = [outline[0]]
        for (x, y), (u, v) in zip(outline, outline[1:]):
            for t, depth in ((.36, .1), (.56, -.05)):
                edge.append((x+(u-x)*t+(v-y)*depth, y+(v-y)*t-(u-x)*depth))
            edge.append((u, v))
        outline = edge
    points, faces = list(rib), []
    for side in (-1, 1):
        start = len(points)
        points += [V((x*side, y, x*(.42+.065*side*sin(y*pi))-.2*(y-.4)**2)) for x, y in outline]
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
    paint = mesh.color_attributes.new(name="Vein", type="FLOAT_COLOR", domain="CORNER")
    folds = [(r, 4+side*n+3*i) for side in (0, 1) for r, i in enumerate(lobes)]
    for f in mesh.polygons:
        edge = next((e for e in folds if all(v in f.vertices[:] for v in e)), ())
        for i in f.loop_indices:
            k = mesh.loops[i].vertex_index
            paint.data[i].color = (.98 if k < 4 else 0, .95 if k in edge else 0, 0, 1)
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
        # Connect the twig to its parent without moving the leaves at its tip.
        d = V((cos(angle), sin(angle), 0))
        root = V((.5, start.y, 0))
        stem = start+d*length-root
        bpy.ops.mesh.primitive_cone_add(vertices=6, radius1=.007 if length > .6 else .004, radius2=.0015, depth=stem.length)
        rod = bpy.context.object
        rod.data.materials.append(twig)
        rod.matrix_world = Matrix.Translation(root+stem/2+V((offset, 0, -.03))) @ stem.to_track_quat("Z", "Y").to_matrix().to_4x4()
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
    scene.cycles.use_denoising = not transparent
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
    broad = leaf_mesh("Broad", lobes, leaf_material("Broad", (.315, .447, .091), (.075, .15, .033), (.55, .67, .21)), (4, 6, 9))
    narrow = leaf_mesh("Narrow", blade, leaf_material("Narrow", (.45, .494, .384), (.104, .157, .08), (.52, .58, .375)))
    objects = spray(broad, 21, .145, twig, 0, (.5, 1.25))+spray(narrow, 62, .11, twig, 1, (.35, .95))
    world = bpy.data.worlds.new("Sky")
    world.use_nodes = True
    world.node_tree.nodes["Background"].inputs[0].default_value = (.92, .96, 1, 1)
    world.node_tree.nodes["Background"].inputs[1].default_value = .81
    bpy.context.scene.world = world
    sun = bpy.data.objects.new("Sun", bpy.data.lights.new("Sun", "SUN"))
    sun.data.energy, sun.data.angle = 2.49, .27
    sun.rotation_euler = (.48, -.76, 0)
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
    links.new(math("MULTIPLY", math("COSINE", v), .64), join.inputs[2])
    w = math("MULTIPLY", math("SINE", v), .64)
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
    base.outputs[0].default_value = (.49, .43, .305, 1)  # Fresh inner bark
    colour = layer(base.outputs[0], (.32, .3, .212), noise(1.25, 6, 3), .48, .495)
    colour = layer(colour, (.205, .19, .14), noise(1.65, 7, 7), .545, .56)
    colour = layer(colour, (.114, .093, .07), noise(2.3, 8, 13), .61, .629)
    grain = noise(14, 8, 21)
    shade = nodes.new("ShaderNodeMixRGB")
    shade.blend_type = "MULTIPLY"
    shade.inputs[0].default_value = 1
    links.new(colour, shade.inputs[1])
    links.new(math("ADD", math("MULTIPLY", grain, 1.5), .25), shade.inputs[2])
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
