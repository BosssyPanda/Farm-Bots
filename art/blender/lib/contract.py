"""Asset contracts (AGENTS.md 6.7).

art/blender/<asset>/contract.json names everything play's code may rely on in the
asset's GLB, and check() compares a built GLB's facts (lib/glb.py) with it.

The plain lists (nodes, bones, morphs, materials) hold built names. The tracked lists
(clips, proxies, sockets) hold {name, status, ...} entries: a "built" entry must be in
the GLB and a "planned" one must not be there yet, so the file always tells play which
names exist today and which are coming. A name changes here and in the Blender script
in one PR.

Sockets and proxies hang from a bone ("bone", Bossy) or from a listed node ("parent",
the rig-less island kits and map), and a built one must sit under it in the GLB.
naming.threeSafe forbids the characters three.js strips from node names on load
(. : / [ ] and spaces), so play can look names up as written. budgets.primitives caps
draw calls; every embedded image needs a role in budgets.textures.

No bpy: build.py runs it inside Blender, art/blender/tests with plain python3.
"""
import json
import re
from pathlib import Path

STATUSES = ("built", "planned")
TRACKED = ("clips", "proxies", "sockets")     # lists of {name, status, ...}
HUNG = ("proxies", "sockets")                 # tracked nodes, each under a bone or a listed node
PLAIN = ("nodes", "bones", "morphs", "materials")
THREE_STRIPPED = re.compile(r"[.:/\[\]\s]")    # PropertyBinding.sanitizeNodeName, three 0.187


def load(path) -> dict:
    """The contract at ``path``, validated."""
    contract = json.loads(Path(path).read_text())
    validate(contract)
    return contract


def names(contract: dict, key: str, status: str) -> set:
    """The names in tracked list ``key`` whose status is ``status``."""
    return {entry["name"] for entry in contract[key] if entry.get("status") == status}


def planned(contract: dict) -> dict:
    """Each tracked list's planned names, sorted."""
    return {key: sorted(names(contract, key, "planned")) for key in TRACKED}


def validate(contract: dict) -> None:
    """Raise ValueError listing every problem: a status other than built or planned,
    a name outside the naming rules or listed twice, a socket or proxy without exactly
    one bone the rig has or one listed parent node, a name three.js would change when
    naming.threeSafe is set, or a runtime reference to a name the contract does not list."""
    lists = {key: list(contract[key]) for key in PLAIN}
    lists.update({key: [entry.get("name") for entry in contract[key]] for key in TRACKED})
    problems = [f"{key}: {entry.get('name')!r} has status {entry.get('status')!r}, not one of {STATUSES}"
                for key in TRACKED for entry in contract[key] if entry.get("status") not in STATUSES]
    prefixes = tuple(contract["naming"]["nodePrefixes"])
    verb = re.compile(re.escape(pascal(contract["asset"])) + r"_[A-Z][A-Za-z0-9]*")
    rules = {
        "nodes": lambda n: n.startswith(prefixes) and not n.startswith(("SOCK_", "COL_")),
        "bones": lambda n: n.startswith("DEF-"),
        "morphs": lambda n: n != "",
        "materials": lambda n: n.startswith("M_"),
        "clips": lambda n: verb.fullmatch(n) is not None,
        "proxies": lambda n: n.startswith("COL_"),
        "sockets": lambda n: n.startswith("SOCK_"),
    }
    for key, follows in rules.items():
        problems += [f"{key}: {n!r} breaks the naming rules" for n in lists[key]
                     if not (isinstance(n, str) and follows(n))]
        problems += [f"{key}: duplicate {n!r}" for n in sorted(_twice(lists[key]), key=str)]
    problems += [problem for key in HUNG for entry in contract[key]
                 for problem in _placement(key, entry, set(contract["bones"]), set(contract["nodes"]))]
    if contract["naming"].get("threeSafe"):
        problems += [f"{key}: {n!r} has a character three.js strips from node names (. : / [ ] or a space)"
                     for key in ("nodes", "bones", *HUNG) for n in lists[key]
                     if isinstance(n, str) and THREE_STRIPPED.search(n)]
    known = {n for listed in lists.values() for n in listed}
    problems += [f"runtime: {n!r} is not a name in this contract"
                 for n in sorted(_references(contract.get("runtime", {}), prefixes)) if n not in known]
    if problems:
        raise ValueError(f"contract {contract.get('asset')!r}:\n  " + "\n  ".join(problems))


def check(facts: dict, contract: dict) -> list:
    """Every breach of ``contract`` by a GLB with these lib/glb.py facts, as text (empty
    when the GLB honours it). Raises ValueError on a malformed contract."""
    validate(contract)
    budgets = contract["budgets"]
    errors = [f"{key}: {facts[key]} over the budget of {budgets[key]}"
              for key in ("triangles", "influences", "bytes", "primitives")
              if key in budgets and facts[key] > budgets[key]]
    bones = set(contract["bones"])
    nodes = set(contract["nodes"]) | names(contract, "sockets", "built") | names(contract, "proxies", "built")
    named = {"bones": (bones, set(facts["bones"])),
             "morphs": (set(contract["morphs"]), set(facts["morphs"])),
             "materials": (set(contract["materials"]), set(facts["materials"])),
             "clips": (names(contract, "clips", "built"), set(facts["animations"])),
             "nodes": (nodes, set(facts["nodes"]) - bones)}
    for what, (want, got) in named.items():
        if want != got:
            errors.append(f"{what}: missing {sorted(want - got)}, unexpected {sorted(got - want)}")
    early = ((names(contract, "clips", "planned") & set(facts["animations"]))
             | ((names(contract, "sockets", "planned") | names(contract, "proxies", "planned"))
                & set(facts["nodes"])))
    if early:
        errors.append(f"in the GLB but marked planned: {sorted(early)}; mark them built")
    parents = facts.get("parents", {})
    for key in HUNG:
        for entry in contract[key]:
            want = entry.get("bone", entry.get("parent"))
            if entry["status"] == "built" and entry["name"] in facts["nodes"] and parents.get(entry["name"]) != want:
                errors.append(f"{key}: {entry['name']!r} hangs from {parents.get(entry['name'])!r} in the GLB, "
                              f"not from its parent {want!r}")
    unbudgeted = [i["name"] for i in facts["images"] if set(i["roles"]) - set(budgets["textures"])]
    if unbudgeted:
        errors.append(f"textures: {unbudgeted} play a role with no budget in budgets.textures")
    for role, size in budgets["textures"].items():
        sizes = [(i.get("width"), i.get("height")) for i in facts["images"] if role in i["roles"]]
        if sizes != [(size, size)]:
            errors.append(f"textures: {role} should be one {size}x{size} image, found {sizes}")
    not_webp = [i["name"] for i in facts["images"] if i["mime"] != "image/webp"]
    if not_webp:
        errors.append(f"textures: not WebP: {not_webp}")
    if facts["external_uris"]:
        errors.append(f"external URIs: {facts['external_uris']}")
    if facts["cameras"] or facts["lights"]:
        errors.append(f"{facts['cameras']} cameras and {facts['lights']} lights exported")
    loaded = {node: w for node, w in facts["morph_weights"].items() if any(w)}
    if loaded:
        errors.append(f"morphs: {loaded} would load with morphs on; the rest face needs every default weight at 0")
    return errors


def pascal(asset: str) -> str:
    """The asset name in PascalCase, as clip and node names spell it: home_farm -> HomeFarm."""
    return "".join(part.capitalize() for part in asset.split("_"))


def _placement(key: str, entry: dict, bones: set, nodes: set) -> list:
    """What is wrong with where a socket or proxy hangs: it needs a bone the rig has or a
    listed parent node, and only one of the two."""
    name = entry.get("name")
    if "bone" in entry and "parent" in entry:
        return [f"{key}: {name!r} names both a bone and a parent; give one"]
    if "bone" in entry:
        return [] if entry["bone"] in bones else [f"{key}: {name!r} sits on {entry['bone']!r}, which the rig lacks"]
    if "parent" in entry:
        return [] if entry["parent"] in nodes else [f"{key}: {name!r} hangs from {entry['parent']!r}, which nodes does not list"]
    return [f"{key}: {name!r} names no bone and no parent"]


def _twice(items: list) -> set:
    seen, twice = set(), set()
    for item in items:
        (twice if item in seen else seen).add(item)
    return twice


def _references(value, prefixes: tuple) -> set:
    """The strings inside ``value`` (nested dicts and lists) that read as names: no
    spaces and a node, bone or material prefix. Sentences are skipped."""
    if isinstance(value, dict):
        return set().union(*(_references(v, prefixes) for v in value.values()))
    if isinstance(value, list):
        return set().union(*(_references(v, prefixes) for v in value))
    if isinstance(value, str) and " " not in value and value.startswith((*prefixes, "DEF-", "M_")):
        return {value}
    return set()
