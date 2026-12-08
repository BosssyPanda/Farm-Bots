"""Palette access: art/palette.json is the single source of colour values."""
import json
from pathlib import Path

ART_DIR = Path(__file__).resolve().parents[2]
PALETTE_PATH = ART_DIR / "palette.json"


def load() -> dict:
    with PALETTE_PATH.open(encoding="utf-8") as fh:
        return json.load(fh)


def srgb_to_linear(c: float) -> float:
    return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4


def hex_to_srgb(value: str) -> tuple:
    value = value.lstrip("#")
    if len(value) != 6:
        raise ValueError(f"palette: expected #RRGGBB, got {value!r}")
    return tuple(int(value[i:i + 2], 16) / 255.0 for i in (0, 2, 4))


def linear(value: str, alpha: float = 1.0) -> tuple:
    """Linear RGBA for a #RRGGBB string, as Blender shader inputs expect."""
    r, g, b = (srgb_to_linear(c) for c in hex_to_srgb(value))
    return (r, g, b, alpha)


class Palette:
    """Named colours. ``Palette()["bossy.vest"]`` returns linear RGBA."""

    def __init__(self) -> None:
        self.data = load()

    def hex(self, key: str) -> str:
        group, name = key.split(".", 1)
        try:
            return self.data[group][name]
        except KeyError as exc:
            raise KeyError(f"palette: no colour {key!r} in {PALETTE_PATH}") from exc

    def __getitem__(self, key: str) -> tuple:
        return linear(self.hex(key))
