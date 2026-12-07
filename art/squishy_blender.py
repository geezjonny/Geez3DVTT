"""Smooth trial version of the Blockcreature "Squishy". Run inside Blender; writes art/squishy.glb next to this file.

Two materials, "lit" and "glow", with colour held per vertex, so the VTT can use its own two token materials.
Each tentacle is its own object with its origin at the joint, so it can move like the code-built one.
Blender: Z up, the face looks along -Y (which becomes +Z in glTF, the way tokens face).
"""
import math, os
import bpy
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__))
scene = bpy.data.scenes.get("Squishy") or bpy.data.scenes.new("Squishy")
bpy.context.window.scene = scene
for o in list(scene.collection.objects):
    bpy.data.objects.remove(o, do_unlink=True)


def lin(hexcode):
    return tuple(((int(hexcode[i:i + 2], 16) / 255) / 12.92 if int(hexcode[i:i + 2], 16) / 255 <= .04045
                  else (((int(hexcode[i:i + 2], 16) / 255) + .055) / 1.055) ** 2.4) for i in (1, 3, 5)) + (1.0,)


SKIN, ACCENT, GLOW, DEEP, BLACK, WHITE, BEAK = map(
    lin, ["#6a35b0", "#9a6ad0", "#9dff4a", "#45207c", "#130c1c", "#f4ffe8", "#e0a53a"])


def material(name, emit):
    m = bpy.data.materials.get(name) or bpy.data.materials.new(name)
    m.use_nodes = True
    nodes, links = m.node_tree.nodes, m.node_tree.links
    bsdf = next(n for n in nodes if n.type == "BSDF_PRINCIPLED")
    attr = next((n for n in nodes if n.type == "ATTRIBUTE"), None) or nodes.new("ShaderNodeAttribute")
    attr.attribute_name = "Color"
    links.new(attr.outputs["Color"], bsdf.inputs["Base Color"])
    bsdf.inputs["Roughness"].default_value = .55
    if emit:
        links.new(attr.outputs["Color"], bsdf.inputs["Emission Color"])
        bsdf.inputs["Emission Strength"].default_value = .8
    return m


LIT, GLOWING = material("lit", False), material("glow", True)


class Mesh:
    def __init__(self):
        self.v, self.f, self.c = [], [], []

    def grid(self, rings, colour, closed_start=True, closed_end=True):
        """rings: list of equal-length point loops; colour: (ring index, point index) -> rgba."""
        base, n = len(self.v), len(rings[0])
        for i, ring in enumerate(rings):
            self.v += ring
            self.c += [colour(i, j) for j in range(n)]
        for i in range(len(rings) - 1):
            for j in range(n):
                a, b = base + i * n + j, base + i * n + (j + 1) % n
                self.f.append((a, b, b + n, a + n))
        if closed_start:
            self.f.append(tuple(base + j for j in reversed(range(n))))
        if closed_end:
            self.f.append(tuple(base + (len(rings) - 1) * n + j for j in range(n)))

    def ball(self, centre, axis, radii, colour, seg=16, rings=9):
        """Ellipsoid with radii (across, up, along axis)."""
        w = Vector(axis).normalized()
        u = w.orthogonal().normalized() if abs(w.z) > .9 else Vector((0, 0, 1)).cross(w).normalized()
        t = w.cross(u)
        loops = []
        for i in range(1, rings):
            a = math.pi * i / rings - math.pi / 2
            loops.append([Vector(centre) + u * math.cos(2 * math.pi * j / seg) * math.cos(a) * radii[0]
                          + t * math.sin(2 * math.pi * j / seg) * math.cos(a) * radii[1] + w * math.sin(a) * radii[2]
                          for j in range(seg)])
        self.grid(loops, lambda i, j: colour)

    def make(self, name, mat, origin=(0, 0, 0), parent=None):
        me = bpy.data.meshes.new(name)
        o = Vector(origin)
        me.from_pydata([Vector(p) - o for p in self.v], [], self.f)
        me.update()
        for poly in me.polygons:
            poly.use_smooth = True
        attr = me.color_attributes.new("Color", "FLOAT_COLOR", "POINT")
        for i, c in enumerate(self.c):
            attr.data[i].color = c
        me.materials.append(mat)
        ob = bpy.data.objects.new(name, me)
        ob.location = o
        scene.collection.objects.link(ob)
        ob.parent = parent
        return ob


def mix(a, b, t):
    t = max(0.0, min(1.0, t))
    return tuple(x + (y - x) * t for x, y in zip(a, b))


def spline(points, t):
    """Catmull-Rom through the points, t in 0..1."""
    n = len(points) - 1
    i = min(int(t * n), n - 1)
    f = t * n - i
    p0, p1, p2, p3 = (Vector(points[max(0, min(n, i + k))]) for k in (-1, 0, 1, 2))
    return .5 * (2 * p1 + (p2 - p0) * f + (2 * p0 - 5 * p1 + 4 * p2 - p3) * f * f + (3 * p1 - p0 - 3 * p2 + p3) * f ** 3)


# ---- mantle: a rounded, slightly back-leaning bulb ----
PROFILE = [(.56, .06), (.58, .36), (.65, .60), (.78, .78), (1.00, .86), (1.28, .84), (1.58, .73), (1.88, .56), (2.14, .38), (2.34, .21), (2.46, .08)]


def mantle_at(z):
    """radius and backward lean of the mantle at height z"""
    for (z0, r0), (z1, r1) in zip(PROFILE, PROFILE[1:]):
        if z0 <= z <= z1:
            r = r0 + (r1 - r0) * (z - z0) / (z1 - z0)
            break
    else:
        r = PROFILE[0][1] if z < PROFILE[0][0] else PROFILE[-1][1]
    return r, max(0, z - 1.2) ** 2 * .16


def on_skin(azimuth, z, lift=0.0):
    """point on the mantle and its outward direction; azimuth 0 is the front"""
    r, lean = mantle_at(z)
    n = Vector((math.sin(azimuth), -math.cos(azimuth), 0))
    slope = (mantle_at(z + .06)[0] - mantle_at(z - .06)[0]) / .12
    normal = Vector((n.x, n.y, -slope)).normalized()
    return Vector((n.x * r, n.y * r + lean, z)) + normal * lift, normal


body, glow = Mesh(), Mesh()
heights = [.56 + (2.46 - .56) * i / 30 for i in range(31)]
body.grid([[on_skin(2 * math.pi * j / 48, z)[0] for j in range(48)] for z in heights],
          lambda i, j: mix(DEEP, SKIN, i / 9) if i < 18 else mix(SKIN, ACCENT, (i - 18) / 14))

# fins: two soft leaves near the tip
for side in (-1, 1):
    loops = []
    for i in range(11):
        t = i / 10
        z = 1.62 + .86 * t
        r, lean = mantle_at(z)
        width = .56 * math.sin(math.pi * min(.97, t * .9 + .05)) ** .8
        mid = Vector((side * (r - .05 + width / 2), lean + .08, z + .08 * t))
        loops.append([mid + Vector((math.cos(a) * width / 2 * side, math.sin(a) * .045 * (1.1 - t), 0))
                      for a in (2 * math.pi * j / 12 for j in range(12))])
    body.grid(loops, lambda i, j: mix(SKIN, ACCENT, .45 + .55 * (j in (0, 1, 11))))

# six eyes, biggest pair in the middle
for az, z, size in [(-.27, 1.17, .17), (.27, 1.17, .17), (-.72, 1.31, .115), (.72, 1.31, .115), (-.16, 1.56, .09), (.16, 1.56, .09)]:
    p, n = on_skin(az, z)
    body.ball(p, n, (size * 1.28, size * 1.28, size * .55), DEEP)
    glow.ball(p + n * size * .28, n, (size, size, size * .55), GLOW)
    body.ball(p + n * size * .72, n, (size * .5, size * .62, size * .2), BLACK)
    glow.ball(p + n * size * .9 + Vector((-size * .2, 0, size * .25)), n, (size * .13,) * 3, WHITE, 8, 5)

# beak
tip, n = on_skin(0, .86, .04)
beak = [[tip + n * .30 * t + Vector((math.cos(a) * .15 * (1 - t), 0, math.sin(a) * .09 * (1 - t) - .16 * t * t))
         for a in (2 * math.pi * j / 12 for j in range(12))] for t in (i / 6 * .96 for i in range(7))]
body.grid(beak, lambda i, j: mix(BEAK, DEEP, i / 12))

# rune marks that glow
for az, z, size in [(0, 1.86, .085), (-.55, 1.72, .06), (.55, 1.72, .06), (.12, 2.1, .05), (-1.25, 1.55, .07),
                    (1.25, 1.55, .07), (2.2, 1.3, .08), (-2.2, 1.3, .08), (3.14, 1.75, .09), (-1.7, 1.0, .05), (1.7, 1.0, .05)]:
    p, n = on_skin(az, z, .006)
    u = Vector((0, 0, 1)).cross(n).normalized()
    t = n.cross(u)
    ring = [[p + (u * math.cos(a) + t * math.sin(a)) * (size + math.cos(b) * size * .2) + n * math.sin(b) * size * .12
             for b in (2 * math.pi * j / 6 for j in range(6))] for a in (2 * math.pi * i / 16 for i in range(17))]
    glow.grid(ring, lambda i, j: GLOW, False, False)
    glow.ball(p, n, (size * .28, size * .28, size * .14), GLOW, 8, 5)

root = bpy.data.objects.new("squishy", None)
scene.collection.objects.link(root)
body.make("body", LIT, parent=root)
glow.make("body_glow", GLOWING, parent=root)

# ---- eight tentacles that spread on the ground and curl up at the tips ----
for k in range(8):
    az = 2 * math.pi * (k + .5) / 8
    out = Vector((math.sin(az), -math.cos(az), 0))
    side = Vector((0, 0, 1)).cross(out).normalized()
    wave = (-1) ** k
    path = [out * .22 + Vector((0, 0, .86)), out * .62 + Vector((0, 0, .50)), out * .98 + side * .10 * wave + Vector((0, 0, .16)),
            out * 1.36 + side * .14 * wave + Vector((0, 0, .10)), out * 1.66 + side * .02 * wave + Vector((0, 0, .22)),
            out * 1.70 - side * .08 * wave + Vector((0, 0, .46)), out * 1.54 - side * .10 * wave + Vector((0, 0, .50))]
    limb = Mesh()
    centres = [spline(path, i / 24) for i in range(25)]
    loops, frames = [], []
    for i, c in enumerate(centres):
        along = (centres[min(24, i + 1)] - centres[max(0, i - 1)]).normalized()
        across = side - along * side.dot(along)
        across.normalize()
        under = along.cross(across).normalized()
        if under.z > 0 and i < 14:
            under.negate()
        radius = .245 * (1 - i / 24) ** .85 + .022
        frames.append((c, across, under, radius))
        loops.append([c + (across * math.cos(a) + under * math.sin(a)) * radius for a in (2 * math.pi * j / 14 for j in range(14))])
    limb.grid(loops, lambda i, j: mix(mix(DEEP, SKIN, i / 6), ACCENT, (i - 16) / 8))
    for i in range(4, 22, 2):
        c, across, under, radius = frames[i]
        limb.ball(c + under * radius * .9, under, (radius * .36, radius * .36, radius * .2), ACCENT, 8, 5)
    limb.make(f"tentacle_{k}", LIT, origin=path[0], parent=root)

bpy.context.view_layer.update()
deps = bpy.context.evaluated_depsgraph_get()
tris = 0
for o in scene.collection.objects:
    if o.type == "MESH":
        o.data.calc_loop_triangles()
        tris += len(o.data.loop_triangles)
bpy.ops.object.select_all(action="DESELECT")
for o in scene.collection.objects:
    o.select_set(True)
path = os.path.join(HERE, "squishy.glb")
bpy.ops.export_scene.gltf(filepath=path, export_format="GLB", use_selection=True, use_active_scene=True, export_yup=True,
                          export_apply=True, export_vertex_color="ACTIVE", export_animations=False,
                          export_cameras=False, export_lights=False)
print("triangles", tris, "bytes", os.path.getsize(path))
