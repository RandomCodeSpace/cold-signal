"""Build Cold Signal's WebP library from the original PNGs.

Run python tools/textures.py SOURCE [NAME ...] with Pillow and NumPy installed.
SOURCE holds NAME.png and sky-NAME.png. Inspection sheets go next to the PNGs.
Names limit the work to some surfaces or skies. The sheets then stay as they are.
"""
from pathlib import Path
import sys

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

ASSETS = Path(__file__).resolve().parents[1] / "assets"
# Colour quality, normal quality, RMS slope of the relief at 256 pixels, weights of
# the five detail bands from fine to broad, share of the baked light from above.
SURFACES = {
    "planks": (80, 55, .175, (.4, 1, 1, 1, .5), 0),
    "plaster": (80, 60, .056, (.4, 1, 1, .8, .4), 0),
    "masonry": (78, 52, .206, (.25, .7, 1, 1.4, 1), .15),
    "canyon": (77, 50, .21, (.25, .7, 1, 1.4, 1.2), .3),
    "sand": (74, 67, .18, (.32, .93, 1, .7, .19), .35),
    "steel": (80, 58, .086, (.45, 1, 1, .5, .2), 0),
    "rust": (74, 50, .211, (.3, .9, 1, .6, .2), .3),
    "treadplate": (79, 72, .172, (.2, .5, 1, .6, 0), 0),
    "asphalt": (80, 50, .162, (.3, .9, 1, .6, .3), 0),
    "fabric": (70, 72, .134, (.45, 1, .5, 0, 0), 0),
}
# These colour maps have no original. Only their relief is built here. The slopes
# are those of the former normal maps, which the game made with a pixel loop.
RELIEFS = {
    "snow": (74, .226, (.21, .55, .8, 1.2, 1.5), .15),
    "granite": (48, .305, (.2, .7, 1, 1.4, 1.6), .2),
    "concrete": (54, .16, (.3, .8, 1, 1.3, 1.2), 0),
    "bark": (46, .299, (.25, .9, 1, 1.1, 1.1), .2),
}
# 512 pixels of relief look the same on these tiles. This saves 4 MB of phone memory for each map.
SMALL = {"fabric", "steel", "planks", "treadplate", "bark", "snow", "concrete", "asphalt", "rust", "plaster",
         "masonry", "granite"}
SKIES = ("airbase", "harbour", "village", "canyon", "freight", "fortress")


def bitmap(a):
    return Image.fromarray(np.clip(a + .5, 0, 255).astype(np.uint8))


def pixels(im):
    return np.asarray(im.convert("RGB"), dtype=np.float32)


def luminance(a):
    return a @ np.array((.299, .587, .114), dtype=np.float32)


def blur(a, radius, mode="edge"):
    """Gaussian blur in floating point. The mode "wrap" keeps a tile seamless."""
    ry, rx = radius if isinstance(radius, tuple) else (radius, radius)
    for axis, r in ((0, ry), (1, rx)):
        if not r:
            continue
        n = a.shape[axis]
        pad = 0 if mode == "wrap" else int(4 * r) + 1
        widths = [(pad, pad) if i == axis else (0, 0) for i in range(a.ndim)]
        b = np.pad(a, widths, mode="edge") if pad else a
        size = b.shape[axis]
        gain = np.exp(-2 * (np.pi * r * np.fft.rfftfreq(size))**2)
        gain = gain.reshape([-1 if i == axis else 1 for i in range(a.ndim)])
        b = np.fft.irfft(np.fft.rfft(b, axis=axis) * gain, size, axis=axis)
        a = np.take(b, range(pad, pad + n), axis=axis).astype(np.float32)
    return a


def clean(a, cell=16):
    """Remove the fixed 16 pixel pattern that the image generator leaves."""
    h, w, c = a.shape
    ny, nx = -(-h // cell), -(-w // cell)
    pad = ((0, ny * cell - h), (0, nx * cell - w), (0, 0))
    detail = np.pad(a - blur(a, 4), pad, mode="symmetric")
    grid = detail.reshape(ny, cell, nx, cell, c).transpose(0, 2, 1, 3, 4)
    grid = np.clip(grid, -20, 20).reshape(ny, nx, -1)
    pattern = blur(grid, 5).reshape(ny, nx, cell, cell, c)
    return a - pattern.transpose(0, 2, 1, 3, 4).reshape(ny * cell, nx * cell, c)[:h, :w]


def path(cost, cyclic=False):
    """Follow the cheapest line from the first row to the last."""
    h, width = cost.shape
    cost = cost.copy()
    if cyclic:
        # Close the path at the same point on both sides of the earlier join.
        start = np.argmin(cost[:8].sum(0) + cost[-8:].sum(0))
        cost[0, np.arange(width) != start] = cost[-1, np.arange(width) != start] = 1e6
    steps = np.zeros_like(cost, dtype=np.int8)
    for i in range(1, h):
        prev = np.pad(cost[i - 1], 1, constant_values=np.inf)
        choices = np.stack((prev[:-2] + 1, prev[1:-1], prev[2:] + 1))
        steps[i] = choices.argmin(0) - 1
        cost[i] += choices.min(0)
    line = np.empty(h, dtype=int)
    line[-1] = cost[-1].argmin()
    for i in range(h - 1, 0, -1):
        line[i - 1] = line[i] + steps[i, line[i]]
    return line


def join(a, width, cyclic=False, panorama=False):
    """Quilt the last strip onto the first along a minimum-error cut."""
    left, right = a[:, -width:], a[:, :width]
    cost = blur(np.sqrt(np.mean((left - right)**2, axis=2)), 1.5)
    margin = width // 4 if panorama else 5
    cost[:, :margin] = cost[:, -margin:] = 1e6
    x = np.arange(width)
    mask = (x >= path(cost, cyclic)[:, None]).astype(np.float32)
    # Blend illumination over a wider band than grain and fine features.
    soft = 15 if panorama else width / 6
    fine = blur(mask, 4 if panorama else 1.8)[:, :, None]
    broad = (.5 - .5 * np.cos(np.pi * x / (width - 1))).astype(np.float32)[None, :, None]
    low = blur(right, soft / 2) - blur(left, soft / 2)
    strip = left + fine * (right - left) + (broad - fine) * low
    return np.concatenate((strip, a[:, width:-width]), axis=1)


def resize(a, size, wrap=True):
    """Lanczos in floating point. Supply real neighbours across the wrap."""
    h, w, c = a.shape
    if (w, h) == size:
        return a
    a = np.pad(a, ((8, 8) if wrap else (0, 0), (8, 8), (0, 0)), mode="wrap")
    top = 8 if wrap else 0
    box = (8, top, w + 8, h + top)
    return np.stack([np.asarray(Image.fromarray(a[:, :, i]).resize(size, Image.Resampling.LANCZOS, box))
                     for i in range(c)], axis=2)


def sharpen(a, amount, radius=1.):
    lum = luminance(a)
    return a + amount * (lum - blur(lum, radius, "wrap"))[:, :, None]


def match(a, width):
    """Match the samples at the left and right edge before compression.

    WebP codes the two outer blocks independently and does not blend colour
    across the edge. Taper the correction over the next few pixels.
    """
    a = a.copy()
    for x in range(width):
        delta = (a[:, x] - a[:, -1 - x]) * .5 * (1 - x / width)**2
        a[:, x] -= delta
        a[:, -1 - x] += delta
    return a


def surface(name, im):
    a = clean(pixels(im))
    # A join of 230 pixels leaves 1024: these surfaces need no resampling. For the
    # others, match complete rows of boards, mortar joints and diamond treads.
    dx, dy = {"planks": (230, 0), "masonry": (80, 34),
              "rust": (120, 106), "fabric": (138, 68), "treadplate": (50, 119)}.get(name, (230, 230))
    # Reduce broad colour patches that call attention to repeated tiles.
    radius, amount = {"plaster": (44, .72), "asphalt": (24, .74), "canyon": (52, .62), "sand": (44, .72),
                      "rust": (27, .92), "steel": (40, .6)}.get(name, (0, 0))
    if amount:
        low = blur(a, radius)
        a -= amount * (low - low.mean(axis=(0, 1)))
    a = join(a, dx)
    if name == "planks":
        # Omit the board with a conspicuous central knot.
        a = np.concatenate((a[2:179], a[355:-3]))
        # Even out the pale patches along each board. Keep the tone of the boards.
        low = blur(a, (0, 45), "wrap")
        low = blur(low - low.mean(axis=1, keepdims=True), (8, 0))
        a -= .75 * low
    else:
        a = join(a.transpose(1, 0, 2), dy, cyclic=True).transpose(1, 0, 2)
    # Keep the brightness that the lights in the game are tuned to.
    a *= {"planks": .976, "asphalt": .972, "treadplate": .985}.get(name, 1)
    size = a.shape[:2]
    a = resize(a, (1024, 1024))
    return a if size == (1024, 1024) else sharpen(a, .25)


def welds(a):
    """Follow the five seams along the narrow dark line below each bead."""
    lum = blur(luminance(a), (2, 9), "wrap")
    lum -= blur(lum, (22, 0), "wrap")
    y = np.arange(1024)[:, None]
    rows = lum.mean(axis=1)
    distance = np.full((1024, 1024), 512.)
    for band in np.array_split(np.arange(1024), 5):
        first = band[rows[band].argmin()] - 12
        near = lum[np.arange(first, first + 25) % 1024]
        edge = blur(path(4 * near.T, cyclic=True)[None].astype(np.float32), (0, 5), "wrap") + first
        d = (y - edge + 512) % 1024 - 512
        distance = np.where(np.abs(d) < np.abs(distance), d, distance)
    return distance


def height(a, weights, light):
    """Estimate relief from local contrast. Values broader than 56 pixels are paint."""
    lum = luminance(a)
    if light:
        # Light from above makes a slope bright, not a summit. Integrate that share
        # down the image, so that a ledge does not become a bright ridge.
        fy = np.fft.fftfreq(lum.shape[0])[:, None]
        fx = np.fft.rfftfreq(lum.shape[1])[None]
        turn = -1j * fy / np.maximum(np.hypot(fx, fy), 1e-6)
        lum = np.fft.irfft2(np.fft.rfft2(lum) * (1 - light + light * turn), lum.shape)
    scale = lum.shape[0] / 1024
    levels = [blur(lum, r * scale, "wrap") for r in (.6, 1.6, 4, 10, 24, 56)]
    out = 0
    for i, weight in enumerate(weights):
        band = levels[i] - levels[i + 1]
        spread = np.abs(band).mean() * 1.25
        if i == 0:
            # Drop the faint grain and keep the edges.
            band = np.sign(band) * np.maximum(np.abs(band) - .5 * spread, 0)
        # Limit paint and stains, but keep the depth of joints and gaps.
        out = out + weight * band / np.sqrt(1 + (band / (8 * spread))**2)
    return out


def slopes(h):
    # Rows increase downwards, opposite to texture V. OpenGL uses +Y.
    return np.stack(((np.roll(h, 1, 1) - np.roll(h, -1, 1)) * .5,
                     (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * .5), axis=2)


def unit(s):
    v = np.concatenate((s, np.ones_like(s[:, :, :1])), axis=2)
    return v / np.linalg.norm(v, axis=2, keepdims=True)


def normal(h, slope, edge=4):
    """Set the strength at the 256 pixel mip level, which shows at a few metres."""
    s, gain = slopes(h), 1
    s /= s.std()
    for _ in range(4):
        v = unit(s * gain * slope)
        while len(v) > 256:
            v = (v[::2, ::2] + v[1::2, ::2] + v[::2, 1::2] + v[1::2, 1::2]) / 4
        gain *= slope / np.sqrt(np.mean((v[:, :, :2] / v[:, :, 2:])**2))
    v = match(match(unit(s * gain * slope), edge).transpose(1, 0, 2), edge).transpose(1, 0, 2)
    return bitmap(127.5 + 127.5 * v)


def packed_snow(h):
    """Cross-wind hollows have long soft backs and short steep lips."""
    noise = np.random.default_rng(57).standard_normal(h.shape)
    def drift(depth, length):
        ridge = blur(noise, (depth, length), "wrap")
        return ridge / ridge.std()

    # The short waves soften where the longer ones meet the crust.
    bank = drift(6, 24) + .44 * drift(2.6, 12)
    lip = np.tanh(1.8 * bank)
    roll = blur(.72 * lip + .28 * bank, .78, "wrap")
    return h + roll * (1.9 * h.std())


def sandstone(shape):
    """Give the bedding a small dip and interrupt it where the cliff has broken."""
    noise = np.random.default_rng(105).standard_normal(shape)
    def layer(h, w):
        v = blur(noise, (h, w), "wrap")
        return v / v.std()

    y = np.arange(shape[0])[:, None]
    row = y + 4 * layer(67, 116) + 1.1 * layer(20, 38)
    # Interpolate across curved rows. The fine seams taper within each bed.
    j = np.arange(shape[1])
    i = np.floor(row).astype(int)
    k = row - i
    def drape(v):
        return (1 - k) * v[i % len(v), j] + k * v[(i + 1) % len(v), j]

    hard = drape(layer(2.8, 96))
    split = np.maximum(0, -.55 - hard)
    bank = drape(layer(16, 180))
    lamina = drape(layer(.93, 46))
    exposed = np.clip(.68 + .45 * layer(64, 113) - .18 * layer(12, 22), .08, 1)
    return .41 * bank + exposed * (.25 * hard + .19 * lamina - .8 * split)


def sand_ripples(h):
    """Loose sand forms broken ridges. Each has a longer slope upwind."""
    noise = np.random.default_rng(77).standard_normal(h.shape)
    # Bend the wind front and let adjacent crests meet. The phase wraps at each edge.
    y, x = np.indices(h.shape)
    bend = blur(noise, (52, 80), "wrap")
    arc = 2 * np.pi * (12 * y + 2 * x) / len(h) + bend * (1.7 / bend.std())
    drift = blur(noise, (63, 118), "wrap")
    depth = np.clip(.75 + drift * (.57 / drift.std()), 0, 1)
    wave = np.sin(arc) - .32 * np.sin(2 * arc) + .11 * np.sin(3 * arc)
    return h + wave * depth * (4.65 * h.std())


def relief(name, a, weights, light):
    h = height(a, weights, light)
    if name == "snow":
        h = packed_snow(h)
    if name == "sand":
        h = sand_ripples(h)
    if name == "steel":
        # A scratch is bright, but it is a groove.
        h = np.where(h > 0, -.35 * h, h)
    if name == "treadplate":
        # Give each lozenge a level top and a bevel, without the wear on it.
        lum = blur(luminance(a), 2.2, "wrap")
        rise = bitmap(255 * np.pad(np.clip((lum - blur(lum, 14, "wrap") - 10) / 24, 0, 1), 8, mode="wrap"))
        rise = np.asarray(rise.filter(ImageFilter.MaxFilter(9)).filter(ImageFilter.MinFilter(9)), dtype=np.float32)
        h = .12 * h + 14 * blur(rise[8:-8, 8:-8] / 255, 2, "wrap")
    return h


def siding():
    """Paint over pressed steel. Dents change the reflection more than the colour."""
    n = 512
    rng = np.random.default_rng(1211)
    y, x = np.mgrid[:n, :n*2].astype(np.float32)
    noise = rng.standard_normal(x.shape).astype(np.float32)

    def field(size):
        a = blur(noise, size, "wrap")
        return a / a.std()

    broad, fine = field(21), field(1.7)
    dent = field(13)
    h = .15 * broad - 1.75 * np.maximum(dent - 1.18, 0)**1.5
    # Most of the water comes from the upper weld. Only a few runs reach the foot.
    edge = abs((y + n / 2) % n - n / 2)
    scuff = field((1.1, 8))
    wear = ((1.5 + .33 * broad) * np.exp(-edge / 36) + .86 * np.maximum(-dent - 1.32, 0)
            + .54 * fine + .28 * noise + .4 * scuff)
    chips = np.clip((wear - 2.28) * 3, 0, 1)
    rust = blur(chips, 1.4, "wrap")
    run = np.zeros_like(chips)
    for j in range(n):
        run[j] = np.maximum(rust[j], run[j-1] * .956)
    run = blur(run, (2, .76), "wrap")
    dust = np.exp(-(n - y) / 53)
    base = 158 + 3 * broad + 1.7 * noise + 1.6 * fine - 37 * dust
    colour = np.repeat(base[:, :, None], 3, axis=2)
    oxides = np.clip(.93 * run + .55 * rust + .31 * chips, 0, 1)
    colour += (np.array([132, 69, 43]) - colour) * oxides[:, :, None]
    bare = np.clip(scuff - 1.6, 0, 1) * chips
    colour += (np.array([205, 198, 181]) - colour) * bare[:, :, None]
    h -= .42 * blur(chips, .61, "wrap")
    v = unit(slopes(h + .012 * noise))
    return bitmap(colour), bitmap(127.5 + 127.5 * v)


def sky(name, im):
    a = clean(pixels(im))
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
    a = sharpen(resize(a, (2048, 768), wrap=False), .3)
    return bitmap(match(a, 8))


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


def main(source, only=()):
    tex, skies = ASSETS / "tex", ASSETS / "sky"
    tex.mkdir(exist_ok=True)
    skies.mkdir(exist_ok=True)
    chosen = lambda names: [name for name in names if not only or name in only]
    for name in chosen(SURFACES):
        quality, fine, slope, weights, light = SURFACES[name]
        a = surface(name, Image.open(source / (name + ".png")))
        extra = 0
        if name == "canyon":
            extra = sandstone(a.shape[:2])
            a *= np.clip(1 + .112 * extra[:, :, None], .72, 1.24)
            extra *= .27
        if name == "rust":
            seam = welds(a)
            # Suppress the directional light across each weld in the albedo.
            rows = np.clip(np.round(seam) + 40, 0, 80).astype(int)
            lum = luminance(a)
            profile = np.bincount(rows.ravel(), lum.ravel(), 81) / np.bincount(rows.ravel(), minlength=81)
            offset = profile - profile[[0, 80]].mean()
            offset[[0, 80]] = 0
            a = a - .8 * offset[rows][:, :, None]
            # Keep the bead raised independently of its paint and oxidation.
            extra = np.exp(-.5 * ((seam + 10) / 5)**2)
        bitmap(a).save(tex / (name + ".webp"), quality=quality, method=6)
        if name in SMALL:
            a = resize(a, (512, 512))
            if np.ndim(extra):
                extra = resize(extra[:, :, None], (512, 512))[:, :, 0]
        h = relief(name, a, weights, light)
        h = h + extra * 6 * h.std()
        normal(h, slope).save(tex / (name + "-n.webp"), quality=fine, method=6)
    for name in chosen(RELIEFS):
        quality, slope, weights, light = RELIEFS[name]
        a = pixels(Image.open(ASSETS / (name + ".webp")))
        if name in SMALL:
            a = resize(a, (512, 512))
        # Concrete has a joint on the edge of the tile. Do not flatten it.
        im = normal(relief(name, a, weights, light), slope, 0 if name == "concrete" else 4)
        im.save(tex / (name + "-n.webp"), quality=quality, method=6)
    if not only or "siding" in only:
        coat, dents = siding()
        coat.save(ASSETS / "siding.webp", quality=89, method=6)
        dents.save(tex / "siding-n.webp", quality=84, method=6)
    for name in chosen(SKIES):
        im = sky(name, Image.open(source / ("sky-" + name + ".png")))
        im.save(skies / (name + ".webp"), quality=86 if name == "freight" else 90, method=6)
    if not only:
        sheet(tex, [key + suffix for key in SURFACES for suffix in ("", "-n")] + [key + "-n" for key in (*RELIEFS, "siding")],
              (256, 256), (3, 3), 4, source / "textures.png")
        sheet(skies, SKIES, (1024, 384), (2, 1), 1, source / "skies.png")


if __name__ == "__main__":
    main(Path(sys.argv[1]), sys.argv[2:])
