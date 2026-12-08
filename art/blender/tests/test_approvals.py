"""The founder's approvals in art/review/approvals.json still hold.

Bossy's colour table is locked: art/palette.json's `bossy` block must equal the
colours of the latest `"gate": "palette"` entry. A colour change needs the
founder's OK, recorded as a new entry, before the palette may change.

Run: python3 -I -m unittest discover -s art/blender/tests -t art/blender
"""

import json
import re
import unittest
from pathlib import Path

ART = Path(__file__).resolve().parents[2]
APPROVALS = ART / "review" / "approvals.json"
PALETTE = ART / "palette.json"
HEX = re.compile(r"#[0-9A-F]{6}")
DATE = re.compile(r"\d{4}-\d{2}-\d{2}")


def palette_approvals() -> list:
    return [e for e in json.loads(APPROVALS.read_text())["bossy"] if e.get("gate") == "palette"]


def differences(approved: dict, current: dict) -> list:
    keys = sorted(set(approved) | set(current))
    return [f"{k}: approved {approved.get(k)}, palette.json has {current.get(k)}"
            for k in keys if approved.get(k) != current.get(k)]


class PaletteLock(unittest.TestCase):
    def test_the_colour_table_is_approved(self):
        self.assertTrue(palette_approvals(), "approvals.json has no palette approval for Bossy")

    def test_each_approval_is_well_formed(self):
        for entry in palette_approvals():
            self.assertEqual(entry["approvedBy"], "founder")
            self.assertRegex(entry["date"], DATE)
            self.assertEqual(len(entry["colours"]), 19)
            for key, value in entry["colours"].items():
                self.assertRegex(value, HEX, f"{key} is not #RRGGBB in upper case")

    def test_the_palette_matches_the_latest_approval(self):
        approvals = palette_approvals()
        self.assertTrue(approvals, "approvals.json has no palette approval for Bossy")
        latest = approvals[-1]
        current = json.loads(PALETTE.read_text())["bossy"]
        diff = differences(latest["colours"], current)
        self.assertFalse(diff, f"art/palette.json departs from the colours the founder approved on "
                               f"{latest['date']}; record a new approval first:\n  " + "\n  ".join(diff))


class Differences(unittest.TestCase):
    def test_reports_a_changed_colour(self):
        self.assertEqual(differences({"hat": "#FFD27A"}, {"hat": "#D8A84E"}),
                         ["hat: approved #FFD27A, palette.json has #D8A84E"])

    def test_reports_added_and_removed_keys(self):
        self.assertEqual(differences({"hat": "#FFD27A"}, {"cap": "#FFD27A"}),
                         ["cap: approved None, palette.json has #FFD27A",
                          "hat: approved #FFD27A, palette.json has None"])


if __name__ == "__main__":
    unittest.main()
