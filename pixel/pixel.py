"""Headless pixel art for the 2D table: python pixel/pixel.py build | sheet | convert"""
import colorsys, math, random, sys
from pathlib import Path
from PIL import Image, ImageChops, ImageDraw

HERE = Path(__file__).parent
OUT = HERE / "out"
CELL = 32  # pixels per map square

def rgb(h):
    return tuple(bytes.fromhex(h)) + (255,)

INK = rgb("17111a")
WOOD = [rgb(h) for h in ("2e1c19", "4a2c20", "6b4128", "8a5a34", "ab7a45", "cf9f62")]
STONE = [rgb(h) for h in ("24222c", "393844", "52525d", "6e6f76", "8e908f", "b3b4ab")]
LEAF = [rgb(h) for h in ("142420", "1f3d2a", "2f5c32", "477b37", "6a9c40", "9cbd55")]
IRON = [rgb(h) for h in ("1d1f29", "3a4050", "636d7d", "9aa5ad")]
CLEAR = (0, 0, 0, 0)

def new(w, h, fill=CLEAR):
    return Image.new("RGBA", (w, h), fill)

def clamp(i, ramp):
    return ramp[max(0, min(len(ramp) - 1, i))]

def outline(img):
    """One dark pixel around everything that is not transparent."""
    src, out = img.copy().load(), img.load()
    w, h = img.size
    for y in range(h):
        for x in range(w):
            if not src[x, y][3] and any(0 <= x + dx < w and 0 <= y + dy < h and src[x + dx, y + dy][3]
                                        for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1))):
                out[x, y] = INK

def wood_floor():
    r, img = random.Random(3), new(64, 64)
    p = img.load()
    for row in range(8):
        base = r.choice((2, 2, 3))
        joint = r.randrange(64)
        for x in range(64):
            for y in range(8):
                shade = base + (1 if y == 0 else 0)
                if y == 7 or x == joint:
                    shade = 0
                p[x, row * 8 + y] = WOOD[shade]
        for _ in range(7):  # grain
            gx, gy, n = r.randrange(64), r.randrange(2, 6), r.randrange(3, 10)
            for i in range(n):
                if (gx + i) % 64 != joint:
                    p[(gx + i) % 64, row * 8 + gy] = WOOD[base - 1]
        for dx in (-3, 3):  # nails
            p[(joint + dx) % 64, row * 8 + 3] = WOOD[0]
    return img

def stone_wall():
    r, img = random.Random(7), new(64, 64, STONE[0])
    p = img.load()
    for row in range(4):
        x = r.randrange(64)
        end = x + 64
        while x < end:
            w = min(r.randrange(14, 25), end - x)
            if end - x - w < 10:
                w = end - x
            base = r.choice((2, 2, 3))
            for i in range(w - 1):
                for j in range(15):
                    shade = base
                    if j == 0 or i == 0:
                        shade += 2 if j == 0 else 1
                    elif j >= 13 or i >= w - 3:
                        shade -= 1
                    elif r.random() < 0.07:
                        shade += r.choice((-1, 1))
                    if (i in (0, w - 2)) and (j in (0, 14)):
                        shade = 0  # rounded corners
                    p[(x + i) % 64, row * 16 + j] = clamp(shade, STONE)
            x += w
    return img

def door():
    """One leaf seen from above, cropped tight: the table stretches it along the doorway."""
    img = new(32, 10, INK)
    d = ImageDraw.Draw(img)
    d.rectangle((1, 1, 30, 8), fill=WOOD[4])
    d.line((1, 1, 30, 1), fill=WOOD[5])
    d.line((1, 7, 30, 7), fill=WOOD[3])
    d.line((1, 8, 30, 8), fill=WOOD[2])
    d.line((1, 4, 30, 4), fill=WOOD[2])  # the seam between two boards
    for x in (3, 25):  # iron straps with rivets
        d.rectangle((x, 0, x + 3, 9), fill=IRON[1], outline=INK)
        d.point([(x + 1, 2), (x + 1, 7)], fill=IRON[3])
    d.rectangle((19, 3, 22, 6), fill=INK)  # ring handle
    d.rectangle((20, 4, 21, 5), fill=rgb("e0b34a"))
    return img

def barrel():
    r, img = random.Random(5), new(CELL, CELL)
    p = img.load()
    for y in range(CELL):
        for x in range(CELL):
            dx, dy = x - 15.5, y - 15.5
            dist = math.hypot(dx, dy)
            light = -(dx + dy) / (dist or 1)  # +1.4 toward the top left
            turn = math.atan2(dy, dx) / math.tau * 12
            if dist > 14.5:
                continue
            if dist > 11:  # the bulging staves
                p[x, y] = WOOD[0] if turn % 1 < 0.14 else clamp(2 + round(light) + (int(turn // 1) % 2), WOOD)
            elif dist > 9.5:  # iron hoop
                p[x, y] = clamp(1 + round(light * 0.8), IRON)
            else:  # sunk lid: in shadow under the top left of the hoop
                col = (x - 6) % 5
                shade = 0 if col == 4 else 4 - (col == 3) + (col == 0) - (r.random() < 0.06)
                if dist > 7.5 and light > 0.3:
                    shade -= 2
                p[x, y] = clamp(shade, WOOD)
    d = ImageDraw.Draw(img)
    d.ellipse((17, 17, 21, 21), fill=WOOD[1], outline=INK)  # bung
    outline(img)
    return img

def tree():
    r, img = random.Random(11), new(64, 64)
    p = img.load()
    clumps = [(32, 32, 17)]
    for i in range(9):
        a = i / 9 * math.tau + r.uniform(-0.2, 0.2)
        clumps.append((32 + math.cos(a) * 17, 32 + math.sin(a) * 17, r.uniform(9, 12)))
    clumps += [(26 + r.uniform(-3, 3), 25, 11), (40, 36, 10), (27, 41, 9)]
    for cx, cy, rad in clumps:  # later clumps sit on top
        for y in range(64):
            for x in range(64):
                dx, dy = x - cx, y - cy
                edge = rad + math.sin(math.atan2(dy, dx) * 7 + cx) * 1.2
                if math.hypot(dx, dy) > edge:
                    continue
                v = 2.2 - (dx + dy) / rad * 1.5 - max(0, (x + y - 64) / 40)
                v += ((x + y) % 2) * 0.45 - 0.2 + (r.random() - 0.5) * 0.9  # dither and leaf speckle
                if math.hypot(dx, dy) > edge - 1.2 and dx + dy > 0:
                    v = 0
                p[x, y] = clamp(round(v), LEAF)
    outline(img)
    return img

SPRITES = {"wood_floor": wood_floor, "stone_wall": stone_wall, "door": door, "barrel": barrel, "tree": tree}

def build():
    OUT.mkdir(exist_ok=True)
    made = {}
    for name, fn in SPRITES.items():
        img = fn()
        assert img.width % CELL == 0 and (name == "door" or img.height % CELL == 0), name
        assert {a for _, a in img.getchannel("A").getcolors()} <= {0, 255}, f"{name}: soft edges"
        img.save(OUT / f"{name}.png")
        made[name] = img
    export(made)
    return made

def export(art):
    """The same pictures under the paths and sizes the table loads (?art=pixel). A texture covers 4 x 4 squares."""
    def tiled(img):
        page = new(4 * CELL, 4 * CELL)
        for y in range(0, page.height, img.height):
            for x in range(0, page.width, img.width):
                page.paste(img, (x, y))
        return page
    files = {"texture/floor/wood": tiled(art["wood_floor"]),
             # shifted half a course, so a wall on a grid line shows stone and not the mortar between rows
             "texture/wall/stone": ImageChops.offset(tiled(art["stone_wall"]), 8, 8),
             "texture/door/wood": art["door"], "prop/barrel": art["barrel"], "prop/tree": art["tree"]}
    for path, img in files.items():
        (OUT / path).parent.mkdir(parents=True, exist_ok=True)
        img.save(OUT / f"{path}.png")

def ramp_of(path):
    """Six steps, dark to light, in the painted picture's own colour but richer, like the hand-picked ramps."""
    rr, g, b = Image.open(path).convert("RGB").resize((1, 1), Image.BOX).getpixel((0, 0))
    h, l, s = colorsys.rgb_to_hls(rr / 255, g / 255, b / 255)
    l, s = max(.2, min(.7, l)), min(.65, s * 1.3 + .03)
    return [tuple(round(c * 255) for c in colorsys.hls_to_rgb(h, max(0, min(1, l * k)), s)) + (255,) for k in (.34, .6, .82, 1, 1.2, 1.5)]

def blocks(c, r, w, h, round_=0):
    """Bevelled blocks in dark mortar, every other course shifted; wraps at 128."""
    img = new(128, 128, c[0]); p = img.load()
    for row in range(128 // h):
        tones = [r.choice((2, 3, 3)) for _ in range(128 // w)]
        for x in range(128):
            u = (x + (row % 2) * w // 2) % 128
            for y in range(h):
                i, edge = u % w, min(u % w, w - 1 - u % w) + min(y, h - 1 - y)
                if i == 0 or y == h - 1 or edge < round_:
                    continue
                t = tones[u // w]
                if y <= 1 or i == 1: t += 1
                elif y >= h - 3 or i >= w - 2: t -= 1
                elif r.random() < .05: t += r.choice((-1, 1))
                p[x, row * h + y] = clamp(t, c)
    return img

def speckle(c, r, count, shapes):
    """A flat ground with small repeated marks: ((dx, dy, step), ...)."""
    img = new(128, 128, c[3]); p = img.load()
    for _ in range(26):  # broad darker patches, so a wide floor is not one flat colour
        cx, cy, rad = r.randrange(128), r.randrange(128), r.randrange(4, 11)
        for dx in range(-rad, rad + 1):
            for dy in range(-rad, rad + 1):
                if dx * dx + 2 * dy * dy <= rad * rad + r.randrange(-6, 7):
                    p[(cx + dx) % 128, (cy + dy) % 128] = c[2]
    for _ in range(count):
        x, y, shape = r.randrange(128), r.randrange(128), r.choice(shapes)
        for dx, dy, t in shape:
            p[(x + dx) % 128, (y + dy) % 128] = c[t]
    return img

def waves(c, r, glint):
    img = new(128, 128, c[2]); p = img.load()
    for _ in range(70):
        x, y, n = r.randrange(128), r.randrange(128), r.randrange(6, 16)
        for i in range(n):
            lift = 1 if n // 4 < i < n - n // 4 else 0
            p[(x + i) % 128, (y - lift) % 128] = c[glint]
            p[(x + i) % 128, (y - lift + 1) % 128] = c[1]
    return img

def planks(c, r, upright=False):
    img = new(128, 128); p = img.load()
    for row in range(16):
        base, joint = r.choice((2, 3, 3)), r.randrange(128)
        for x in range(128):
            for y in range(8):
                p[x, row * 8 + y] = c[0] if y == 7 or x == joint else c[base + (1 if y == 0 else 0)]
        for _ in range(12):
            gx, gy = r.randrange(128), r.randrange(2, 6)
            for i in range(r.randrange(3, 10)):
                if (gx + i) % 128 != joint: p[(gx + i) % 128, row * 8 + gy] = c[base - 1]
    return img.transpose(Image.ROTATE_90) if upright else img

TUFT = (((0, 0, 1), (0, -1, 4), (1, 0, 2), (-1, -1, 5)), ((0, 0, 2), (0, -1, 4)))
GRIT = (((0, 0, 2),), ((0, 0, 4),), ((0, 0, 1), (1, 0, 4)))
PEBBLE = (((0, 0, 4), (1, 0, 4), (0, 1, 1), (1, 1, 1), (-1, 0, 2), (2, 1, 0)),)
LEAVES = (((0, 0, 4), (1, 0, 4), (0, 1, 3), (1, 1, 2), (2, 1, 1), (1, 2, 1), (-1, 0, 5)),)
BONES = (tuple((i, 0, 5) for i in range(6)) + ((0, -1, 4), (6, 1, 4), (1, 1, 1), (2, 1, 1), (3, 1, 1)), ((0, 0, 1),))

def material(name, kind, c, r):
    if name in ("wood", "timber", "palisade"): return planks(c, r, name == "palisade" or kind == "wall" and name == "timber")
    if name in ("stone", "ashlar"): return blocks(c, r, 32, 16)
    if name == "brick": return blocks(c, r, 16, 8)
    if name == "slab": return blocks(c, r, 64, 64)
    if name == "tile": return blocks(c, r, 16, 16)
    if name == "marble":
        img = blocks(c, r, 32, 32); p = img.load()
        for _ in range(14):
            x, y = r.randrange(128), r.randrange(128)
            for _ in range(22):
                p[x % 128, y % 128] = c[5]; x += 1; y += r.choice((-1, 0, 1, 1))
        return img
    if name in ("cobble", "fieldstone"): return blocks(c, r, 16, 16, 4)
    if name == "cave": return blocks(c, r, 32, 32, 9)
    if name in ("grass", "moss"): return speckle(c, r, 640, TUFT)
    if name in ("hedge", "swamp"): return speckle(c, r, 330, LEAVES)
    if name == "gravel": return speckle(c, r, 380, PEBBLE)
    if name == "bone": return speckle(c, r, 60, BONES)
    if name in ("water", "shallow", "ice"): return waves(c, r, 5 if name == "ice" else 4)
    if name == "lava":
        img = blocks(c, r, 32, 32, 8); p = img.load()
        for y in range(128):
            for x in range(128):
                if p[x, y] == c[0]: p[x, y] = (255, 190, 60, 255)
        return img
    if name == "carpet":
        img = new(128, 128, c[3]); p = img.load()
        for y in range(128):
            for x in range(128):
                if x % 32 in (0, 1) or y % 32 in (0, 1): p[x, y] = c[1]
                elif (x + y) % 4 == 0: p[x, y] = c[2]
                elif abs(x % 32 - 16) + abs(y % 32 - 16) == 6: p[x, y] = c[5]
        return img
    if name in ("iron", "metal"):
        img = blocks(c, r, 32, 32); p = img.load()
        for y in range(128):
            for x in range(128):
                if x % 32 in (4, 27) and y % 32 in (4, 27): p[x, y], p[x, (y + 1) % 128] = c[5], c[0]
        return img
    return speckle(c, r, 300, PEBBLE if name in ("dirt", "mud", "earth", "void") else GRIT)  # sand, snow, plaster

def convert():
    """Pixel floors, walls and doors for every material, into pixel/conv/ (props are drawn from the 3D models)."""
    root, made = HERE.parent, 0
    leaf = door()
    for src in sorted(root.glob("texture/*/*.png")):
        kind, name, c = src.parent.name, src.stem, ramp_of(src)
        if kind == "door":
            img, q = leaf.copy(), leaf.load()
            p = img.load()
            for y in range(img.height):
                for x in range(img.width):
                    if q[x, y] in WOOD: p[x, y] = c[WOOD.index(q[x, y])]
        else:
            img = material(name, kind, c, random.Random(f"{kind}/{name}"))
        dest = HERE / "conv" / src.relative_to(root)
        dest.parent.mkdir(parents=True, exist_ok=True)
        img.save(dest, optimize=True)
        made += 1
    print(made, "textures drawn")

def room(art):
    """A small mock map, so the pieces are judged together."""
    cols, rows = 12, 8
    scene = new(cols * CELL, rows * CELL, LEAF[1])
    r, p = random.Random(2), scene.load()
    for _ in range(1400):  # grass tufts
        x, y = r.randrange(scene.width), r.randrange(scene.height - 1)
        p[x, y] = p[x, y + 1] = LEAF[r.choice((0, 2, 2))]
    def fill(tile, box):
        w, h = box[2] - box[0], box[3] - box[1]
        patch = new(w, h)
        for y in range(0, h, tile.height):
            for x in range(0, w, tile.width):
                patch.paste(tile, (x, y))
        scene.paste(patch, box[:2])
    x0, y0, x1, y1 = 32, 32, 256, 224
    fill(art["wood_floor"], (x0, y0, x1, y1))
    d = ImageDraw.Draw(scene)
    for box in ((x0 - 6, y0 - 6, x1 + 6, y0 + 6), (x0 - 6, y1 - 6, x1 + 6, y1 + 6),
                (x0 - 6, y0 - 6, x0 + 6, y1 + 6), (x1 - 6, y0 - 6, x1 + 6, 96), (x1 - 6, 128, x1 + 6, y1 + 6)):
        fill(art["stone_wall"], box)
        d.rectangle((box[0] - 1, box[1] - 1, box[2], box[3]), outline=INK)
    def put(name, x, y, turn=0):
        s = art[name].rotate(turn, expand=True) if turn else art[name]
        scene.alpha_composite(s, (x, y))
    put("door", x1 - 5, 96, 90)
    for x, y in ((48, 48), (80, 48), (50, 78), (208, 176)):
        put("barrel", x, y)
    for x, y in ((284, 20), (310, 120), (262, 184)):
        scene.alpha_composite(art["tree"].crop((0, 0, min(64, scene.width - x), min(64, scene.height - y))), (x, y))
    return scene

def sheet():
    art = build()
    scene = room(art)
    page = new(scene.width, scene.height + 80, STONE[0])
    page.paste(scene, (0, 0))
    x = 8
    for img in art.values():
        page.alpha_composite(img, (x, scene.height + 8))
        x += img.width + 12
    page.resize((page.width * 3, page.height * 3), Image.NEAREST).save(OUT / "sheet.png")
    print(OUT / "sheet.png")

if __name__ == "__main__":
    {"build": build, "sheet": sheet, "convert": convert}[sys.argv[1] if len(sys.argv) > 1 else "sheet"]()
