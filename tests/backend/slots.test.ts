// @vitest-environment node
// Run slots (lib/runner/slots.ts, M1 step 8): 8 per server instance, no queue, release is idempotent.
import { describe, expect, it } from "vitest";
import { MAX_RUN_SLOTS, RunSlots, runSlots } from "@/lib/runner/slots";

describe("RunSlots", () => {
  it("the instance has 8 slots", () => {
    expect(MAX_RUN_SLOTS).toBe(8);
    expect(runSlots.capacity).toBe(8);
  });

  it("hands out exactly its capacity, then null at once: no queue", () => {
    const slots = new RunSlots(8);
    const releases = Array.from({ length: 8 }, () => slots.tryAcquire());
    expect(releases.every((release) => release !== null)).toBe(true);
    expect(slots.active).toBe(8);
    expect(slots.tryAcquire()).toBeNull();
    expect(slots.active).toBe(8);
  });

  it("a released slot is reusable, and releasing twice frees only one", () => {
    const slots = new RunSlots(2);
    const first = slots.tryAcquire();
    const second = slots.tryAcquire();
    expect(slots.tryAcquire()).toBeNull();
    first?.();
    first?.();
    expect(slots.active).toBe(1);
    const third = slots.tryAcquire();
    expect(third).not.toBeNull();
    expect(slots.tryAcquire()).toBeNull();
    second?.();
    third?.();
    expect(slots.active).toBe(0);
  });

  it("refuses a capacity that is not a whole number from 1", () => {
    for (const capacity of [0, -1, 1.5, Number.NaN]) {
      expect(() => new RunSlots(capacity)).toThrow(RangeError);
    }
  });
});
