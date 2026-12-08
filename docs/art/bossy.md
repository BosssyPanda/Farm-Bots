# Bossy: build notes

Bossy is the panda foreman mascot (AGENTS.md 6.5, asset table 6.7). This page records how the art lane builds him, the numbers behind the model, and where the build departs from the plan's wording. AGENTS.md wins any conflict.

## Status (2026-12-08)

| Step | State |
|---|---|
| Deliverable 1: blockout turntable (8 angles, 1920×1080) + in-game frame (~100 px tall) | Done, `art/review/bossy/v2-r1/`; style questions answered (below) |
| Deliverable 2: expression sheet (rest + 9 morphs) + 4 poses | Done; rendered from the game model in `art/review/bossy/v2-r3/` |
| Deliverable 3: V2 technical pass (≤ 12k triangles, ≤ 4 influences, 38 bones, UVs, baked masks, GLB) | Built inside every budget (numbers below) |
| V2 approval in `art/review/approvals.json` | Approved by the founder 2026-12-08, recorded against sourceHash `c9ddf9e5d624…` |
| Contract for play (schema 2) | Written 2026-12-08: 17 clips, 5 sockets and 1 proxy named, all planned; copy in `~/Developer/farm-bots-handoff/art/bossy/` |
| Color table (19 colors) | Locked by the founder 2026-12-08; `art/blender/tests/test_approvals.py` enforces it |
| Clips (M2.8), sockets, proxy | Next: built by script, then a founder review round |

## Founder rulings (2026-12-07)

- Body: stylized real. Real panda anatomy, fur and markings.
- Head about 33% of total height. Eyes about 20% larger than life, so expressions read when Bossy is about 100 px tall in play.
- The foreman kit stays: hard hat, work vest, clipboard, drone-pack.

## Founder style answers

| Question | Answer |
|---|---|
| Fur colors | Keep ivory #ECE5D8 + brown-black #2A2421 |
| Hard-hat color | Sun yellow #FFD27A (wheat #D8A84E matched the wheat crop and could vanish over a field) |
| Hard-hat fit | Full-size hat, ears through 2 holes |
| Brows | Keep the dark brow tufts (the one deliberate step away from real panda markings) |
| Rotors | Open propellers on an X frame; blur discs when spinning |
| Clipboard sheet | Field printed as a 12 × 8 grid with planted cells, plus note lines |
| Eyes | Brown iris #6B4528 with a thin white rim |
| Brim edge (2026-12-08) | Crisp ring brim: the brim is its own ring of geometry, the ear notches cut where they were (+about 120 triangles) |

The first seven answers date from 2026-12-07, after round 1.

## Dimensions

Meters, Z up, Bossy faces -Y, his left is +X. Source of truth: `art/blender/bossy/anatomy.py` and `kit.py`.

| Part | Value |
|---|---|
| Height, soles to crown (ears and hat excluded) | 1.20 |
| Head, chin (z 0.80) to crown (z 1.20) | 0.40 = 33% of height |
| Eyeball diameter | 0.033 (radius 0.0165), front 6 mm proud of the face |
| Eyelid shell radius | eyeball + 2.2 mm; opening 104° wide, edges at +30° / -26° |
| Hard hat ("ears through" fit) | dome radii 0.158 × 0.178 × 0.118, brim 0.171 × 0.191, visor reaching 6 cm past the dome, brim plate 8 mm thick with a 4 mm half-round edge, ear holes 7 mm clear of the ears |
| Vest | 12 mm outside the fur, hem at z 0.47; reflective bands 32 mm wide at z 0.530-0.562 and 0.612-0.644, shoulder bands at x ±0.068-0.098 |
| Drone-pack | 0.27 × 0.124 × 0.28 box, tilted 12° to follow the back, front carved to a 6 mm gap over the vest |
| Rotors | 4, radius 0.112, motor pods at z 0.835 (chin and shoulder height), at (±0.27, 0.22) and (±0.27, 0.54) |
| Clipboard | 0.22 × 0.30 × 0.008 board in the left paw; paper 0.192 × 0.256 printed with a 12 × 8 grid |
| Mouth | lip line 0.10 wide at z 0.884-0.889; lips 1.8 mm thick at the center, 1.0 mm at the corners |

## Colors

`art/palette.json` holds every color. The `plan` group repeats AGENTS.md 6.1. The `bossy` group follows the founder's answers above.

The founder locked all 19 `bossy` colors on 2026-12-08, as they appear in the V2 renders: entry `"gate": "palette"` in `art/review/approvals.json`. A change needs the founder's OK, recorded there as a new palette entry before `palette.json` changes; `art/blender/tests/test_approvals.py` fails while `palette.json` departs from the latest entry.

| Key | Hex | Use |
|---|---|---|
| furWhite / furBlack | #ECE5D8 / #2A2421 | fur |
| nose / mouth | #1C1816 / #4A2628 | nose, lips |
| eyeSclera / eyeIris / eyePupil | #EFE8DC / #6B4528 / #120E0C | eyes |
| hat | #FFD27A (plan sun) | hard hat |
| vest / reflective | #E0653C (plan accent) / #F4D9B0 (plan sky horizon) | vest and its bands |
| strap | #5A3B28 (plan soil) | pack straps |
| pack, metal / packDark, rotor | #8A7F73 (plan rock) / #3B3532 | pack body / arms, rotors |
| led | #6CC56A (plan ok) | run-state LED |
| board / paper / ink | #8A5A3C / #F4ECDD / #5A3B28 | clipboard |

## Game model (V2 technical pass)

### Numbers

Approved for V2 on 2026-12-08 at sourceHash `c9ddf9e5d624…` (the tree of commit e79c790). The contract rewrite (schema 2, same day) moved the hash to `7d9fb520e248…` and left the GLB byte-identical: sha256 `4b43f34ebff7…`, 1,115,528 bytes (rebuilt in 48.0 s, peak 463 MB). Any edit to a hashed input (below) changes the hash and needs a rebuild; the founder's next approval (V3) is recorded against the hash that ships.

| Check | Budget | Built |
|---|---|---|
| Triangles | ≤ 12,000 | 11,854 |
| Bone influences per vertex | ≤ 4 | body 4, face 3, kit 4 |
| Deform bones | the plan's 38 | 38 |
| Morphs | 9 | 9, every default weight 0 |
| Textures | base 1024², normal 1024², ORM 512² | same, WebP quality 90 |
| GLB from the headless export (before meshopt) | ≤ 1,600,000 B | 1,115,528 B |
| Build time / peak memory (M2, 8 GB) | - | 48.8 s / 431 MB |

| Object | Parts | Triangles |
|---|---|---|
| GEO_Bossy_Body | fur body | 6,600 |
| GEO_Bossy_Face | eyelids 520, brows 118, mouth decal 72 | 710 |
| GEO_Bossy_Eye.L / .R | eyeballs | 2 × 224 |
| GEO_Bossy_Kit | hard hat 1,242, vest 982, drone-pack 796, rotor arms 318, straps + clipboard 338 | 3,676 |
| GEO_Bossy_LED | run-state LED | 64 |
| GEO_Bossy_Rotor.FL / FR / BL / BR | propellers | 236 |
| FX_Bossy_Blur.FL / FR / BL / BR | spin-blur discs | 4 × 30 |
| **Total** | | **11,854** |

Materials: M_Bossy_Fur (sheen), M_Bossy_Kit, M_Bossy_Eye (clearcoat), M_Bossy_LED (emissive), M_Bossy_RotorBlur. All but the blur share one texture atlas.

### Pipeline (`art/blender/bossy/game.py`)

1. **Shapes.** Signed-distance functions in numpy for the body, face and kit (`anatomy.py`, `body.py`, `face.py`, `kit.py`), the same shapes the review renders use.
2. **Decimated parts** (`lowpoly.py`): OpenVDB isosurface → Decimate (collapse, keeping triangles) to the part's budget → every vertex snapped back onto the exact surface → fold repair (collapses that keep the mesh manifold, then relaxation; faces buried inside another part are not judged) → gate: no turned-over faces, no loose or shared edges. Kept triangles matter: a quad the decimator joins back can come out concave in UV, and its two triangles then overlap there.
3. **Parametric parts**, built at game resolution: eyelids, eyeballs, straps, clipboard, rotor blur discs, the hat's brim ring and the mouth decal.
4. **UVs** (`lib/uvmap.py`): smart projection, then SLIM minimum stretch, then up to 4 rounds of cutting folded faces free. Texel size per part: fur, face and hat 3.07 mm; vest 3.07 mm; straps, pack and board 3.84 mm; eyes 0.77 mm; mouth 0.61 mm; paper 1.54 mm; rotors 5.12 mm. One atlas, checked so that no texel lies under two triangles (2048² test grid).
5. **Baked masks** (`atlas.py`, `lib/texture.py`): every atlas texel is painted from the exact shapes (fur markings, vest and bands, irises, mouth, clipboard print), giving base 1024², a normal map 1024² from the exact surfaces, and ORM 512².
6. **Rig and skin** (`rig.py`, `skin.py`): 38 deform bones; bone-heat weights, then confinement (jaw, ears, arms by geometry), the shoulder girdle under the vest, garments copying torso-side weights, at most 4 influences.
7. **Morphs** (`morphs.py`): Basis + 9 on the face mesh (eyelids, brows, mouth decal). Each must move something and turn no face over. Each loads at weight 0.
8. **Export** (`art/blender/build.py`, below).

### Hard hat: decimated crown, ring brim

Decimating the whole hat left 2-3 mm saw teeth along the brim's edge at title close-up; three fixes inside that method failed (2026-12-07). The founder's ruling (2026-12-08) splits the hat:

- **Crown:** decimated to 540 triangles from its own shape: dome, ridge and smooth ear holes (4 mm blend).
- **Brim:** a ring of 48 corners spaced evenly along the outline, 7 loops deep (2 hidden inside the crown, a support loop, the start, apex and underside of the 4 mm half-round edge, and a support loop below), lying exactly on the 8 mm plate.
- **Ear notches:** an exact boolean cut against a cutter decimated to 500 triangles from the ears' shape (7 mm clearance, ±20 mm slab).
- Crown and brim meet in a crease with no fillet; creases sharper than 60° stay sharp. 1,242 triangles in all.

### Skinning: arms, vest and girdle

| Problem (Celebrate pose, arms raised) | Fix | Measure |
|---|---|---|
| The vest copied weights from the hanging arm and rode up the raised arms | Garments (vest, straps) copy weights only from torso-side body triangles (every corner's arm share < 0.5) | Worst vest edge stretch 23.6× → 10.5× |
| Body fur poked through the vest's armholes | Shoulder girdle: under the vest's cover, the arm chain's weight moves to the shoulder bone, fading over 30 mm from the armholes, collar, leg openings and hem; Celebrate adds a 12° shoulder shrug | Worst stretch 10.5× → 4.9×; vest edges stretched over 2×: 73 → 7 |

Known residual: in Celebrate, a white sliver a few pixels wide shows at Bossy's right armpit between vest and arm at full resolution.

### Morph default weights

Blender 5.1 starts every new shape key at 1.0. Left there, the rest face showed all nine morphs at once (the mouth squeezed into a 4 × 58 mm vertical slit), and the GLB would have loaded with every morph on. `morphs.py` sets each new key to 0; `build.py` fails any GLB whose morphs load switched on (found and fixed 2026-12-08).

### Export, contract and report

```
blender -b --factory-startup --python-exit-code 1 -P art/blender/build.py -- --asset bossy
```

- Exports `art/build/bossy.glb` (git-ignored): modifiers applied, deform bones only, morphs with normals, tangents, extras, actions, WebP images; no cameras or lights.
- Checks it against `art/blender/bossy/contract.json` with `lib/contract.py`: budgets (triangles, influences, bytes, texture sizes per role), the 15 nodes, 38 bones, 9 morphs, 5 materials, every clip, socket and proxy marked built, none marked planned, WebP only, no external URIs, no cameras or lights, every morph loading at 0. Any breach deletes the GLB and exits 1.
- Writes `art/build/bossy.report.json`: asset, sourceHash, GLB path, size and sha256, budgets, facts, and the contract's planned names. No timestamps, so an unchanged source gives an unchanged report.
- `lib/glb.py` and `lib/contract.py` need no Blender. Their tests, and the palette lock in `tests/test_approvals.py`, run with plain Python 3 (stdlib only):

```
python3 -I -m unittest discover -s art/blender/tests -t art/blender
```

- Optimisation (meshopt, WebP re-encode, hashed names) and `npm run art:build` are the platform's.

### The contract play codes against (schema 2)

`art/blender/bossy/contract.json` names everything play's code may rely on in `bossy.glb`. A copy with provenance goes to `~/Developer/farm-bots-handoff/art/bossy/` for play's placeholder Bossy.

- **Built today** (plain lists): 15 nodes, 38 `DEF-*` bones, 9 morphs, 5 `M_Bossy_*` materials.
- **Planned** (each entry carries `"status": "planned"` until the GLB has it; `build.py` fails a GLB that has a planned name, or lacks a built one):

| List | Names | Notes |
|---|---|---|
| clips (17) | `Bossy_Idle`, `Bossy_Trick1`-`3`, `Bossy_Hover`, `Bossy_Fly`, `Bossy_TakeOff`, `Bossy_Land`, `Bossy_Plant`, `Bossy_Harvest`, `Bossy_HarvestEmpty`, `Bossy_Scan`, `Bossy_Bump`, `Bossy_Tired`, `Bossy_Sulk`, `Bossy_Celebrate`, `Bossy_Petted` | Triggers from AGENTS.md 6.5. Loops: Idle, Hover, Fly, Scan. Scan loops through the run wait. The three tricks keep neutral names until their content is reviewed |
| sockets (5) | `SOCK_Bossy_Head` (DEF-head), `SOCK_Bossy_Hand.L` / `.R` (DEF-hand.L / .R), `SOCK_Bossy_Clipboard` (DEF-hand.L), `SOCK_Bossy_Pack` (DEF-pack) | Empties: HUD anchor and camera focus, held props, Scan effects, rotor sound and dust |
| proxies (1) | `COL_Bossy` (DEF-hips) | Click target for Petted, at most 12 triangles, never rendered |

- **Frame:** +Y up, +Z forward, +X is Bossy's left; metres; origin on the ground between the feet; 1.24 m to the top of the hat.
- **Runtime hooks:** rotors spin about each `GEO_Bossy_Rotor.*` node's local +Y; above 8 rev/s code swaps each rotor for the `FX_Bossy_Blur.*` disc with the same suffix. The discs load visible (alpha 0.22), so code hides them at load. The LED (`GEO_Bossy_LED`, `M_Bossy_LED`) loads as #6CC56A and code drives its emissive colour; in the run wait it pulses #FFD27A once per 1,000 ms, steady under reduced motion. Eyes turn with `DEF-eye.L` / `.R`; look-at turns `DEF-neck` and `DEF-head`.
- **Rules `lib/contract.py` enforces on the file itself:** every status is built or planned; node names start with a prefix in `naming.nodePrefixes` (sockets `SOCK_`, proxies `COL_`), bones `DEF-`, materials `M_`, clips `Bossy_<Verb>`; no name listed twice; every socket and proxy sits on a bone of the rig; every name under `runtime` exists in the contract.

## How the build departs from the plan's wording

| Plan | Build | Why |
|---|---|---|
| Skin-modifier skeleton → subdivision → voxel remesh (6.5) | Signed-distance shapes in numpy, meshed with Blender's bundled OpenVDB, vertices snapped onto the exact surface | Same intent (a smooth closed volume grown from a skeleton of simple shapes), but every proportion is a number in a script, the result is the same on every run, and the panda markings come from the same shapes |
| QuadriFlow "about 8k quads" (6.5) | Decimated to 6,600 triangles for the body; 11,854 for the whole model | 8k quads = 16k triangles, more than the whole 12k budget |
| V2 gate: "seamless loops" (9) | The contract names all 17 clips, each still marked planned | The V2 brief covered 4 review poses, not the animation clips; the clips are built in M2.8 and reviewed by the founder |
| 6.5 table: `inspect` → Scan | The frame action is `scan` (engine envelope v2, backend handoff contract-v2) | AGENTS.md's wording predates the envelope |
| V2 gate: "in-engine frames" (9) | Blender frames through the game camera (`--mode ingame`) | In-engine frames need the game's renderer (platform) |

These rows need the coordinating session's update; the art lane does not edit AGENTS.md.

## Review renders

Command (headless, from the repo root):

```
blender -b --factory-startup --python-exit-code 1 -P art/blender/fb_render.py -- --mode <mode> --out <folder> [--build game] [--save-blend <file> | --blend <file>]
```

| Mode | Output |
|---|---|
| `preview` | 4 views at 800×800 for quick iteration |
| `closeup` | head, front and 3/4, 800×800 (face, hat and the title close-up) |
| `turntable` | 8 views 45° apart at 1920×1080; the model turns under fixed lights |
| `ingame` | 1920×1080 through the game camera: vertical FOV 30°, tilted 45°, 23.5 m away, Bossy about 100 px tall |
| `expressions` | the rest face and each morph at full weight, one sheet |
| `poses` | Idle, Celebrate, Sulk, TakeOff, one sheet |

`--build game` renders the game model (default: the dense review model, about 650k triangles). `--save-blend` keeps the built scene; `--blend` renders a kept scene without rebuilding. Lighting is the plan's golden hour: sun #FFD27A at 20° elevation, sky gradient #8FB8DE → #F4D9B0, Khronos PBR Neutral view transform. The turntable adds a warm rim light (sun color, 260 W).

Raw renders stay on this machine (`art/.gitignore`; the repo is public and its history permanent). From round v2-r4 on, each review round commits one compressed `contact_sheet.<png|jpg|webp>` of at most 1 MB in its folder. The PNGs of v2-r1 to v2-r3 were pushed before this rule and stay.

## sourceHash

`art/blender/lib/source_hash.py`. sha256 over these files, as repo-relative POSIX paths sorted by their UTF-8 bytes: `art/blender/build.py`, `art/palette.json`, `art/blender/lib/**/*.py`, and every `.py` and `.json` file under `art/blender/<asset>/`. Each file contributes its path, a NUL byte, its bytes and a NUL byte; the digest is 64 lowercase hex digits. `__pycache__`, the review-only `fb_render.py` and the tests in `art/blender/tests` are left out; `contract.json` and `lib/contract.py` are inputs. If `palette.py` later reads `lib/design/tokens.json#diorama`, that file joins the inputs. The founder's approval is recorded against this hash in `art/review/approvals.json`.
