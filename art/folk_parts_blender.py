"""The Quaternius pieces the character creator mixes. Writes folk_parts.glb next to this file.

blender -b --factory-startup --python-exit-code 1 -P art/folk_parts_blender.py -- <folder holding the two unzipped packs>
Every piece is frozen in the same standing pose, in metres, so any of one body fit together without a skeleton.
Names must match partNames() in js/vtt/folk.js.
"""
import os
import sys

import bpy
from mathutils import Matrix

HERE = os.path.dirname(os.path.abspath(__file__))
sys.dont_write_bytecode = True
sys.path.insert(0, HERE)
from townsfolk_blender import BASES, HAIR, OUTFITS, PACKS, WHITE, load, simple  # noqa: E402

RACES = os.path.join(PACKS, "Characters - Fantasy Races Kit", "Characters - Fantasy Races Kit[Standard]", "Exports", "GLB (Godot-Unreal)")
BEASTS = os.path.join(PACKS, "Bestiary - Dungeon Monsters Kit", "Bestiary - Dungeon Monsters Kit[Standard]", "Exports", "GLB (Godot-Unreal)")


def finish(parts, name, budget):
    """Join the parts into one named piece with shrunk textures, thinned to the triangle budget."""
    for part in parts:
        for i, m in enumerate(part.data.materials):
            part.data.materials[i] = simple(m, WHITE)
    bpy.ops.object.select_all(action="DESELECT")
    for part in parts:
        part.select_set(True)
    bpy.context.view_layer.objects.active = parts[0]
    if len(parts) > 1:
        bpy.ops.object.join()
    piece = parts[0]
    piece.name = name
    piece.data.calc_loop_triangles()
    before = len(piece.data.loop_triangles)
    if before > budget:
        mod = piece.modifiers.new("thin", "DECIMATE")
        mod.ratio = budget / before
        bpy.ops.object.modifier_apply(modifier=mod.name)
    return piece

PIECES = {}
for sex, Sex in (("male", "Male"), ("female", "Female")):
    PIECES[f"{sex}_head"] = (os.path.join(BASES, f"Superhero_{Sex}_FullBody.gltf"), True, 4000)
    boots = "Feet_Boots" if Sex == "Male" else "Feet"
    pauldron = "Acc_Pauldron" if Sex == "Male" else "Acc_Pauldrons"
    for slot, file in (("body", "Body"), ("arms", "Arms"), ("legs", "Legs")):
        for outfit in ("Ranger", "Peasant"):
            PIECES[f"{sex}_{outfit.lower()}_{slot}"] = (os.path.join(OUTFITS, f"{Sex}_{outfit}_{file}.gltf"), False, 3000)
    PIECES[f"{sex}_ranger_feet"] = (os.path.join(OUTFITS, f"{Sex}_Ranger_{boots}.gltf"), False, 2500)
    PIECES[f"{sex}_peasant_feet"] = (os.path.join(OUTFITS, f"{Sex}_Peasant_Feet.gltf"), False, 2500)
    PIECES[f"{sex}_hood"] = (os.path.join(OUTFITS, f"{Sex}_Ranger_Head_Hood.gltf"), False, 1500)
    PIECES[f"{sex}_pauldron"] = (os.path.join(OUTFITS, f"{Sex}_Ranger_{pauldron}.gltf"), False, 1000)
for name, file in (("parted", "Hair_SimpleParted"), ("buzzed", "Hair_Buzzed"), ("cropped", "Hair_BuzzedFemale"), ("long", "Hair_Long"), ("buns", "Hair_Buns"), ("beard", "Hair_Beard")):
    PIECES[f"hair_{name}"] = (os.path.join(HAIR, file + ".gltf"), False, 2500)

bpy.ops.wm.read_factory_settings(use_empty=True)
for name, (path, is_base, budget) in PIECES.items():
    finish(load(path, only_head=is_base), name, budget)

# elf and orc: their head, eyes and own hair on the human outfits. The female race rig holds its head further back.
for race in ("Elf", "Orc"):
    for Sex in ("Male", "Female"):
        parts = {p["source"].rsplit("_", 1)[-1]: p for p in load(os.path.join(RACES, f"{race}_{Sex}.glb"), only_head=True)}
        shift = Matrix.Translation((0, -0.053, 0.016) if Sex == "Female" else (0, 0, 0))
        for part in parts.values():
            part.data.transform(shift)
        key = f"{race.lower()}_{Sex.lower()}"
        finish([parts["Body"], parts["Eyes"]], f"{key}_head", 4500)
        finish([parts["Hair"]], f"{key}_hair", 2500)
        for slot, part in parts.items():
            if slot not in ("Body", "Eyes", "Hair"):
                bpy.data.objects.remove(part)

# monsters: their own bodies, gear kept apart so it can be taken off
for beast, budgets in (("Imp", {"Body": 8000, "Shorts": 1200, "Mace": 1500, "Chains": 1500, "SpikedCollar": 1000}),
                       ("Puglin", {"Body": 6000, "Stick": 800, "Tusks": 500})):
    parts = {p["source"].rsplit("_", 1)[-1]: p for p in load(os.path.join(BEASTS, f"{beast}.glb"))}
    assert set(parts) == set(budgets), (beast, sorted(parts))
    for slot, budget in budgets.items():
        finish([parts[slot]], f"{beast.lower()}_{slot.lower()}", budget)

path = os.path.join(HERE, "folk_parts.glb")
bpy.ops.export_scene.gltf(filepath=path, export_format="GLB", export_animations=False, export_skins=False,
                          export_image_format="WEBP", export_image_quality=82)
print("WROTE", os.path.getsize(path) // 1024, "KB")
