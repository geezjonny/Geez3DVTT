"""Graft Quaternius parts (CC0, free "Standard" packs) into posed table figures. Writes townsfolk.glb next to this file.

blender -b --factory-startup --python-exit-code 1 -P art/townsfolk_blender.py -- <folder holding the two unzipped packs>
"""
import os
import sys

import bmesh
import bpy
from mathutils import Matrix, Vector

HERE = os.path.dirname(os.path.abspath(__file__))
PACKS = sys.argv[sys.argv.index("--") + 1] if "--" in sys.argv else os.path.expanduser("~/Downloads/quaternius")
OUTFITS = os.path.join(PACKS, "Modular Character Outfits - Fantasy[Standard]", "Exports", "glTF (Godot-Unreal)", "Modular Parts")
BASES = os.path.join(PACKS, "Universal Base Characters[Standard]", "Base Characters", "Godot - UE")
HAIR = os.path.join(PACKS, "Universal Base Characters[Standard]", "Hairstyles", "Rigged to Head Bone", "glTF (Godot -Unreal)")

BROWN, BLACK, RED, BLONDE, GREY = (0.12, 0.05, 0.02), (0.015, 0.012, 0.01), (0.35, 0.07, 0.015), (0.5, 0.32, 0.1), (0.3, 0.3, 0.3)
WHITE = (1, 1, 1)


def parts(sex, outfit, *names):
    return [f"{sex}_{outfit}_{n}" for n in names]


# name: sex of the head, outfit parts, hair, hair colour, cloth tint, (width, height)
CAST = {
    "ranger_m": ("Male", parts("Male", "Ranger", "Body", "Arms", "Legs", "Feet_Boots", "Acc_Pauldron"), ["Hair_SimpleParted", "Hair_Beard"], BROWN, WHITE, (1, 1)),
    "ranger_f": ("Female", parts("Female", "Ranger", "Body", "Arms", "Legs", "Feet", "Head_Hood"), [], BLACK, WHITE, (1, 1)),
    "peasant_f": ("Female", parts("Female", "Peasant", "Body", "Arms", "Legs", "Feet"), ["Hair_Long"], BLONDE, WHITE, (1, 1)),
    "barmaid": ("Female", parts("Female", "Peasant", "Body", "Arms", "Legs", "Feet"), ["Hair_Buns"], RED, (0.75, 0.35, 0.35), (1, 0.96)),
    "mercenary": ("Male", parts("Male", "Ranger", "Body", "Acc_Pauldron", "Feet_Boots") + parts("Male", "Peasant", "Arms", "Legs"), ["Hair_Buzzed", "Hair_Beard"], GREY, (0.45, 0.5, 0.65), (1.08, 1.02)),
    "dwarf": ("Male", parts("Male", "Peasant", "Body", "Arms", "Legs") + parts("Male", "Ranger", "Feet_Boots", "Acc_Pauldron"), ["Hair_Long", "Hair_Beard"], RED, (0.5, 0.65, 0.4), "dwarf"),
}
POSE = {"upperarm_l": (0.3, 0, -1), "lowerarm_l": (0.14, -0.2, -1), "upperarm_r": (-0.3, 0, -1), "lowerarm_r": (-0.14, -0.2, -1)}


def stout(mesh):
    """Dwarf build, feet at z=0 and in metres: short legs, broad torso, and a head that keeps its shape."""
    hip, neck = 0.95, 1.52
    for v in mesh.vertices:
        z = v.co.z
        head = min(1, max(0, (z - neck + 0.04) / 0.08))
        wide = 1.28 + (1.12 - 1.28) * head
        v.co.x *= wide
        v.co.y *= wide
        v.co.z = 0.64 * min(z, hip) + 0.84 * max(0, min(z, neck) - hip) + 1.12 * max(0, z - neck)


def aim(arm, bone, direction):
    """Turn a pose bone so it points at its child along a world direction."""
    bpy.context.view_layer.update()
    pose = arm.pose.bones[bone]
    child = arm.pose.bones[bone.replace("upperarm", "lowerarm") if bone.startswith("upperarm") else bone.replace("lowerarm", "hand")]
    target = (arm.matrix_world.to_3x3().inverted() @ Vector(direction)).normalized()
    turn = (child.head - pose.head).normalized().rotation_difference(target).to_matrix().to_4x4()
    pose.matrix = Matrix.Translation(pose.head) @ turn @ Matrix.Translation(-pose.head) @ pose.matrix


def head_only(mesh_object):
    """Cut a full base body down to head and neck; the outfit supplies the rest."""
    keep = {g.index for g in mesh_object.vertex_groups if g.name in ("Head", "neck_01")}
    bm = bmesh.new()
    bm.from_mesh(mesh_object.data)
    layer = bm.verts.layers.deform.verify()
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if sum(w for g, w in v[layer].items() if g in keep) < 0.5], context="VERTS")
    bm.to_mesh(mesh_object.data)
    bm.free()


def load(path, only_head=False):
    """Import one file, pose it, and return its meshes frozen in that pose."""
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=path)
    new = [o for o in bpy.data.objects if o not in before]
    arm = next(o for o in new if o.type == "ARMATURE")
    meshes = [o for o in new if o.type == "MESH" and o.data.materials]
    if only_head:
        bodies = [o for o in meshes if o.name.lower().startswith("superhero") or o.name.split(".")[0].endswith("_Body")]
        assert bodies, "base body not found: " + path
        for o in bodies:
            head_only(o)
    for bone, direction in POSE.items():
        aim(arm, bone, direction)
    bpy.context.view_layer.update()
    deps = bpy.context.evaluated_depsgraph_get()
    frozen = []
    for o in meshes:
        mesh = bpy.data.meshes.new_from_object(o.evaluated_get(deps))
        mesh.transform(o.matrix_world)
        copy = bpy.data.objects.new("part", mesh)
        copy["source"] = o.name.split(".")[0]
        bpy.context.collection.objects.link(copy)
        frozen.append(copy)
    for o in new:
        bpy.data.objects.remove(o)
    return frozen


made_materials, made_images = {}, {}


def small(image, side, data=False):
    """One shrunk copy of each texture file, however many parts imported it."""
    key = os.path.basename(bpy.path.abspath(image.filepath)) or image.name.split(".0")[0]
    if key not in made_images:
        image.scale(side, side)
        image.pack()
        made_images[key] = image
    return key, made_images[key]


def simple(material, tint):
    """Colour and bump only, optionally tinted. Parts that look the same share one material."""
    tree = material.node_tree
    bsdf = next(n for n in tree.nodes if n.type == "BSDF_PRINCIPLED")

    def source(socket):
        todo = [l.from_node for l in bsdf.inputs[socket].links]
        while todo:
            node = todo.pop(0)
            if node.type == "TEX_IMAGE" and node.image and node.image.size[0]:
                return node.image
            todo += [l.from_node for i in node.inputs for l in i.links]
        return None

    color, normal = source("Base Color"), source("Normal")
    see_through = bool(bsdf.inputs["Alpha"].links)
    side = 256 if "Hair" in material.name or "Eye" in material.name else 512
    color_key, color = small(color, side) if color else (None, None)
    normal_key, normal = small(normal, side, True) if normal else (None, None)
    key = (color_key, normal_key, tint, see_through)
    if key in made_materials:
        return made_materials[key]
    new = bpy.data.materials.new(material.name)
    new.use_nodes = True
    tree = new.node_tree
    out = next(n for n in tree.nodes if n.type == "BSDF_PRINCIPLED")
    out.inputs["Roughness"].default_value = 0.8
    if color:
        tex = tree.nodes.new("ShaderNodeTexImage")
        tex.image = color
        mix = tree.nodes.new("ShaderNodeMix")
        mix.data_type, mix.blend_type = "RGBA", "MULTIPLY"
        sockets = [s for s in mix.inputs if s.type == "RGBA"]
        next(s for s in mix.inputs if s.type == "VALUE").default_value = 1
        tree.links.new(tex.outputs["Color"], sockets[0])
        sockets[1].default_value = (*tint, 1)
        tree.links.new(next(s for s in mix.outputs if s.type == "RGBA"), out.inputs["Base Color"])
        if see_through:
            clip = tree.nodes.new("ShaderNodeMath")
            clip.operation = "GREATER_THAN"
            clip.inputs[1].default_value = 0.4
            tree.links.new(tex.outputs["Alpha"], clip.inputs[0])
            tree.links.new(clip.outputs[0], out.inputs["Alpha"])
    if normal:
        tex = tree.nodes.new("ShaderNodeTexImage")
        tex.image = normal
        normal.colorspace_settings.name = "Non-Color"
        bump = tree.nodes.new("ShaderNodeNormalMap")
        tree.links.new(tex.outputs["Color"], bump.inputs["Color"])
        tree.links.new(bump.outputs["Normal"], out.inputs["Normal"])
    made_materials[key] = new
    return new


def main():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    for name, (sex, outfit, hair, hair_color, cloth, build) in CAST.items():
        pieces = load(os.path.join(BASES, f"Superhero_{sex}_FullBody.gltf"), only_head=True)
        for piece in pieces:
            for i, m in enumerate(piece.data.materials):
                piece.data.materials[i] = simple(m, hair_color if "Hair" in m.name else WHITE)
        for file, tint in [(os.path.join(OUTFITS, p + ".gltf"), cloth) for p in outfit] + [(os.path.join(HAIR, h + ".gltf"), hair_color) for h in hair]:
            new = load(file)
            made_for = "Female" if os.path.basename(file)[:-5] in ("Hair_BuzzedFemale", "Hair_Long", "Hair_Buns") else "Male"
            if os.path.basename(file).startswith("Hair_") and made_for != sex:  # the male head sits 5 cm higher
                up = 1 if sex == "Male" else -1
                for piece in new:
                    piece.data.transform(Matrix.Translation((0, 0.006 * up, 0.05 * up)))
            for piece in new:
                for i, m in enumerate(piece.data.materials):
                    # skin showing at the hands and neck is never tinted with the clothes
                    piece.data.materials[i] = simple(m, WHITE if "Regular" in m.name else tint)
            pieces += new
        bpy.ops.object.select_all(action="DESELECT")
        for p in pieces:
            p.select_set(True)
        bpy.context.view_layer.objects.active = pieces[0]
        bpy.ops.object.join()
        body = pieces[0]
        body.name = name
        body.data.calc_loop_triangles()
        before = len(body.data.loop_triangles)
        if before > 10000:
            mod = body.modifiers.new("thin", "DECIMATE")
            mod.ratio = 10000 / before
            bpy.ops.object.modifier_apply(modifier=mod.name)
        low = min(v.co.z for v in body.data.vertices)
        k = 1.1 / 1.8  # a 1.8 m person stands 1.1 squares tall
        body.data.transform(Matrix.Translation((0, 0, -low)))
        wide, tall = (1, 1) if build == "dwarf" else build
        if build == "dwarf":
            stout(body.data)
        body.data.transform(Matrix.Diagonal((k * wide, k * wide, k * tall, 1)))
        body.data.calc_loop_triangles()
        print("MADE", name, before, "->", len(body.data.loop_triangles))

    path = os.path.join(HERE, "townsfolk.glb")
    bpy.ops.export_scene.gltf(filepath=path, export_format="GLB", export_animations=False, export_skins=False,
                              export_image_format="WEBP", export_image_quality=82)
    print("WROTE", os.path.getsize(path) // 1024, "KB")


if __name__ == "__main__":
    main()
