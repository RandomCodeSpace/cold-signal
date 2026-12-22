"""Build Cold Signal's WebP library from the original PNGs.

Run python tools/textures.py SOURCE with Pillow and NumPy installed.
SOURCE holds NAME.png and sky-NAME.png. Inspection sheets go next to the PNGs.
"""
from pathlib import Path
import sys

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

ASSETS = Path(__file__).resolve().parents[1] / "assets"
# Colour quality, relief scale, strength of medium-scale detail.
SURFACES = {
    "planks": (68, 1.2, .65),
    "plaster": (68, .72, .22),
    "masonry": (71, 1.55, .85),
    "canyon": (68, 1.4, .74),
    "sand": (66, 1., .44),
    "steel": (74, .75, .22),
    "rust": (70, 1.2, .34),
    "treadplate": (75, 1.6, .75),
    "asphalt": (66, 1., .44),
    "fabric": (68, .7, .1),
}
SKIES = ("airbase", "harbour", "village", "canyon", "freight", "fortress")


def bitmap(a):
    return Image.fromarray(np.clip(a + .5, 0, 255).astype(np.uint8))


def blur(a, radius):
    return np.asarray(bitmap(a).filter(ImageFilter.GaussianBlur(radius)), dtype=np.float32)


def join(a, width, cyclic=False, panorama=False):
    """Quilt the last strip onto the first along a minimum-error cut."""
    left, right = a[:, -width:], a[:, :width]
    cost = np.mean((left - right)**2, axis=2)
    cost = blur(np.sqrt(cost), 1.5)
    h = len(a)
    x = np.arange(width)
    margin = width // 4 if panorama else 5
    cost[:, :margin] = cost[:, -margin:] = 1e6
    if cyclic:
        # Close the path at the same point on both sides of the earlier join.
        start = np.argmin(cost[:8].sum(0) + cost[-8:].sum(0))
        cost[0, x != start] = cost[-1, x != start] = 1e6
    steps = np.zeros_like(cost, dtype=np.int8)
    for i in range(1, h):
        prev = np.pad(cost[i - 1], 1, constant_values=np.inf)
        choices = np.stack((prev[:-2] + 1, prev[1:-1], prev[2:] + 1))
        steps[i] = choices.argmin(0) - 1
        cost[i] += choices.min(0)
    path = np.empty(h, dtype=int)
    path[-1] = cost[-1].argmin()
    for i in range(h - 1, 0, -1):
        path[i - 1] = path[i] + steps[i, path[i]]
    mask = (x >= path[:, None]).astype(np.float32) * 255
    # Blend illumination over a wider band than grain and fine features.
    soft = 15 if panorama else width / 6
    fine = blur(mask, 4 if panorama else 1.8)[:, :, None] / 255
    broad = (.5 - .5 * np.cos(np.pi * x / (width - 1))).astype(np.float32)[None, :, None]
    low = blur(right, soft / 2) - blur(left, soft / 2)
    strip = left + fine * (right - left) + (broad - fine) * low
    return np.concatenate((strip, a[:, width:-width]), axis=1)


def resize_tile(a):
    # Supply the Lanczos kernel with real neighbours across the wrap.
    h, w = a.shape[:2]
    a = np.pad(a, ((8, 8), (8, 8), (0, 0)), mode="wrap")
    return bitmap(a).resize((1024, 1024), Image.Resampling.LANCZOS, (8, 8, w + 8, h + 8))


def normal(im, scale, medium, welds=None):
    # Estimate relief from local contrast only. Remove paint and stain values
    # at scales above 12 pixels, then attenuate medium detail on flat surfaces.
    lum = np.asarray(im.convert("L").resize((512, 512), Image.Resampling.BOX), dtype=np.float32)
    padded = np.pad(lum, 40, mode="wrap")
    fine = blur(padded, .78)[40:-40, 40:-40]
    mid = blur(padded, 2)[40:-40, 40:-40]
    base = blur(padded, 12)[40:-40, 40:-40]
    detail = fine - mid + medium * (mid - base)
    height = scale * np.tanh(detail / max(11, 1.8 * detail.std()))
    if welds is not None:
        # Keep the bead raised independently of its paint and oxidation.
        height += 2.2 * welds.reshape(512, 2).mean(1)[:, None]
    # Rows increase downwards, opposite to texture V. OpenGL uses +Y.
    dx = (np.roll(height, 1, 1) - np.roll(height, -1, 1)) * .5
    dy = (np.roll(height, -1, 0) - np.roll(height, 1, 0)) * .5
    v = np.stack((dx, dy, np.ones_like(dx)), axis=2)
    return bitmap(127.5 + 127.5 * v / np.linalg.norm(v, axis=2, keepdims=True))


def surface(name, im):
    a = np.asarray(im, dtype=np.float32)
    # Match complete rows of boards, mortar joints and diamond treads.
    dx, dy = {"planks": (120, 0), "masonry": (80, 34),
              "rust": (120, 106), "fabric": (138, 68), "treadplate": (50, 119)}.get(name, (160, 160))
    if name in ("plaster", "asphalt", "canyon", "rust", "sand"):
        # Reduce broad colour patches that call attention to repeated tiles.
        low = blur(a, 27 if name == "rust" else 52)
        a -= (.92 if name == "rust" else .55) * (low - low.mean(axis=(0, 1)))
    if name == "canyon":
        a = a[286:]  # Exclude the most prominent fissure.
    a = join(a, dx)
    if name == "planks":
        # Omit the board with a conspicuous central knot.
        a = np.concatenate((a[2:179], a[355:-3]))
    else:
        a = join(a.transpose(1, 0, 2), dy, cyclic=True).transpose(1, 0, 2)
    return resize_tile(a)


def weld_profile(im):
    # Locate the five seams from the narrow dark line below each bead.
    a = np.asarray(im, dtype=np.float32)
    profile = a.mean(axis=(1, 2))
    y = np.arange(len(profile))
    relief = np.zeros(len(y))
    for rows in np.array_split(y, 5):
        edge = rows[profile[rows].argmin()]
        relief += np.exp(-.5 * ((y - edge + 10) / 5)**2)
    # Suppress the directional light across each weld in the albedo.
    offset = profile - np.asarray(blur(profile[:, None], 15)).ravel()
    return bitmap(a - .8 * offset[:, None, None]), relief


def sky(name, im):
    a = np.asarray(im, dtype=np.float32)
    if name == "canyon":
        a = a[104:]  # Place the mesas above eye level.
    if name == "village":
        # Match the hill silhouettes before blending the dawn sky.
        horizon = (a[200:330, :, 0] < 175).argmax(0) + 200
        w = im.width // 10
        for x in range(w):
            delta = horizon[x - w] - horizon[x]
            shift = round(delta * (.5 + .5 * np.cos(np.pi * x / (w - 1))))
            for col, amount in ((x, shift), (x - w, shift - delta)):
                a[:, col] = a[np.clip(np.arange(im.height) - amount, 0, im.height - 1), col]
    a = join(a, im.width // 10, panorama=True)
    im = bitmap(a).resize((2048, 768), Image.Resampling.LANCZOS)
    # WebP codes the two outer blocks independently. Match the edge samples
    # before compression and taper the correction over the next few pixels.
    a = np.asarray(im, dtype=np.float32)
    for x in range(8):
        delta = (a[:, x] - a[:, -1 - x]) * .5 * (1 - x / 8)**2
        a[:, x] -= delta
        a[:, -1 - x] += delta
    return bitmap(a)


def sheet(folder, names, size, repeat, cols, path):
    w, h = size
    nx, ny = repeat
    cw, ch = w * nx + 16, h * ny + 36
    out = Image.new("RGB", (cw * cols, ch * ((len(names) + cols - 1) // cols)), "#13191f")
    draw = ImageDraw.Draw(out)
    for i, name in enumerate(names):
        x, y = i % cols * cw + 8, i // cols * ch + 26
        draw.text((x, y - 21), name, fill="white", font_size=16)
        im = Image.open(folder / (name + ".webp")).resize(size, Image.Resampling.LANCZOS)
        for u in range(nx):
            for v in range(ny):
                out.paste(im, (x + u * w, y + v * h))
    out.save(path)


def main(source):
    tex, skies = ASSETS / "tex", ASSETS / "sky"
    tex.mkdir(exist_ok=True)
    skies.mkdir(exist_ok=True)
    for name, (quality, scale, medium) in SURFACES.items():
        im = surface(name, Image.open(source / (name + ".png")).convert("RGB"))
        im, welds = weld_profile(im) if name == "rust" else (im, None)
        im.save(tex / (name + ".webp"), quality=quality, method=6)
        normal(im, scale, medium, welds).save(tex / (name + "-n.webp"), quality=78, method=6)
    for name in SKIES:
        im = sky(name, Image.open(source / ("sky-" + name + ".png")).convert("RGB"))
        im.save(skies / (name + ".webp"), quality=85 if name == "village" else 83, method=6)
    sheet(tex, [key + suffix for key in SURFACES for suffix in ("", "-n")],
          (256, 256), (3, 3), 4, source / "textures.png")
    sheet(skies, SKIES, (1024, 384), (2, 1), 1, source / "skies.png")


if __name__ == "__main__":
    main(Path(sys.argv[1]))
