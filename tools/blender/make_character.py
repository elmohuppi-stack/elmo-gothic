"""Baut die Spielfigur aus Basisfigur und Kleidung.

Aufruf (Blender 5.x, ohne Oberfläche):
    /Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup --python tools/blender/make_character.py

Quellen:
- assets-src/character/            Basisfigur (Universal Base Characters)
- assets-src/download/…/Legacy/    Bauernkleidung. Nur die Legacy-Fassung passt zum Skelett dieser Basisfigur.

Ergebnis: public/assets/models/character/player.glb mit einem Skelett, ohne Animationen.
Von der Basisfigur bleibt nur der Kopf. Arme und Hände bringt die Kleidung mit.
"""
import os

import bmesh
import bpy

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
BASE = os.path.join(ROOT, "assets-src", "character", "Superhero_Male_FullBody.gltf")
PACK = os.path.join(
    ROOT, "assets-src", "download", "modular-character-outfits-fantasy", "x",
    "Modular Character Outfits - Fantasy[Standard]",
)
OUTFIT = os.path.join(PACK, "Legacy", "Exports", "glTF (Godot-Unreal)", "Outfits", "Male_Peasant.gltf")
# Die Legacy-Datei nennt Texturen, die nicht neben ihr liegen.
TEXTURE_DIRS = [os.path.join(PACK, "Textures", folder) for folder in ("Peasant", "Base")]
# Zweite Farbe der Bauernkleidung (braun).
REPLACE = {"T_Peasant_BaseColor.png": "T_Peasant_2_BaseColor.png"}
OUT = os.path.join(ROOT, "public", "assets", "models", "character", "player.glb")

HEAD_BONES = ("head", "neck_01")
TEXTURE_SIZE = 1024
BROW_COLOR = (0.05, 0.028, 0.015, 1.0)  # linear


def load(path):
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=path)
    return [obj for obj in bpy.data.objects if obj not in before]


def bsdf(material):
    return next(node for node in material.node_tree.nodes if node.type == "BSDF_PRINCIPLED")


def keep_head(mesh):
    """Löscht am Körper alle Punkte, deren stärkster Knochen nicht zum Kopf gehört."""
    names = {group.index: group.name.lower() for group in mesh.vertex_groups}
    edit = bmesh.new()
    edit.from_mesh(mesh.data)
    weights = edit.verts.layers.deform.active
    drop = [
        vert for vert in edit.verts
        if not vert[weights] or not names[max(vert[weights].items(), key=lambda item: item[1])[0]].startswith(HEAD_BONES)
    ]
    bmesh.ops.delete(edit, geom=drop, context="VERTS")
    edit.to_mesh(mesh.data)
    edit.free()


def find_texture(image):
    name = os.path.basename(image.filepath)
    name = REPLACE.get(name, name)
    for folder in TEXTURE_DIRS:
        path = os.path.join(folder, name)
        if os.path.isfile(path):
            image.filepath = path
            image.name = os.path.splitext(name)[0]
            image.reload()
            return
    raise SystemExit(f"Textur fehlt: {name}")


def main():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    base = load(BASE)
    skeleton = next(obj for obj in base if obj.type == "ARMATURE")
    outfit = load(OUTFIT)

    for mesh in [obj for obj in base if obj.type == "MESH" and obj.vertex_groups]:
        if any(slot.material.name == "MI_Superhero_Male" for slot in mesh.material_slots):
            keep_head(mesh)

    # Kleidung an das Skelett der Figur hängen, ihr eigenes verwerfen.
    for mesh in [obj for obj in outfit if obj.type == "MESH" and obj.vertex_groups]:
        mesh.parent = skeleton
        for modifier in mesh.modifiers:
            if modifier.type == "ARMATURE":
                modifier.object = skeleton
    for obj in outfit:
        if obj.type == "ARMATURE":
            bpy.data.objects.remove(obj)
    # Der Importer legt Hilfskugeln für die Knochenanzeige an.
    for obj in list(bpy.data.objects):
        if obj.type == "MESH" and not obj.vertex_groups:
            bpy.data.objects.remove(obj)

    for image in bpy.data.images:
        if image.source == "FILE" and not os.path.isfile(bpy.path.abspath(image.filepath)):
            find_texture(image)

    for material in [m for m in bpy.data.materials if m.name.startswith("MI_Hair")]:
        shader = bsdf(material)
        for socket in ("Base Color", "Normal"):
            for link in list(shader.inputs[socket].links):
                material.node_tree.links.remove(link)
        shader.inputs["Base Color"].default_value = BROW_COLOR
        shader.inputs["Roughness"].default_value = 0.9

    for image in bpy.data.images:
        width, height = image.size
        if max(width, height) > TEXTURE_SIZE:
            image.scale(TEXTURE_SIZE, TEXTURE_SIZE)

    for mesh in bpy.data.meshes:
        while len(mesh.uv_layers) > 1:
            mesh.uv_layers.remove(mesh.uv_layers[-1])

    bpy.ops.export_scene.gltf(
        filepath=OUT,
        export_format="GLB",
        export_yup=True,
        export_animations=False,
        export_morph=False,
        export_vertex_color="NONE",
        export_image_format="JPEG",
        export_jpeg_quality=85,
    )


main()
