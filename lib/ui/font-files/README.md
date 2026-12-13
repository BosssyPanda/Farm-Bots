# Fonts shipped with the app

These five files load through `next/font/local` (`lib/ui/fonts.ts`, `lib/ui/kitFont.ts`), so a build never fetches a font over the network, and players never contact a font CDN. They are the Latin files that `next/font/google` downloaded from Google Fonts and served before, byte for byte, copied from a local build on 2026-12-13.

| File | Family | Weights | Size | Copyright (from the file's own name table) |
|---|---|---|---|---|
| `fredoka-latin.woff2` | Fredoka | 300 to 700, variable; one face, 300 to 700 | 29,704 B | Copyright 2016 The Fredoka Project Authors (https://github.com/hafontia/Fredoka-One) |
| `jetbrains-mono-latin.woff2` | JetBrains Mono | 400 to 800, variable; faces 400, 500, 700 | 31,340 B | Copyright 2020 The JetBrains Mono Project Authors (https://github.com/JetBrains/JetBrainsMono) |
| `instrument-sans-latin.woff2` | Instrument Sans | 400 to 700, variable; faces 400, 600 | 29,904 B | Copyright 2022 The Instrument Sans Project Authors (https://github.com/Instrument/instrument-sans) |
| `fraunces-latin.woff2` | Fraunces | 600 (SemiBold), static | 18,148 B | Copyright 2020 The Fraunces Project Authors (github.com/undercasetype/Fraunces) |
| `pixelify-sans-latin.woff2` | Pixelify Sans | 400 to 700, variable; faces 400, 500, 600, 700 | 12,008 B | Copyright 2021 The Pixelify Sans Project Authors (https://github.com/eifetx/Pixelify-Sans) |

**License:** all five are licensed under the SIL Open Font License, Version 1.1. The full text is in `OFL.txt` next to this file: SIL's text from https://openfontlicense.org/documents/OFL.txt (downloaded 2026-12-13), with its copyright placeholders filled in with the five lines above.

**Coverage:** each file holds Google's Latin subset: U+0000 to U+00FF plus common punctuation and symbols. Shipping only the Latin files was decided on 2026-12-13: a character outside them, such as Cyrillic, Greek or Vietnamese letters, shows in a system font until the game is translated.

**Family names:** each loader declares the family's own name (`declarations`), so the CSS family names are the ones `next/font/google` gave them: Fredoka, JetBrains Mono, Instrument Sans, Fraunces, Pixelify Sans.

**Faces:** each loaded weight gets its own face on the family's one file, the way `next/font/google` declared them. The fallback faces are metric-adjusted Arial, and Times New Roman for Fraunces, as before.
