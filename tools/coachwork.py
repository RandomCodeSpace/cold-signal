"""Baked finish for the vehicle skins. Keep the first UV set for weathering in the game."""
from pathlib import Path
import subprocess

import numpy as np


def panelwork(x, y, depth):
    # The door lies across the atlas. The panel is folded under the seal.
    a,b = y-171,x-304
    edge = np.maximum(np.abs(a)-41,np.abs(b)-88)
    recess = np.hypot(np.maximum(0,np.abs(a)-29),np.maximum(0,np.abs(b+45)-15))-6
    bolt = np.minimum(np.hypot(np.abs(a)-38,(b+5)%10-5),np.hypot(np.abs(b)-85,(a+5)%10-5))
    pin = np.exp(-(bolt/.9)**2)*np.clip(-edge-1,0,1)
    fold = np.exp(-(edge/.95)**2)
    lip = np.exp(-((recess+1.8)/1.6)**2)
    depth += 1.38*pin-.68*fold+np.tanh(recess/1.4)
    shade = 1-.49*fold-.32*np.exp(-((recess-.7)/1.55)**2)
    shade += lip*.17+pin*.93-np.exp(-((bolt-1.3)/.49)**2)*np.clip(-edge-1,0,1)*.34

    # Riveted lap joints around the body and tail, with a border for the smaller mip levels.
    u,v = (x-459+44)%88-44,(y-181+60)%120-60
    dist = np.minimum(np.abs(u),np.abs(v))
    bolt = np.minimum(np.hypot(u-3,(v+4)%8-4),np.hypot(v-3,(u+4)%8-4))
    joint = np.exp(-(dist/.62)**2)
    lap = np.exp(-((u+1.1)/1.3)**2)+np.exp(-((v+1.1)/1.3)**2)
    pin = np.exp(-(bolt/.83)**2)
    body = (x>=408)&(y>=113)
    depth += body*(1.05*pin-.34*joint+.62*lap)
    shade += body*(.23*lap-.41*joint+.83*pin-.28*np.exp(-((bolt-1.2)/.58)**2))
    return shade


def relief():
    y,x = np.mgrid[:256,:512]+.5
    depth = np.zeros_like(x)

    # Two offset rows of tread blocks. The grooves run out through the shoulders.
    w = (y-37)/27
    phase = x*27/512+.35*np.abs(w)+.33*(w>0)
    across = (phase+.5)%1-.5
    gap = np.abs(across)*19-1.6
    run = np.abs(np.abs(y-37)-13+2.2*across)-1.2
    ridge = np.minimum(np.minimum(gap,run),np.abs(y-37)-1.4)
    block = np.clip(.5+ridge*.55,0,1)
    edge = np.clip((41-np.abs(y-39))/10,0,1)
    depth += 2.7*block*edge
    for line in (76,84,101):
        depth += .42*np.exp(-((y-line)/1.1)**2)
    # Fold the door skin at the existing seams and roll the pressing above the wheel.
    a,b = (x-8)/64+2.49, (y-116)/64+.5
    def press(x0,x1,z0,z1,r):
        dx = np.maximum(x0-a,a-x1)+r
        dz = np.maximum(z0-b,b-z1)+r
        distance = np.hypot(np.maximum(dx,0),np.maximum(dz,0))-r
        return .5-.5*np.tanh(62*distance)

    lip = np.hypot(a-4.375,b-.546)
    panel = press(2.832,4.929,2.068,2.431,.074)
    sill = press(2.735,5.212,.754,1.822,.125)
    depth -= .36*panel + .74*sill*np.clip((lip-.732)*24,0,1)
    depth += .49*sill*np.exp(-((lip-.742)/.042)**2)
    shade = panelwork(x,y,depth)
    dv, du = np.gradient(depth)
    n = np.stack((-du,dv,np.ones_like(du)),axis=-1)
    n = .5+.5*n/np.linalg.norm(n,axis=-1,keepdims=True)
    # The shader recovers the vertical normal and uses blue for dirt in the grooves.
    n[:,:,2] = np.clip(shade*.6,0,1)
    path = Path(__file__).resolve().parents[1]/'assets'/'tex'/'field-n.webp'
    rgb = np.rint(255*n).astype('uint8')
    subprocess.run(['cwebp','-quiet','-lossless','-o',str(path),'--','-'],
                   input=b'P6\n512 256\n255\n'+rgb.tobytes(),check=True)


def unwrap(mesh, paint):
    # The bake uses named finishes. Collapse the slots to one draw per vehicle.
    parts = [mesh.materials[f.material_index].name for f in mesh.polygons]
    mesh.materials.clear()
    mesh.materials.append(paint)
    return mesh.uv_layers.new(name="Finish",do_init=False), zip(mesh.polygons,parts)


# Negative tiles select the glass tint and wrap to a flat patch of the atlas.
plain, window, canopy = (.5,.96), (-1.5,.96), (-2.5,.96)


def trim(mesh, tread, paint):
    uv, panels = unwrap(mesh,paint)
    for face,part in panels:
        points = [tread.get(tuple(mesh.vertices[i].co)) for i in face.vertices]
        if part=="Canopy":
            glass = 2.47<face.center.z<3.38 and abs(face.normal.z)<.32
            for k in face.loop_indices:
                uv.data[k].uv = window if glass else plain
        elif all(points) and len(points)<=4:
            u0 = points[0][0]
            for k,(u,v) in zip(face.loop_indices,points):
                uv.data[k].uv = (u+round(u0-u),v/256)
        elif (2.55<face.center.x<5.34 and 1.46<abs(face.center.y)<1.517 and
              .6<face.center.z<2.49 and abs(face.normal.y)>.85):
            for k in face.loop_indices:
                x,y,z = mesh.vertices[mesh.loops[k].vertex_index].co
                uv.data[k].uv = ((8+64*(x-2.49))/512,(116+64*(z-.5))/256)
        else:
            for k in face.loop_indices:
                uv.data[k].uv = plain


def hull(mesh, doors, paint):
    uv, panels = unwrap(mesh,paint)
    for face,part in panels:
        if part=="Door":
            centre = .001*min(doors,key=lambda t: abs(face.center.y*1000-t))
        for k in face.loop_indices:
            x,y,z = mesh.vertices[mesh.loops[k].vertex_index].co
            if part=="Canopy":
                uv.data[k].uv = canopy
            elif part=="Door":
                uv.data[k].uv = ((304+124*(z-.12))/512,(171+124*(y-centre))/256)
            elif part=="Fuselage":
                # Send metre coordinates to the repeating section of the atlas.
                uv.data[k].uv = (10.5+y/1.33,z/1.68+.64)
            else:
                uv.data[k].uv = plain


def finish(truck, tread, kite, doors):
    paint = truck.data.materials[0].copy()
    paint.name = "Vehicle paint"
    trim(truck.data,tread,paint)
    hull(kite.data,doors,paint)
    relief()
