// @vitest-environment node
// What the results paper adds after a pass (founder pick "On the paper"): the best, the row of right answers, the
// 1 bar for what is closest, and mastery. The row is counted by the run controller and never pays XP.
import { describe, expect, it } from "vitest";
import { closestBar } from "@/lib/ui/kit/closestBar";
import { passExtras } from "@/lib/ui/kit/results";
import { envelope, rig, submission } from "./fixtures/runReplies";

const reward = { xp: 60, levelUp: null, firstPass: true, ticks: 34, oldBestTicks: 41, mastered: [], rightRow: 5 };

describe("passExtras", () => {
  it("calls a run that beat the old best a new best and keeps the old one", () => {
    expect(passExtras(reward)).toEqual({ best: { steps: 34, newBest: true, oldBest: 41 }, rightRow: 5, mastered: [] });
  });
  it("keeps the old best when this run was slower, and shows no new best on a first pass", () => {
    expect(passExtras({ ...reward, ticks: 50 }).best).toEqual({ steps: 41, newBest: false, oldBest: 41 });
    expect(passExtras({ ...reward, oldBestTicks: null }).best).toEqual({ steps: 34, newBest: false, oldBest: null });
  });
  it("has nothing without a reward or without steps", () => {
    expect(passExtras(null)).toEqual({ best: null, rightRow: 0, mastered: [] });
    expect(passExtras({ ...reward, ticks: null }).best).toBeNull();
  });
});

describe("closestBar", () => {
  const level = { level: 3, into: 20, needed: 60 };
  it("says the XP to the next level when that is closest", () => {
    expect(closestBar(level, { have: 2, required: 9, next: "Market Town" })).toEqual({ fraction: 20 / 60, text: "40 XP to level 4" });
  });
  it("says how many more open the next island when that is closest", () => {
    expect(closestBar(level, { have: 7, required: 9, next: "Market Town" })).toEqual({ fraction: 7 / 9, text: "2 more to open Market Town" });
  });
  it("uses the level alone without a chain, and nothing at the top level", () => {
    expect(closestBar(level, null)?.text).toBe("40 XP to level 4");
    expect(closestBar({ level: 50, into: 0, needed: 0 }, null)).toBeNull();
  });
});

describe("the row of right answers", () => {
  it("counts passes in a row and starts again after a run that was not right", async () => {
    const { controller, net } = rig();
    const rows: number[] = [];
    const go = async (passed: boolean, code: string) => {
      const sub = submission({}, code);
      const result = controller.submit(sub);
      net.answer({ status: 200, body: JSON.stringify(envelope(sub, { passed, seed: code.length * 7, codeHash: (code.length * 4099).toString(16).padStart(16, "0") })) });
      if (result.accepted) await result.ended;
      const state = controller.getState();
      rows.push(state.phase === "done" && state.reward !== null ? state.reward.rightRow : -1);
    };
    await go(true, "a;\n");
    await go(true, "bb;\n");
    await go(false, "ccc;\n");
    await go(true, "dddd;\n");
    expect(rows).toEqual([1, 2, -1, 1]);
  });
});
