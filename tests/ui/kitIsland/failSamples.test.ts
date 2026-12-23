// @vitest-environment node
import { describe, expect, it } from "vitest";
import { FAIL_SAMPLES, FAIL_STATES, failStatus } from "@/app/dev/kit/fails";
import { FIXTURE_NOTE_SAMPLES } from "@/lib/ui/kit/fixtureRunNote";

describe("the four not-passed sample states read the FIXTURE run-note lines, so /dev/kit and the island page agree", () => {
  it("takes each reason line from the fixture's sample note", () => {
    expect(FAIL_STATES.map((state) => FAIL_SAMPLES[state].reason)).toEqual([
      FIXTURE_NOTE_SAMPLES["checks-failed"].line,
      FIXTURE_NOTE_SAMPLES["compile-error"].line,
      FIXTURE_NOTE_SAMPLES["time-limit"].line,
      FIXTURE_NOTE_SAMPLES["too-many-runs"].line,
    ]);
    expect(failStatus("fail-timeout")).toEqual({ text: "The code took too long. A loop may never end, or run far too often", kind: "fail", reason: "The code took too long. A loop may never end, or run far too often" });
  });

  it("marks the compile sample on the note's line, the one missing its semicolon", () => {
    expect(FAIL_SAMPLES["fail-compile"].markedLines).toEqual([FIXTURE_NOTE_SAMPLES["compile-error"].codeLine]);
    expect(FAIL_SAMPLES["fail-compile"].code.split("\n")[3]).toMatch(/\)$/);
    expect(FAIL_SAMPLES["fail-checks"].markedLines).toEqual([]);
  });
});
