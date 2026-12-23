/*
 * The results paper's 1 bar for what is closest: the XP missing to the next level, or the lesson challenges
 * missing to open the next island, whichever is nearer to done. Words are the founder's ("On the paper", 23 Dec 2026).
 */
import { KIT_COPY } from "@/components/screens/kit/copy";

export interface LevelPart {
  readonly level: number;
  readonly into: number;
  /** XP the level needs to finish; 0 at the top level. */
  readonly needed: number;
}

export interface ChainPart {
  readonly have: number;
  readonly required: number;
  /** The island that opens. */
  readonly next: string;
}

export interface ClosestBar {
  readonly fraction: number;
  readonly text: string;
}

export function closestBar(level: LevelPart, chain: ChainPart | null): ClosestBar | null {
  const byLevel: ClosestBar | null = level.needed > 0 ? { fraction: level.into / level.needed, text: KIT_COPY.barLevel(level.needed - level.into, level.level + 1) } : null;
  const byChain: ClosestBar | null = chain !== null && chain.required > chain.have ? { fraction: chain.have / chain.required, text: KIT_COPY.barIsland(chain.required - chain.have, chain.next) } : null;
  if (byLevel === null) return byChain;
  if (byChain === null) return byLevel;
  return byChain.fraction > byLevel.fraction ? byChain : byLevel;
}
