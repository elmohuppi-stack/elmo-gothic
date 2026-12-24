"""Höhleneingang (Felsen um eine dunkle Öffnung), Feuerstelle und die Marker für Quest 1."""
import math
import random

import bpy

from ausschnitt_bewuchs import nature
from ausschnitt_gelaende import height
from ausschnitt_orte import AXE, CAMP, CAVE, NPC, OUT, SIDE, WOLF, by_cave, cleared
from ausschnitt_teile import ROCK, collections, collision_box, marker, material, mesh_object, place, place_part, template

SOFT = ("baum_", "busch_", "gras_", "stein_", "fels_")


def clear_places():
    """Räumt nachträglich frei, damit sich der übrige Wald nicht verschiebt."""
    for coll, prefixes in (("Sicht", SOFT), ("Kollision", ("baum_", "fels_"))):
        for obj in list(collections[coll].objects):
            at = obj.matrix_world.translation if coll == "Sicht" else obj.location
            if obj.name.startswith(prefixes) and cleared(at.x, at.y):
                bpy.data.objects.remove(obj, do_unlink=True)


def rock(number, spot, z, size, turn, solid=True, tall=1.0):
    """Ein Fels mit `size` Metern größter Breite, `tall` streckt ihn in die Höhe."""
    source = [o for o in template(ROCK, 0.012) if o.type == "MESH"]
    base = source[number % len(source)]
    scale = size / max(base.dimensions.x, base.dimensions.y)
    place_part(ROCK, number, (spot[0], spot[1], z), turn, scale, "hoehle", decimate=0.012, stretch=tall)
    if solid:
        side = 0.55 * size
        collision_box(f"hoehle_fels_{number:02d}_kollision", (spot[0], spot[1], z + 1.5), (side, side, 3.0))


def cave():
    z = height(*CAVE)
    # Zwei hohe Pfeiler, Schultern zum Hang, ein Sturz darüber und Fels dahinter.
    rock(1, by_cave(-0.4, -2.7), z + 0.5, 2.8, 20.0, tall=2.3)
    rock(2, by_cave(-0.4, 2.7), z + 0.5, 2.6, 200.0, tall=2.4)
    rock(3, by_cave(-0.8, -4.9), z + 0.3, 3.6, 95.0, tall=1.6)
    rock(4, by_cave(-0.8, 4.9), z + 0.3, 3.8, 310.0, tall=1.5)
    rock(5, by_cave(-0.9), z + 3.3, 6.2, 45.0, solid=False)
    for number, side in ((6, -2.6), (7, 0.0), (8, 2.6)):
        rock(number, by_cave(-3.2, side), z + 2.2, 4.6, number * 67.0, solid=False, tall=1.4)
    # Brocken auf dem Buckel und im Schutt davor brechen die glatte Form.
    rng = random.Random(23)
    for number in range(9, 34):
        spot = by_cave(rng.uniform(-9.0, -2.5), rng.uniform(-7.5, 7.5))
        rock(number, spot, height(*spot) + 0.15, rng.uniform(1.2, 3.4), rng.uniform(0, 360), solid=False, tall=rng.uniform(0.8, 1.5))
    for number, (out, side, size) in enumerate(((0.9, -3.5, 1.0), (1.3, 3.6, 0.8), (0.3, -2.0, 0.6), (0.5, 2.1, 0.5)), 34):
        rock(number, by_cave(out, side), z + 0.05, size, number * 41.0, solid=False)
    for i, (out, side) in enumerate(((-5.5, -3.0), (-6.5, 1.0), (-5.0, 4.0), (-7.5, -1.0), (-4.5, -6.0))):
        spot = by_cave(out, side)
        place(nature(f"Pine_{i % 4 + 1}"), (*spot, height(*spot) - 0.2), i * 77.0, 0.7 + 0.08 * i, "baum_mittel")
    # Die Öffnung ist eine schwarze, unregelmäßige Fläche: Es geht noch nicht hinein.
    outline = ((-2.0, -0.2), (-1.9, 1.3), (-1.5, 2.4), (-0.7, 3.1), (0.4, 3.3), (1.3, 2.7), (1.8, 1.7), (2.1, -0.2))
    verts = [(*by_cave(-1.0, side), z + up) for side, up in outline]
    dark = material("hoehle_dunkel", (0.0, 0.0, 0.0))
    dark.node_tree.nodes["Principled BSDF"].inputs["Specular IOR Level"].default_value = 0.0
    mesh_object(collections["Sicht"], "hoehle_dunkel", verts, [tuple(range(len(verts)))], dark)
    for i, side in enumerate((-1.6, -0.55, 0.55, 1.6)):
        spot = by_cave(-1.3, side)
        collision_box(f"hoehle_wand_{i + 1:02d}_kollision", (*spot, z + 1.5), (1.2, 1.2, 3.0))


def log(name, center, angle, mat):
    """Ein liegendes Holzscheit als sechskantiger Stab."""
    length, radius = 0.75, 0.07
    ax, ay = math.cos(angle), math.sin(angle)
    verts = []
    for end in (-length / 2, length / 2):
        for k in range(6):
            a = k * math.pi / 3
            off = radius * math.cos(a)
            verts.append((center[0] + ax * end - ay * off, center[1] + ay * end + ax * off, center[2] + radius * math.sin(a)))
    faces = [(k, (k + 1) % 6, (k + 1) % 6 + 6, k + 6) for k in range(6)]
    faces += [tuple(range(5, -1, -1)), tuple(range(6, 12))]
    mesh_object(collections["Sicht"], name, verts, faces, mat)


def campfire():
    rng = random.Random(11)
    z = height(*CAMP)
    stone = nature("Pebble_Round_2")
    for i in range(11):
        a = i / 11 * 2 * math.pi
        place(stone, (CAMP[0] + 0.55 * math.cos(a), CAMP[1] + 0.55 * math.sin(a), z), rng.uniform(0, 360), rng.uniform(1.8, 2.6), "stein")
    wood = material("scheit", (0.09, 0.05, 0.025))
    for i in range(4):
        log(f"feuer_scheit_{i + 1}", (CAMP[0], CAMP[1], z + 0.08 + 0.04 * i), i * math.pi / 4 + 0.3, wood)
    collision_box("feuer_kollision", (CAMP[0], CAMP[1], z + 0.2), (1.0, 1.0, 0.4))


def markers():
    for name, spot in (
        ("marker_cave_01", CAVE),
        ("marker_axe_01", AXE),
        ("marker_wolf_01", WOLF),
        ("marker_npc_foreman_01", NPC),
        ("marker_camp_fire_01", CAMP),
    ):
        marker(name, (*spot, height(*spot)))


def places():
    clear_places()
    cave()
    campfire()
    markers()
    # Sichtlinien und Vorplatz hängen an diesen Werten; das Spiel liest nur die Marker.
    print("HÖHLE", CAVE, "heraus", OUT, "entlang", SIDE)
