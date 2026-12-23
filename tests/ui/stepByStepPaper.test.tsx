import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import StepPaper, { scrollTargetFor } from "@/components/screens/kit/stepper/StepPaper";
import { useStepByStep, useStepKeys } from "@/components/screens/kit/stepper/useStepByStep";
import { attachPlayback, detachPlayback } from "@/lib/stores/playback";
import { beginStepByStep, closeStepByStep, PLAY_STEP_MS, useStepStore } from "@/lib/stores/stepByStep";
import type { RunSubmissionV2 } from "@/lib/runner/contract";
import { SUM_THE_ROW_CODE, SUM_THE_ROW_TRACE } from "@/tests/fixtures/stepByStepSumTheRow";

vi.mock("next/font/local", () => ({ default: () => ({ className: "nf", variable: "v", style: { fontFamily: "x" } }) }));

const LAST: RunSubmissionV2 = { v: 2, mode: "run", objectiveId: "sum-the-row", wrapper: "strategy-body", files: [{ name: "Strategy.java", content: SUM_THE_ROW_CODE }], save: null };
const okTransport = async (): Promise<Response> => new Response(JSON.stringify({ status: "ok", trace: SUM_THE_ROW_TRACE }), { status: 200 });

function Keys(): null {
  useStepKeys(true);
  return null;
}

async function openPaper(): Promise<void> {
  const moves: number[] = [];
  const target = { frameCount: 17, index: -1, seek(i: number) { target.index = i; moves.push(i); } };
  attachPlayback(target);
  await beginStepByStep(LAST, okTransport);
  render(<><Keys /><StepPaper /></>);
}

const index = (): number => useStepStore.getState().index;

beforeEach(() => {
  Element.prototype.scrollTo = vi.fn() as unknown as typeof Element.prototype.scrollTo;
});
afterEach(() => {
  closeStepByStep();
  detachPlayback();
  vi.useRealTimers();
});

function Closes(): string {
  return `closed ${useStepByStep(LAST, false).closes}`;
}

describe("closing the paper", () => {
  it("is counted, so the clipboard brings the run's result line back into view", async () => {
    attachPlayback({ frameCount: 17, index: -1, seek: () => undefined });
    render(<Closes />);
    expect(screen.getByText("closed 0")).toBeTruthy();
    await act(async () => {
      await beginStepByStep(LAST, okTransport);
    });
    expect(screen.getByText("closed 0")).toBeTruthy();
    act(() => closeStepByStep());
    expect(screen.getByText("closed 1")).toBeTruthy();
  });
});

describe("the wooden strip and the keys", () => {
  it("every control has a name; the slider says which step", async () => {
    await openPaper();
    for (const name of ["Back", "Forward", "Play", "Close step by step"]) expect(screen.getByRole("button", { name })).toBeTruthy();
    const slider = screen.getByRole("slider", { name: "Step" });
    expect(slider.getAttribute("aria-valuetext")).toBe("Step 1 of 38");
    expect(screen.getByText("Step 1 of 38")).toBeTruthy();
  });
  it("Forward, Back and the slider move the step, and the sentence is a polite live region", async () => {
    await openPaper();
    fireEvent.click(screen.getByRole("button", { name: "Forward" }));
    fireEvent.click(screen.getByRole("button", { name: "Forward" }));
    expect(index()).toBe(2);
    fireEvent.click(screen.getByRole("button", { name: "Back" }));
    expect(index()).toBe(1);
    fireEvent.change(screen.getByRole("slider", { name: "Step" }), { target: { value: "5" } });
    expect(index()).toBe(4);
    const live = document.querySelector("[data-step-sentence]");
    expect(live?.getAttribute("aria-live")).toBe("polite");
    expect(live?.textContent).toBe("Line 4: total was 0. Bossy read 5, so total is 5.");
  });
  it("left and right arrow step, Space plays and pauses, Escape closes", async () => {
    await openPaper();
    fireEvent.keyDown(document.body, { key: "ArrowRight" });
    fireEvent.keyDown(document.body, { key: "ArrowRight" });
    fireEvent.keyDown(document.body, { key: "ArrowLeft" });
    expect(index()).toBe(1);
    fireEvent.keyDown(document.body, { key: " ", code: "Space" });
    expect(useStepStore.getState().playing).toBe(true);
    fireEvent.keyDown(document.body, { key: " ", code: "Space" });
    expect(useStepStore.getState().playing).toBe(false);
    fireEvent.keyDown(document.body, { key: "Escape" });
    expect(useStepStore.getState().phase).toBe("closed");
  });
  it("Play goes one step every 0.9 s and the button says Pause", async () => {
    await openPaper();
    vi.useFakeTimers();
    fireEvent.click(screen.getByRole("button", { name: "Play" }));
    expect(screen.getByRole("button", { name: "Pause" })).toBeTruthy();
    await act(async () => { await vi.advanceTimersByTimeAsync(PLAY_STEP_MS * 3 + 50); });
    expect(index()).toBe(3);
  });
  it("close puts everything back", async () => {
    await openPaper();
    fireEvent.click(screen.getByRole("button", { name: "Close step by step" }));
    expect(useStepStore.getState().phase).toBe("closed");
  });
});

describe("the lit line stays in the middle third", () => {
  it("scrolls only when the line leaves the middle third of the window", () => {
    expect(scrollTargetFor(150, 30, 0, 300)).toBeNull();
    expect(scrollTargetFor(10, 30, 0, 300)).toBe(10 + 15 - 150);
    expect(scrollTargetFor(280, 30, 0, 300)).toBe(280 + 15 - 150);
  });
});
