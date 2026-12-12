"""Island kits and the map proxies, checked with plain python3 (no Blender):
lib/contract.py's rules for rig-less assets, the lib/glb.py facts they need, the
lib/source_hash.py inputs, and the contracts in art/islands/*/ and
art/blender/archipelago_proxies/.

  python3 -I -m unittest discover -s art/blender/tests -t art/blender
"""
import json
import struct
import tempfile
import unittest
from pathlib import Path

from lib import contract as C
from lib import glb as G
from lib import source_hash as S

BLENDER = Path(__file__).resolve().parents[1]              # art/blender
ISLANDS = BLENDER.parent / "islands"                       # art/islands
PROXIES = BLENDER / "archipelago_proxies" / "contract.json"
PROXIES_REPORT = BLENDER.parent / "build" / "archipelago_proxies.report.json"

# AGENTS.md 3: the 9 islands in unlock order (content/islands/<id> uses the same ids)
ISLAND_IDS = ["home-farm", "market-town", "harbor-warehouse", "clockwork-workshop", "archive-tower",
              "signal-lighthouse", "windmill-works", "hedge-maze", "observatory"]
# Founder ruling 2026-12-08, "Hub and arc", in game space (x east, z south, metres): Home Farm
# front and centre, islands 2-7 on an arc behind it, the HL pair at the back
LAYOUT = {"home-farm": (0, 0), "market-town": (-52, -18), "harbor-warehouse": (-35, -37),
          "clockwork-workshop": (-12.5, -47), "archive-tower": (12.5, -47), "signal-lighthouse": (35, -37),
          "windmill-works": (52, -18), "hedge-maze": (-18, -96), "observatory": (18, -96)}
HL = {"hedge-maze", "observatory"}
# AGENTS.md 6.6: the 12 x 8 field socket ("the largest catalog field is 10x6") and home_farm's budget
FIELD = {"tilesX": 12, "tilesY": 8, "tileM": 1.0}
KIT_TRIANGLES, KIT_BYTES = 90000, 3000000
TOLERANCE_M = 0.001


def pascal(island_id: str) -> str:
    return "".join(part.capitalize() for part in island_id.split("-"))


def kit(**overrides) -> dict:
    """A small valid rig-less kit contract."""
    contract = {
        "asset": "test_isle", "schema": 2,
        "naming": {"nodePrefixes": {"GEO_": "", "RIG_": "", "SOCK_": "", "COL_": "", "FX_": ""},
                   "threeSafe": True},
        "budgets": {"triangles": 1000, "influences": 0, "bytes": 100000, "primitives": 4, "textures": {}},
        "nodes": ["RIG_TestIsle", "GEO_TestIsle_Static"],
        "bones": [], "morphs": [], "materials": ["M_Grass"],
        "sockets": [{"name": "SOCK_TestIsle_Field", "parent": "RIG_TestIsle", "status": "built"}],
        "proxies": [{"name": "COL_TestIsle_Pond", "parent": "RIG_TestIsle", "status": "built"}],
        "clips": [],
        "runtime": {},
    }
    contract.update(overrides)
    return contract


def honouring(contract: dict) -> dict:
    """lib/glb.py facts of a GLB that honours the kit ``contract``."""
    tracked = [e for key in ("sockets", "proxies") for e in contract[key] if e["status"] == "built"]
    root, *rest = contract["nodes"]
    parents = {name: root for name in rest}
    parents.update({e["name"]: e["parent"] for e in tracked})
    return {"triangles": 10, "influences": 0, "bytes": 100, "primitives": 1,
            "bones": [], "morphs": [], "materials": list(contract["materials"]), "animations": [],
            "nodes": [*contract["nodes"], *(e["name"] for e in tracked)], "parents": parents,
            "images": [], "external_uris": [], "cameras": 0, "lights": 0, "morph_weights": {}}


def glb_bytes(doc: dict) -> bytes:
    """A GLB holding only the JSON chunk ``doc``."""
    text = json.dumps(doc).encode("utf-8")
    text += b" " * (-len(text) % 4)
    return struct.pack("<4sII", b"glTF", 2, 12 + 8 + len(text)) + struct.pack("<II", len(text), G.JSON_CHUNK) + text


class KitRules(unittest.TestCase):
    def assertInvalid(self, contract: dict, text: str):
        with self.assertRaises(ValueError) as caught:
            C.validate(contract)
        self.assertIn(text, str(caught.exception))

    def test_a_kit_without_a_rig_is_valid(self):
        C.validate(kit())

    def test_a_socket_parent_must_be_a_listed_node(self):
        c = kit()
        c["sockets"][0]["parent"] = "RIG_Elsewhere"
        self.assertInvalid(c, "RIG_Elsewhere")

    def test_a_socket_takes_a_bone_or_a_parent_not_both(self):
        c = kit()
        c["sockets"][0]["bone"] = "DEF-root"
        self.assertInvalid(c, "SOCK_TestIsle_Field")

    def test_three_safe_names_have_no_dots(self):
        c = kit()
        c["nodes"].append("GEO_TestIsle_Rotor.FL")
        self.assertInvalid(c, "'GEO_TestIsle_Rotor.FL'")

    def test_clip_names_start_with_the_asset_in_pascal_case(self):
        C.validate(kit(clips=[{"name": "TestIsle_Spin", "status": "planned", "loop": True}]))
        self.assertInvalid(kit(clips=[{"name": "Test_isle_Spin", "status": "planned", "loop": True}]),
                           "'Test_isle_Spin'")

    def test_an_honoured_kit_passes(self):
        c = kit()
        self.assertEqual(C.check(honouring(c), c), [])

    def test_a_socket_under_the_wrong_parent_fails(self):
        c = kit()
        facts = honouring(c)
        facts["parents"]["SOCK_TestIsle_Field"] = "GEO_TestIsle_Static"
        errors = C.check(facts, c)
        self.assertTrue(any("SOCK_TestIsle_Field" in e and "parent" in e for e in errors), errors)

    def test_more_primitives_than_budgeted_fails(self):
        c = kit()
        facts = honouring(c)
        facts["primitives"] = 5
        self.assertIn("primitives: 5 over the budget of 4", C.check(facts, c))

    def test_an_image_without_a_budgeted_role_fails(self):
        c = kit()
        facts = honouring(c)
        facts["images"] = [{"name": "T_Grass", "roles": ["base"], "width": 64, "height": 64, "mime": "image/webp"}]
        self.assertTrue(any(e.startswith("textures: ") and "T_Grass" in e for e in C.check(facts, c)))


class GlbFacts(unittest.TestCase):
    def test_parents_translations_and_primitives(self):
        doc = {"asset": {"version": "2.0"}, "scene": 0, "scenes": [{"nodes": [0]}],
               "nodes": [{"name": "RIG_TestIsle", "children": [1, 2]},
                         {"name": "GEO_TestIsle_Static", "mesh": 0},
                         {"name": "SOCK_TestIsle_Field", "translation": [-5.5, 0.0, -5.0]}],
               "meshes": [{"primitives": [{"attributes": {"POSITION": 0}, "indices": 1},
                                          {"attributes": {"POSITION": 0}, "indices": 2}]}],
               "accessors": [{"count": 4}, {"count": 6}, {"count": 3}]}
        with tempfile.TemporaryDirectory() as tmp:
            path = Path(tmp) / "test_isle.glb"
            path.write_bytes(glb_bytes(doc))
            facts = G.facts(G.read(path))
        self.assertEqual(facts["parents"], {"GEO_TestIsle_Static": "RIG_TestIsle",
                                            "SOCK_TestIsle_Field": "RIG_TestIsle"})
        self.assertEqual(facts["translations"]["SOCK_TestIsle_Field"], [-5.5, 0.0, -5.0])
        self.assertEqual(facts["translations"]["RIG_TestIsle"], [0.0, 0.0, 0.0])
        self.assertEqual(facts["primitives"], 2)
        self.assertEqual(facts["triangles"], 3)


class SourceInputs(unittest.TestCase):
    def test_an_island_hashes_its_own_folder(self):
        paths = {p.relative_to(S.REPO).as_posix() for p in S.inputs("home_farm")}
        self.assertIn("art/islands/home-farm/contract.json", paths)
        self.assertIn("art/islands/home-farm/kit.py", paths)
        self.assertIn("art/blender/build.py", paths)
        self.assertFalse(any(p.startswith(("art/blender/bossy/", "art/islands/market-town/")) for p in paths))

    def test_the_map_hashes_every_island_it_draws(self):
        paths = {p.relative_to(S.REPO).as_posix() for p in S.inputs("archipelago_proxies")}
        for island in ISLAND_IDS:
            self.assertIn(f"art/islands/{island}/kit.py", paths)

    def test_bossy_keeps_its_inputs(self):
        paths = [p.relative_to(S.REPO).as_posix() for p in S.inputs("bossy")]
        self.assertFalse(any(p.startswith("art/islands/") for p in paths))
        self.assertIn("art/blender/bossy/contract.json", paths)


class IslandContracts(unittest.TestCase):
    def test_every_island_has_a_kit(self):
        self.assertEqual(sorted(p.name for p in ISLANDS.iterdir() if (p / "contract.json").is_file()),
                         sorted(ISLAND_IDS))

    def test_each_kit_offers_the_field_and_the_pad(self):
        for island in ISLAND_IDS:
            with self.subTest(island=island):
                c = C.load(ISLANDS / island / "contract.json")
                name = pascal(island)
                self.assertEqual(c["asset"], island.replace("-", "_"))
                self.assertTrue(c["naming"]["threeSafe"])
                self.assertEqual(c["nodes"][0], f"RIG_{name}")
                sockets = {e["name"]: e for e in c["sockets"]}
                for socket in (f"SOCK_{name}_Field", f"SOCK_{name}_Pad"):
                    self.assertEqual((sockets[socket]["status"], sockets[socket]["parent"]), ("built", f"RIG_{name}"))
                self.assertEqual(c["runtime"]["field"], {"socket": f"SOCK_{name}_Field", **FIELD})
                self.assertLessEqual(c["budgets"]["triangles"], KIT_TRIANGLES)
                self.assertLessEqual(c["budgets"]["bytes"], KIT_BYTES)


class MapContract(unittest.TestCase):
    def setUp(self):
        self.c = C.load(PROXIES)
        self.islands = self.c["runtime"]["islands"]

    def test_it_lists_the_nine_islands(self):
        self.assertEqual(list(self.islands), ISLAND_IDS)

    def test_each_island_sits_where_the_layout_puts_it(self):
        self.assertEqual({i: (e["x"], e["z"]) for i, e in self.islands.items()}, LAYOUT)

    def test_the_arc_reads_left_to_right_in_unlock_order_with_hl_at_the_back(self):
        arc = [self.islands[i]["x"] for i in ISLAND_IDS[1:7]]
        self.assertEqual(arc, sorted(arc))
        furthest_sl = min(e["z"] for i, e in self.islands.items() if i not in HL)
        self.assertTrue(all(self.islands[i]["z"] < furthest_sl for i in HL))

    def test_each_island_has_a_proxy_and_a_landing(self):
        sockets = {e["name"]: e for e in self.c["sockets"]}
        for island, entry in self.islands.items():
            with self.subTest(island=island):
                name = pascal(island)
                self.assertEqual(entry["proxy"], f"GEO_Map_{name}")
                self.assertIn(entry["proxy"], self.c["nodes"])
                self.assertEqual(entry["landing"], f"SOCK_Map_{name}_Landing")
                self.assertEqual((sockets[entry["landing"]]["status"], sockets[entry["landing"]]["parent"]),
                                 ("built", entry["proxy"]))

    @unittest.skipUnless(PROXIES_REPORT.is_file(), "no art/build/archipelago_proxies.report.json: build it first")
    def test_the_last_build_puts_each_island_at_its_place(self):
        moved = json.loads(PROXIES_REPORT.read_text())["facts"]["translations"]
        for island, entry in self.islands.items():
            with self.subTest(island=island):
                want, got = [entry["x"], 0.0, entry["z"]], moved[entry["proxy"]]   # glTF: +X east, +Z south
                self.assertTrue(all(abs(a - b) <= TOLERANCE_M for a, b in zip(got, want)), (got, want))

    @unittest.skipUnless(PROXIES_REPORT.is_file(), "no art/build/archipelago_proxies.report.json: build it first")
    def test_the_last_build_puts_each_landing_on_its_islands_point(self):
        moved = json.loads(PROXIES_REPORT.read_text())["facts"]["translations"]
        for island, entry in self.islands.items():
            with self.subTest(island=island):
                got = moved[entry["landing"]]     # local to the proxy, which sits on the layout point
                self.assertTrue(all(abs(v) <= TOLERANCE_M for v in got), got)

    def test_it_draws_no_detail_textures(self):
        self.assertEqual(self.c["budgets"]["textures"], {})
        self.assertLessEqual(self.c["budgets"]["triangles"], 30000)
        self.assertLessEqual(self.c["budgets"]["bytes"], 500000)


if __name__ == "__main__":
    unittest.main()
