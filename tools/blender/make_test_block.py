"""Erzeugt die Testszene assets-src/world/test_block.blend mit einfachen Formen.

Aufruf (Blender 5.x, ohne Oberfläche):
    /Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup --python tools/blender/make_test_block.py

Drei Sammlungen, nach dem Export getrennt:
- Sicht:      sichtbare Meshes, landen in der GLB-Datei
- Kollision:  einfache Quader, nur für die Physik (werden nicht gezeichnet)
- Marker:     leere Objekte. Der Objektname ist die feste ID (z. B. marker_spawn_test_01).

Blender ist Z-nach-oben, Y-nach-vorn. Die Umrechnung ins Spiel steht in export_world.py.
"""
import os

import bpy

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
OUT = os.path.join(ROOT, "assets-src", "world", "test_block.blend")


def reset_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def collection(name):
    coll = bpy.data.collections.new(name)
    bpy.context.scene.collection.children.link(coll)
    return coll


def material(name, rgb):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (*rgb, 1.0)
    bsdf.inputs["Roughness"].default_value = 0.9
    return mat


def add_to(coll, obj):
    for other in obj.users_collection:
        other.objects.unlink(obj)
    coll.objects.link(obj)
    return obj


def box(coll, name, center, size, mat=None):
    bpy.ops.mesh.primitive_cube_add(size=1, location=center)
    obj = bpy.context.active_object
    obj.name = name
    obj.scale = size
    if mat:
        obj.data.materials.append(mat)
    return add_to(coll, obj)


def marker(coll, name, location):
    bpy.ops.object.empty_add(type="PLAIN_AXES", location=location, radius=0.5)
    obj = bpy.context.active_object
    obj.name = name
    return add_to(coll, obj)


def build():
    reset_scene()
    sicht = collection("Sicht")
    kollision = collection("Kollision")
    markers = collection("Marker")

    ground_mat = material("boden", (0.33, 0.31, 0.27))
    stone_mat = material("stein", (0.42, 0.40, 0.37))
    wood_mat = material("holz", (0.36, 0.24, 0.16))

    # Boden: Oberseite bei z = 0, Quader darunter ist die Kollision.
    box(sicht, "boden_sicht", (0, 0, -0.05), (24, 24, 0.1), ground_mat)
    box(kollision, "boden_kollision", (0, 0, -0.5), (24, 24, 1))

    # Haus: 6 m breit, 5 m tief, 4 m hoch, Eingang zur Straße (-Y) hin.
    box(sicht, "haus_sicht", (0, 2.5, 2), (6, 5, 4), wood_mat)
    box(kollision, "haus_kollision", (0, 2.5, 2), (6, 5, 4))

    # Fels: 2,4 m breit, 1,6 m hoch.
    box(sicht, "fels_sicht", (-5, 3, 0.8), (2.4, 2.4, 1.6), stone_mat)
    box(kollision, "fels_kollision", (-5, 3, 0.8), (2.4, 2.4, 1.6))

    marker(markers, "marker_spawn_test_01", (0, -10, 0))
    marker(markers, "marker_haus_tuer_01", (0, -0.5, 0))
    marker(markers, "marker_fels_01", (-5, 0.5, 0))

    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    bpy.ops.wm.save_as_mainfile(filepath=OUT)
    print("GESCHRIEBEN", OUT)


build()
