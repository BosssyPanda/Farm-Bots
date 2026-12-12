"""Read a GLB and list the facts the asset contract checks (AGENTS.md 6.7).

No bpy: build.py checks its own export with it inside Blender, and plain
Python runs it on any GLB. Only what the contract needs is decoded: the JSON
chunk, plus the headers of the images in the binary chunk for their sizes.
"""
import json
import struct
from dataclasses import dataclass
from pathlib import Path

MAGIC = b"glTF"
VERSION = 2
JSON_CHUNK = 0x4E4F534A
BIN_CHUNK = 0x004E4942
TRIANGLES, TRIANGLE_STRIP, TRIANGLE_FAN = 4, 5, 6
WEIGHTS_PER_SET = 4            # bone weights one JOINTS_n / WEIGHTS_n pair carries per vertex
PNG_SIGNATURE = b"\x89PNG\r\n\x1a\n"
VP8_START = b"\x9d\x01\x2a"
SIZE_14 = 0x3FFF
# material slot (path into the material) -> what the texture there is for
ROLES = (
    (("pbrMetallicRoughness", "baseColorTexture"), "base"),
    (("pbrMetallicRoughness", "metallicRoughnessTexture"), "orm"),
    (("occlusionTexture",), "orm"),
    (("normalTexture",), "normal"),
    (("emissiveTexture",), "emissive"),
)


@dataclass(frozen=True)
class Glb:
    doc: dict          # the JSON chunk
    binary: bytes      # the BIN chunk (empty if the file has none)
    size: int          # bytes in the file


def read(path) -> Glb:
    data = Path(path).read_bytes()
    if len(data) < 12:
        raise ValueError(f"glb: {path}: {len(data)} bytes is too short for a GLB header")
    magic, version, length = struct.unpack_from("<4sII", data, 0)
    if magic != MAGIC or version != VERSION or length != len(data):
        raise ValueError(f"glb: {path}: not a GLB {VERSION} file of {len(data)} bytes "
                         f"(magic {magic!r}, version {version}, length {length})")
    doc, binary, offset = None, b"", 12
    while offset < length:
        size, kind = struct.unpack_from("<II", data, offset)
        chunk = data[offset + 8:offset + 8 + size]
        if kind == JSON_CHUNK:
            doc = json.loads(chunk)
        elif kind == BIN_CHUNK:
            binary = chunk
        offset += 8 + size
    if doc is None:
        raise ValueError(f"glb: {path}: no JSON chunk")
    return Glb(doc, binary, length)


def image_size(data: bytes) -> tuple:
    """(width, height) from a PNG or WebP header."""
    if data[:8] == PNG_SIGNATURE:
        return struct.unpack_from(">II", data, 16)
    if data[:4] == b"RIFF" and data[8:12] == b"WEBP":
        kind = data[12:16]
        if kind == b"VP8 " and data[23:26] == VP8_START:
            w, h = struct.unpack_from("<HH", data, 26)
            return w & SIZE_14, h & SIZE_14
        if kind == b"VP8L":
            bits = int.from_bytes(data[21:25], "little")
            return (bits & SIZE_14) + 1, ((bits >> 14) & SIZE_14) + 1
        if kind == b"VP8X":
            return int.from_bytes(data[24:27], "little") + 1, int.from_bytes(data[27:30], "little") + 1
    raise ValueError(f"glb: image starting {data[:16]!r} is neither PNG nor WebP")


def facts(glb: Glb) -> dict:
    """What the contract checks: names, parents (child -> parent node), local
    translations, draw calls (primitives over the mesh nodes), triangles, morphs,
    bones, influences, materials, images and what the file must not carry."""
    doc = glb.doc
    nodes = doc.get("nodes", [])
    by_node = {n.get("name", f"node{i}"): triangles(doc, doc["meshes"][n["mesh"]])
               for i, n in enumerate(nodes) if "mesh" in n}
    meshes = doc.get("meshes", [])
    names = [n.get("name", f"node{i}") for i, n in enumerate(nodes)]
    return {
        "bytes": glb.size,
        "nodes": names,
        "parents": {names[child]: names[i] for i, n in enumerate(nodes) for child in n.get("children", [])},
        "translations": {names[i]: [float(v) for v in n.get("translation", (0.0, 0.0, 0.0))]
                         for i, n in enumerate(nodes)},
        "primitives": sum(len(meshes[n["mesh"]]["primitives"]) for n in nodes if "mesh" in n),
        "triangles": sum(by_node.values()),
        "triangles_by_node": by_node,
        "morphs": unique(name for m in meshes for name in m.get("extras", {}).get("targetNames", [])),
        "morph_weights": morph_weights(doc),
        "bones": unique(nodes[j].get("name", f"node{j}") for s in doc.get("skins", []) for j in s["joints"]),
        "influences": WEIGHTS_PER_SET * max((sum(a.startswith("WEIGHTS_") for a in p["attributes"])
                                             for m in meshes for p in m["primitives"]), default=0),
        "materials": [m.get("name", f"material{i}") for i, m in enumerate(doc.get("materials", []))],
        "images": images(glb),
        "external_uris": [x["uri"] for key in ("buffers", "images") for x in doc.get(key, []) if "uri" in x],
        "cameras": len(doc.get("cameras", [])),
        "lights": len(doc.get("extensions", {}).get("KHR_lights_punctual", {}).get("lights", [])),
        "animations": [a.get("name", f"animation{i}") for i, a in enumerate(doc.get("animations", []))],
        "extensions_used": sorted(doc.get("extensionsUsed", [])),
    }


def morph_weights(doc: dict) -> dict:
    """Node name -> the morph weights it loads with (the node's own, else its mesh's;
    glTF's default is 0 for each target), for every node whose mesh has morph targets."""
    out = {}
    for i, node in enumerate(doc.get("nodes", [])):
        if "mesh" not in node:
            continue
        mesh = doc["meshes"][node["mesh"]]
        targets = max((len(p.get("targets", [])) for p in mesh["primitives"]), default=0)
        if targets:
            out[node.get("name", f"node{i}")] = node.get("weights", mesh.get("weights", [0.0] * targets))
    return out


def triangles(doc: dict, mesh: dict) -> int:
    total = 0
    for prim in mesh["primitives"]:
        source = prim["indices"] if "indices" in prim else prim["attributes"]["POSITION"]
        count = doc["accessors"][source]["count"]
        mode = prim.get("mode", TRIANGLES)
        if mode == TRIANGLES:
            total += count // 3
        elif mode in (TRIANGLE_STRIP, TRIANGLE_FAN):
            total += max(count - 2, 0)
    return total


def images(glb: Glb) -> list:
    """Every embedded image: name, MIME type, size, byte length and the roles materials give it."""
    doc = glb.doc
    roles = texture_roles(doc)
    out = []
    for i, image in enumerate(doc.get("images", [])):
        entry = {"name": image.get("name", f"image{i}"), "mime": image.get("mimeType"),
                 "roles": sorted(roles.get(i, ()))}
        if "bufferView" in image:
            view = doc["bufferViews"][image["bufferView"]]
            start = view.get("byteOffset", 0)
            data = glb.binary[start:start + view["byteLength"]]
            entry["bytes"] = len(data)
            entry["width"], entry["height"] = image_size(data)
        out.append(entry)
    return out


def texture_roles(doc: dict) -> dict:
    """Image index -> roles, following each material slot to its texture's image
    (the EXT_texture_webp source when there is one, else the plain source)."""
    textures = doc.get("textures", [])
    roles = {}
    for material in doc.get("materials", []):
        for path, role in ROLES:
            slot = material
            for key in path:
                slot = slot.get(key, {})
            if "index" not in slot:
                continue
            texture = textures[slot["index"]]
            for source in (texture.get("extensions", {}).get("EXT_texture_webp", {}).get("source"),
                           texture.get("source")):
                if source is not None:
                    roles.setdefault(source, set()).add(role)
    return roles


def unique(items) -> list:
    """Items in first-seen order, each once."""
    return list(dict.fromkeys(items))
