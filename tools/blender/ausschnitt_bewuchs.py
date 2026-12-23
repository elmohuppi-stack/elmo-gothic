"""Wald, Büsche, Gras und Steine. Die Namensanfänge steuern das Spiel:
gras_/stein_ werden Thin Instances, nur baum_nah_ und busch_ werfen als Bewuchs Schatten."""
import math
import os
import random

import bpy

from ausschnitt_gelaende import VALLEY, fbm, height, house_gap, path_gap, path_x, stream_gap, stream_x
from ausschnitt_teile import NATURE, ROCK, collision_box, place, place_part, template

LIMIT = VALLEY / 2 - 4.0


def nature(name):
    for folder, _, files in os.walk(NATURE):
        if f"{name}.gltf" in files:
            return os.path.join(folder, f"{name}.gltf")
    raise SystemExit(f"Modell fehlt: {name}")


class Spots:
    """Zufällige Stellen mit Mindestabstand, über ein Raster geprüft."""

    def __init__(self):
        self.cells = {}

    def free(self, x, y, gap):
        cx, cy = int(x // 6), int(y // 6)
        for i in range(cx - 1, cx + 2):
            for j in range(cy - 1, cy + 2):
                for sx, sy in self.cells.get((i, j), []):
                    if math.hypot(x - sx, y - sy) < gap:
                        return False
        return True

    def add(self, x, y):
        self.cells.setdefault((int(x // 6), int(y // 6)), []).append((x, y))


def ring(rng, min_r, max_r):
    r = math.sqrt(rng.uniform(min_r * min_r, max_r * max_r))
    a = rng.uniform(0, 2 * math.pi)
    return r * math.cos(a), r * math.sin(a)


def clear(x, y, path, house, stream):
    return (
        abs(x) < LIMIT and abs(y) < LIMIT
        and path_gap(x, y) > path and house_gap(x, y) > house and stream_gap(x, y) > stream
    )


def trees(rng):
    spots = Spots()
    models = [nature(f"Pine_{i}") for i in range(1, 5)]
    far_model = nature("Pine_5")
    number = 0
    for prefix, count, min_r, max_r, gap in (
        ("baum_nah", 65, 10.0, 42.0, 3.8),
        ("baum_mittel", 100, 42.0, 66.0, 4.2),
        ("baum_fern", 330, 66.0, 118.0, 4.8),
    ):
        placed = 0
        for _ in range(40000):
            if placed >= count:
                break
            x, y = ring(rng, min_r, max_r)
            # Vorn am Weg bleibt eine Lichtung, die Bäume stehen in Gruppen.
            if not clear(x, y, 3.8, 7.0, 3.0) or not spots.free(x, y, gap):
                continue
            if max_r <= 42 and fbm(x + 9, y + 4, 13.0) < -0.12:
                continue
            spots.add(x, y)
            placed += 1
            number += 1
            z = height(x, y) - 0.12
            model = rng.choice(models) if prefix == "baum_nah" else far_model
            scale = rng.uniform(0.8, 1.35)
            if prefix == "baum_fern":
                scale *= 1.3  # weniger, dafür größere Bäume halten den fernen Wald dicht
            place(model, (x, y, z), rng.uniform(0, 360), scale, prefix)
            if math.hypot(x, y) < 70:
                collision_box(f"baum_{number:04d}_kollision", (x, y, z + 1.5), (0.6, 0.6, 3.0))
    dead = [nature(f"DeadTree_{i}") for i in (1, 2)]
    for i, y in enumerate((-22.0, -7.0, 13.0, 27.0)):
        x = stream_x(y) + (3.4 if i % 2 else -3.4)
        place(dead[i % 2], (x, y, height(x, y) - 0.15), rng.uniform(0, 360), 0.65, "baum_nah")
        collision_box(f"baum_tot_{i + 1:02d}_kollision", (x, y, height(x, y) + 1.5), (0.8, 0.8, 3.0))


def scatter(rng, name, prefix, count, scale, min_r, max_r, path, house, stream, sink=0.03, patchy=False):
    model = nature(name)
    placed = 0
    for _ in range(count * 30):
        if placed >= count:
            break
        x, y = ring(rng, min_r, max_r)
        if not clear(x, y, path, house, stream):
            continue
        if patchy and fbm(x - 21, y + 8, 6.0) < 0.0:
            continue
        place(model, (x, y, height(x, y) - sink), rng.uniform(0, 360), rng.uniform(*scale), prefix)
        placed += 1


def edging(rng, name, count, center, offset, scale):
    """Kiesel entlang von Weg und Bach."""
    model = nature(name)
    for _ in range(count):
        y = rng.uniform(-55.0, -1.0) if center is path_x else rng.uniform(-45.0, 45.0)
        x = center(y) + rng.choice((-1, 1)) * rng.uniform(*offset)
        place(model, (x, y, height(x, y) - 0.02), rng.uniform(0, 360), rng.uniform(*scale), "stein")


def rocks(rng):
    spots = Spots()
    number = 0
    for _ in range(4000):
        if number >= 26:
            break
        x, y = ring(rng, 9.0, 55.0)
        if not clear(x, y, 3.0, 4.0, 1.5) or not spots.free(x, y, 5.5):
            continue
        spots.add(x, y)
        number += 1
        scale = rng.uniform(0.3, 0.75)
        z = height(x, y) + 0.1
        dx, dy, dz = place_part(ROCK, number, (x, y, z), rng.uniform(0, 360), scale, "fels", decimate=0.012)
        side = 0.6 * min(dx, dy)
        collision_box(f"fels_{number:02d}_kollision", (x, y, z + dz / 4), (side, side, max(dz / 2, 0.2)))


def green_bushes():
    """Die Büsche der Vorlage tragen das rote Laub der knorrigen Bäume. Hier bekommen sie das grüne."""
    image = bpy.data.images.load(os.path.join(os.path.dirname(nature("CommonTree_1")), "Leaves_NormalTree_C.png"))
    for obj in template(nature("Bush_Common")):
        for slot in getattr(obj, "material_slots", []):
            for node in slot.material.node_tree.nodes:
                if node.type == "TEX_IMAGE":
                    node.image = image


def vegetation():
    rng = random.Random(7)
    trees(rng)
    rocks(rng)
    green_bushes()
    scatter(rng, "Bush_Common", "busch", 70, (0.5, 1.0), 9.0, 46.0, 2.6, 2.5, 2.2, sink=0.1)
    scatter(rng, "Grass_Common_Short", "gras", 1200, (0.3, 0.55), 3.0, 40.0, 1.5, 0.6, 1.5)
    scatter(rng, "Grass_Common_Tall", "gras", 200, (0.3, 0.5), 6.0, 40.0, 2.0, 1.0, 1.6, patchy=True)
    scatter(rng, "Grass_Wispy_Short", "gras", 120, (0.4, 0.7), 4.0, 34.0, 1.6, 0.8, 1.5, patchy=True)
    scatter(rng, "Fern_1", "gras", 180, (0.18, 0.34), 14.0, 50.0, 2.5, 2.0, 1.8, patchy=True)
    edging(rng, "Pebble_Round_1", 110, path_x, (1.1, 1.8), (0.5, 1.1))
    edging(rng, "Pebble_Round_3", 90, path_x, (1.1, 2.0), (0.4, 0.9))
    edging(rng, "Pebble_Round_2", 140, stream_x, (1.2, 2.2), (0.8, 2.2))
