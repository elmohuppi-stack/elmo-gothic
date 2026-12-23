"""Das Haus aus Teilen der Medieval Village MegaKit (CC0, Quaternius), 8 × 6 m, Tür nach Süden."""
import os

from ausschnitt_gelaende import DOOR_X
from ausschnitt_teile import MEGAKIT, collision_box, place

HOUSE_X = 4.0  # halbe Breite
HOUSE_D = 6.0  # Tiefe, Haus liegt zwischen y 0 und 6
WALL_H = 3.0  # Oberkante der Wände, hier setzt das Dach auf


def part(name, location, rot_z=0.0, scale=1.0):
    place(os.path.join(MEGAKIT, f"{name}.gltf"), location, rot_z, scale)


def walls():
    plaster = "Wall_Plaster_Straight"
    for x, name in ((-3.0, plaster), (-1.0, plaster), (DOOR_X, "Wall_UnevenBrick_Door_Round"), (3.0, plaster)):
        part(name, (x, 0.0, 0.0))
    for x in (-3.0, -1.0, 1.0, 3.0):
        part(plaster, (x, HOUSE_D, 0.0), 180.0)
    for x, rot in ((-HOUSE_X, -90.0), (HOUSE_X, 90.0)):
        for y in (1.0, 3.0, 5.0):
            part(plaster, (x, y, 0.0), rot)
    for x in (-HOUSE_X, HOUSE_X):
        for y in (0.0, HOUSE_D):
            part("Corner_Exterior_Wood", (x, y, 0.0))


def roof():
    # First entlang x: Ziegeldach für 6 m Spannweite und 8 m Länge, Giebel an Ost- und Westseite.
    part("Roof_RoundTiles_6x8", (0.0, HOUSE_D / 2, WALL_H), 90.0)
    part("Roof_Front_Brick6", (-HOUSE_X, HOUSE_D / 2, WALL_H), -90.0)
    part("Roof_Front_Brick6", (HOUSE_X, HOUSE_D / 2, WALL_H), 90.0)
    part("Prop_Chimney", (2.2, HOUSE_D / 2 + 1.2, WALL_H + 1.4))


def surroundings():
    # Tür steht offen nach innen, damit der Eingang frei bleibt.
    part("Door_1_Round", (DOOR_X - 0.54, 0.15, 0.0), 100.0)
    part("Window_Wide_Round1", (HOUSE_X + 0.1, 3.0, 1.0), 90.0)
    part("Prop_Wagon", (7.2, 2.5, 0.0), 155.0)
    for location, rot in (((-4.9, 0.6, 0.0), 12.0), ((-5.1, 1.8, 0.0), 48.0), ((-4.9, 1.1, 1.06), 30.0)):
        part("Prop_Crate", location, rot, 0.85)
    for x in (-9.0, -7.0, 8.0, 10.0):
        part("Prop_WoodenFence_Single", (x, -3.0, 0.0))


def collision():
    z_mid = WALL_H / 2
    # Türöffnung von x = 0,44 bis 1,56.
    collision_box("haus_wand_vorn_links_kollision", (-1.78, 0.0, z_mid), (4.44, 0.4, WALL_H))
    collision_box("haus_wand_vorn_rechts_kollision", (2.78, 0.0, z_mid), (2.44, 0.4, WALL_H))
    collision_box("haus_wand_west_kollision", (-HOUSE_X, HOUSE_D / 2, z_mid), (0.4, HOUSE_D, WALL_H))
    collision_box("haus_wand_ost_kollision", (HOUSE_X, HOUSE_D / 2, z_mid), (0.4, HOUSE_D, WALL_H))
    collision_box("haus_wand_hinten_kollision", (0.0, HOUSE_D, z_mid), (2 * HOUSE_X, 0.4, WALL_H))
    collision_box("haus_wagen_kollision", (7.6, 1.6, 0.7), (2.4, 2.6, 1.4))
    collision_box("haus_kisten_kollision", (-5.0, 1.2, 0.9), (1.1, 2.1, 1.8))


def house():
    walls()
    roof()
    surroundings()
    collision()
