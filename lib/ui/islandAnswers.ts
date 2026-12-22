/**
 * The answers behind a challenge's "Show me" button, for the island page (server components only, like lib/ui/islandCards.ts): for
 * each Java challenge of the island, the worked solution's text of every file the player may change, read from
 * content/islands/<island>/objectives/<id>/solution/<file>. The page hands them to the kit (answersContext.tsx). A missing
 * solution file throws, so a challenge never opens with a Show me button that has nothing to write. next.config.ts traces the
 * files into the island page's function.
 */
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import type { IslandId, PlayerFile } from "@/fixtures/engine/first-pass/types";
import { kitChallenges } from "@/lib/ui/kitChallenges";

/** A challenge's answer: the files the player may change, with the solution's text in each. */
export type ChallengeAnswer = readonly PlayerFile[];

export async function islandAnswers(islandId: IslandId): Promise<Readonly<Record<string, ChallengeAnswer>>> {
  const answers: Record<string, ChallengeAnswer> = {};
  for (const challenge of kitChallenges(islandId)) {
    const files: PlayerFile[] = [];
    for (const file of challenge.starter) {
      if (file.readOnly === true) continue;
      const path = join(process.cwd(), "content", "islands", islandId, "objectives", challenge.id, "solution", file.name);
      let content: string;
      try {
        content = await readFile(path, "utf8");
      } catch (error) {
        throw new Error(`challenge "${challenge.id}" has no solution file "${file.name}" for its Show me button (${path})`, { cause: error });
      }
      files.push({ name: file.name, content, readOnly: false });
    }
    if (files.length === 0) throw new RangeError(`challenge "${challenge.id}" has no file the player may change`);
    answers[challenge.id] = files;
  }
  return answers;
}
