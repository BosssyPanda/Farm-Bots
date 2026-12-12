# Play lane proof artefacts

Working evidence from the play lane's check runs. The M2 proof pack (`proof/M2/<date>-<sha>/`) is assembled from these folders at the milestone end. Raw screenshots stay local in `*/work/` (ignored by `proof/M2/.gitignore`); one compressed contact sheet per round is committed (coordinator rule, 2026-12-12).

## 2026-12-08 round: design system and dev pages

Captured on 2026-12-08 from a `next build` + `next start` on port 3002 (one headless Chrome, Playwright 1.65.2), on the tree committed as 0d467b1 to ea236a7, before the token fix that follows this commit.

| Check | Result | Evidence |
|---|---|---|
| Playwright | 9 of 9 passed: smoke on `/`, `/dev/playback`, `/dev/ui` and `/dev/world`; `/dev/ui` at 1024, 1440 and 1920 px and the 800 px notice; the Home Farm scene | `contact-2026-12-08.jpg` |
| axe, WCAG 2.2 AA tags, `/dev/ui` at 1024, 1440 and 1920 px | 0 critical, 0 serious, 0 moderate, 0 minor; 45 rules passed at each width | `ui/dev-ui-{1024,1440,1920}-axe.json` |
| axe, `/dev/ui` at 800 px (the narrow-window notice) | 0 critical, 0 serious; 2 moderate: `landmark-one-main` (1) and `region` (2), because the gallery hides its main landmark below 1024 px | `ui/dev-ui-800-notice-axe.json` |

Open item from this round: the narrow-window notice must sit inside a visible main landmark. AppShell (wave 2) keeps `<main>` visible below 1024 px and hides only the game inside it.
