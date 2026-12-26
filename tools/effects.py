"""Run blender -b --factory-startup -t 2 -P tools/effects.py on a Mac with cwebp."""
import math
from pathlib import Path
import random
import subprocess
import tempfile

import numpy as np

root = Path(__file__).resolve().parents[1]


def plume(fire):
    # Follow parcels of gas in a rising vortex ring.
    rng = random.Random(19 if fire else 7)
    parcels = []
    for i in range(32):
        angle = i * 2.4
        r = rng.uniform(.02, .32)
        y = rng.uniform(-.34, .34)
        parcels.append([r, y, angle, rng.uniform(.13, .29), r * .84, y * .63])
    for frame in range(16 if fire else 12):
        for r, y, angle, width, _, _ in parcels:
            yield r * math.cos(angle), y, r * math.sin(angle), width
        for p in parcels:
            r, y, angle, width, u, v = p
            swirl = .049 / (.035 + (r - .32)**2 + y*y)
            p[0] += (u + y * swirl) * .074
            p[1] += (v + (.32 - r) * swirl + .05) * .074
            p[2] += .018 * math.sin(angle + y)
            p[3] += .004
            p[4] *= .91
            p[5] *= .93

    if not fire:
        # Narrow tips break free as the middle parcels mix with air.
        for seed in range(4):
            rng = random.Random(271 + seed)
            for ray in range(8):
                dx, dz = rng.uniform(-.51, .51), rng.uniform(-.32, .32)
                height = rng.uniform(.68, 1.62)
                phase = ray*2.4 + seed*1.7
                for i in range(4):
                    t = height * (.07 + i * .27)
                    width = .054 + .076*math.sin(i*.97)
                    x, y, z = dx*t, t-.81, dz*t
                    if i in (1, 2):
                        angle = phase + i*.93
                        x += .055*height*math.cos(angle)
                        y += .03*height*math.sin(phase*1.3 + i)
                        z += .04*height*math.sin(angle)
                        width += .008*(3-2*i)*math.sin(phase)
                    if i == 3:
                        x *= 1.37
                        width *= .85
                    yield x, y, z, width


with tempfile.TemporaryDirectory() as folder:
    render = Path(folder) / 'render'
    subprocess.run(['clang', '-fobjc-arc', '-framework', 'Metal', '-framework', 'Foundation',
                    root / 'tools/volume.m', '-o', render], check=True)
    noise = np.random.default_rng(39).integers(0, 256, (64, 64, 64, 4), dtype=np.uint8)
    for fire, name in enumerate(['smoke', 'fire']):
        data = np.array(list(plume(fire)), dtype='f').tobytes() + noise.tobytes()
        pixels = subprocess.check_output([render, str(fire)], input=data, cwd=root)
        subprocess.run(['cwebp', '-quiet', '-exact', '-q', '89', '-alpha_q', '92',
                        '-o', root / ('assets/tex/' + name + '.webp'), '--', '-'],
                       input=b'P7\nWIDTH 1024\nHEIGHT 1024\nDEPTH 4\nMAXVAL 255\nTUPLTYPE RGB_ALPHA\nENDHDR\n' + pixels,
                       check=True)
