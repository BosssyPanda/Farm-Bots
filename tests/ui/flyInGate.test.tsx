// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { FlyInGate } from "@/components/screens/kitIsland/FlyInGate";
import { createEmptySave } from "@/lib/save/schema";
import type { Save } from "@/lib/save/types";
import { useFlyIn } from "@/lib/stores/flyIn";

let save: Save;
const push = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push, prefetch: () => undefined }) }));
vi.mock("@/lib/ui/saveHooks", () => ({ useSaveProgress: () => ({ save, registry: {} }) }));
vi.mock("@/lib/ui/run/runKitContext", () => ({ useRunKitGetter: () => () => ({ saveStore: { update: () => undefined } }) }));
vi.mock("@/components/world/fallback/webgl", () => ({ useWebGL: () => true }));

const passed = (base: Save, id: string): Save => ({ ...base, progress: { ...base.progress, objectives: { ...base.progress.objectives, [id]: { ...base.progress.objectives[id], status: "passed" } as never } } });
const page = (html: string): void => {
  document.getElementById("page")?.remove();
  const box = document.createElement("div");
  box.id = "page";
  box.innerHTML = html;
  document.body.append(box);
};
const later = async (): Promise<void> => {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(1000);
  });
};
const sign = (): string | null => screen.queryByRole("dialog")?.getAttribute("aria-label") ?? null;

beforeEach(async () => {
  push.mockClear();
  await import("@/components/screens/kitIsland/FlyInPresenter"); // the lazy part, read before the clock is a stand-in
  vi.useFakeTimers();
  save = passed(createEmptySave("save-1", 1), "first-sprout");
  useFlyIn.setState({ resultsBusy: false, sign: null, phase: "in" });
});
afterEach(() => {
  cleanup();
  document.getElementById("page")?.remove();
  vi.useRealTimers();
});

describe("when Bossy may fly in", () => {
  it("not while a run is on or acted out; as soon as that is over", async () => {
    useFlyIn.setState({ resultsBusy: true });
    render(<FlyInGate />);
    await later();
    expect(sign()).toBeNull();
    act(() => useFlyIn.getState().setResultsBusy(false));
    await later();
    expect(sign()).toBe("Your own farm is open");
  });

  it.each([
    ["the page's first picture", '<div id="island-boot"></div>'],
    ["the loading picture", '<div data-island-loading=""></div>'],
    ["a greeting or card", '<div data-kit-part="card" data-sheet="card"></div>'],
    ["an open results paper", '<section data-kit-part="results"></section>'],
  ])("%s goes first", async (_what, html) => {
    page(html);
    render(<FlyInGate />);
    await later();
    expect(sign()).toBeNull();
    page('<section data-kit-part="results" inert></section>');
    await later();
    expect(sign()).toBe("Your own farm is open");
  });

  it("a farm sign may come on a lesson step, a title alone waits for the challenge", async () => {
    page('<div data-lesson-step="B2.1.1/watch"></div>');
    render(<FlyInGate />);
    await later();
    expect(sign()).toBe("Your own farm is open");
    cleanup();
    useFlyIn.setState({ sign: null, phase: "in" });
    save = { ...createEmptySave("save-2", 1), xp: { ...createEmptySave("save-2", 1).xp, total: 1_000_000 } };
    render(<FlyInGate />);
    await later();
    expect(sign()).toBeNull();
    page("");
    await later();
    expect(sign()).toMatch(/^Level /);
  });
});

describe("the way from the sign to the farm (owner pick \"Big plank\", 2026-12-24)", () => {
  const go = () => screen.getByRole("button", { name: "Go to my farm" });

  it("Go to my farm has the focus, closes the sign and opens the farm", async () => {
    render(<FlyInGate />);
    await later();
    // Not before it stands there: a player who was typing would press it unseen.
    expect(go()).not.toHaveFocus();
    await later();
    expect(go()).toHaveFocus();
    fireEvent.click(go());
    expect(push).toHaveBeenCalledWith("/farm");
    expect(useFlyIn.getState().phase).toBe("out");
    expect(screen.queryByRole("button", { name: "Go to my farm" })).toBeNull();
  });

  it("Later and Escape close it and stay; Enter and Space belong to the plank with the focus", async () => {
    render(<FlyInGate />);
    await later();
    fireEvent.keyDown(window, { key: "Enter" });
    fireEvent.keyDown(window, { key: " " });
    expect(useFlyIn.getState().phase).toBe("in");
    fireEvent.click(screen.getByRole("button", { name: "Later" }));
    expect(useFlyIn.getState().phase).toBe("out");
    act(() => useFlyIn.setState({ phase: "in" }));
    fireEvent.keyDown(window, { key: "Escape" });
    expect(useFlyIn.getState().phase).toBe("out");
    expect(push).not.toHaveBeenCalled();
  });

  it("letters typed while Bossy is there reach none of the screen's keys", async () => {
    const screenKeys = vi.fn();
    window.addEventListener("keydown", screenKeys);
    render(<FlyInGate />);
    await later();
    for (const key of ["m", "C", ";"]) fireEvent.keyDown(document.body, { key });
    expect(screenKeys).not.toHaveBeenCalled();
    fireEvent.keyDown(document.body, { key: "Tab" });
    expect(screenKeys).toHaveBeenCalledTimes(1);
    window.removeEventListener("keydown", screenKeys);
  });

  it("a title alone leads nowhere: it closes on a click anywhere, as before", async () => {
    save = { ...createEmptySave("save-2", 1), xp: { ...createEmptySave("save-2", 1).xp, total: 1_000_000 } };
    render(<FlyInGate />);
    await later();
    expect(screen.queryByRole("button", { name: "Go to my farm" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    expect(useFlyIn.getState().phase).toBe("out");
  });
});
