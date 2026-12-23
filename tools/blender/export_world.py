"""Exportiert eine Welt aus Blender ins Spiel.

Aufruf (Blender 5.x, ohne Oberfläche):
    /Applications/Blender.app/Contents/MacOS/Blender -b assets-src/world/ausschnitt_v1.blend --python tools/blender/export_world.py -- ausschnitt_v1

Ergebnis:
- public/assets/world/<name>.glb  nur die Sammlung „Sicht“
- src/data/world/<name>.json      Marker, Kollisionsquader und Name des Geländemeshes, Spielkoordinaten

Koordinaten: Das Spiel nutzt Y nach oben, Z nach hinten (Babylon.js, rechtshändig).
Blender-Punkt (x, y, z) wird zu (x, z, -y). Ein Quader gibt seine Größe in
derselben Reihenfolge an: (dx, dz, dy). Gedreht werden dürfen Kollisionsquader nicht.
"""
import json
import os
import re
import sys

import bpy

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
# Name der Welt nach „--“ auf der Kommandozeile, Standard: test_block.
NAME = sys.argv[sys.argv.index("--") + 1] if "--" in sys.argv else "test_block"
GLB_OUT = os.path.join(ROOT, "public", "assets", "world", f"{NAME}.glb")
JSON_OUT = os.path.join(ROOT, "src", "data", "world", f"{NAME}.json")
ID_PATTERN = re.compile(r"^[a-z][a-z0-9_]*$")


def to_game(vec):
    # + 0.0 macht aus -0.0 eine saubere 0.
    return [round(vec[0], 3) + 0.0, round(vec[2], 3) + 0.0, round(-vec[1], 3) + 0.0]


def check_id(name):
    if not ID_PATTERN.match(name):
        raise SystemExit(f"Ungültige ID: {name!r} (nur Kleinbuchstaben, Ziffern, Unterstrich)")


def collection_objects(name):
    coll = bpy.data.collections.get(name)
    if coll is None:
        raise SystemExit(f"Sammlung fehlt: {name}")
    return list(coll.objects)


def export_markers():
    markers = []
    for obj in collection_objects("Marker"):
        check_id(obj.name)
        markers.append({"id": obj.name, "position": to_game(obj.location)})
    return sorted(markers, key=lambda m: m["id"])


def export_collision():
    boxes = []
    for obj in collection_objects("Kollision"):
        check_id(obj.name)
        if any(abs(angle) > 1e-6 for angle in obj.rotation_euler):
            raise SystemExit(f"Kollisionsquader {obj.name} ist gedreht. Nur achsenparallele Quader sind erlaubt.")
        size = obj.dimensions
        boxes.append(
            {
                "id": obj.name,
                "position": to_game(obj.location),
                "size": [round(size[0], 3), round(size[2], 3), round(size[1], 3)],
            }
        )
    return sorted(boxes, key=lambda b: b["id"])


def export_visible():
    bpy.ops.object.select_all(action="DESELECT")
    for obj in collection_objects("Sicht"):
        obj.select_set(True)
    os.makedirs(os.path.dirname(GLB_OUT), exist_ok=True)
    bpy.ops.export_scene.gltf(
        filepath=GLB_OUT,
        export_format="GLB",
        use_selection=True,
        export_yup=True,
        export_vertex_color="ACTIVE",
    )


def main():
    names = [o.name for o in bpy.data.objects]
    if len(set(names)) != len(names):
        raise SystemExit("Doppelte Objektnamen. IDs müssen eindeutig sein.")

    markers = export_markers()
    collision = export_collision()
    export_visible()
    data = {"markers": markers, "collision": collision}
    # Objekte mit der Eigenschaft „gelaende“ bekommen im Spiel eine Kollision aus ihrem Mesh.
    terrain = [o.name for o in collection_objects("Sicht") if o.get("gelaende")]
    if terrain:
        data["terrain"] = terrain[0]

    os.makedirs(os.path.dirname(JSON_OUT), exist_ok=True)
    with open(JSON_OUT, "w", encoding="utf-8") as handle:
        json.dump(data, handle, ensure_ascii=False, indent=2)
        handle.write("\n")
    print("EXPORTIERT", GLB_OUT, JSON_OUT, len(markers), "Marker", len(collision), "Quader")


main()
