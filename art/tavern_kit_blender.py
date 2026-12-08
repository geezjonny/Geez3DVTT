"""Floors, walls, door and torch for glb.html and tavern-glb-test.html. Writes tavern_kit.glb next to this file.

blender -b --factory-startup -P art/tavern_kit_blender.py
1 unit = 1 grid square (5 ft).
"""
import math
import os
import random

import bmesh
import bpy
from mathutils import Matrix, Vector

HERE = os.path.dirname(os.path.abspath(__file__))
random.seed(7)

STONE = [(0.33, 0.31, 0.28), (0.35, 0.32, 0.29), (0.30, 0.29, 0.27), (0.32, 0.30, 0.27)]
BRICK = [(0.32, 0.19, 0.14), (0.29, 0.17, 0.13), (0.34, 0.21, 0.15)]
PLANK = [(0.28, 0.19, 0.12), (0.25, 0.17, 0.11), (0.30, 0.20, 0.13)]
DIRT = [(0.23, 0.17, 0.12), (0.21, 0.16, 0.11), (0.25, 0.19, 0.13)]
PLASTER = (0.42, 0.37, 0.29)
MORTAR = (0.14, 0.125, 0.11)
BEAM = (0.13, 0.09, 0.06)
IRON = (0.13, 0.13, 0.14)
RUST = (0.19, 0.12, 0.08)
MOSS = (0.22, 0.24, 0.15)
FLAME = (1.0, 0.55, 0.15)


def vertex_material(name, glow=False):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    tree = mat.node_tree
    bsdf = next(n for n in tree.nodes if n.type == "BSDF_PRINCIPLED")
    col = tree.nodes.new("ShaderNodeVertexColor")
    col.layer_name = "Col"
    tree.links.new(col.outputs["Color"], bsdf.inputs["Base Color"])
    bsdf.inputs["Roughness"].default_value = 0.92
    if glow:
        bsdf.inputs["Emission Color"].default_value = (1.0, 0.35, 0.05, 1)
        bsdf.inputs["Emission Strength"].default_value = 1.6
    return mat


def mix(a, b, k):
    return tuple(x + (y - x) * k for x, y in zip(a, b))


class Part:
    """One object built from coloured pieces."""

    def __init__(self):
        self.bm = bmesh.new()
        self.col = self.bm.loops.layers.color.new("Col")

    def paint(self, faces, color, jitter=0.05):
        k = 1 + random.uniform(-jitter, jitter)
        for face in faces:
            for loop in face.loops:
                loop[self.col] = (*(min(1, c * k) for c in color), 1)

    def box(self, center, size, color, bevel=0.012, tilt=0.0, chip=0.0):
        piece = bmesh.new()
        bmesh.ops.create_cube(piece, size=1)
        bmesh.ops.scale(piece, vec=size, verts=piece.verts)
        if bevel:
            bmesh.ops.bevel(piece, geom=piece.edges[:], offset=min(bevel, min(size) * 0.4), segments=1, affect="EDGES", profile=0.5)
        for v in piece.verts:  # knocks the corners about, so nothing looks factory cut
            v.co += Vector((random.uniform(-chip, chip), random.uniform(-chip, chip), random.uniform(-chip, chip)))
        bmesh.ops.transform(piece, matrix=Matrix.Translation(center) @ Matrix.Rotation(tilt, 4, "Y"), verts=piece.verts)
        self.add(piece, color)

    def add(self, piece, color):
        bmesh.ops.recalc_face_normals(piece, faces=piece.faces)
        verts = {v: self.bm.verts.new(v.co) for v in piece.verts}
        self.paint([self.bm.faces.new([verts[v] for v in f.verts]) for f in piece.faces], color)
        piece.free()

    def grime(self, height=0.45, dark=0.6):
        """Damp and soot: darker toward the floor, with uneven blotches."""
        for face in self.bm.faces:
            for loop in face.loops:
                co = loop.vert.co
                rise = min(1, max(0, co.z / height))
                blotch = 1
                k = (dark + (1 - dark) * rise) * blotch
                c = loop[self.col]
                loop[self.col] = (min(1, c[0] * k), min(1, c[1] * k), min(1, c[2] * k), 1)

    def object(self, name, mat):
        mesh = bpy.data.meshes.new(name)
        self.bm.to_mesh(mesh)
        self.bm.free()
        mesh.materials.append(mat)
        obj = bpy.data.objects.new(name, mesh)
        bpy.context.collection.objects.link(obj)
        return obj


def mortar_bed(part, z, color=MORTAR):
    part.paint([part.bm.faces.new([part.bm.verts.new((x, y, z)) for x, y in ((-0.5, -0.5), (0.5, -0.5), (0.5, 0.5), (-0.5, 0.5))])], color)


def pebbles(part, count, colors, size=0.035):
    for _ in range(count // 4):
        s = random.uniform(0.4, 1) * size
        part.box((random.uniform(-0.45, 0.45), random.uniform(-0.45, 0.45), s * 0.2), (s, s * random.uniform(0.7, 1.4), s * 0.6), random.choice(colors), bevel=s * 0.3, chip=s * 0.2)


def paving(name, mat, n, jitter, cut, gap, moss):
    """Irregular stones in a square tile; the tile edge stays straight so tiles meet."""
    part = Part()
    pts = [[Vector((i / n - 0.5 + (random.uniform(-jitter, jitter) if 0 < i < n else 0),
                    j / n - 0.5 + (random.uniform(-jitter, jitter) if 0 < j < n else 0))) for j in range(n + 1)] for i in range(n + 1)]
    for i in range(n):
        for j in range(n):
            quad = [pts[i][j], pts[i + 1][j], pts[i + 1][j + 1], pts[i][j + 1]]
            ring = []
            for k, p in enumerate(quad):
                ring += [p.lerp(quad[k - 1], cut * random.uniform(0.6, 1.5)), p.lerp(quad[(k + 1) % 4], cut * random.uniform(0.6, 1.5))]
            mid = sum(ring, Vector((0, 0))) / len(ring)
            top = random.uniform(-0.004, 0.012)
            stone = bmesh.new()
            rows = [[stone.verts.new((*mid.lerp(p, s), z + random.uniform(-0.004, 0.004))) for p in ring] for s, z in ((gap, -0.05), (gap - 0.06, top - 0.012), (gap - 0.3, top))]
            for a, b in zip(rows, rows[1:]):
                for k in range(8):
                    stone.faces.new((a[k], a[(k + 1) % 8], b[(k + 1) % 8], b[k]))
            stone.faces.new(rows[2])
            color = random.choice(STONE)
            part.add(stone, mix(color, MOSS, 0.7) if random.random() < moss else color)
    mortar_bed(part, -0.038)
    
    return part.object(name, mat)


def floor_wood(mat):
    part = Part()
    for k in range(5):
        y, cut = -0.4 + k * 0.2, random.uniform(-0.3, 0.3)
        for a, b in ((-0.5, cut), (cut, 0.5)):
            color = random.choice(PLANK)
            part.box(((a + b) / 2, y, -0.03 + random.uniform(-0.006, 0.006)), (b - a - 0.012, 0.186, 0.05), color, bevel=0.008, chip=0.004)
            for x in (a + 0.04, b - 0.04):
                part.box((x, y + random.uniform(-0.05, 0.05), 0.0), (0.022, 0.022, 0.012), RUST, bevel=0)
        part.box((random.uniform(-0.35, 0.35), y + random.uniform(-0.06, 0.06), -0.0035), (random.uniform(0.1, 0.3), 0.006, 0.004), MORTAR, bevel=0)
    mortar_bed(part, -0.05)
    return part.object("floor_wood", mat)


def floor_dirt(mat):
    part, n = Part(), 6
    grid = [[part.bm.verts.new((i / n - 0.5, j / n - 0.5, random.uniform(-0.025, 0.008) if 0 < i < n and 0 < j < n else -0.008)) for j in range(n + 1)] for i in range(n + 1)]
    for i in range(n):
        for j in range(n):
            part.paint([part.bm.faces.new((grid[i][j], grid[i + 1][j], grid[i + 1][j + 1], grid[i][j + 1]))], random.choice(DIRT))
    pebbles(part, 14, STONE + DIRT, 0.05)
    return part.object("floor_dirt", mat)


H = 1.5


def wall_wood(mat):
    part = Part()
    part.box((0, 0, H / 2), (1.0, 0.04, H), MORTAR, bevel=0)  # the dark behind the gaps
    x = -0.5
    while x < 0.49:
        w = min(random.uniform(0.13, 0.22), 0.5 - x)
        top = H - random.uniform(0, 0.06)
        part.box((x + w / 2, random.uniform(-0.012, 0.012), top / 2), (w - 0.014, 0.09, top), random.choice(PLANK), bevel=0.01, tilt=random.uniform(-0.008, 0.008), chip=0.006)
        x += w
    for z, tall, deep in ((0.07, 0.14, 0.16), (0.82, 0.08, 0.135), (H - 0.05, 0.12, 0.17)):
        part.box((0, 0, z), (1.0, deep, tall), BEAM, bevel=0.014, chip=0.008)
    part.box((-0.5, 0, H / 2), (0.14, 0.2, H + 0.05), BEAM, bevel=0.024, chip=0.012)
    part.grime()
    return part.object("wall_wood", mat)


def masonry(part, rows, per_row, colors, depth, bevel, chip, moss, top=H):
    rh = top / rows
    for r in range(rows):
        cuts = [-0.5] + [-0.5 + (i + (0.5 if r % 2 else 0.0) + random.uniform(-0.18, 0.18)) / per_row for i in range(0 if r % 2 else 1, per_row)] + [0.5]
        for a, b in zip(cuts, cuts[1:]):
            color = random.choice(colors)
            if r < 2 and random.random() < moss:
                color = mix(color, MOSS, 0.75)
            part.box(((a + b) / 2, random.uniform(-0.012, 0.012), rh * (r + 0.5)), (b - a - 0.018, depth * random.uniform(0.88, 1.12), rh - 0.018), color, bevel=bevel, chip=chip)


def wall_stone(mat):
    part = Part()
    part.box((0, 0, H / 2), (1.0, 0.1, H - 0.02), MORTAR, bevel=0)
    masonry(part, 5, 2, STONE, 0.17, 0.025, 0.005, 0.12, H - 0.08)
    for i in range(3):
        part.box((-0.33 + i * 0.33, 0, H - 0.04), (0.32, 0.21, random.uniform(0.07, 0.11)), random.choice(STONE), bevel=0.025, chip=0.012)
    for _ in range(1):  # rubble at the foot
        s = random.uniform(0.05, 0.1)
        part.box((random.uniform(-0.45, 0.45), random.choice((-0.12, 0.12)), s * 0.3), (s * 1.3, s, s * 0.7), random.choice(STONE), bevel=s * 0.25, chip=s * 0.15)
    part.grime(0.65, 0.5)
    return part.object("wall_stone", mat)


def wall_brick(mat):
    part = Part()
    part.box((0, 0, H / 2), (1.0, 0.1, H - 0.02), MORTAR, bevel=0)
    masonry(part, 8, 3, BRICK, 0.15, 0.01, 0.002, 0.0, H - 0.07)
    part.box((0, 0, H - 0.035), (1.0, 0.2, 0.07), BEAM, bevel=0.014, chip=0.008)
    part.grime()
    return part.object("wall_brick", mat)


def wall_plaster(mat):
    part = Part()
    for i in range(4):
        for j in range(5):
            part.box((-0.375 + i * 0.25, 0, 0.15 + j * 0.3), (0.25, 0.11, 0.3), mix(PLASTER, DIRT[0], random.uniform(0, 0.08)), bevel=0)
    for side in (-0.058, 0.058):  # patches where the brick shows through
        x, z = random.uniform(-0.2, 0.2), random.uniform(0.3, 0.55)
        for k in range(5):
            part.box((x + (k % 3) * 0.095 - 0.1 + (k // 3) * 0.05, side, z + (k // 3) * 0.06), (0.088, 0.012, 0.05), random.choice(BRICK), bevel=0.004)
    for z, tall in ((0.07, 0.14), (H - 0.05, 0.12)):
        part.box((0, 0, z), (1.0, 0.16, tall), BEAM, bevel=0.014, chip=0.008)
    part.box((0, 0, 0.78), (1.2, 0.135, 0.07), BEAM, bevel=0.012, tilt=-0.86, chip=0.006)
    part.box((-0.5, 0, H / 2), (0.14, 0.2, H + 0.05), BEAM, bevel=0.024, chip=0.012)
    part.grime()
    return part.object("wall_plaster", mat)


def door(mat):
    frame = Part()
    for x in (-0.44, 0.44):
        frame.box((x, 0, H / 2), (0.13, 0.2, H), BEAM, bevel=0.022, chip=0.01)
    frame.box((0, 0, 1.27), (1.0, 0.21, 0.13), BEAM, bevel=0.022, chip=0.01)
    frame.box((0, 0, 1.4), (0.8, 0.09, 0.14), PLANK[1])
    frame.box((0, 0, H - 0.02), (1.0, 0.17, 0.09), BEAM, chip=0.008)
    frame.grime()
    frame.object("door_frame", mat)

    leaf, hinge = Part(), -0.37  # leaf geometry is measured from the hinge so it can swing
    for k in range(4):
        leaf.box((0.093 + k * 0.185, 0, 0.605), (0.176, 0.07, 1.18), random.choice(PLANK), bevel=0.01, chip=0.005)
    for z in (0.2, 0.62, 1.02):
        leaf.box((0.33, 0, z), (0.66, 0.092, 0.065), IRON, bevel=0.006, chip=0.003)
        for x in (0.06, 0.24, 0.43, 0.61):
            leaf.box((x, 0, z), (0.036, 0.118, 0.036), RUST, bevel=0.01)
    leaf.box((0.62, 0, 0.74), (0.055, 0.14, 0.1), IRON)
    for dz in (-0.05, 0.05):
        leaf.box((0.62, 0, 0.62 + dz), (0.09, 0.125, 0.018), RUST, bevel=0.004)
    for dx in (-0.045, 0.045):
        leaf.box((0.62 + dx, 0, 0.62), (0.018, 0.125, 0.1), RUST, bevel=0.004)
    leaf.grime(0.5, 0.55)
    leaf.object("door_leaf", mat).location = (hinge, 0, 0)


def torch(mat, glow):
    """Placed like the table's own torch_sconce: the origin is 0.47 out from the wall, which is toward +Y."""
    part = Part()
    part.box((0, 0.45, 0.98), (0.11, 0.04, 0.22), IRON, chip=0.004)
    for z in (0.91, 1.05):
        part.box((0, 0.45, z), (0.035, 0.055, 0.035), RUST, bevel=0.008)
    part.box((0, 0.39, 0.96), (0.03, 0.14, 0.03), IRON, bevel=0)
    part.box((0, 0.32, 1.0), (0.05, 0.05, 0.24), BEAM, chip=0.004)
    part.box((0, 0.32, 1.12), (0.085, 0.085, 0.065), IRON)
    part.object("torch_sconce", mat)
    fire = Part()
    for radius, depth, x, z in ((0.05, 0.16, 0, 1.22), (0.03, 0.1, 0.025, 1.19), (0.025, 0.09, -0.028, 1.18)):
        cone = bmesh.new()
        bmesh.ops.create_cone(cone, cap_ends=True, segments=5, radius1=radius, radius2=0, depth=depth)
        bmesh.ops.translate(cone, vec=(x, 0.32, z), verts=cone.verts)
        fire.add(cone, FLAME)
    fire.object("torch_sconce_glow", glow)


def export(name, **extra):
    path = os.path.join(HERE, name)
    bpy.ops.export_scene.gltf(filepath=path, export_format="GLB", export_animations=False, export_skins=False,
                              export_tangents=False, **extra)
    print("WROTE", name, os.path.getsize(path) // 1024, "KB")


bpy.ops.wm.read_factory_settings(use_empty=True)
paint, glow = vertex_material("paint"), vertex_material("glow", True)
paving("floor_cobble", paint, 3, 0.05, 0.18, 0.97, 0.0)
paving("floor_stone", paint, 2, 0.05, 0.05, 0.985, 0.0)
floor_wood(paint)
floor_dirt(paint)
for build in (wall_wood, wall_stone, wall_brick, wall_plaster, door):
    build(paint)
torch(paint, glow)
export("tavern_kit.glb")
