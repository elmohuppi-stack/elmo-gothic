"""Erzeugt den Ausschnitt v1 (assets-src/world/ausschnitt_v1.blend).

Aufruf (Blender 5.x, ohne Oberfläche):
    /Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup --python tools/blender/make_ausschnitt.py

Inhalt: 240 × 240 m Tal mit Hängen, Weg von Süden zur Tür, Bach als Furt, ein Haus aus Teilen der
Medieval Village MegaKit, Kiefern, Büsche und Gras der Stylized Nature MegaKit (beide CC0, Quaternius),
Felsen von Poly Haven (CC0). Sammlungen wie in make_test_block.py: Sicht, Kollision, Marker.
"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

import bpy  # noqa: E402

from ausschnitt_bewuchs import vegetation  # noqa: E402
from ausschnitt_gelaende import DOOR_X, borders, path_x, stream, terrain  # noqa: E402
from ausschnitt_haus import house  # noqa: E402
from ausschnitt_hoehle import places  # noqa: E402
from ausschnitt_teile import ROOT, marker, setup, shrink_textures  # noqa: E402

OUT = os.path.join(ROOT, "assets-src", "world", "ausschnitt_v1.blend")


def build():
    setup()
    terrain()
    stream()
    borders()
    house()
    vegetation()
    places()
    marker("marker_spawn_01", (path_x(-34.0), -34.0, 0.0))
    marker("marker_haus_tuer_01", (DOOR_X, -0.6, 0.0))
    marker("marker_weg_mitte_01", (path_x(-17.0), -17.0, 0.0))
    shrink_textures()
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    bpy.ops.wm.save_as_mainfile(filepath=OUT)
    print("GESCHRIEBEN", OUT, len(bpy.data.collections["Sicht"].objects), "sichtbare Objekte")


build()
