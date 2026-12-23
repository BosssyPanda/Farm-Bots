import { describe, expect, it } from "vitest";
import { freshStuck, STUCK_QUIET_MS, stuckStep, type StuckEvent, type StuckState } from "@/lib/ui/stuck";

/** Runs events through the rule and says how many times Bossy helped. */
function play(start: StuckState, events: readonly StuckEvent[]): { readonly state: StuckState; readonly helps: number } {
  let state = start;
  let helps = 0;
  for (const event of events) {
    const out = stuckStep(state, event);
    state = out.state;
    if (out.help) helps += 1;
  }
  return { state, helps };
}

const tick = (now: number, wrongRuns: number, quiet = true): StuckEvent => ({ kind: "tick", now, wrongRuns, quiet });

describe("the stuck rule (fake clock)", () => {
  it("helps after 2 counted wrong runs since the last help, not after 1", () => {
    const one = play(freshStuck(0, 0), [tick(1000, 1)]);
    expect(one.helps).toBe(0);
    const two = play(freshStuck(0, 0), [tick(1000, 1), tick(2000, 2)]);
    expect(two.helps).toBe(1);
    // The next help needs 2 more wrong runs, not 1.
    expect(play(two.state, [tick(3000, 3)]).helps).toBe(0);
    expect(play(two.state, [tick(3000, 3), tick(4000, 4)]).helps).toBe(1);
  });

  it("helps after 120 quiet seconds, not after 119", () => {
    expect(play(freshStuck(0, 0), [tick(STUCK_QUIET_MS - 1000, 0)]).helps).toBe(0);
    expect(play(freshStuck(0, 0), [tick(STUCK_QUIET_MS, 0)]).helps).toBe(1);
  });

  it("any act starts the 120 seconds again", () => {
    const out = play(freshStuck(0, 0), [tick(100_000, 0), { kind: "act", now: 100_000 }, tick(200_000, 0)]);
    expect(out.helps).toBe(0);
    expect(play(out.state, [tick(220_000, 0)]).helps).toBe(1);
  });

  it("counts nothing while the page is not quiet (a run is on, a card is open, the tab is hidden): the quiet clock starts again when it is", () => {
    const busy = play(freshStuck(0, 0), [tick(60_000, 0, false), tick(300_000, 0, false)]);
    expect(busy.helps).toBe(0);
    // Quiet again at 300 s: the 120 s run from there.
    expect(play(busy.state, [tick(400_000, 0)]).helps).toBe(0);
    expect(play(busy.state, [tick(420_000, 0)]).helps).toBe(1);
    // Wrong runs wait too: 2 are due, but a run is on.
    expect(play(freshStuck(0, 0), [tick(1000, 2, false)]).helps).toBe(0);
    expect(play(freshStuck(0, 0), [tick(1000, 2, false), tick(2000, 2)]).helps).toBe(1);
  });

  it("a hint the player opened starts both counts again", () => {
    const out = play(freshStuck(0, 0), [tick(1000, 1), { kind: "help", now: 2000, wrongRuns: 1 }, tick(3000, 2)]);
    expect(out.helps).toBe(0);
    expect(play(out.state, [tick(4000, 3)]).helps).toBe(1);
  });

  it("a count that went down (a pass) is the new base", () => {
    const out = play(freshStuck(0, 5), [tick(1000, 0), tick(2000, 1)]);
    expect(out.helps).toBe(0);
    expect(play(out.state, [tick(3000, 2)]).helps).toBe(1);
  });
});
