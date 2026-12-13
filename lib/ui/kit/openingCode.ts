/**
 * The code a challenge opens on when this session has no edits for it (founder line 120, "level, coins and XP
 * show and save"; the code restore): its last submitted code from the save (backend's savedSubmission,
 * lib/client/saveReadouts.ts), else its starter. Only submitted code is kept (the last Run); edits never run are
 * not. Saved code made for another wrapper, or missing a file the player can edit, opens the starter instead.
 * Read-only files always come from the challenge.
 */
import type { PlayerFile } from "@/fixtures/engine/first-pass/types";
import { savedSubmission } from "@/lib/client/saveReadouts";
import type { SaveSnapshot } from "@/lib/ui/runTypes";
import { saveGate } from "@/lib/ui/saveStatus";
import type { KitChallenge } from "./challenge";

/** The files to open the challenge on; null while the save is being read (open nothing yet). */
export function openingFiles(challenge: Pick<KitChallenge, "id" | "wrapper" | "starter">, snapshot: SaveSnapshot | null): readonly PlayerFile[] | null {
  const gate = saveGate(snapshot);
  if (gate.kind === "reading") return null;
  if (gate.kind === "blocked") return challenge.starter;
  const saved = savedSubmission(gate.save, challenge.id);
  if (saved === null || saved.wrapper !== challenge.wrapper) return challenge.starter;
  const submitted = new Map(saved.files.map((file) => [file.name, file.content]));
  const editable = challenge.starter.filter((file) => file.readOnly !== true);
  if (editable.some((file) => !submitted.has(file.name))) return challenge.starter;
  return challenge.starter.map((file) => (file.readOnly === true ? file : { ...file, content: submitted.get(file.name) ?? file.content }));
}
