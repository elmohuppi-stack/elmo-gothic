"""Gemeinsame Helfer für make_ausschnitt.py: Sammlungen, Quader, Import und Kopien von glTF-Vorlagen."""
import math
import os
import re
import tempfile

import bpy
from mathutils import Matrix, Vector

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
DOWNLOAD = os.path.join(ROOT, "assets-src", "download")
MEGAKIT = os.path.join(DOWNLOAD, "medieval-village-megakit", "x", "Medieval Village MegaKit[Standard]", "glTF")
NATURE = os.path.join(DOWNLOAD, "stylized-nature-megakit", "x")
ROCK = os.path.join(DOWNLOAD, "polyhaven", "rock_moss_set_01", "rock_moss_set_01_1k.gltf")

# Bewuchs braucht weniger Pixel als das Haus, sonst wird der Download zu groß.
SMALL_TEXTURES = re.compile(r"leaf|leaves|bark|grass|flower|rock|mushroom|rough|orm", re.IGNORECASE)
# Diese Bilder brauchen Transparenz und bleiben PNG.
CUTOUT_TEXTURES = re.compile(r"leaf|leaves|grass|flower", re.IGNORECASE)

_templates = {}
_counters = {}
collections = {}


def setup():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    for name in ("Sicht", "Kollision", "Marker", "Vorlagen"):  # Vorlagen werden nicht exportiert
        coll = bpy.data.collections.new(name)
        bpy.context.scene.collection.children.link(coll)
        collections[name] = coll


def link_only(coll, obj):
    for other in obj.users_collection:
        other.objects.unlink(obj)
    coll.objects.link(obj)


def material(name, rgb, roughness=1.0):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    shader = mat.node_tree.nodes["Principled BSDF"]
    shader.inputs["Base Color"].default_value = (*rgb, 1.0)
    shader.inputs["Roughness"].default_value = roughness
    return mat


def mesh_object(coll, name, verts, faces, mat):
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(verts, [], faces)
    mesh.materials.append(mat)
    mesh.update()
    obj = bpy.data.objects.new(name, mesh)
    coll.objects.link(obj)
    return obj


def collision_box(name, center, size):
    bpy.ops.mesh.primitive_cube_add(size=1, location=center)
    obj = bpy.context.active_object
    obj.name = name
    obj.scale = size
    link_only(collections["Kollision"], obj)


def marker(name, location):
    obj = bpy.data.objects.new(name, None)
    obj.location = location
    collections["Marker"].objects.link(obj)


def _base_name(name):
    return re.sub(r"\.\d{3}$", "", name)


def _share_materials(objects):
    """Jede glTF-Datei bringt ihre eigene Kopie von Rinde und Blättern mit. Gleiche Namen werden
    zu einem Material zusammengelegt, sonst landen dieselben Bilder mehrfach in der GLB-Datei."""
    for obj in objects:
        if obj.type != "MESH":
            continue
        for slot in obj.material_slots:
            first = bpy.data.materials.get(_base_name(slot.material.name))
            if first and first != slot.material:
                slot.material = first


def template(path, decimate=None):
    """Importiert eine glTF-Datei genau einmal und gibt ihre Objekte zurück."""
    if path not in _templates:
        before = set(bpy.data.objects)
        bpy.ops.import_scene.gltf(filepath=path)
        objects = [o for o in bpy.data.objects if o not in before]
        for obj in objects:
            link_only(collections["Vorlagen"], obj)
            if decimate and obj.type == "MESH":
                bpy.context.view_layer.objects.active = obj
                mod = obj.modifiers.new("vereinfacht", "DECIMATE")
                mod.ratio = decimate
                bpy.ops.object.modifier_apply(modifier=mod.name)
        _share_materials(objects)
        bpy.context.view_layer.update()
        _templates[path] = objects
    return _templates[path]


def transform(location, rot_z=0.0, scale=1.0):
    """Verschieben, um die Hochachse drehen (Grad) und skalieren als eine Matrix."""
    return (
        Matrix.Translation(Vector(location))
        @ Matrix.Rotation(math.radians(rot_z), 4, "Z")
        @ Matrix.Diagonal((scale, scale, scale, 1.0))
    )


def _named_copy(obj, prefix):
    copy = obj.copy()  # teilt Mesh und Material mit der Vorlage
    if prefix:
        _counters[prefix] = _counters.get(prefix, 0) + 1
        copy.name = f"{prefix}_{_counters[prefix]:04d}"
    collections["Sicht"].objects.link(copy)
    return copy


def place(path, location, rot_z=0.0, scale=1.0, prefix=None):
    """Setzt alle Teile einer Vorlage an eine Stelle. Die Matrix wird direkt gesetzt, weil die
    importierten Objekte Quaternionen verwenden und eine Drehung über rotation_euler ignorieren."""
    source = template(path)
    copies = {obj: _named_copy(obj, prefix) for obj in source}
    for obj, copy in copies.items():
        if obj.parent in copies:
            copy.parent = copies[obj.parent]
        else:
            copy.matrix_world = transform(location, rot_z, scale) @ obj.matrix_world


def place_part(path, index, location, rot_z, scale, prefix, decimate=None, stretch=1.0):
    """Setzt ein einzelnes Mesh aus einer Sammeldatei (z. B. Felsen), ohne seinen Versatz in der Datei."""
    meshes = [o for o in template(path, decimate) if o.type == "MESH"]
    source = meshes[index % len(meshes)]
    copy = _named_copy(source, prefix)
    local = source.matrix_world.copy()
    local.translation = (0.0, 0.0, 0.0)
    tall = Matrix.Diagonal((1.0, 1.0, stretch, 1.0))  # in der Höhe strecken
    copy.matrix_world = Matrix.Translation(Vector(location)) @ tall @ transform((0.0, 0.0, 0.0), rot_z, scale) @ local
    return [abs(d) * scale for d in source.dimensions]


def shrink_textures():
    """Verkleinert große Bilder und speichert alles ohne Transparenz als JPEG, sonst ist der Download zu groß.
    Ein bloßes img.scale bleibt beim Speichern nicht erhalten, weil gepackte Bilder die Originaldaten behalten."""
    tmpdir = tempfile.mkdtemp(prefix="ausschnitt_")
    for img in bpy.data.images:
        width, height = img.size
        if not width:
            continue
        limit = 512 if SMALL_TEXTURES.search(img.name) else 1024
        cutout = CUTOUT_TEXTURES.search(img.name)
        if max(width, height) > limit:
            scale = limit / max(width, height)
            img.scale(max(1, round(width * scale)), max(1, round(height * scale)))
        elif cutout:
            continue
        img.file_format = "PNG" if cutout else "JPEG"
        path = os.path.join(tmpdir, f"{img.name}.{'png' if cutout else 'jpg'}")
        img.filepath_raw = path
        img.save()
        if img.packed_file:
            img.unpack(method="REMOVE")
        img.filepath = path
        img.reload()
