"""Baked finish for the vehicle skins. Keep the first UV set for weathering in the game."""
from pathlib import Path
import subprocess

import numpy as np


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
    dv, du = np.gradient(depth)
    n = np.stack((-du,dv,np.ones_like(du)),axis=-1)
    n = .5+.5*n/np.linalg.norm(n,axis=-1,keepdims=True)
    # Blue is up in the exported normal map.
    path = Path(__file__).resolve().parents[1]/'assets'/'tex'/'field-n.webp'
    rgb = np.rint(255*n).astype('uint8')
    subprocess.run(['cwebp','-quiet','-q','92','-sharp_yuv','-o',str(path),'--','-'],
                   input=b'P6\n512 256\n255\n'+rgb.tobytes(),check=True)


def trim(obj, tread):
    mesh = obj.data
    mesh.uv_layers.new(name="Weather",do_init=False)
    uv = mesh.uv_layers.new(name="Finish",do_init=False)
    for face in mesh.polygons:
        points = [tread.get(tuple(mesh.vertices[i].co)) for i in face.vertices]
        if all(points) and len(points)<=4:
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
                uv.data[k].uv = (.5,.96)

    mat = obj.data.materials[0].copy()
    obj.data.materials[0] = mat
    mat.name = "Vehicle paint"
    relief()
