"""sourceHash: one digest of everything an asset's build reads (AGENTS.md 6.7).

The contract test recomputes it, so a script edited without a rebuild fails.
Inputs, as repo-relative POSIX paths sorted by their UTF-8 bytes:
  art/blender/build.py
  art/blender/lib/**/*.py
  art/blender/<asset>/**  (its scripts and contract.json)
  art/palette.json
Digest: sha256 over, file by file, the path (UTF-8), one NUL byte, the file's
bytes, one NUL byte; written as 64 lowercase hex digits. __pycache__ and the
review-only fb_render.py are left out. Interim rule: once palette.py reads
lib/design/tokens.json#diorama, the inputs change with it (see docs/art/bossy.md).
"""
import hashlib
from pathlib import Path

REPO = Path(__file__).resolve().parents[3]
ART = REPO / "art"
SUFFIXES = {".py", ".json"}


def inputs(asset: str) -> list:
    blender = ART / "blender"
    if not (blender / asset).is_dir():
        raise ValueError(f"source_hash: no scripts for asset {asset!r}")
    files = [blender / "build.py", ART / "palette.json"]
    files += sorted((blender / "lib").rglob("*.py"))
    files += [p for p in sorted((blender / asset).rglob("*")) if p.is_file() and p.suffix in SUFFIXES]
    files = [p for p in files if "__pycache__" not in p.parts]
    return sorted(files, key=lambda p: p.relative_to(REPO).as_posix().encode("utf-8"))


def source_hash(asset: str) -> str:
    digest = hashlib.sha256()
    for path in inputs(asset):
        digest.update(path.relative_to(REPO).as_posix().encode("utf-8") + b"\0")
        digest.update(path.read_bytes() + b"\0")
    return digest.hexdigest()
