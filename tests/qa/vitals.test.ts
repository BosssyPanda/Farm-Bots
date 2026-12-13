// @vitest-environment node
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  CPU_SLOWDOWN,
  LONG_TASK_THRESHOLD_MS,
  WEB_VITALS_VERSION,
  parseVitalsReadout,
  totalBlockingTime,
  vitalsFromReadout,
  vitalsInitScript,
} from "@/e2e/qa/lib/vitals";

/**
 * Load-metric method, founder ruling 2026-12-07: LCP, INP and CLS from
 * web-vitals 6.2.3, TBT as the summed long-task time beyond 50 ms per task,
 * headless Chrome at a 4x CPU slowdown.
 */

const task = (startTime: number, duration: number): { startTime: number; duration: number } => ({
  startTime,
  duration,
});

describe("totalBlockingTime", () => {
  it("is 0 without long tasks", () => {
    expect(totalBlockingTime([])).toBe(0);
    expect(totalBlockingTime([task(0, 30), task(100, LONG_TASK_THRESHOLD_MS)])).toBe(0);
  });

  it("sums the part of each task beyond 50 ms", () => {
    expect(LONG_TASK_THRESHOLD_MS).toBe(50);
    expect(totalBlockingTime([task(0, 120)])).toBe(70);
    expect(totalBlockingTime([task(0, 120), task(200, 60), task(300, 49)])).toBe(80);
  });

  it("does not depend on task order", () => {
    const tasks = [task(0, 120), task(500, 251), task(200, 60)];
    expect(totalBlockingTime([...tasks].reverse())).toBe(totalBlockingTime(tasks));
  });

  it("clips tasks to the window before applying the 50 ms threshold", () => {
    expect(totalBlockingTime([task(100, 150)], { from: 150 })).toBe(50);
    expect(totalBlockingTime([task(100, 60)], { from: 120 })).toBe(0);
    expect(totalBlockingTime([task(0, 90)], { from: 100 })).toBe(0);
    expect(totalBlockingTime([task(900, 300)], { to: 1000 })).toBe(50);
    expect(totalBlockingTime([task(1100, 300)], { to: 1000 })).toBe(0);
  });

  it.each([
    ["a negative duration", [task(0, -1)], {}],
    ["a non-finite start", [task(Number.NaN, 80)], {}],
    ["a window that ends before it starts", [task(0, 80)], { from: 10, to: 5 }],
  ])("rejects %s", (_case, tasks, window) => {
    expect(() => totalBlockingTime(tasks, window)).toThrow(RangeError);
  });
});

describe("vitals read-out", () => {
  const raw = {
    store: { lcp: 1740.5, inp: 744, cls: 0, fcp: 1100, longTasks: [[900, 200], [1200, 120], [3000, 40]], error: null },
    windowEnd: 6000,
  };

  it("pins the ruled method", () => {
    expect(WEB_VITALS_VERSION).toBe("6.2.3");
    expect(CPU_SLOWDOWN).toBe(4);
  });

  it("accepts the page's store and turns it into metrics with TBT from FCP", () => {
    const result = vitalsFromReadout(parseVitalsReadout(raw));
    expect(result).toMatchObject({ lcpMs: 1740.5, inpMs: 744, cls: 0, fcpMs: 1100, longTasks: 3, windowEndMs: 6000 });
    // [900, 1100] clipped to [1100, 1100] adds 0; [1200, 1320] adds 70.
    expect(result.tbtMs).toBe(70);
    expect(result.method).toContain("web-vitals 6.2.3");
  });

  it("keeps unreported metrics as null, and TBT as null without FCP", () => {
    const empty = { store: { lcp: null, inp: null, cls: null, fcp: null, longTasks: [], error: null }, windowEnd: 10 };
    expect(vitalsFromReadout(parseVitalsReadout(empty))).toMatchObject({
      lcpMs: null,
      inpMs: null,
      cls: null,
      fcpMs: null,
      tbtMs: null,
    });
  });

  it.each([
    ["no store", { windowEnd: 1 }],
    ["a metric that is not a number", { ...raw, store: { ...raw.store, lcp: "1740" } }],
    ["a long task that is not a pair", { ...raw, store: { ...raw.store, longTasks: [[1, 2, 3]] } }],
    ["a missing window end", { store: raw.store }],
  ])("rejects a read-out with %s", (_case, value) => {
    expect(() => parseVitalsReadout(value)).toThrow(/vitals read-out/);
  });

  it("surfaces an observer error from the page instead of hiding it", () => {
    const broken = { ...raw, store: { ...raw.store, error: "longtask observer unavailable" } };
    expect(() => vitalsFromReadout(parseVitalsReadout(broken))).toThrow(/longtask observer unavailable/);
  });
});

describe("vitals init script", () => {
  const iife = readFileSync(path.resolve(__dirname, "..", "..", "node_modules/web-vitals/dist/web-vitals.iife.js"), "utf8");

  it("wraps the installed web-vitals build into one script that parses", () => {
    const script = vitalsInitScript(iife);
    expect(script).toContain(iife.split("\n")[0]);
    expect(script).not.toContain("sourceMappingURL");
    expect(() => new Function(script)).not.toThrow();
  });

  it("reports all four metrics and the long tasks into the page store", () => {
    const script = vitalsInitScript(iife);
    for (const call of ["onLCP", "onINP", "onCLS", "onFCP"]) expect(script).toContain(`webVitals.${call}(`);
    expect(script).toContain('observe({ type: "longtask", buffered: true })');
  });
});
