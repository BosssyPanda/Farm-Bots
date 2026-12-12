"""sourceHash: one digest of everything an asset's build reads (AGENTS.md 6.7).

The contract test recomputes it, so a script edited without a rebuild fails.
An asset lives in the folder whose contract.json names it: art/blender/<asset>/
(Bossy, the map) or art/islands/<id>/ (one island kit each). Inputs, as
repo-relative POSIX paths sorted by their UTF-8 bytes:
  art/blender/build.py
  art/blender/lib/**/*.py
  art/palette.json
  the asset's folder: its scripts (*.py) and *.json, contract.json included
  each folder its contract lists in "sources" (the map draws every island's proxy)
Digest: sha256 over, file by file, the path (UTF-8), one NUL byte, the file's
bytes, one NUL byte; written as 64 lowercase hex digits. __pycache__ and the
review-only scripts in art/blender's top level (fb_render.py, island_render.py)
are left out. Interim rule: once palette.py reads lib/design/tokens.json#diorama,
the inputs change with it (see docs/art/bossy.md).
"""
import hashlib
import json
from pathlib import Path

REPO = Path(__file__).resolve().parents[3]
ART = REPO / "art"
HOMES = (ART / "blender", ART / "islands")
SUFFIXES = {".py", ".json"}


def assets() -> dict:
    """Asset name -> its folder, for every contract.json one level below art/blender and art/islands."""
    found = {}
    for home in HOMES:
        for path in sorted(home.glob("*/contract.json")):
            asset = json.loads(path.read_text(encoding="utf-8"))["asset"]
            if asset in found:
                raise ValueError(f"source_hash: asset {asset!r} has two folders, {found[asset]} and {path.parent}")
            found[asset] = path.parent
    return found


def _scripts(folder: Path) -> list:
    return [p for p in folder.rglob("*") if p.is_file() and p.suffix in SUFFIXES and "__pycache__" not in p.parts]


def inputs(asset: str) -> list:
    folders = assets()
    if asset not in folders:
        raise ValueError(f"source_hash: no contract.json names asset {asset!r}")
    folder = folders[asset]
    contract = json.loads((folder / "contract.json").read_text(encoding="utf-8"))
    blender = ART / "blender"
    files = {blender / "build.py", ART / "palette.json"}
    files |= {p for p in (blender / "lib").rglob("*.py") if "__pycache__" not in p.parts}
    files |= set(_scripts(folder))
    for extra in contract.get("sources", []):
        files |= set(_scripts(REPO / extra))
    return sorted(files, key=lambda p: p.relative_to(REPO).as_posix().encode("utf-8"))


def source_hash(asset: str) -> str:
    digest = hashlib.sha256()
    for path in inputs(asset):
        digest.update(path.relative_to(REPO).as_posix().encode("utf-8") + b"\0")
        digest.update(path.read_bytes() + b"\0")
    return digest.hexdigest()
