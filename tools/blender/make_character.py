"""Baut die Spielfigur aus Basisfigur und Kleidung.

Aufruf (Blender 5.x, ohne Oberfläche):
    /Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup --python tools/blender/make_character.py -- player
    (ebenso „-- npc_foreman“; die Figuren stehen unten in CHARACTERS)

Quellen:
- assets-src/character/            Basisfigur (Universal Base Characters)
- assets-src/download/…/Legacy/    Bauernkleidung. Nur die Legacy-Fassung passt zum Skelett dieser Basisfigur.
- assets-src/download/universal-base-characters/  Frisur und Bart (Universal Base Characters, Standard)

Ergebnis: public/assets/models/character/<Name>.glb mit einem Skelett, ohne Animationen.
Von der Basisfigur bleibt nur der Kopf. Arme und Hände bringt die Kleidung mit.
Dazu kommen Frisur und Bart. Figuren unterscheiden sich in Kleiderfarbe, Frisur und Haarfarbe.
"""
import os
import sys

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
HAIR_DIR = os.path.join(
    ROOT, "assets-src", "download", "universal-base-characters", "x", "Universal Base Characters[Standard]",
    "Hairstyles", "Rigged to Head Bone", "glTF (Godot -Unreal)",
)
# Haarfarben linear, werden mit der grauen Haartextur multipliziert.
BROWN = ((0.17, 0.095, 0.05, 1.0), (0.05, 0.028, 0.015, 1.0))  # Haare, Brauen
GREY = ((0.55, 0.53, 0.5, 1.0), (0.22, 0.21, 0.2, 1.0))
# Je Figur: Farbfassung der Bauernkleidung, Frisur aus dem Paket, Haarfarbe.
CHARACTERS = {
    "player": {"cloth": "T_Peasant_2_BaseColor.png", "hair": "Hair_SimpleParted", "color": BROWN},
    # Wenzel: älter, grau und kurz geschoren, im hellen Hemd. Von weitem nicht mit dem Spieler zu verwechseln.
    "npc_foreman": {"cloth": "T_Peasant_BaseColor.png", "hair": "Hair_Buzzed", "color": GREY},
}
NAME = sys.argv[sys.argv.index("--") + 1] if "--" in sys.argv else "player"
LOOK = CHARACTERS[NAME]
REPLACE = {"T_Peasant_BaseColor.png": LOOK["cloth"]}
# Meshname im Spiel: Datei im Frisurenpaket. CharacterView rechnet "hair" nicht zur Körpergröße.
HAIR = {"hair": LOOK["hair"], "beard": "Hair_Beard"}
HAIR_TINT, BROW_COLOR = LOOK["color"]
OUT = os.path.join(ROOT, "public", "assets", "models", "character", f"{NAME}.glb")

HEAD_BONES = ("head", "neck_01")
TEXTURE_SIZE = 1024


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


def attach(objects, skeleton):
    """Hängt Meshes an das Skelett der Figur und verwirft ihr eigenes."""
    meshes = [obj for obj in objects if obj.type == "MESH" and obj.vertex_groups]
    for mesh in meshes:
        mesh.parent = skeleton
        for modifier in mesh.modifiers:
            if modifier.type == "ARMATURE":
                modifier.object = skeleton
    for obj in objects:
        if obj.type == "ARMATURE":
            bpy.data.objects.remove(obj)
    return meshes


def tint(material):
    """Färbt die graue Haartextur; der Export schreibt daraus baseColorFactor."""
    tree = material.node_tree
    shader = bsdf(material)
    source = shader.inputs["Base Color"].links[0].from_socket
    while source.node.type != "TEX_IMAGE":  # Eckfarben-Mischung überspringen
        source = next(
            link.from_socket for socket in source.node.inputs for link in socket.links
            if link.from_node.type != "VERTEX_COLOR"
        )
    mix = tree.nodes.new("ShaderNodeMix")
    mix.data_type = "RGBA"
    mix.blend_type = "MULTIPLY"
    mix.inputs[0].default_value = 1.0
    tree.links.new(source, mix.inputs[6])
    mix.inputs[7].default_value = HAIR_TINT
    tree.links.new(mix.outputs[2], shader.inputs["Base Color"])
    for name, value in (("Roughness", 0.8), ("Metallic", 0.0)):
        for link in list(shader.inputs[name].links):
            tree.links.remove(link)
        shader.inputs[name].default_value = value


def merge_duplicate_images(names):
    """Haare und Bart bringen dieselben Texturen mit, gespeichert werden sie einmal."""
    first = {}
    for image in names:
        key = os.path.basename(image.filepath)
        if key in first:
            image.user_remap(first[key])
        else:
            first[key] = image


def main():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    base = load(BASE)
    skeleton = next(obj for obj in base if obj.type == "ARMATURE")
    outfit = load(OUTFIT)

    for mesh in [obj for obj in base if obj.type == "MESH" and obj.vertex_groups]:
        if any(slot.material.name == "MI_Superhero_Male" for slot in mesh.material_slots):
            keep_head(mesh)

    attach(outfit, skeleton)
    hair_materials = set()
    before = set(bpy.data.images)
    for name, file in HAIR.items():
        meshes = attach(load(os.path.join(HAIR_DIR, file + ".gltf")), skeleton)
        if len(meshes) != 1:
            raise SystemExit(f"{file}: ein Mesh erwartet, gefunden {len(meshes)}")
        meshes[0].name = name
        hair_materials.update(slot.material for slot in meshes[0].material_slots)
    merge_duplicate_images(sorted(set(bpy.data.images) - before, key=lambda image: image.name))
    # Der Importer legt Hilfskugeln für die Knochenanzeige an.
    for obj in list(bpy.data.objects):
        if obj.type == "MESH" and not obj.vertex_groups:
            bpy.data.objects.remove(obj)

    for image in bpy.data.images:
        if image.source == "FILE" and not os.path.isfile(bpy.path.abspath(image.filepath)):
            find_texture(image)

    for material in hair_materials:
        tint(material)

    brows = [m for m in bpy.data.materials if m.name.startswith("MI_Hair") and m not in hair_materials and m.users]
    for material in brows:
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
