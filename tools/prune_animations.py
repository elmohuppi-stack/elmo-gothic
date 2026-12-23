#!/usr/bin/env python3
"""Verkleinert die Quaternius-Animationsbibliothek auf die benötigten Clips.

Aufruf: python3 tools/prune_animations.py UAL1_Standard.glb Figur.gltf ziel.glb

Behalten werden nur die Drehungen der Knochen und die Bewegung des Beckens,
letztere an die Größe der Zielfigur angepasst. So behält die Figur ihre Proportionen.
"""
import json
import struct
import sys

CLIPS = ["Idle_Loop", "Walk_Loop", "Jog_Fwd_Loop", "Sprint_Loop", "Jump_Loop", "Jump_Land"]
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


def main(source, character, target):
    doc, blob = read_glb(source)
    scale = pelvis_height(json.load(open(character))["nodes"]) / pelvis_height(doc["nodes"])
    out_blob = bytearray()
    accessors, views, animations, seen = [], [], [], {}

    def add(index, factor=1.0):
        key = (index, factor)
        if key not in seen:
            values = [v * factor for v in floats(doc, blob, index)]
            old = doc["accessors"][index]
            views.append({"buffer": 0, "byteOffset": len(out_blob), "byteLength": len(values) * 4})
            out_blob.extend(struct.pack(f"<{len(values)}f", *values))
            new = {"bufferView": len(views) - 1, "componentType": 5126, "count": old["count"], "type": old["type"]}
            if old["type"] == "SCALAR":
                new["min"], new["max"] = [min(values)], [max(values)]
            accessors.append(new)
            seen[key] = len(accessors) - 1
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
