"""Gelände des Ausschnitts: Talboden, Hänge, Weg und Bach als ein Höhenfeld mit Eckfarben."""
import math

from mathutils import Vector, noise

from ausschnitt_orte import CAVE, FLOOR, FORECOURT, by_cave, cave_local, near, trail_gap
from ausschnitt_teile import collections, collision_box, material, mesh_object

VALLEY = 240.0  # Kantenlänge des Tals in Metern, Mitte bei (0, 0)
CELL = 1.25  # Rasterweite des Bodens
DOOR_X = 1.0  # Mitte der Haustür an der Vorderseite (y = 0)
STREAM_W = 2.6  # halb im Bachbett versunkene Wasserfläche

# Eckfarben. Sie werden im Spiel mit der Waldbodentextur multipliziert.
MEADOW = (0.62, 0.86, 0.45)
FOREST = (0.45, 0.52, 0.34)
PATH = (1.25, 1.08, 0.86)
BANK = (0.55, 0.5, 0.42)
ROCKY = (0.62, 0.66, 0.66)
DUST = (0.86, 0.87, 0.9)  # feiner grauer Staub am Taubstein, das sichtbare Zeichen der Stille


def path_x(y):
    """Der Weg kommt von Süden in einem weiten Bogen zur Tür."""
    return DOOR_X + 4.0 * math.sin(max(0.0, -y - 6.0) / 22.0)


def stream_x(y):
    return -18.0 + 4.0 * math.sin(y / 13.0)


def path_gap(x, y):
    return abs(x - path_x(y)) if y < 0 else math.hypot(x - DOOR_X, y)


def stream_gap(x, y):
    return abs(x - stream_x(y))


def house_gap(x, y):
    return math.hypot(max(0.0, abs(x) - 4.0), max(0.0, -y, y - 6.0))


def smooth(edge0, edge1, value):
    t = min(max((value - edge0) / (edge1 - edge0), 0.0), 1.0)
    return t * t * (3.0 - 2.0 * t)


def fbm(x, y, size):
    return noise.noise(Vector((x / size, y / size, 0.37)))


def height(x, y):
    """Höhe des Bodens. Flach am Haus und am Weg, Wellen dazwischen, Hänge an den Talrändern.
    Bach und Weg schneiden als Durchgänge durch die Hänge."""
    r = math.hypot(x, y)
    calm = smooth(1.5, 7.0, path_gap(x, y)) * smooth(2.0, 10.0, house_gap(x, y)) * smooth(1.5, 6.0, stream_gap(x, y))
    bumps = (1.5 * fbm(x, y, 11.0) + 0.35 * fbm(x, y, 3.7)) * calm
    open_way = smooth(3.0, 26.0, min(path_gap(x, y) if y < 0 else 999.0, stream_gap(x, y)))
    walls = smooth(36.0, 108.0, r) * (27.0 + 16.0 * fbm(x, y, 27.0) + 5.0 * fbm(x, y, 9.0)) * open_way
    bed = -0.4 * (1.0 - smooth(0.6, STREAM_W / 2 + 0.7, stream_gap(x, y)))
    ground = bumps + walls + bed
    # Hinter der Höhle steigt ein Buckel an, davor liegt ein ebener Vorplatz.
    ground += 5.0 * (1.0 - smooth(2.0, 10.0, near(x, y, by_cave(-5.0))))
    flat = 1.0 - smooth(6.0, 12.0, near(x, y, FORECOURT))
    ground += (FLOOR - ground) * flat
    # Der Gang in den Buckel ist ebener Boden, die Felsen darüber sind das Dach.
    return ground + (FLOOR - ground) * gallery(x, y)


def gallery(x, y):
    """1 im Höhlengang (bis hinter die Rückwand), läuft an den Seiten und hinten auf 0 aus."""
    out, side = cave_local(x, y)
    return (1.0 - smooth(2.2, 3.4, abs(side))) * smooth(-5.0, -3.8, out) * (1.0 - smooth(0.0, 1.0, out))


def mix(a, b, t):
    return tuple(a[i] + (b[i] - a[i]) * t for i in range(3))


def color(x, y, z):
    patch = fbm(x + 40, y - 13, 8.0)
    result = mix(MEADOW, FOREST, smooth(-0.1, 0.35, patch))
    result = mix(result, FOREST, smooth(30.0, 55.0, math.hypot(x, y)))
    result = mix(result, ROCKY, smooth(0.25, 0.5, fbm(x, y, 16.0)) * smooth(8.0, 22.0, z))
    result = mix(BANK, result, smooth(STREAM_W / 2, STREAM_W / 2 + 1.6, stream_gap(x, y)))
    worn = path_gap(x, y) + 0.45 * fbm(x, y, 1.7)
    result = mix(PATH, result, smooth(0.7, 1.7, worn))
    result = mix(mix(result, PATH, 0.7), result, smooth(0.3, 1.2, trail_gap(x, y) + 0.45 * fbm(x, y, 1.7)))
    stone = 1.0 - smooth(4.0, 12.0, near(x, y, CAVE) + 3.0 * fbm(x, y, 2.9))
    result = mix(result, DUST, 0.85 * stone)
    result = mix(result, ROCKY, 0.8 * (1.0 - smooth(4.0, 9.0, near(x, y, by_cave(-5.0)))) * smooth(1.6, 3.0, z))
    # Zum Inneren der Höhle hin wird der Boden dunkel.
    inside = gallery(x, y) * (1.0 - smooth(-2.4, -0.4, cave_local(x, y)[0]))
    result = mix(result, (0.0, 0.0, 0.0), inside)
    shade = 1.0 + 0.16 * fbm(x, y, 2.3)
    return (result[0] * shade, result[1] * shade, result[2] * shade, 1.0)


def terrain():
    steps = int(VALLEY / CELL)
    half = VALLEY / 2
    verts = []
    for j in range(steps + 1):
        for i in range(steps + 1):
            x, y = -half + i * CELL, -half + j * CELL
            verts.append((x, y, height(x, y)))
    row = steps + 1
    faces = [
        (j * row + i, j * row + i + 1, (j + 1) * row + i + 1, (j + 1) * row + i)
        for j in range(steps)
        for i in range(steps)
    ]
    obj = mesh_object(collections["Sicht"], "boden_sicht", verts, faces, material("boden", (0.33, 0.31, 0.27)))
    obj["gelaende"] = True  # export_world.py: Kollision aus dem Mesh selbst
    mesh = obj.data
    mesh.shade_smooth()
    uvs = mesh.uv_layers.new(name="UVMap")
    for loop in mesh.loops:
        v = mesh.vertices[loop.vertex_index].co
        uvs.data[loop.index].uv = (v.x / VALLEY + 0.5, v.y / VALLEY + 0.5)
    colors = mesh.color_attributes.new("farbe", "FLOAT_COLOR", "POINT")
    for index, v in enumerate(mesh.vertices):
        colors.data[index].color = color(v.co.x, v.co.y, v.co.z)
    mesh.color_attributes.active_color = colors


def stream():
    """Wasserfläche im Bachbett. Ohne eigene Kollision: der Bach ist eine Furt."""
    half = VALLEY / 2
    steps = 120
    verts, faces = [], []
    for i in range(steps + 1):
        y = -half + VALLEY * i / steps
        verts += [(stream_x(y) - STREAM_W / 2, y, -0.14), (stream_x(y) + STREAM_W / 2, y, -0.14)]
    for i in range(steps):
        faces.append((2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2))
    mesh_object(collections["Sicht"], "bach_sicht", verts, faces, material("wasser", (0.07, 0.16, 0.19), 0.2))


def borders():
    """Unsichtbare Wände am Talrand."""
    edge = VALLEY / 2 - 3.0
    for name, center, size in (
        ("rand_nord", (0.0, edge, 30.0), (VALLEY, 2.0, 80.0)),
        ("rand_sued", (0.0, -edge, 30.0), (VALLEY, 2.0, 80.0)),
        ("rand_ost", (edge, 0.0, 30.0), (2.0, VALLEY, 80.0)),
        ("rand_west", (-edge, 0.0, 30.0), (2.0, VALLEY, 80.0)),
    ):
        collision_box(f"{name}_kollision", center, size)
