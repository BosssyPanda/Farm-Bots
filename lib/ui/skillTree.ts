/**
 * The skill map's facts (the growing tree): 9 islands as branches, each with its topics in lesson order, and the state of every
 * topic read from the save: "mastered" (golden apple), "passed" (blossom), "next" (the first topic of an open island not passed yet:
 * a glowing bud) and "todo" (small bud). Pure functions over the save and the concept registry, plus the one thing the screen
 * remembers between visits: which topics it has already shown as bloomed (localStorage, like the sun), so a new blossom
 * opens once. Titles are the title of each topic's first "New code" card (lib/ui/cards/<island>.json, copied to skillTitles.json
 * so this page does not load the cards).
 */
import type { IbCode, IslandId } from "@/fixtures/engine/first-pass/types";
import { catalogRegistry } from "@/lib/game/catalogRegistry";
import { gateCount, gateRequired, gatesPassed, isIslandOpen } from "@/lib/game/islands";
import type { ConceptRegistry, Save } from "@/lib/ui/runTypes";
import { ISLAND_IDS } from "@/components/world/islands/registry";
import { conceptStatus } from "./saveProgress";
import titlesJson from "./skillTitles.json";

export const TOPIC_STATES = ["mastered", "passed", "next", "todo"] as const;
export type TopicState = (typeof TOPIC_STATES)[number];

export interface SkillTopic {
  readonly code: IbCode;
  readonly title: string;
  readonly state: TopicState;
}

export interface SkillBranch {
  readonly id: IslandId;
  /** 0 to 8, the game order and the number on the plank. */
  readonly index: number;
  readonly name: string;
  readonly open: boolean;
  readonly topics: readonly SkillTopic[];
  readonly passed: number;
  readonly gold: number;
  /** The island chain's words for a closed island ("Opens after 9 of 12 lesson challenges on Home Farm. You have 4."); null when open. */
  readonly closedText: string | null;
}

export interface SkillState {
  readonly branches: readonly SkillBranch[];
  readonly passed: number;
  readonly gold: number;
  readonly total: number;
}

export interface SkillIslandFacts {
  readonly id: IslandId;
  readonly name: string;
}

const TITLES = titlesJson as unknown as Readonly<Record<string, ReadonlyArray<readonly [string, string]>>>;

/** The title of a topic: its first New code card's, else the concept's working title is not needed (every topic has a card). */
export function topicTitle(island: IslandId, code: IbCode): string {
  const hit = TITLES[island]?.find(([c]) => c === code);
  if (hit === undefined) throw new RangeError(`no card title for topic ${code} on ${island}`);
  return hit[1];
}

/** The branch's topics in the order the game teaches them (the order of their challenges on the island, not the syllabus numbers), with no state yet. */
export function branchCodes(island: IslandId): readonly IbCode[] {
  return (catalogRegistry.gateConceptsOf.get(island) ?? []) as readonly IbCode[];
}

export function closedWords(prevName: string, required: number, count: number, passed: number): string {
  return `Opens after ${required} of ${count} lesson challenges on ${prevName}. You have ${passed}.`;
}

/**
 * The tree for a save. `save` null (not read yet) gives every topic "todo" on the open-by-default first branch only; the screen
 * claims no progress until the save is read.
 */
export function skillState(save: Save | null, registry: ConceptRegistry | null, islands: readonly SkillIslandFacts[]): SkillState {
  const order = ISLAND_IDS;
  const facts = new Map(islands.map((island) => [island.id, island]));
  const branches: SkillBranch[] = order.map((id, index) => {
    const name = facts.get(id)?.name ?? id;
    const open = save === null ? index === 0 : isIslandOpen(save, id);
    const topics = branchCodes(id).map((code): SkillTopic => {
      const title = topicTitle(id, code);
      if (save === null || registry === null || !open) return { code, title, state: "todo" };
      const status = conceptStatus(save, registry, code);
      if (status === "mastered") return { code, title, state: "mastered" };
      if (status === "done") return { code, title, state: "passed" };
      return { code, title, state: "todo" };
    });
    const prev = index > 0 ? order[index - 1] : null;
    const prevName = prev === null ? "" : (facts.get(prev)?.name ?? prev);
    const closedText =
      open || prev === null || save === null || registry === null
        ? null
        : closedWords(prevName, gateRequired(registry, prev), gateCount(registry, prev), gatesPassed(save, registry, prev));
    return {
      id,
      index,
      name,
      open,
      topics,
      passed: topics.filter((topic) => topic.state === "passed" || topic.state === "mastered").length,
      gold: topics.filter((topic) => topic.state === "mastered").length,
      closedText,
    };
  });
  // The one glowing bud of the tree: the first topic, in lesson order, on the first open island that is not passed yet.
  const nextBranch = branches.find((branch) => branch.open && branch.topics.some((topic) => topic.state === "todo"));
  const marked: SkillBranch[] =
    nextBranch === undefined || save === null
      ? branches
      : branches.map((branch) => {
          if (branch !== nextBranch) return branch;
          const first = branch.topics.findIndex((topic) => topic.state === "todo");
          return { ...branch, topics: branch.topics.map((topic, k) => (k === first ? { ...topic, state: "next" as const } : topic)) };
        });
  return {
    branches: marked,
    passed: branches.reduce((sum, branch) => sum + branch.passed, 0),
    gold: branches.reduce((sum, branch) => sum + branch.gold, 0),
    total: branches.reduce((sum, branch) => sum + branch.topics.length, 0),
  };
}

/** What a topic is called in words, for the paper and for screen readers. */
export const STATE_WORDS: Readonly<Record<TopicState, string>> = { mastered: "Mastered", passed: "Passed", next: "Next", todo: "Not yet" };

// ---------------------------------------------------------------- what the screen has shown already
export const SEEN_KEY = "fb.skills.seen.v1";

/** code -> "p" (shown as a blossom) or "m" (shown as a golden apple). */
export type SeenMap = Readonly<Record<string, "p" | "m">>;

export interface Bloom {
  readonly code: IbCode;
  /** The topic's branch index and its place on the branch. */
  readonly branch: number;
  readonly k: number;
  /** The stage it opens from and to: bud to blossom, blossom to apple (a topic that is gold at once does both, in 2 events). */
  readonly from: "bud" | "blossom";
  readonly to: "blossom" | "apple";
}

/** The blossoms and apples that are new since `seen`, in branch and lesson order. A topic seen before is never listed again. */
export function newBlooms(seen: SeenMap, state: SkillState): readonly Bloom[] {
  const out: Bloom[] = [];
  for (const branch of state.branches) {
    branch.topics.forEach((topic, k) => {
      const before = seen[topic.code];
      if (topic.state === "passed" && before === undefined) out.push({ code: topic.code, branch: branch.index, k, from: "bud", to: "blossom" });
      if (topic.state === "mastered") {
        if (before === undefined) out.push({ code: topic.code, branch: branch.index, k, from: "bud", to: "blossom" });
        if (before !== "m") out.push({ code: topic.code, branch: branch.index, k, from: "blossom", to: "apple" });
      }
    });
  }
  return out;
}

/** Everything in `state` counts as shown. */
export function seenFrom(state: SkillState): SeenMap {
  const seen: Record<string, "p" | "m"> = {};
  for (const branch of state.branches) {
    for (const topic of branch.topics) {
      if (topic.state === "mastered") seen[topic.code] = "m";
      else if (topic.state === "passed") seen[topic.code] = "p";
    }
  }
  return seen;
}

export function readSeen(storage: Pick<Storage, "getItem"> | null): SeenMap | null {
  try {
    const text = storage?.getItem(SEEN_KEY) ?? null;
    if (text === null) return null;
    const value: unknown = JSON.parse(text);
    if (typeof value !== "object" || value === null || Array.isArray(value)) return null;
    const seen: Record<string, "p" | "m"> = {};
    for (const [code, mark] of Object.entries(value)) if (mark === "p" || mark === "m") seen[code] = mark;
    return seen;
  } catch {
    return null;
  }
}

export function writeSeen(storage: Pick<Storage, "setItem">, seen: SeenMap): void {
  try {
    storage.setItem(SEEN_KEY, JSON.stringify(seen));
  } catch {
    // storage refused: the blossoms may open again next visit, nothing breaks
  }
}
