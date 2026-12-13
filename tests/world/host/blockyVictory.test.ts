import { describe, expect, it } from "vitest";
import { Emitter, Timeline } from "@/components/world/blocky/shared/util.mjs";
import { createVictory, VICTORY } from "@/components/world/host/blockyVictory";

interface Loop {
  readonly seconds: number;
  readonly radius: number;
  readonly onDone: (() => void) | undefined;
}

function setup() {
  const bus = new Emitter();
  const timeline = new Timeline();
  const wins: unknown[] = [];
  bus.on("run:win", (payload) => wins.push(payload));
  const cheers: boolean[] = [];
  const loops: Loop[] = [];
  let pullBacks = 0;
  const bossy = {
    cheer: (on: boolean) => {
      cheers.push(on);
    },
    victoryLoop: (seconds?: number, radius?: number, onDone?: () => void) => {
      loops.push({ seconds: seconds ?? Number.NaN, radius: radius ?? Number.NaN, onDone });
    },
  };
  const rig = {
    pullBackWin: () => {
      pullBacks += 1;
    },
  };
  const victory = createVictory({ bus, timeline, bossy, rig });
  return { victory, timeline, wins, cheers, loops, pullBacks: () => pullBacks };
}

describe("the win moment after a passed run (look-samples commit 6362a5d, shared/demo.mjs)", () => {
  it("sends run:win at once, then loops Bossy 0.6 s later and cheers when the loop lands", () => {
    const s = setup();
    s.victory.win(false);
    expect(s.wins).toHaveLength(1);
    expect(s.pullBacks()).toBe(0);
    s.timeline.update(VICTORY.delaySeconds - 0.05);
    expect(s.loops).toHaveLength(0);
    s.timeline.update(0.1);
    expect(s.loops).toEqual([expect.objectContaining({ seconds: 1.6, radius: 2.6 })]);
    s.loops[0]?.onDone?.();
    expect(s.cheers.at(-1)).toBe(true);
  });

  it("under reduced motion cuts to the win pose and cheers in place: no fireworks, no loop", () => {
    const s = setup();
    s.victory.win(true);
    expect(s.wins).toHaveLength(0);
    expect(s.pullBacks()).toBe(1);
    expect(s.cheers.at(-1)).toBe(true);
    s.timeline.update(5);
    expect(s.loops).toHaveLength(0);
  });

  it("a new run cancels a loop still waiting and lowers the arms", () => {
    const s = setup();
    s.victory.win(false);
    s.victory.reset();
    s.timeline.update(5);
    expect(s.loops).toHaveLength(0);
    expect(s.cheers.at(-1)).toBe(false);
  });

  it("a loop under way when a new run starts lands without a cheer", () => {
    const s = setup();
    s.victory.win(false);
    s.timeline.update(1);
    s.victory.reset();
    s.loops[0]?.onDone?.();
    expect(s.cheers.at(-1)).toBe(false);
  });
});
