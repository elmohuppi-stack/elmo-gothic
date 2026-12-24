"""Lage der Orte für Quest 1, in Blender-Koordinaten (x Osten, y Norden). Ohne bpy, für Gelände und Bewuchs."""
import math

S = math.sqrt(0.5)
CAVE = (-36.0, 34.0)  # Höhlenmund
OUT = (S, -S)  # aus der Höhle heraus, zum Haus hin (Südost)
SIDE = (S, S)  # am Hang entlang (Nordost)
CAMP = (6.4, -6.0)  # Feuerstelle vor dem Haus
FLOOR = 1.2  # Höhe des Vorplatzes


def by_cave(out, side=0.0):
    """Punkt relativ zum Höhlenmund: `out` Meter davor, `side` Meter nach Nordosten."""
    return (CAVE[0] + OUT[0] * out + SIDE[0] * side, CAVE[1] + OUT[1] * out + SIDE[1] * side)


def cave_local(x, y):
    """Umkehrung von `by_cave`: (Meter davor, Meter nach Nordosten)."""
    dx, dy = x - CAVE[0], y - CAVE[1]
    return (dx * OUT[0] + dy * OUT[1], dx * SIDE[0] + dy * SIDE[1])


FORECOURT = by_cave(5.0)
AXE = by_cave(2.2, 0.8)
WOLF = (AXE[0] - 4.0 * S, AXE[1] - 4.0 * S)
NPC = (4.9, -5.2)
# Ausgetretener Pfad hinter dem Haus über den Bach zur Höhle. Ohne Marker ist er der Wegweiser.
TRAIL = ((2.0, -3.0), (-7.0, 1.0), (-9.0, 9.0), (-15.0, 17.0), (-23.0, 23.0), FORECOURT)


def near(x, y, point):
    return math.hypot(x - point[0], y - point[1])


def trail_gap(x, y):
    best = 1e9
    for (ax, ay), (bx, by) in zip(TRAIL, TRAIL[1:]):
        dx, dy = bx - ax, by - ay
        t = min(max(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy), 0.0), 1.0)
        best = min(best, math.hypot(x - ax - t * dx, y - ay - t * dy))
    return best


def cleared(x, y):
    """Hier wächst und liegt nichts: Vorplatz, Höhle, Feuerstelle und Pfad."""
    return near(x, y, FORECOURT) < 10.0 or near(x, y, CAVE) < 7.0 or near(x, y, CAMP) < 2.6 or trail_gap(x, y) < 1.6
