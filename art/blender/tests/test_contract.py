"""lib/contract.py and art/blender/bossy/contract.json, checked with plain python3 (no Blender).

  python3 -I -m unittest discover -s art/blender/tests -t art/blender
"""
import copy
import json
import unittest
from pathlib import Path

from lib import contract as C

BLENDER = Path(__file__).resolve().parents[1]              # art/blender
BOSSY = BLENDER / "bossy" / "contract.json"
REPORT = BLENDER.parent / "build" / "bossy.report.json"    # art/build is git-ignored

# AGENTS.md 6.5: 17 clips ("Idle plus 3 tricks", then one per event) and 9 morphs
CLIPS = ["Bossy_Idle", "Bossy_Trick1", "Bossy_Trick2", "Bossy_Trick3", "Bossy_Hover", "Bossy_Fly",
         "Bossy_TakeOff", "Bossy_Land", "Bossy_Plant", "Bossy_Harvest", "Bossy_HarvestEmpty",
         "Bossy_Scan", "Bossy_Bump", "Bossy_Tired", "Bossy_Sulk", "Bossy_Celebrate", "Bossy_Petted"]
MORPHS = ["Blink", "Blink.L", "Blink.R", "Happy", "Sulk", "Surprised", "Talk_A", "Talk_O", "BrowFurrow"]
# states with no fixed length; Scan also fills the run wait until the server replies
LOOPS = {"Bossy_Idle", "Bossy_Hover", "Bossy_Fly", "Bossy_Scan"}
SOCKETS = {"SOCK_Bossy_Head", "SOCK_Bossy_Hand.L", "SOCK_Bossy_Hand.R", "SOCK_Bossy_Clipboard", "SOCK_Bossy_Pack"}


def bossy() -> dict:
    return C.load(BOSSY)


def honouring(contract: dict) -> dict:
    """lib/glb.py facts of a GLB that honours ``contract``: every built name and no planned one."""
    return {
        "triangles": contract["budgets"]["triangles"], "influences": 4, "bytes": 1000,
        "bones": list(contract["bones"]), "morphs": list(contract["morphs"]),
        "materials": list(contract["materials"]),
        "animations": sorted(C.names(contract, "clips", "built")),
        "nodes": [*contract["nodes"], *contract["bones"],
                  *C.names(contract, "sockets", "built"), *C.names(contract, "proxies", "built")],
        "parents": {e["name"]: e["bone"] for key in ("sockets", "proxies") for e in contract[key]},
        "images": [{"name": role, "roles": [role], "width": size, "height": size, "mime": "image/webp"}
                   for role, size in contract["budgets"]["textures"].items()],
        "external_uris": [], "cameras": 0, "lights": 0,
        "morph_weights": {"GEO_Bossy_Face": [0.0] * len(contract["morphs"])},
    }


def with_status(contract: dict, key: str, name: str, status: str) -> dict:
    out = copy.deepcopy(contract)
    for entry in out[key]:
        if entry["name"] == name:
            entry["status"] = status
            return out
    raise KeyError(name)


class BossyContract(unittest.TestCase):
    def test_it_names_what_the_spec_names(self):
        c = bossy()
        self.assertEqual([e["name"] for e in c["clips"]], CLIPS)
        self.assertEqual({e["name"] for e in c["clips"] if e["loop"]}, LOOPS)
        self.assertTrue(all(e["trigger"] for e in c["clips"]))
        self.assertEqual(c["morphs"], MORPHS)
        self.assertEqual(len(c["bones"]), 38)
        self.assertEqual({e["name"] for e in c["sockets"]}, SOCKETS)
        self.assertEqual([e["name"] for e in c["proxies"]], ["COL_Bossy"])

    def test_nothing_new_is_built_yet(self):
        self.assertEqual(C.planned(bossy()), {"clips": sorted(CLIPS), "proxies": ["COL_Bossy"],
                                              "sockets": sorted(SOCKETS)})

    @unittest.skipUnless(REPORT.is_file(), "no art/build/bossy.report.json: run build.py first")
    def test_the_last_build_honours_it(self):
        facts = json.loads(REPORT.read_text())["facts"]
        self.assertEqual(C.check(facts, bossy()), [])


class Check(unittest.TestCase):
    def setUp(self):
        self.c = bossy()

    def test_an_honoured_contract_passes(self):
        self.assertEqual(C.check(honouring(self.c), self.c), [])

    def test_a_planned_clip_in_the_glb_fails(self):
        facts = honouring(self.c)
        facts["animations"].append("Bossy_Scan")
        errors = C.check(facts, self.c)
        self.assertTrue(any("marked planned" in e and "Bossy_Scan" in e for e in errors), errors)

    def test_a_built_clip_missing_from_the_glb_fails(self):
        built = with_status(self.c, "clips", "Bossy_Idle", "built")
        errors = C.check(honouring(self.c), built)
        self.assertIn("clips: missing ['Bossy_Idle'], unexpected []", errors)

    def test_a_built_socket_is_a_required_node(self):
        built = with_status(self.c, "sockets", "SOCK_Bossy_Head", "built")
        self.assertEqual(C.check(honouring(built), built), [])
        errors = C.check(honouring(self.c), built)
        self.assertIn("nodes: missing ['SOCK_Bossy_Head'], unexpected []", errors)

    def test_a_morph_that_loads_on_fails(self):
        facts = honouring(self.c)
        facts["morph_weights"]["GEO_Bossy_Face"][0] = 1.0
        self.assertTrue(any(e.startswith("morphs: ") for e in C.check(facts, self.c)))

    def test_over_budget_fails(self):
        facts = honouring(self.c)
        facts["triangles"] += 1
        self.assertIn("triangles: 12001 over the budget of 12000", C.check(facts, self.c))

    def test_it_refuses_a_malformed_contract(self):
        with self.assertRaises(ValueError):
            C.check(honouring(self.c), with_status(self.c, "clips", "Bossy_Idle", "done"))


class Validate(unittest.TestCase):
    def setUp(self):
        self.c = bossy()

    def assertInvalid(self, contract: dict, text: str):
        with self.assertRaises(ValueError) as caught:
            C.validate(contract)
        self.assertIn(text, str(caught.exception))

    def test_an_unknown_status(self):
        self.assertInvalid(with_status(self.c, "clips", "Bossy_Idle", "done"), "'done'")

    def test_a_socket_on_a_bone_the_rig_lacks(self):
        self.c["sockets"][0]["bone"] = "DEF-wing.L"
        self.assertInvalid(self.c, "DEF-wing.L")

    def test_a_socket_without_its_prefix(self):
        self.c["sockets"][0]["name"] = "Bossy_Head"
        self.assertInvalid(self.c, "'Bossy_Head'")

    def test_a_clip_outside_bossy_verb(self):
        self.c["clips"][0]["name"] = "Idle"
        self.assertInvalid(self.c, "'Idle'")

    def test_a_node_name_listed_twice(self):
        self.c["nodes"].append("GEO_Bossy_Body")
        self.assertInvalid(self.c, "duplicate 'GEO_Bossy_Body'")

    def test_runtime_names_must_exist(self):
        self.c["runtime"]["led"]["material"] = "M_Bossy_Lamp"
        self.assertInvalid(self.c, "M_Bossy_Lamp")


if __name__ == "__main__":
    unittest.main()
