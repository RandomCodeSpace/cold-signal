"""Unwrap the detailed patrol meshes together and bake their finish in the bind pose."""
from pathlib import Path
import subprocess

import bpy
import numpy as np

size = 1024
grain = np.random.default_rng(51).uniform(-1, 1, (32, 32, 32))


def noise(p, step):
    q = p/step
    base = np.floor(q).astype(int)
    f = q-base
    u, v, w = (f*f*(3-2*f)).T
    x, y, z = (base % 32).T
    a, b, c = ((base+1) % 32).T

    def plane(k):
        return ((1-u)*grain[x, y, k]+u*grain[a, y, k])*(1-v)+((1-u)*grain[x, b, k]+u*grain[a, b, k])*v
    return plane(z)*(1-w)+plane(c)*w


def bell(d, width):
    return np.exp(-(d/width)**2)


def fold(d, width):
    return bell(d-width, 1.35*width)-.85*bell(d+.55*width, .68*width)


def seam(d, along):
    # The needle holes sit between two raised lips of fabric.
    thread = bell(abs(d)-4.1, 1.45)*(.65+.35*np.sin(along*1.1))
    return 1.45*bell(abs(d)-6, 3.4)-2.8*bell(d, 2.7)+1.2*thread


def sleeve(p, arms):
    # Follow each cut piece round the elbow. The inside of the bend has short, deep folds.
    closest = np.full(len(p), 1e9)
    along = across = front = np.zeros(len(p))
    for a, b, c in np.array(arms, float):
        side = np.cross(b-a, c-b)
        side /= np.linalg.norm(side)
        for start, end in ((a, b), (b, c)):
            axis = (end-start)/np.linalg.norm(end-start)
            rel = p-b
            t = np.sum(rel*axis, axis=1)
            gap = np.linalg.norm(rel-np.clip(t, (start-b)@axis, (end-b)@axis)[:, None]*axis, axis=1)
            use = gap < closest
            closest = np.minimum(gap, closest)
            along = np.where(use, t, along)
            across = np.where(use, np.sum(rel*side, axis=1), across)
            front = np.where(use, np.sum(rel*np.cross(side, axis), axis=1), front)
    return along, across, front


def tailoring(body, p, arms):
    x, y, z = p.T
    jitter = 7*noise(p, 43)+2*noise(p, 18)
    if body in ('thigh', 'shin', 'hip'):
        u = abs(x)-108
        t = z+.33*u+8*np.sign(x)+jitter
        relief = 4*fold(t-270, 9)+3.5*fold(t+.42*y-308, 10)+4*fold(t-.84*u-370, 13)
        relief += (5*fold(t-.46*y-455, 10)+4*fold(t-.8*u-520, 10))*np.clip(.67-y/110, .2, 1)
        relief += 4*fold(t-.81*u-579, 14)+4*fold(t+.29*u-704, 13)+4.5*fold(t-.91*u-793, 15)
        relief += 4*fold(t+.65*y-866, 12)
        relief += seam(y+5+.05*jitter, z)*np.clip((u-28)/38, 0, 1)
        # Match the curved flap and side seams of the existing cargo pocket.
        edge = np.maximum(abs(y+8)-59, abs(z-688)-79)
        lid = z-717-.001*(y+8)**2
        pocket = seam(edge, y+z)+seam(lid, y)*(edge<0)-2.4*bell(lid+5, 3)*(edge<0)
        return relief + pocket*np.clip((u-78)/20, 0, 1)
    if body == 'arms':
        t, u, v = sleeve(p, arms)
        lean = .43*u+jitter
        relief = 4*fold(t+lean+208, 14)+3*fold(t-lean+163, 11)
        relief += (4*fold(t+lean+85, 12)+5*fold(t-lean+35, 11)+5*fold(t+lean-42, 9))*np.clip(.85+v/95, .2, 1)
        relief += 3*fold(t-lean-110, 15)+4*fold(t+lean-164, 10)+3*fold(t-.51*u-198+jitter, 9)
        dart = u+.37*v+6*noise(p, 80)
        return relief+seam(v+.22*u, t)+seam(dart-42, t)*np.clip(-v/40, 0, 1)
    if body == 'head':
        crown = seam(abs(x)+.17*(z-1760)-61, y+z)
        return crown+2*fold(z+.47*abs(x)+jitter-1760, 11)+3*fold(z-.3*x+jitter-1550, 11)
    t = z+.45*abs(x)+jitter
    return seam(x, z)+3*fold(t-1050, 14)+5*fold(t+.41*y-1110, 12)+4*fold(t-.63*abs(x)-1410, 15)


def uniform(body, p, arms):
    x, y, z = p.T
    # Print in millimetres so that the camouflage has the same scale on every island.
    q = np.floor((p+np.array([32, 11, 64]))/7.5)*np.array([6.1, 7.2, 9.6])
    pattern = noise(q, 51)+.59*noise(q, 23)+.43*noise(q, 11)+.24*noise(q, 6)
    pattern = np.interp(pattern, [-.59, -.52, -.07, .02, .55, .63], [-.137, -.061, -.053, .06, .07, .14])
    strength = .56 if body in ('head', 'hip', 'arms') else .79
    dye = .461+strength*pattern
    weave = np.sin(1.6*x+1.2*y+.45*z)*np.sin(.46*y+1.55*z)
    folds = tailoring(body, p, arms)
    height = 1.23*folds+.45*noise(p, 6)+.23*weave
    # Creases catch much less sky than the high side of a wrinkle.
    occlusion = np.clip(.057*folds+.052*np.minimum(folds, 0), -.43, .18)
    tone = dye*(1+occlusion+.061*weave+.076*noise(p, 5))
    return tone, height, .8+.07*noise(p, 25)


def mouth_line(x):
    t = np.clip(x/22, -1, 1)
    return 1596.5 + 1.1*bell(abs(x)-7, 5.5) - .9*t*t + .8*t


def head(kind, p, fine, dirt):
    x, y, z = p.T
    if kind == 'scarf':
        wrap = .29*x+6*np.sin(x/22)
        fabric = 1.7*fold(z-1567+wrap+3*dirt, 8)+2.2*fold(z-1593-.65*wrap+4*dirt, 7)
        rise = np.minimum(abs(x)/60, 1)**1.5
        fabric += seam(z-1610-16*rise-5*bell(x, 18), x)
        return .991+.041*fine+.043*fabric, fabric+.36*fine, .81+.074*dirt
    if kind == 'knit':
        pleat = fold(z-1509+.24*x+8*dirt, 9)+fold(z-1544-.45*x+8*dirt, 7)
        return 1+.09*pleat+.05*fine, 2*pleat+.27*fine, .84+.05*dirt
    jaw = np.clip((1625-z+.4*abs(x))/35, 0, 1)*np.clip((y-76)/26, 0, 1)
    mouth = bell(z-1592, 8)*bell(x, 22)
    stubble = jaw*(1-mouth)*(.46+.51*fine+.22*dirt)
    lid = bell(z-1649-.23*(abs(x)-33), 2.1)*bell(abs(x)-34, 14)
    brow = bell(z-1666+.18*(abs(x)-33), 3)*bell(abs(x)-30, 17)
    nose = bell(z-1626, 2.5)*bell(abs(x)-9, 3.5)
    lip = bell(z-mouth_line(x), 2.03)*bell(x, 24)
    cheek = bell(z-1630, 13)*bell(abs(x)-42, 23)
    shadow = .16*lid+.13*brow+.35*nose+.47*lip
    tone = 1-.17*stubble+.04*fine+.042*dirt-shadow+.055*cheek
    height = .12*fine+.13*stubble-1.8*shadow
    return tone, height, .5+.09*fine+.19*jaw-.08*cheek


def finish(body, kind, p, arms):
    if kind == 'fabric':
        return uniform(body, p, arms)
    x, y, z = p.T
    fine = noise(p, 2.3)
    dirt = noise(p, 35)
    if kind in ('skin', 'knit', 'scarf'):
        return head(kind, p, fine, dirt)
    if kind == 'band':
        cuts = []
        for start, end, _ in np.array(arms, float):
            axis = (end-start)/np.linalg.norm(end-start)
            cuts.append(np.sum((p-start)*axis, axis=1))
        t = np.where(x>0, cuts[0], cuts[1])
        edge = abs(t-133)-34
        roll = -.9*bell(edge, 2)+.8*bell(edge-3, 2.4)
        return .827+.023*fine+.045*roll+.029*dirt, roll+.24*fine, .73+.084*dirt
    if kind == 'plate':
        corners = np.maximum(abs(x)-111, .46*abs(x)+z-1438)
        bezel = np.maximum(corners, abs(z-1282)-117)
        edge = bell(bezel-6, 9)*np.clip((y-136)/65, 0, 1)
        rubbed = np.clip(.56+.5*noise(p, 17)+.5*dirt, 0, 1)*edge
        return .81+.065*dirt+.042*fine+.14*rubbed, .26*fine-.72*edge, .56-.22*rubbed+.09*dirt
    if kind == 'shell':
        rim = bell(y-102, 26)*bell(z-1710, 8)
        wear = np.maximum(0, noise(p, 12)+.45*dirt)
        return .814+.067*fine+.067*dirt+.072*wear, .25*fine+.45*rim, .53+.08*dirt-.13*wear
    if kind == 'glove':
        finger = np.where(y>515, (y-650+12.5)%25-12.5, (z-1383+12)%24-12)
        crease = fold(z+.57*x+.52*y-1565, 5)-1.5*bell(abs(finger)-10, 2)
        crease += .54*bell(finger, 4)
        return .82+.1*dirt+.08*fine+.1*crease, .44*fine+.84*crease, .66+.12*dirt
    if kind == 'boot':
        toe = np.clip((y-35)/40, 0, 1)
        vamp = (2*fold(y+.3*abs(x)-121, 6)+1.7*fold(y-.15*abs(x)-101, 7))*toe
        welt = seam(z-47, x+y)
        return .86+.09*dirt+.05*fine+.06*(vamp+welt), vamp+welt+.32*fine, .57+.12*dirt
    return webbing(kind, p, fine, dirt)


def webbing(kind, p, fine, dirt):
    x, y, z = p.T
    if kind in ('pouch', 'web'):
        side = abs((x+44)%88-44)-31
        relief = seam(side, z)+seam(z-1190, x)
        relief -= 1.9*bell(z-1180, 5)+1.15*bell(z-1105, 6)
        relief += 1.8*fold(z+side*.36-1138+4*dirt, 8)
        relief = np.where(z<1278, relief, seam((z-1300+16)%32-10, x))
        flap = np.maximum(abs(x+34)-49, abs(z-1337)-30)
        relief = np.where((z>1280) & (x<25) & (x>-90) & (y>190), seam(flap, x+z), relief)
        relief *= np.clip((y-144)/44, 0, 1)
        side = seam(abs(y)-61, z)+seam(abs(z-1171)-48, y)
        relief += side*np.clip((abs(x)-176)/26, 0, 1)
    elif kind == 'belt':
        side = np.maximum(abs(y-32)-46, abs(z-901)-49)
        back = np.maximum(abs(abs(x)-150)-40, abs(z-900)-46)
        relief = seam(np.where(y<-45, back, side), x+y+z)
        relief += .95*fold(z-.46*y-902+8*dirt, 8)*np.clip((abs(x)-140)/48, 0, 1)
    elif kind in ('pack', 'bag'):
        edge = np.maximum(abs(x)-112, abs(z-1260)-136)
        relief = seam(edge, x+z)+1.7*fold(z+.26*x-1308+14*dirt, 11)
        relief += 1.8*fold(z-.58*x-1195+6*dirt, 9)*np.clip(-y/280, 0, 1)
        relief += seam(abs(y+232)-36, z)*np.clip((abs(x)-86)/42, 0, 1)
    else:
        strap = seam(abs(abs(x)-94)-22, y+z)
        relief = seam(abs(x)-130, z)+seam(z-1124, x)
        relief += 1.7*fold(z-.6*x+8*dirt-1326, 12)
        relief += strap*np.clip((z-1360)/44, 0, 1)
    rib = np.cos(z*1.23+.1*y)
    return .807+.088*relief+.069*dirt+.055*fine+.036*rib, relief+.28*(fine+rib), .78+.09*dirt


def unwrap(objects):
    # Reserve more texels for the face and fingers. Restore the exact coordinates after unwrapping.
    bpy.ops.object.select_all(action='DESELECT')
    saved = []
    for obj in objects:
        obj.select_set(True)
        body, role, lod, kind = obj.name.split('.')[0].split('_')
        weight = {'skin': 2.55, 'glove': 1.65, 'web': 1.26, 'pouch': 1.35,
                  'shell': .76, 'boot': .8, 'pack': .8, 'knit': .88, 'belt': .88, 'plate': .76, 'bag': .78}.get(kind, 1.)
        if role == 'scout' and body == 'chest':
            weight = .73
        if weight != 1:
            points = np.empty(len(obj.data.vertices)*3, dtype=np.float32)
            obj.data.vertices.foreach_get('co', points)
            saved.append((obj.data, points))
            obj.data.vertices.foreach_set('co', points*weight)
    bpy.context.view_layer.objects.active = objects[0]
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=1.27, island_margin=.0011, area_weight=.35, correct_aspect=False)
    bpy.ops.object.mode_set(mode='OBJECT')
    for mesh, points in saved:
        mesh.vertices.foreach_set('co', points)
        mesh.update()


def raster(mesh, points, labels, label):
    mesh.calc_loop_triangles()
    uv = np.array([item.uv[:] for item in mesh.uv_layers.active.data])*size-.5
    xyz = np.array([v.co[:] for v in mesh.vertices])*1000
    for face in mesh.loop_triangles:
        corners = uv[list(face.loops)]
        a, b, c = corners
        dx, dy = b-a
        ex, ey = c-a
        det = dx*ey-ex*dy
        if abs(det) < 1e-7:
            continue
        left, bottom = np.ceil(corners.min(axis=0)).astype(int)
        right, top = np.floor(corners.max(axis=0)).astype(int)
        x = np.arange(left, right+1)
        y = np.arange(bottom, top+1)[:, None]
        u = ((x-a[0])*ey-(y-a[1])*ex)/det
        v = ((y-a[1])*dx-(x-a[0])*dy)/det
        j, i = np.where((u>=0) & (v>=0) & (u+v<=1))
        start, end, last = xyz[list(face.vertices)]
        points[j+bottom, i+left] = start+u[j, i, None]*(end-start)+v[j, i, None]*(last-start)
        labels[j+bottom, i+left] = label


def slope(points, labels, height, axis):
    total = count = 0
    for offset in (-1, 1):
        delta = np.linalg.norm(np.roll(points, offset, axis)-points, axis=2)
        valid = (np.roll(labels, offset, axis)==labels) & (delta<8)
        total += offset*(height-np.roll(height, offset, axis))*valid/np.maximum(delta, .5)
        count += valid.astype(int)
    return total/np.maximum(count, 1)


def pad(image, full):
    # Continue the edge colours into the gutter for bilinear filtering and the first mip.
    for _ in range(4):
        done = full.copy()
        for axis in (0, 1):
            for offset in (-1, 1):
                select = np.roll(full, offset, axis) & ~done
                image[select] = np.roll(image, offset, axis)[select]
                done |= select
        full = done


def save(name, pixels):
    path = Path(__file__).resolve().parents[1]/'assets'/'tex'/(name+'.webp')
    if not np.isfinite(pixels).all():
        raise ValueError(name)
    rgb = np.rint(255*np.clip(pixels, 0, 1)).astype('uint8')
    subprocess.run(['cwebp', '-quiet', '-q', '85', '-sharp_yuv', '-o', str(path), '--', '-'],
                   input=f'P6\n{size} {size}\n255\n'.encode()+rgb.tobytes(), check=True)


def bake(parts, arms):
    objects = []
    for obj in parts:
        body, role, lod, kind = obj.name.split('.')[0].split('_')
        if (lod == 'trim' and kind not in ('paint', 'lens')) or kind in ('pouch', 'plate', 'belt'):
            objects.append(obj)
    unwrap(objects)
    shape = (size, size)
    labels = np.zeros(shape, int)
    points = np.zeros((*shape, 3))
    tone = np.full(shape, .56)
    height = np.zeros(shape)
    rough = np.ones(shape)
    for label, obj in enumerate(objects, 1):
        raster(obj.data, points, labels, label)
        select = labels==label
        body, role, lod, kind = obj.name.split('.')[0].split('_')
        tone[select], height[select], rough[select] = finish(body, kind, points[select], arms)
    u = -slope(points, labels, height, 1)
    v = slope(points, labels, height, 0)
    strength = .5/np.sqrt(u*u+v*v+1)
    # Tangent XY leave the third channel free for roughness.
    packed = np.stack((.5+strength*u, .5+strength*v, rough), axis=2)
    pad(packed, labels>0)
    pad(tone, labels>0)
    save('guard-n', packed)
    save('guard', np.repeat((.87*tone)[:, :, None], 3, axis=2))
