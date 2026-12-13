# Stand-in: the objective sign's text (no on-screen label)

The kit's work ticket shows an objective's short text. Its lasting source is a short, optional `goal` field
in content, at most 48 characters, which backend adds with Home Farm's goal lines. Until that field exists,
`lib/ui/kit/objectiveText.ts` (`objectiveSignText`) shows the briefing's first sentence instead, cut at the
last word that fits so that the text plus "…" is at most 48 characters, never mid-word.

- The text is the real briefing's, so the screen carries no FIXTURE label; only its shape is a stand-in.
- 48 characters: on the production build at 1280 x 800, where the ticket sits in the top row, 49-55
  characters of ordinary English fit before the CSS ellipsis, which cuts mid-word. That is the tightest
  width from 1024 to 1920 px (the hanging ticket at 1024 holds 59-62).
- Source: coordinator ruling 2026-12-13 (brief-ui-w5-kitprep.md, Update 2 B).
- Removed with backend's optional content `goal` field, once the founder has seen Home Farm's goal lines.
- Production code never imports this file; it exists so the mock register tracks the stand-in.
