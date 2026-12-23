// 7. A practice left through the Map ends there: the run goes, the answers stay (they are in the save already).
import { render } from "@testing-library/react";
import { StrictMode, type ReactElement } from "react";
import { describe, expect, it } from "vitest";
import { usePracticeStore } from "@/lib/stores/practice";
import { handOver, useEndOnLeave } from "@/lib/ui/practice/useEndOnLeave";

function Probe(): ReactElement | null {
  useEndOnLeave();
  return null;
}
const card = { concept: "B2.3.2", kind: "predict-2" as const, step: "B2.3.2/predict-2", filler: false, tries: 0 };

describe("leaving a practice", () => {
  it("ends the run when the screen goes away", async () => {
    usePracticeStore.getState().start([card], "map");
    const view = render(<Probe />);
    expect(usePracticeStore.getState().run).not.toBeNull();
    view.unmount();
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(usePracticeStore.getState().run).toBeNull();
  });
  it("keeps the run through the development double mount", async () => {
    usePracticeStore.getState().start([card], "lesson");
    const view = render(<StrictMode><Probe /></StrictMode>);
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(usePracticeStore.getState().run).not.toBeNull();
    view.unmount();
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(usePracticeStore.getState().run).toBeNull();
  });
  it("does not end when it is handed over to the next island's page", async () => {
    usePracticeStore.getState().start([card], "map");
    const view = render(<Probe />);
    handOver();
    view.unmount();
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(usePracticeStore.getState().run).not.toBeNull();
    const next = render(<Probe />);
    next.unmount();
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(usePracticeStore.getState().run).toBeNull();
  });
});
