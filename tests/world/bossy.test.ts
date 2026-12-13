// @vitest-environment node
import { beforeEach, describe, expect, it } from "vitest";
import {
  BOSSY_LINE_HISTORY,
  BOSSY_LINE_INTERVAL_MS,
  BOSSY_PRIORITIES,
  clearBossyLines,
  emitBossyLine,
  selectBossyLines,
  selectLatestBossyLine,
  useBossyStore,
  type BossyLinePriority,
} from "@/lib/stores/bossy";

const line = (id: string, priority: BossyLinePriority, at: number) => ({
  id,
  text: `placeholder ${id}`,
  priority,
  at,
});

const ids = (): string[] => selectBossyLines(useBossyStore.getState()).map((shown) => shown.id);

beforeEach(() => {
  clearBossyLines();
});

describe("bossy store: at most one line per 8 s", () => {
  it("orders priorities cinematic > result/error > frame action > pet > idle", () => {
    expect(BOSSY_PRIORITIES).toEqual(["cinematic", "result", "frame-action", "pet", "idle"]);
    expect(BOSSY_LINE_INTERVAL_MS).toBe(8_000);
  });

  it("shows a line when no line was shown in the last 8 s", () => {
    expect(emitBossyLine(line("line-a", "frame-action", 1_000))).toBe("shown");
    expect(selectLatestBossyLine(useBossyStore.getState())).toEqual({
      id: "line-a",
      text: "placeholder line-a",
      priority: "frame-action",
      at: 1_000,
    });
  });

  it("drops a line of equal or lower priority within 8 s of the shown line", () => {
    emitBossyLine(line("line-a", "frame-action", 0));
    expect(emitBossyLine(line("line-b", "frame-action", 7_999))).toBe("dropped");
    expect(emitBossyLine(line("line-c", "pet", 5_000))).toBe("dropped");
    expect(emitBossyLine(line("line-d", "idle", 100))).toBe("dropped");
    expect(emitBossyLine(line("line-e", "frame-action", 8_000))).toBe("shown");
    expect(ids()).toEqual(["line-a", "line-e"]);
  });

  it("lets a strictly higher priority line through at once, and restarts the 8 s window", () => {
    expect(
      [
        line("line-idle", "idle", 0),
        line("line-pet", "pet", 10),
        line("line-action", "frame-action", 20),
        line("line-result", "result", 30),
        line("line-cinematic", "cinematic", 40),
        line("line-cinematic-2", "cinematic", 50),
      ].map(emitBossyLine),
    ).toEqual(["shown", "shown", "shown", "shown", "shown", "dropped"]);
    expect(emitBossyLine(line("line-late", "idle", 8_039))).toBe("dropped");
    expect(emitBossyLine(line("line-later", "idle", 8_040))).toBe("shown");
  });

  it("keeps the newest lines only, at most BOSSY_LINE_HISTORY", () => {
    for (let i = 0; i < BOSSY_LINE_HISTORY + 5; i += 1) {
      emitBossyLine(line(`line-${i}`, "pet", i * BOSSY_LINE_INTERVAL_MS));
    }
    expect(ids()).toHaveLength(BOSSY_LINE_HISTORY);
    expect(ids().at(-1)).toBe(`line-${BOSSY_LINE_HISTORY + 4}`);
  });

  it("exposes emit on the store state", () => {
    expect(useBossyStore.getState().emit(line("line-a", "pet", 0))).toBe("shown");
  });

  it("rejects a line with no id or text, a bad time, or a time before the last shown line", () => {
    expect(() => emitBossyLine(line("", "pet", 0))).toThrow(RangeError);
    expect(() => emitBossyLine({ ...line("line-a", "pet", 0), text: "" })).toThrow(RangeError);
    expect(() => emitBossyLine(line("line-a", "pet", Number.NaN))).toThrow(RangeError);
    expect(() => emitBossyLine(line("line-a", "loud" as BossyLinePriority, 0))).toThrow(RangeError);
    emitBossyLine(line("line-a", "pet", 5_000));
    expect(() => emitBossyLine(line("line-b", "cinematic", 4_999))).toThrow(RangeError);
  });
});
