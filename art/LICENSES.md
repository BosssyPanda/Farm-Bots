# Third-party files in the art pipeline

Every file the game ships or the art build reads that the art lane did not make itself: its source, licence and checksums. A row is added before the file is committed. Each download batch needs the founder's approval (filename, source and size) first (CLAUDE.md).

## HDRIs, download batch 1

Approved by the founder on 2026-12-08 ("Download both"). Downloaded the same day. Before the commit, the byte size and md5 of each file were checked against Poly Haven's API (`api.polyhaven.com/files/<id>`), and its header against the Radiance format (`#?RADIANCE`). Both are sky lighting for the V1 look test, where the founder picks one. Deleting the other needs its own confirmation.

| File | Poly Haven page | Licence | Credits (Poly Haven) | Bytes | md5 | sha256 |
|---|---|---|---|---|---|---|
| `public/assets/hdri/belfast_sunset_puresky_1k.hdr` | https://polyhaven.com/a/belfast_sunset_puresky | CC0 1.0 | Dimitrios Savva (photography), Greg Zaal (processing), Jarod Guest (sky edits) | 1,190,247 | `38890f597727936a44d17a97f7f73354` | `cec532d8dd382bcdca98d7010fa951a782f3295f98e8bd72ee453be8d0a64e98` |
| `public/assets/hdri/citrus_orchard_road_puresky_1k.hdr` | https://polyhaven.com/a/citrus_orchard_road_puresky | CC0 1.0 | Dimitrios Savva (photography), Jarod Guest (processing) | 1,317,344 | `1c22481531c8271cca349b5f5a5e1683` | `1dd1cc7c2d9c8efb63b86bd196039b69445411d4a5543426418a03a34133ab4c` |

- Download URLs: `https://dl.polyhaven.org/file/ph-assets/HDRIs/hdr/1k/<file>`, as given by the API.
- Licence: CC0 1.0 Universal. Poly Haven's licence page (https://polyhaven.com/license, read 2026-12-08) states "Our assets are all licensed as CC0". No attribution is required; the credits above are given anyway.
