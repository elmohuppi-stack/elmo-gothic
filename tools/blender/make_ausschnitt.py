"""Erzeugt den Ausschnitt v1 (assets-src/world/ausschnitt_v1.blend).

Aufruf (Blender 5.x, ohne Oberfläche):
    /Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup --python tools/blender/make_ausschnitt.py

Inhalt: 80 × 80 m Boden, Weg von Süden zur Tür, ein Haus aus Teilen der
Medieval Village MegaKit (CC0, Quaternius), Tannen und Felsen von Poly Haven
(CC0). Ein Dachstuhl ist einfach aus Flächen gebaut. Ein Bach läuft Nord-Süd
westlich des Hauses als sichtbare Furt ohne Kollision.
Sammlungen wie in make_test_block.py: Sicht, Kollision, Marker.
"""
import math
import os
import random
import tempfile

import bmesh
import bpy
from mathutils import Vector

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
DOWNLOAD = os.path.join(ROOT, "assets-src", "download")
MEGAKIT = os.path.join(DOWNLOAD, "medieval-village-megakit", "x", "Medieval Village MegaKit[Standard]", "glTF")
TREE = os.path.join(DOWNLOAD, "polyhaven", "fir_sapling", "fir_sapling_1k.gltf")
ROCK = os.path.join(DOWNLOAD, "polyhaven", "rock_moss_set_01", "rock_moss_set_01_1k.gltf")
OUT = os.path.join(ROOT, "assets-src", "world", "ausschnitt_v1.blend")

HOUSE_X = 4.0  # halbe Breite des Hauses
HOUSE_D = 6.0  # Tiefe, Haus liegt zwischen y 0 und 6
WALL_H = 3.12
DOOR_X = 1.0  # Mitte der Tür an der Vorderseite (y = 0)


def collection(name):
    coll = bpy.data.collections.new(name)
    bpy.context.scene.collection.children.link(coll)
    return coll


def decimate(obj, ratio):
    """Vereinfacht die Vorlage dauerhaft. Sonst ist der Download zu groß."""
    bpy.context.view_layer.objects.active = obj
    for other in bpy.context.selected_objects:
        other.select_set(False)
    obj.select_set(True)
    mod = obj.modifiers.new("vereinfacht", "DECIMATE")
    mod.ratio = ratio
    bpy.ops.object.modifier_apply(modifier=mod.name)
    obj.select_set(False)


def shrink_textures():
    """Verkleinert große Bilder und legt die kleinere Fassung als eigene Datei ab.
    Ein bloßes img.scale bleibt beim Speichern nicht erhalten, weil gepackte Bilder die Originaldaten behalten."""
    tmpdir = tempfile.mkdtemp(prefix="ausschnitt_")
    for img in bpy.data.images:
        width, height = img.size
        if max(width, height) <= MAX_TEXTURE:
            continue
        scale = MAX_TEXTURE / max(width, height)
        img.scale(max(1, round(width * scale)), max(1, round(height * scale)))
        img.file_format = "PNG"
        path = os.path.join(tmpdir, f"{img.name}.png")
        img.filepath_raw = path
        img.save()
        img.unpack(method="REMOVE")
        img.filepath = path
        img.reload()


def link_only(coll, obj):
    for other in obj.users_collection:
        other.objects.unlink(obj)
    coll.objects.link(obj)


def material(name, rgb):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    mat.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = (*rgb, 1.0)
    return mat


def box(coll, name, center, size, mat=None):
    bpy.ops.mesh.primitive_cube_add(size=1, location=center)
    obj = bpy.context.active_object
    obj.name = name
    obj.scale = size
    if mat:
        obj.data.materials.append(mat)
    link_only(coll, obj)
    return obj


def marker(coll, name, location):
    bpy.ops.object.empty_add(type="PLAIN_AXES", location=location, radius=0.5)
    obj = bpy.context.active_object
    obj.name = name
    link_only(coll, obj)


TEMPLATES = {}
TEMPLATE_COLL = None
# Vereinfachungsfaktor je Vorlage: die Poly-Haven-Modelle sind sehr dicht.
DECIMATE = {ROCK: 0.01, TREE: 0.02}
MAX_TEXTURE = 1024  # Pixel je Kante, sonst wird der Download zu groß


def import_place(coll, path, location, rot_z=0.0, scale=1.0):
    """Setzt ein glTF an eine Stelle. Jede Datei wird nur einmal importiert und danach
    als Kopie mit geteilten Daten gesetzt, sonst wächst die .blend-Datei mit jeder Kopie."""
    if path not in TEMPLATES:
        before = set(bpy.data.objects)
        bpy.ops.import_scene.gltf(filepath=path)
        TEMPLATES[path] = [o for o in bpy.data.objects if o not in before]
        for obj in TEMPLATES[path]:
            link_only(TEMPLATE_COLL, obj)
            if path in DECIMATE and obj.type == "MESH":
                decimate(obj, DECIMATE[path])
    source = TEMPLATES[path]
    copies = {}
    for obj in source:
        copy = obj.copy()  # teilt Mesh und Material mit der Vorlage
        coll.objects.link(copy)
        copies[obj] = copy
    for obj in source:
        if obj.parent in copies:
            copies[obj].parent = copies[obj.parent]
            copies[obj].matrix_parent_inverse = obj.matrix_parent_inverse.copy()
    roots = [copies[o] for o in source if o.parent is None]
    for root in roots:
        root.location = Vector(location)
        root.rotation_euler = (0.0, 0.0, math.radians(rot_z))
        root.scale = (scale, scale, scale)
    return roots


def wall_panels(coll, mega_wall, mega_door):
    # Vorderseite (y = 0): vier Felder, eines mit Rundbogentür.
    for x, path in [(-3.0, mega_wall), (-1.0, mega_wall), (DOOR_X, mega_door), (3.0, mega_wall)]:
        import_place(coll, path, (x, 0.0, 0.0), rot_z=0.0)
    # Rückseite (y = 6): drei Felder mit gedrehter Wand.
    for x in (-3.0, -1.0, 1.0, 3.0):
        import_place(coll, mega_wall, (x, HOUSE_D, 0.0), rot_z=180.0)
    # Seiten (x = ±4): je drei Felder entlang y, gedreht um 90°.
    for x, rot in ((-HOUSE_X, 90.0), (HOUSE_X, -90.0)):
        for y in (1.0, 3.0, 5.0):
            import_place(coll, mega_wall, (x, y, 0.0), rot_z=rot)


def gable_roof(coll, mat):
    """Satteldach aus zwei Flächen, Firstrichtung entlang y."""
    bpy.ops.mesh.primitive_plane_add(size=1)
    obj = bpy.context.active_object
    obj.name = "dach_sicht"
    mesh = obj.data
    bm = bmesh.new()
    overhang = 0.5
    eave = WALL_H
    ridge = WALL_H + 2.2
    x0, x1 = -HOUSE_X - overhang, HOUSE_X + overhang
    y0, y1 = -overhang, HOUSE_D + overhang
    corners = [
        bm.verts.new((x0, y0, eave)),
        bm.verts.new((x1, y0, eave)),
        bm.verts.new((x1, y1, eave)),
        bm.verts.new((x0, y1, eave)),
        bm.verts.new((0.0, y0, ridge)),
        bm.verts.new((0.0, y1, ridge)),
    ]
    bm.faces.new([corners[0], corners[1], corners[4]])
    bm.faces.new([corners[2], corners[3], corners[5]])
    bm.faces.new([corners[0], corners[4], corners[5], corners[3]])
    bm.faces.new([corners[1], corners[2], corners[5], corners[4]])
    bm.to_mesh(mesh)
    bm.free()
    mesh.materials.append(mat)
    obj.data.update()
    link_only(coll, obj)


def house_collision(kol):
    # Vier Wände mit Lücke an der Tür. Der Dachstuhl ist nur sichtbar.
    z_mid = WALL_H / 2
    # Türöffnung von x = 0,44 bis 1,56 (Türbreite 1,12 m, Mitte bei DOOR_X).
    box(kol, "haus_wand_vorn_links_kollision", (-1.78, 0.2, z_mid), (4.44, 0.4, WALL_H))
    box(kol, "haus_wand_vorn_rechts_kollision", (2.78, 0.2, z_mid), (2.44, 0.4, WALL_H))
    box(kol, "haus_wand_west_kollision", (-HOUSE_X - 0.2, HOUSE_D / 2, z_mid), (0.4, HOUSE_D, WALL_H))
    box(kol, "haus_wand_ost_kollision", (HOUSE_X + 0.2, HOUSE_D / 2, z_mid), (0.4, HOUSE_D, WALL_H))
    box(kol, "haus_wand_hinten_kollision", (0.0, HOUSE_D + 0.2, z_mid), (2 * HOUSE_X, 0.4, WALL_H))


VALLEY = 240.0  # Kantenlänge des Tals in Metern, Mitte bei (0, 0)
# Grobe Hügel an der Talgrenze: (Name, Mitte, Größe). Höhe ist die dritte Zahl der Größe.
HILLS = [
    ("huegel_nord", (0.0, 105.0, 6.0), (240.0, 30.0, 12.0)),
    ("huegel_ost", (105.0, -20.0, 5.0), (30.0, 50.0, 10.0)),
]
STREAM_W = 3.0  # Breite des Bachs in Metern
STREAM_Y = 40.0  # Der Bach läuft von y = -40 bis y = +40 (Nord-Süd)


def stream_x(y):
    """Mittellinie des Bachs: leichte Mäander, x zwischen -25 und -19."""
    return -22.0 + 3.0 * math.sin(y / 9.0)


def stream_gap(x, y):
    """Abstand von (x, y) zur Bachmitte. Bäume und Felsen bleiben daneben."""
    return abs(x - stream_x(y))


def stream(coll, mat):
    """Wasserfläche als Streifen entlang der Mittellinie. Ohne Kollision: der Bach ist furtbar.
    Nur sichtbar, damit Figur und Kamera nicht an einer unsichtbaren Wand hängen bleiben."""
    bpy.ops.mesh.primitive_plane_add(size=1)
    obj = bpy.context.active_object
    obj.name = "bach_sicht"
    mesh = obj.data
    bm = bmesh.new()
    rows = []
    steps = 40
    for i in range(steps + 1):
        y = -STREAM_Y + 2 * STREAM_Y * i / steps
        cx = stream_x(y)
        rows.append(
            (bm.verts.new((cx - STREAM_W / 2, y, 0.03)), bm.verts.new((cx + STREAM_W / 2, y, 0.03)))
        )
    for (l0, r0), (l1, r1) in zip(rows, rows[1:]):
        bm.faces.new([l0, r0, r1, l1])
    bm.to_mesh(mesh)
    bm.free()
    mesh.materials.append(mat)
    mesh.update()
    link_only(coll, obj)


def scatter(count, rng, taken, min_r, max_r, min_gap):
    spots = []
    tries = 0
    while len(spots) < count and tries < 5000:
        tries += 1
        r = rng.uniform(min_r, max_r)
        a = rng.uniform(0, 2 * math.pi)
        x, y = r * math.cos(a), r * math.sin(a)
        if abs(x - DOOR_X) < 2.6 and y < 2:  # Weg und Vorplatz frei halten
            continue
        if abs(x) < HOUSE_X + 1.5 and -1.5 < y < HOUSE_D + 1.5:  # Haus frei halten
            continue
        if stream_gap(x, y) < STREAM_W / 2 + 1.0:  # Bach frei halten
            continue
        if any(math.hypot(x - sx, y - sy) < min_gap for sx, sy in spots + taken):
            continue
        spots.append((x, y))
    return spots


def build():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sicht = collection("Sicht")
    kollision = collection("Kollision")
    markers = collection("Marker")
    global TEMPLATE_COLL
    TEMPLATE_COLL = collection("Vorlagen")  # nicht exportiert

    ground_mat = material("boden", (0.33, 0.31, 0.27))
    path_mat = material("weg", (0.30, 0.25, 0.18))
    roof_mat = material("dach", (0.22, 0.16, 0.11))

    # Tal: Boden bis an den Rand, Weg bis zur Südkante, zwei grobe Hügel als Begrenzung.
    box(sicht, "boden_sicht", (0, 0, -0.05), (VALLEY, VALLEY, 0.1), ground_mat)
    box(kollision, "boden_kollision", (0, 0, -0.5), (VALLEY, VALLEY, 1))
    box(sicht, "weg_sicht", (DOOR_X, -VALLEY / 4, 0.02), (2.0, VALLEY / 2, 0.04), path_mat)
    hill_mat = material("huegel", (0.28, 0.27, 0.22))
    # Nordkante und Osthügel: Sicht und Kollision gleich, damit man nicht am Rand verschwindet.
    for name, center, size in HILLS:
        box(sicht, f"{name}_sicht", center, size, hill_mat)
        box(kollision, f"{name}_kollision", center, size)
    stream(sicht, material("wasser", (0.12, 0.2, 0.22)))

    # Haus
    wall = os.path.join(MEGAKIT, "Wall_Plaster_Straight.gltf")
    door_wall = os.path.join(MEGAKIT, "Wall_UnevenBrick_Door_Round.gltf")
    wall_panels(sicht, wall, door_wall)
    gable_roof(sicht, roof_mat)
    house_collision(kollision)

    # Fenster mittig an der Ostseite
    window = os.path.join(MEGAKIT, "Window_Wide_Round1.gltf")
    import_place(sicht, window, (HOUSE_X + 0.1, 3.0, 1.4), rot_z=-90.0)

    rng = random.Random(7)
    tree_spots = scatter(24, rng, [], 9.0, 36.0, 3.6)
    rock_spots = scatter(6, rng, tree_spots, 8.0, 34.0, 5.0)

    for i, (x, y) in enumerate(tree_spots, start=1):
        import_place(sicht, TREE, (x, y, 0.0), rot_z=rng.uniform(0, 360), scale=2.2)
        box(kollision, f"baum_{i:02d}_kollision", (x, y, 1.5), (0.7, 0.7, 3.0))

    for i, (x, y) in enumerate(rock_spots, start=1):
        import_place(sicht, ROCK, (x, y, 0.26), rot_z=rng.uniform(0, 360), scale=0.4)
        box(kollision, f"fels_{i:02d}_kollision", (x, y, 0.45), (2.4, 2.0, 0.9))

    marker(markers, "marker_spawn_01", (DOOR_X, -34.0, 0.0))
    marker(markers, "marker_haus_tuer_01", (DOOR_X, -0.6, 0.0))
    marker(markers, "marker_weg_mitte_01", (DOOR_X, -17.0, 0.0))

    shrink_textures()
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    bpy.ops.wm.save_as_mainfile(filepath=OUT)
    print("GESCHRIEBEN", OUT, "Bäume", len(tree_spots), "Felsen", len(rock_spots))


build()
