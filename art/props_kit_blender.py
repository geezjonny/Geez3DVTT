"""Props from Quaternius' free Fantasy Props MegaKit, named after the table's prop kinds. Writes props_kit.glb next to this file.

blender -b --factory-startup --python-exit-code 1 -P art/props_kit_blender.py -- <folder holding the unzipped packs>
Sizes are left as the pack made them; js/vtt/glbart.js fits each one to the spot its table prop takes.
"""
import os
import sys

import bpy

HERE = os.path.dirname(os.path.abspath(__file__))
sys.dont_write_bytecode = True
sys.path.insert(0, HERE)
from townsfolk_blender import PACKS, WHITE, simple  # noqa: E402

KIT = os.path.join(PACKS, "Fantasy Props MegaKit[Standard]", "Exports", "glTF")
PROPS = {  # table prop kind: pack file(s)
    "table": ["Table_Large"], "chair": ["Chair_1"], "stool": ["Stool"], "bench": ["Bench"], "bed": ["Bed_Twin1"],
    "bookshelf": ["Bookcase_2"], "wardrobe": ["Cabinet"], "nightstand": ["Nightstand_Shelf"], "lectern": ["BookStand"],
    "desk": ["Workbench_Drawers"], "workbench": ["Workbench"], "barrel": ["Barrel"], "keg_rack": ["Barrel_Holder"],
    "crate": ["Crate_Wooden"], "strongbox": ["Crate_Metal"], "chest": ["Chest_Wood"], "sacks": ["Bag"],
    "potion_shelf": ["Shelf_Small_Bottles"], "cauldron": ["Cauldron"], "book_pile": ["Book_Stack_1"],
    "banner": ["Banner_1", "Banner_1_Cloth"], "anvil": ["Anvil_Log"], "weapon_rack": ["WeaponStand"],
    "grindstone": ["Whetstone"], "market_stall": ["Stall_Empty"], "cart": ["Stall_Cart_Empty"], "rope_coil": ["Rope_1"],
    "iron_cage": ["Cage_Small"],
}

bpy.ops.wm.read_factory_settings(use_empty=True)
for kind, files in PROPS.items():
    meshes = []
    for file in files:
        before = set(bpy.data.objects)
        bpy.ops.import_scene.gltf(filepath=os.path.join(KIT, file + ".gltf"))
        new = [o for o in bpy.data.objects if o not in before]
        bpy.context.view_layer.update()
        for o in [o for o in new if o.type == "MESH" and o.data.materials]:  # not the importer's bone helper ball
            mesh = o.data.copy()
            mesh.transform(o.matrix_world)
            for i, m in enumerate(mesh.materials):
                mesh.materials[i] = simple(m, (0.35, 0.34, 0.36) if "Metal" in m.name else WHITE)  # no reflections here, so metal is darkened
            meshes.append(bpy.data.objects.new("part", mesh))
            meshes[-1]["lid"] = "Lid" in o.name
            bpy.context.collection.objects.link(meshes[-1])
        for o in new:
            bpy.data.objects.remove(o)
    # a lid stays its own piece, "<kind>_lid", so the table can swing it
    for name, group in ((kind, [o for o in meshes if not o["lid"]]), (kind + "_lid", [o for o in meshes if o["lid"]])):
        if not group:
            continue
        bpy.ops.object.select_all(action="DESELECT")
        for o in group:
            o.select_set(True)
        bpy.context.view_layer.objects.active = group[0]
        if len(group) > 1:
            bpy.ops.object.join()
        prop = group[0]
        prop.name = name
        prop.data.calc_loop_triangles()
        count = len(prop.data.loop_triangles)
        if count > 3000:
            mod = prop.modifiers.new("thin", "DECIMATE")
            mod.ratio = 3000 / count
            bpy.ops.object.modifier_apply(modifier=mod.name)
        print("PROP", name, count)

path = os.path.join(HERE, "props_kit.glb")
bpy.ops.export_scene.gltf(filepath=path, export_format="GLB", export_animations=False, export_image_format="WEBP", export_image_quality=82,
                          export_vertex_color="ACTIVE", export_all_vertex_colors=False)  # the banner is dyed on its corners
print("WROTE", os.path.getsize(path) // 1024, "KB")
