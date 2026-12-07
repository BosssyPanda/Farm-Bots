# Bossy: build notes

Bossy is the panda foreman mascot (AGENTS.md 6.5, asset table 6.7). This page records how the art lane builds him, the numbers behind the model, and where the build departs from the plan's wording. AGENTS.md wins any conflict.

## Status (2026-12-07)

| Step | State |
|---|---|
| Deliverable 1: blockout turntable (8 angles, 1920×1080) + in-game frame (~100 px tall) | Done, `art/review/bossy/v2-r1/`; style questions answered (below) |
| Deliverable 2: expression sheet (9 morphs) + 4 poses | Not started |
| Deliverable 3: V2 technical pass (≤ 12k triangles, ≤ 4 influences, 38 bones, UVs, baked masks, GLB) | Not started |
| V2 approval in `art/review/approvals.json` | Only after the founder approves |

## Founder rulings (2026-12-07)

- Body: stylized real. Real panda anatomy, fur and markings.
- Head about 33% of total height. Eyes about 20% larger than life, so expressions read when Bossy is about 100 px tall in play.
- The foreman kit stays: hard hat, work vest, clipboard, drone-pack.

## Founder style answers (2026-12-07, after round 1)

| Question | Answer |
|---|---|
| Fur colors | Keep ivory #ECE5D8 + brown-black #2A2421 |
| Hard-hat color | Sun yellow #FFD27A (wheat #D8A84E matched the wheat crop and could vanish over a field) |
| Hard-hat fit | Full-size hat, ears through 2 holes |
| Brows | Keep the dark brow tufts (the one deliberate step away from real panda markings) |
| Rotors | Open propellers on an X frame; blur discs when spinning |
| Clipboard sheet | Field printed as a 12 × 8 grid with planted cells, plus note lines |
| Eyes | Brown iris #6B4528 with a thin white rim |

## Dimensions

Meters, Z up, Bossy faces -Y, his left is +X. Source of truth: `art/blender/bossy/anatomy.py` and `kit.py`.

| Part | Value |
|---|---|
| Height, soles to crown (ears and hat excluded) | 1.20 |
| Head, chin (z 0.80) to crown (z 1.20) | 0.40 = 33% of height |
| Eyeball diameter | 0.033 (radius 0.0165), front 6 mm proud of the face |
| Eyelid shell radius | eyeball + 2.2 mm; opening 104° wide, edges at +30° / -26° |
| Hard hat ("ears through" fit) | dome radii 0.158 × 0.178 × 0.118, brim 0.171 × 0.191, visor reaching 6 cm past the dome, ear holes 7 mm clear of the ears |
| Vest | 12 mm outside the fur, hem at z 0.47; reflective bands 32 mm wide at z 0.530-0.562 and 0.612-0.644, shoulder bands at x ±0.068-0.098 |
| Drone-pack | 0.27 × 0.124 × 0.28 box, tilted 12° to follow the back, front carved to a 6 mm gap over the vest |
| Rotors | 4, radius 0.112, motor pods at z 0.835 (chin and shoulder height), at (±0.27, 0.22) and (±0.27, 0.54) |
| Clipboard | 0.22 × 0.30 × 0.008 board in the left paw; paper 0.192 × 0.256 printed with a 12 × 8 grid |

## Colors

`art/palette.json` holds every color. The `plan` group repeats AGENTS.md 6.1. The `bossy` group follows the founder's answers above.

| Key | Hex | Use |
|---|---|---|
| furWhite / furBlack | #ECE5D8 / #2A2421 | fur |
| eyeSclera / eyeIris / eyePupil | #EFE8DC / #6B4528 / #120E0C | eyes |
| hat | #FFD27A (plan sun) | hard hat |
| vest / reflective | #E0653C (plan accent) / #F4D9B0 (plan sky horizon) | vest and its bands |
| strap | #5A3B28 (plan soil) | pack straps |
| pack, metal / packDark, rotor | #8A7F73 (plan rock) / #3B3532 | pack body / arms, rotors |
| led | #6CC56A (plan ok) | run-state LED |
| board / paper / ink | #8A5A3C / #F4ECDD / #5A3B28 | clipboard |

## How the build departs from the plan's wording

| Plan (AGENTS.md 6.5) | Build | Why |
|---|---|---|
| Skin-modifier skeleton → subdivision → voxel remesh | Signed-distance shapes in numpy, meshed with Blender's bundled OpenVDB, vertices snapped onto the exact surface | Same intent (a smooth closed volume grown from a skeleton of simple shapes), but every proportion is a number in a script, the result is the same on every run, and the panda markings come from the same shapes (crisp edges that follow the creases) |
| QuadriFlow "about 8k quads" | Target about 3,500 quads (7,000 triangles) for the body | 8k quads = 16k triangles, more than the whole 12k budget. Draft split: body 7,000; eyes 2 × 290; lids 520; brows 120; hat 900; vest 1,200; clipboard 250; pack 900; rotor arms 4 × 80; rotors 4 × 60; blur discs 4 × 32 ≈ 11.5k |

Both lines of AGENTS.md 6.5 need the coordinating session's update; the art lane does not edit AGENTS.md.

## Review renders

Command (headless, from the repo root):

```
blender -b --factory-startup --python-exit-code 1 -P art/blender/fb_render.py -- --mode <mode> --out <folder>
```

| Mode | Output |
|---|---|
| `preview` | 4 views at 800×800 for quick iteration |
| `closeup` | head, front and 3/4, 800×800 (face, hat and the title close-up) |
| `turntable` | 8 views 45° apart at 1920×1080; the model turns under fixed lights |
| `ingame` | 1920×1080 through the game camera: vertical FOV 30°, tilted 45°, 23.5 m away, Bossy about 100 px tall |

Lighting is the plan's golden hour: sun #FFD27A at 20° elevation, sky gradient #8FB8DE → #F4D9B0, Khronos PBR Neutral view transform. The turntable adds a warm rim light (sun color, 260 W). `--hat between_ears` swaps the hard-hat fit; `--parts body,face,hat` builds a subset.

Review meshes are dense (about 650k triangles in all). The V2 technical pass rebuilds every part inside the 12k budget.

## sourceHash (deliverable 3)

sha256 over the files under `art/blender/lib/`, `art/blender/bossy/`, `art/blender/build.py` and `art/palette.json`, sorted by path. Each file contributes its repo-relative path, a NUL byte, its bytes, and a NUL byte. `__pycache__` and `fb_render.py` (review only) are excluded. The founder's approval is recorded against this hash in `art/review/approvals.json`.
