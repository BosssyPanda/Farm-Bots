// @vitest-environment node
// PROOF that the daily XP and the streak really grow in the running game's own paths (owner's pick "Sun over the island", 23 Dec 2026):
// a lesson step through the step session, a passed challenge through the run controller, and a database step through completeStep (the
// reducer the SQL screen calls), each with the player's own clock where a day starts at 04:00 local time.
import { describe, expect, it } from "vitest";
import { createStepSession, type StepRef } from "@/lib/client/stepSession";
import { dayKey } from "@/lib/game/clock";
import { completeStep } from "@/lib/game/steps";
import { createEmptySave } from "@/lib/save/schema";
import { dailyReadout } from "@/lib/ui/dailyReadout";
import { envelope, reply, rig, submission, NOW } from "./fixtures/runReplies";

const TWEAK: StepRef = { id: "B2.3.1/tweak", kind: "tweak", wrapper: "strategy-body" };
const WRITE: StepRef = { id: "B2.3.4/write", kind: "write", wrapper: "none" };

function sessionRig() {
  const kit = rig();
  const session = createStepSession({ controller: kit.controller, saveStore: kit.saveStore, now: () => NOW, offsetMinutes: () => 0 });
  async function pass(step: StepRef): Promise<void> {
    const sub = submission({ mode: "drill", objectiveId: step.id, wrapper: step.wrapper }, "a");
    const pending = session.run(step, [{ name: "Strategy.java", content: "a" }]);
    kit.net.answer(reply(200, envelope(sub, { passed: true })));
    await pending;
  }
  return { ...kit, pass };
}

describe("daily XP and the streak grow after a lesson step", () => {
  it("adds the step's XP to today, and the day counts for the streak once 15 XP are in", async () => {
    const kit = sessionRig();
    await kit.pass(TWEAK);
    let save = kit.saveStore.getSnapshot().save;
    expect(save?.daily).toMatchObject({ xp: 6, goalMet: false, day: dayKey(NOW, 0) });
    expect(save?.streak.count).toBe(0);
    await kit.pass(WRITE);
    save = kit.saveStore.getSnapshot().save;
    expect(save?.daily.xp).toBe(18);
    expect(save?.streak).toMatchObject({ count: 1, lastDay: dayKey(NOW, 0) });
    const read = dailyReadout(save as NonNullable<typeof save>, NOW, 0);
    expect(read).toMatchObject({ xp: 18, fraction: 18 / 60, todayCounts: true, count: 1 });
    expect(read.lanterns).toEqual([false, false, false, false, false, false, true]);
  });
});

describe("daily XP and the streak grow after a passed challenge", () => {
  it("a gate challenge pays its XP into today and meets the goal", async () => {
    const kit = rig();
    const sub = submission();
    const result = kit.controller.submit(sub);
    kit.net.answer(reply(200, envelope(sub, { passed: true })));
    if (result.accepted) await result.ended;
    const save = kit.saveStore.getSnapshot().save;
    expect(save?.daily.xp).toBeGreaterThanOrEqual(20);
    expect(save?.streak.count).toBe(1);
  });
});

describe("daily XP and the streak grow after a database step", () => {
  it("completeStep (what the SQL screen calls) pays the step into today with the player's clock", () => {
    const save = createEmptySave("proof", NOW);
    const done = completeStep(save, { stepId: "A2.1.1/write", kind: "write", solvedOnTry: 1, answerShown: false }, NOW, 0);
    expect(done.ok).toBe(true);
    if (!done.ok) return;
    expect(done.value.save.daily).toMatchObject({ xp: 12, day: dayKey(NOW, 0) });
    const second = completeStep(done.value.save, { stepId: "A2.1.2/fill", kind: "fill", solvedOnTry: 1, answerShown: false }, NOW, 0);
    expect(second.ok && second.value.save.streak.count).toBe(1);
  });
});

describe("the player's own clock: a day starts at 04:00 local time", () => {
  const at = (iso: string): number => Date.parse(iso);
  it("03:59 still belongs to the day before, 04:00 starts the new one (any UTC offset)", () => {
    expect(dayKey(at("2026-12-23T03:59:00+08:00"), 480)).toBe("2026-12-22");
    expect(dayKey(at("2026-12-23T04:00:00+08:00"), 480)).toBe("2026-12-23");
    expect(dayKey(at("2026-12-23T03:59:00-05:00"), -300)).toBe("2026-12-22");
  });

  it("XP after 04:00 the next morning starts a new day: the sun is empty again and the streak holds", () => {
    const evening = at("2026-12-22T21:00:00Z");
    const save0 = createEmptySave("proof", evening);
    const first = completeStep(save0, { stepId: "A2.1.1/write", kind: "write", solvedOnTry: 1, answerShown: false }, evening, 0);
    if (!first.ok) throw new Error("step refused");
    const paid = completeStep(first.value.save, { stepId: "A2.1.2/fill", kind: "fill", solvedOnTry: 1, answerShown: false }, evening, 0);
    if (!paid.ok) throw new Error("step refused");
    const next = at("2026-12-23T09:00:00Z");
    const read = dailyReadout(paid.value.save, next, 0);
    expect(read).toMatchObject({ xp: 0, fraction: 0, goalMet: false, count: 1, todayCounts: false });
    expect(read.lanterns).toEqual([false, false, false, false, false, true, false]);
  });
});
