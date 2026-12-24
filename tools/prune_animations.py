#!/usr/bin/env python3
"""Verkleinert die Quaternius-Animationsbibliothek auf die benötigten Clips.

Aufruf: python3 tools/prune_animations.py UAL1_Standard.glb Figur.gltf ziel.glb

Behalten werden nur die Drehungen der Knochen und die Bewegung des Beckens,
letztere an die Größe der Zielfigur angepasst. So behält die Figur ihre Proportionen.
Dazu kommen die abgeleiteten Kampfclips aus combat_clips.py.
"""
import json
import struct
import sys

from combat_clips import Rig, combat_clips
from rigmath import lerp, slerp

CLIPS = ["Idle_Loop", "Walk_Loop", "Jog_Fwd_Loop", "Sprint_Loop", "Jump_Loop", "Jump_Land"]
CLIPS += ["Sword_Attack", "Hit_Chest", "Hit_Head", "Death01"]
SIZES = {"SCALAR": 1, "VEC3": 3, "VEC4": 4}


def read_glb(path):
    data = open(path, "rb").read()
    json_length = struct.unpack_from("<I", data, 12)[0]
    doc = json.loads(data[20 : 20 + json_length])
    return doc, data[20 + json_length + 8 :]


def floats(doc, blob, index):
    accessor = doc["accessors"][index]
    view = doc["bufferViews"][accessor["bufferView"]]
    size = SIZES[accessor["type"]]
    assert accessor["componentType"] == 5126 and view.get("byteStride", size * 4) == size * 4
    start = view.get("byteOffset", 0) + accessor.get("byteOffset", 0)
    return list(struct.unpack_from(f"<{accessor['count'] * size}f", blob, start))


def pelvis_height(nodes):
    return next(n["translation"] for n in nodes if n.get("name") == "pelvis")[2]


def sampler_for(doc, blob, scale):
    """Liest eine Pose aus einem Clip der Bibliothek, dazwischen wird gemischt."""
    tracks = {}
    for animation in doc["animations"]:
        found = tracks[animation["name"]] = {}
        for channel in animation["channels"]:
            name, path = doc["nodes"][channel["target"]["node"]].get("name"), channel["target"]["path"]
            if name == "root" or not (path == "rotation" or (name == "pelvis" and path == "translation")):
                continue
            sampler = animation["samplers"][channel["sampler"]]
            size, factor = (4, 1.0) if path == "rotation" else (3, scale)
            values = floats(doc, blob, sampler["output"])
            rows = [tuple(v * factor for v in values[i : i + size]) for i in range(0, len(values), size)]
            found[(name, path)] = (floats(doc, blob, sampler["input"]), rows)

    def sample(clip, time):
        pose = {"rot": {}, "pelvis": None}
        for (name, path), (times, rows) in tracks[clip].items():
            after = next((i for i, t in enumerate(times) if t >= time), len(times) - 1)
            before = max(after - 1, 0)
            span = times[after] - times[before]
            t = min(max((time - times[before]) / span, 0), 1) if span > 0 else 0
            value = (slerp if path == "rotation" else lerp)(rows[before], rows[after], t)
            if path == "rotation":
                pose["rot"][name] = value
            else:
                pose["pelvis"] = value
        return pose

    return sample


def main(source, character, target):
    doc, blob = read_glb(source)
    figure = json.load(open(character))["nodes"]
    scale = pelvis_height(figure) / pelvis_height(doc["nodes"])
    out_blob = bytearray()
    accessors, views, animations, seen = [], [], [], {}

    def store(values, kind):
        views.append({"buffer": 0, "byteOffset": len(out_blob), "byteLength": len(values) * 4})
        out_blob.extend(struct.pack(f"<{len(values)}f", *values))
        new = {"bufferView": len(views) - 1, "componentType": 5126, "count": len(values) // SIZES[kind], "type": kind}
        if kind == "SCALAR":
            new["min"], new["max"] = [min(values)], [max(values)]
        accessors.append(new)
        return len(accessors) - 1

    def add(index, factor=1.0):
        key = (index, factor)
        if key not in seen:
            seen[key] = store([v * factor for v in floats(doc, blob, index)], doc["accessors"][index]["type"])
        return seen[key]

    for animation in doc["animations"]:
        if animation["name"] not in CLIPS:
            continue
        samplers, channels = [], []
        for channel in animation["channels"]:
            name = doc["nodes"][channel["target"]["node"]].get("name")
            path = channel["target"]["path"]
            pelvis_move = name == "pelvis" and path == "translation"
            if name == "root" or not (path == "rotation" or pelvis_move):
                continue
            sampler = animation["samplers"][channel["sampler"]]
            samplers.append(
                {
                    "input": add(sampler["input"]),
                    "output": add(sampler["output"], scale if pelvis_move else 1.0),
                    "interpolation": sampler.get("interpolation", "LINEAR"),
                }
            )
            channels.append({"sampler": len(samplers) - 1, "target": channel["target"]})
        animations.append({"name": animation["name"], "samplers": samplers, "channels": channels})

    assert len(animations) == len(CLIPS), "Clip fehlt in der Quelle"
    index_of = {node.get("name"): index for index, node in enumerate(doc["nodes"])}
    for clip in combat_clips(Rig(figure), sampler_for(doc, blob, scale)):
        times = store(clip["times"], "SCALAR")
        samplers, channels = [], []

        def track(name, path, rows, kind):
            samplers.append({"input": times, "output": store([v for row in rows for v in row], kind), "interpolation": "LINEAR"})
            channels.append({"sampler": len(samplers) - 1, "target": {"node": index_of[name], "path": path}})

        for name in clip["frames"][0]["rot"]:
            track(name, "rotation", [frame["rot"][name] for frame in clip["frames"]], "VEC4")
        track("pelvis", "translation", [frame["pelvis"] for frame in clip["frames"]], "VEC3")
        animations.append({"name": clip["name"], "samplers": samplers, "channels": channels})
    nodes = [{k: v for k, v in node.items() if k not in ("mesh", "skin")} for node in doc["nodes"]]
    result = {
        "asset": {"version": "2.0", "generator": "tools/prune_animations.py"},
        "scene": 0,
        "scenes": doc["scenes"],
        "nodes": nodes,
        "animations": animations,
        "accessors": accessors,
        "bufferViews": views,
        "buffers": [{"byteLength": len(out_blob)}],
    }
    text = json.dumps(result, separators=(",", ":")).encode()
    text += b" " * (-len(text) % 4)
    out_blob.extend(b"\0" * (-len(out_blob) % 4))
    total = 12 + 8 + len(text) + 8 + len(out_blob)
    with open(target, "wb") as file:
        file.write(struct.pack("<4sII", b"glTF", 2, total))
        file.write(struct.pack("<I4s", len(text), b"JSON") + text)
        file.write(struct.pack("<I4s", len(out_blob), b"BIN\0") + out_blob)


if __name__ == "__main__":
    main(*sys.argv[1:4])
