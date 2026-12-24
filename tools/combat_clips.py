"""Leitet Kampfclips ab, die in der Bibliothek fehlen: schwerer Schlag, Rückhand, Block, Ausweichen, Waffenhaltung.

Grundlage sind Clips der Quaternius-Bibliothek (Beine, Becken, linker Arm). Schlüsselbilder geben dazu
vor, wohin sich der Brustkorb dreht und wo die rechte Hand mit dem Schwert steht; der Arm wird daraus
berechnet. Raum der Figur: +Y oben, +Z vorn, -X rechts, in Metern.
"""
import math

from rigmath import (
    add, axis_angle, cross, dot, frame, from_axes, inv, length, lerp, mul, norm, rotate, scale, slerp, sub, twist,
)

FPS = 30
SPINE = ["spine_01", "spine_02", "spine_03"]
# Klinge in der Hand: quer durch die Faust (+Z, Daumenseite), etwas zu den Fingern (+Y) geneigt.
# Dieselbe Neigung steht in src/view/WeaponView.ts.
BLADE_TILT = math.radians(20)
BLADE = (0.0, math.sin(BLADE_TILT), math.cos(BLADE_TILT))
EDGE = (0.0, math.cos(BLADE_TILT), -math.sin(BLADE_TILT))


class Rig:
    """Knochen der Zielfigur; Drehungen kommen aus den Clips."""

    def __init__(self, nodes):
        self.nodes = {n["name"]: n for n in nodes if "name" in n}
        self.parent = {nodes[c].get("name"): n["name"] for n in nodes if "name" in n for c in n.get("children", [])}

    def chain(self, name):
        while name:
            yield name
            name = self.parent.get(name)

    def local(self, pose, name):
        node = self.nodes[name]
        move = pose["pelvis"] if name == "pelvis" else tuple(node.get("translation", (0, 0, 0)))
        return pose["rot"].get(name, tuple(node.get("rotation", (0, 0, 0, 1)))), move

    def world(self, pose, name):
        q, p = (0.0, 0.0, 0.0, 1.0), (0.0, 0.0, 0.0)
        for bone in reversed(list(self.chain(name))):
            r, t = self.local(pose, bone)
            p = add(p, rotate(q, t))
            q = mul(q, r)
        return q, p

    def set_world(self, pose, name, q):
        parent, _ = self.world(pose, self.parent[name])
        pose["rot"][name] = norm(mul(inv(parent), q))


def chest_target(neutral, yaw, pitch, roll):
    """Brustdrehung im Raum: yaw positiv nach links, pitch positiv nach vorn geneigt."""
    turn = mul(axis_angle((0, 1, 0), yaw), mul(axis_angle((1, 0, 0), pitch), axis_angle((0, 0, 1), roll)))
    return mul(turn, neutral["chest"])


def set_chest(rig, pose, neutral, chest):
    """Verteilt die Brustdrehung auf die Wirbelsäule. Der Kopf schaut weiter nach vorn."""
    start = {bone: rig.world(pose, bone)[0] for bone in SPINE}
    head = rig.world(pose, "Head")[0]
    delta = mul(chest, inv(start["spine_03"]))
    for index, bone in enumerate(SPINE):
        part = slerp((0.0, 0.0, 0.0, 1.0), delta, (index + 1) / 3)
        rig.set_world(pose, bone, mul(part, start[bone]))
    look = slerp(head, neutral["head"], 0.5)
    rig.set_world(pose, "neck_01", slerp(rig.world(pose, "neck_01")[0], look, 0.4))
    rig.set_world(pose, "Head", look)


def place_hand(rig, pose, side, wrist, hand, pole):
    """Setzt Oberarm, Unterarm und Hand, sodass das Handgelenk am Ziel steht und der Ellbogen zum Pol zeigt."""
    upper, lower, end = f"upperarm_{side}", f"lowerarm_{side}", f"hand_{side}"
    _, shoulder = rig.world(pose, upper)
    a, b = length(rig.nodes[lower]["translation"]), length(rig.nodes[end]["translation"])
    reach = sub(wrist, shoulder)
    d = min(max(length(reach), abs(a - b) + 0.02), (a + b) * 0.995)
    forward = norm(reach)
    wrist = add(shoulder, scale(forward, d))
    out = norm(sub(pole, scale(forward, dot(pole, forward))))
    along = (a * a - b * b + d * d) / (2 * d)
    elbow = add(shoulder, add(scale(forward, along), scale(out, math.sqrt(max(a * a - along * along, 0)))))
    y1, y2 = norm(sub(elbow, shoulder)), norm(sub(wrist, elbow))
    # Der Ellbogen beugt um die lokale X-Achse.
    x = norm(cross(y1, y2))
    rig.set_world(pose, upper, from_axes(x, y1, cross(x, y1)))
    fore = from_axes(x, y2, cross(x, y2))
    # Die halbe Handdrehung übernimmt der Unterarm, sonst verdreht sich das Handgelenk sichtbar.
    turn = twist(mul(inv(fore), hand), (0.0, 1.0, 0.0))
    rig.set_world(pose, lower, mul(fore, slerp((0.0, 0.0, 0.0, 1.0), turn, 0.5)))
    rig.set_world(pose, end, hand)


def hand_for(blade, edge):
    """Handdrehung, bei der Klinge und Schneide in die gewünschten Richtungen zeigen."""
    return norm(mul(frame(blade, edge), inv(frame(BLADE, EDGE))))


def key_values(rig, pose, key, neutral):
    """Vorgaben eines Schlüsselbilds; was fehlt, wird aus der Grundlage abgelesen."""
    chest, _ = rig.world(pose, "spine_03")
    hand, wrist = rig.world(pose, "hand_r")
    _, shoulder = rig.world(pose, "upperarm_r")
    _, elbow = rig.world(pose, "lowerarm_r")
    if "chest" in key:
        chest = chest_target(neutral, *key["chest"])
    straight = sub(wrist, shoulder)
    bend = sub(elbow, add(shoulder, scale(straight, 0.5)))
    return {
        "chest": chest,
        "wrist": key.get("wrist", wrist),
        "hand": hand_for(*key["sword"]) if "sword" in key else hand,
        "pole": norm(key.get("pole", bend)),
    }


def smooth(t):
    return t * t * (3 - 2 * t)


def build(rig, sample, neutral, name, keys):
    """Ein Clip aus Schlüsselbildern: Zeit, Grundlage (Clip, Zeit) und Vorgaben für Brust und Schwerthand."""
    resolved = [(key, key_values(rig, sample(*key["base"]), key, neutral)) for key in keys]
    count = round(keys[-1]["t"] * FPS)
    times, frames = [], []
    for index in range(count + 1):
        time = min(index / FPS, keys[-1]["t"])
        at = max(i for i, (key, _) in enumerate(resolved) if key["t"] <= time + 1e-9)
        (k0, v0), (k1, v1) = resolved[at], resolved[min(at + 1, len(resolved) - 1)]
        span = k1["t"] - k0["t"]
        raw = (time - k0["t"]) / span if span > 0 else 0.0
        # „fast“ beschleunigt in das Schlüsselbild hinein, das gibt dem Schlag Wucht.
        t = raw ** 1.6 if k1.get("fast") else smooth(raw)
        clip0, base0 = k0["base"]
        clip1, base1 = k1["base"]
        if clip0 == clip1:
            pose = sample(clip0, base0 + (base1 - base0) * raw)
        else:
            a, b = sample(clip0, base0), sample(clip1, base1)
            pose = {"rot": {n: slerp(a["rot"][n], b["rot"][n], t) for n in a["rot"]}, "pelvis": lerp(a["pelvis"], b["pelvis"], t)}
        chest = slerp(v0["chest"], v1["chest"], t)
        set_chest(rig, pose, neutral, chest)
        place_hand(
            rig, pose, "r", lerp(v0["wrist"], v1["wrist"], t), slerp(v0["hand"], v1["hand"], t), norm(lerp(v0["pole"], v1["pole"], t))
        )
        times.append(time)
        frames.append(pose)
    return {"name": name, "times": times, "frames": frames}


def combat_clips(rig, sample):
    rest = sample("Idle_Loop", 0.0)
    neutral = {"chest": rig.world(rest, "spine_03")[0], "head": rig.world(rest, "Head")[0]}
    idle, attack = "Sword_Idle", "Sword_Attack"
    raised = {"chest": (-22, -8, 0), "wrist": (-0.22, 1.78, -0.10), "sword": ((0.15, 0.45, -0.9), (0, 0.9, 0.45)), "pole": (-0.8, 0.3, 0.5)}
    heavy = [
        {"t": 0.0, "base": (idle, 0.0)},
        {"t": 0.28, "base": (attack, 0.15), "chest": (-20, 4, 0), "wrist": (-0.42, 1.42, 0.12), "sword": ((0.1, 0.95, -0.1), (0, 0.1, 1)), "pole": (-0.8, -0.6, -0.2)},
        {"t": 0.5, "base": (attack, 0.27), **raised},
        {"t": 0.6, "base": (attack, 0.3), **raised},
        {"t": 0.7, "base": (attack, 0.43), "fast": True, "chest": (2, 18, 0), "wrist": (-0.14, 1.42, 0.5), "sword": ((0.05, 0.45, 0.9), (0, -0.9, 0.45)), "pole": (-0.8, -0.5, 0)},
        {"t": 0.8, "base": (attack, 0.56), "chest": (14, 34, 0), "wrist": (-0.02, 0.92, 0.62), "sword": ((0.1, -0.35, 0.93), (0, -0.93, -0.35)), "pole": (-0.9, -0.2, 0)},
        {"t": 0.95, "base": (attack, 0.68), "chest": (15, 34, 0), "wrist": (0.0, 0.88, 0.6), "sword": ((0.12, -0.42, 0.9), (0, -0.9, -0.42)), "pole": (-0.9, -0.2, 0)},
        {"t": 1.5, "base": (attack, 1.27)},
    ]
    # Rückhand als Folgeschlag: aus der Endlage links aufziehen und schräg nach rechts unten durchziehen, ein Wolf ist nur 0,9 m hoch.
    backhand = [
        {"t": 0.0, "base": (attack, 0.62)},
        {"t": 0.2, "base": (attack, 0.62), "chest": (46, 4, 0), "wrist": (0.28, 1.38, 0.24), "sword": ((0.7, 0.62, -0.35), (0.4, 0.1, 0.9)), "pole": (-0.5, -0.8, 0.3)},
        {"t": 0.26, "base": (attack, 0.55), "chest": (38, 8, 0), "wrist": (0.22, 1.34, 0.38), "sword": ((0.8, 0.5, 0.3), (-0.3, -0.2, 0.9)), "pole": (-0.5, -0.8, 0.3)},
        {"t": 0.34, "base": (attack, 0.45), "chest": (6, 24, 0), "wrist": (-0.1, 1.08, 0.62), "sword": ((0.05, -0.3, 0.95), (-0.9, -0.4, 0)), "pole": (-0.7, -0.7, 0)},
        {"t": 0.42, "base": (attack, 0.4), "chest": (-30, 20, 0), "wrist": (-0.55, 0.88, 0.34), "sword": ((-0.85, -0.35, 0.35), (-0.35, -0.3, -0.9)), "pole": (-0.5, -0.6, -0.4)},
        {"t": 0.56, "base": (attack, 0.4), "chest": (-38, 16, 0), "wrist": (-0.6, 0.86, 0.16), "sword": ((-0.9, -0.3, -0.05), (0, -0.2, -1)), "pole": (-0.5, -0.6, -0.4)},
        {"t": 1.0, "base": (idle, 0.0)},
    ]
    # Ausfallstoß: Hand an die Hüfte zurück, dann mit gestrecktem Arm nach vorn, etwas abwärts zum Wolf.
    drawn = {"chest": (-38, 10, 0), "wrist": (-0.44, 1.08, -0.16), "sword": ((0.12, 0.05, 0.99), (0, -1, 0.05)), "pole": (-0.5, 0.2, -0.9)}
    pierce = {"chest": (24, 26, 0), "wrist": (-0.06, 1.08, 0.74), "sword": ((0.04, -0.24, 0.97), (0, -0.97, -0.24)), "pole": (-0.7, -0.6, 0)}
    thrust = [
        {"t": 0.0, "base": (idle, 0.0)},
        {"t": 0.24, "base": (attack, 0.15), **drawn},
        {"t": 0.33, "base": (attack, 0.27), **drawn},
        {"t": 0.42, "base": (attack, 0.5), "fast": True, **pierce},
        {"t": 0.62, "base": (attack, 0.6), **pierce},
        {"t": 1.17, "base": (attack, 1.27)},
    ]
    # Wirbel: Der Arm bleibt gestreckt zur Seite, die volle Drehung kommt aus game/combat/pose.ts.
    coiled = {"chest": (-34, 14, 0), "wrist": (-0.56, 1.12, 0.02), "sword": ((-0.75, 0.2, -0.6), (0.6, 0, -0.75)), "pole": (-0.4, -0.8, -0.4)}
    sweep = {"chest": (-6, 24, 0), "wrist": (-0.6, 0.92, 0.36), "sword": ((-0.8, -0.18, 0.57), (0.57, 0, 0.8)), "pole": (-0.4, -0.9, -0.2)}
    spin = [
        {"t": 0.0, "base": (idle, 0.0)},
        {"t": 0.3, "base": (attack, 0.2), **coiled},
        {"t": 0.4, "base": (attack, 0.3), **coiled},
        {"t": 0.48, "base": (attack, 0.42), "fast": True, **sweep},
        {"t": 0.75, "base": (attack, 0.55), **sweep},
        {"t": 0.9, "base": (attack, 0.68), "chest": (22, 22, 0), "wrist": (-0.12, 0.95, 0.6), "sword": ((0.45, -0.2, 0.87), (0.87, 0, -0.45)), "pole": (-0.8, -0.5, 0)},
        {"t": 1.4, "base": (attack, 1.27)},
    ]
    # Konter: aus der Deckung heraus, ohne neu auszuholen, quer von links oben nach rechts unten.
    counter = [
        {"t": 0.0, "base": (idle, 0.0), "chest": (-12, 6, 0), "wrist": (-0.24, 1.34, 0.34), "sword": ((0.86, 0.48, 0.12), (0.1, 0.2, 1)), "pole": (-0.7, -0.7, 0)},
        {"t": 0.12, "base": (attack, 0.3), "chest": (30, 4, 0), "wrist": (0.12, 1.5, 0.3), "sword": ((0.7, 0.7, -0.1), (-0.1, 0.2, 1)), "pole": (-0.5, -0.8, 0.3)},
        {"t": 0.21, "base": (attack, 0.42), "fast": True, "chest": (4, 26, 0), "wrist": (-0.1, 1.14, 0.64), "sword": ((0.05, -0.2, 0.98), (-0.75, -0.65, -0.1)), "pole": (-0.7, -0.7, 0)},
        {"t": 0.3, "base": (attack, 0.5), "chest": (-28, 26, 0), "wrist": (-0.5, 0.82, 0.42), "sword": ((-0.75, -0.5, 0.42), (-0.4, -0.5, -0.75)), "pole": (-0.5, -0.6, -0.4)},
        {"t": 0.65, "base": (idle, 0.0)},
    ]
    guard = {"chest": (-12, 6, 0), "wrist": (-0.24, 1.34, 0.34), "sword": ((0.86, 0.48, 0.12), (0.1, 0.2, 1)), "pole": (-0.7, -0.7, 0)}
    jolt = {"chest": (-18, -4, 0), "wrist": (-0.24, 1.38, 0.2), "sword": ((0.8, 0.55, -0.1), (0.2, 0.2, 1)), "pole": (-0.7, -0.7, 0)}
    # Bild 0 ist die Haltung, danach folgt der Ruck beim abgewehrten Treffer.
    block = [
        {"t": 0.0, "base": (idle, 0.0), **guard},
        {"t": 0.07, "base": (idle, 0.0), **jolt},
        {"t": 0.3, "base": (idle, 0.0), **guard},
    ]
    ready = {"chest": (0, 14, 0), "wrist": (-0.36, 1.12, 0.2), "sword": ((0.05, 0.5, 0.85), (0, -0.85, 0.5)), "pole": (-0.6, -0.5, -0.6)}
    dodge = [
        {"t": 0.0, "base": ("Roll", 0.0), **ready},
        {"t": 0.2, "base": ("Jump_Loop", 0.4), **ready},
        {"t": 0.45, "base": ("Roll", 1.4), **ready},
    ]
    # Nur der Arm wird benutzt. Im Lauf neigt sich der Rumpf nach vorn, die Haltung rechnet das ein.
    carry_pose = {"chest": (0, 20, 0), "wrist": (-0.42, 1.04, 0.26), "sword": ((-0.35, 0.75, 0.55), (0, -0.6, 0.8)), "pole": (-0.7, -0.3, -0.6)}
    carry = [{"t": 0.0, "base": ("Idle_Loop", 0.0), **carry_pose}, {"t": 0.1, "base": ("Idle_Loop", 0.0), **carry_pose}]
    # Bereit im Stand: Beine und Atmen aus dem Leerlauf mit Schwert, die Klinge zeigt zum Gegner.
    set_pose = {"wrist": (-0.33, 1.06, 0.26), "sword": ((0.14, 0.5, 0.86), (0, -0.86, 0.5)), "pole": (-0.6, -0.6, -0.5)}
    breathe = {"wrist": (-0.33, 1.075, 0.265), "sword": ((0.14, 0.53, 0.84), (0, -0.84, 0.53)), "pole": (-0.6, -0.6, -0.5)}
    stand = [
        {"t": 0.0, "base": (idle, 0.0), **set_pose},
        {"t": 0.8, "base": (idle, 0.8), **breathe},
        {"t": 1.6, "base": (idle, 1.66), **set_pose},
    ]
    return [
        build(rig, sample, neutral, name, keys)
        for name, keys in (
            ("Sword_Ready", stand),
            ("Sword_Carry", carry),
            ("Sword_Heavy", heavy),
            ("Sword_Backhand", backhand),
            ("Sword_Thrust", thrust),
            ("Sword_Spin", spin),
            ("Sword_Counter", counter),
            ("Sword_Block", block),
            ("Sword_Dodge", dodge),
        )
    ]
