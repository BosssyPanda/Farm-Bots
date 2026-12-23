// @vitest-environment node
// Picture tool only: writes a save with Home Farm done to the scratchpad (not a real test; not committed).
import { writeFileSync } from "node:fs";
import { it } from "vitest";
import { createEmptySave } from "@/lib/save/schema";
import { islandConceptCodes } from "@/lib/ui/concepts";

it("writes the picture save", () => {
  const save = createEmptySave("pictures-save", 1_700_000_000_000);
  const concepts = { ...save.progress.concepts };
  for (const code of islandConceptCodes("home-farm")) concepts[code] = { credits: 3, failStreak: 0, recapDue: false, mastered: true };
  writeFileSync("/private/tmp/claude-503/s/737834206700/scratchpad/out/handover/save-market.json", JSON.stringify({ ...save, progress: { ...save.progress, concepts } }));
});
