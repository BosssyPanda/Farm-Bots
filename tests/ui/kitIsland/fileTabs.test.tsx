import { act, fireEvent, screen, within } from "@testing-library/react";
import { renderWithKit as render } from "../lib/fixtureKitProvider";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import DevIslandPage from "@/app/dev/island/[id]/page";
import { KIT_COPY } from "@/components/screens/kit/copy";
import { detachPlayback } from "@/lib/stores/playback";
import { selectEditorFiles, useSessionStore } from "@/lib/stores/session";
import { setMotionOverride } from "@/lib/stores/settings";
import { buildSubmission } from "@/lib/ui/loop";
import { errorTab, firstEditable, shownTab, skinFromSearch, tabsOf } from "@/lib/ui/kit/fileTabs";
import { kitChallenges } from "@/lib/ui/kitChallenges";
import { resetShellState, stubShellGlobals } from "../lib/shellEnv";

vi.mock("next/font/local", () => {
  return {
    default: (options: { readonly variable?: string }) => ({ className: "nf", variable: `nf-var${options.variable ?? ""}`, style: { fontFamily: "font" } }),
  };
});
vi.mock("@/lib/audio/bus", () => ({ getAudioBus: () => ({ playSfx: () => undefined, unlock: async () => "running" }) }));
vi.mock("@/components/screens/worldStage", () => import("../lib/worldStageMock"));
vi.mock("@/components/world/islands/registry", () => import("../lib/registryMock"));
vi.mock("@/lib/ui/run/kit", async (importOriginal) => (await import("../lib/kitMock")).kitModule(importOriginal));
vi.mock("@monaco-editor/react", () => ({ loader: { config: vi.fn(), init: vi.fn(() => new Promise(() => undefined)) } }));

/** The dev page over Market Town's world holding Clockwork Workshop's challenge. */
const pageFor = (challenge: string, tabs?: string) => ({ params: Promise.resolve({ id: "market-town" }), searchParams: Promise.resolve({ challenges: "clockwork-workshop", challenge, ...(tabs === undefined ? {} : { tabs }) }) });
const TOOL_RACK = kitChallenges("clockwork-workshop").find((challenge) => challenge.id === "tool-rack");
const tab = (name: string | RegExp) => screen.getByRole("tab", { name });

beforeEach(() => {
  stubShellGlobals();
  setMotionOverride("reduce");
});
afterEach(() => {
  vi.restoreAllMocks();
  detachPlayback();
  resetShellState();
});

describe("file tab rules (lib/ui/kit/fileTabs.ts)", () => {
  const files = [
    { name: "Tool.java", content: "", readOnly: true },
    { name: "Drill.java", content: "", readOnly: false },
    { name: "Saw.java", content: "", readOnly: false },
  ];
  it("opens the first file the player can change, and throws for a task with none", () => {
    expect(firstEditable(files, "tool-rack").name).toBe("Drill.java");
    expect(() => firstEditable([files[0]!], "x")).toThrow(/no file the player can edit/);
  });
  it("shows the chosen tab while it is one of the files", () => {
    expect(shownTab(files, "Saw.java", "Drill.java")).toBe("Saw.java");
    expect(shownTab(files, "Gone.java", "Drill.java")).toBe("Drill.java");
    expect(shownTab(files, null, "Drill.java")).toBe("Drill.java");
  });
  it("opens the file an error points at: the marked line's file first, else a diagnostic's, else none", () => {
    expect(errorTab(files, "Saw.java", [])).toBe("Saw.java");
    expect(errorTab(files, null, [null, "Tool.java"])).toBe("Tool.java");
    expect(errorTab(files, "Other.java", [null])).toBeNull();
  });
  it("marks read-only files in the tab list", () => {
    expect(tabsOf(files).map((entry) => entry.readOnly)).toEqual([true, false, false]);
  });
  it("reads ?tabs= only on a development server: 2 is the wooden tabs, everything else the default", () => {
    expect(skinFromSearch("?tabs=2", true)).toBe(2);
    expect(skinFromSearch("?tabs=1", true)).toBe(1);
    expect(skinFromSearch("?tabs=9", true)).toBe(1);
    expect(skinFromSearch("", true)).toBe(1);
    expect(skinFromSearch("?tabs=2", false)).toBe(1);
  });
});

describe("the clipboard of a task with several files", () => {
  it("has a real tab list, one tab per file in file order, the file to change open first, read-only files marked", async () => {
    render(await DevIslandPage(pageFor("tool-rack")));
    const list = screen.getByRole("tablist");
    const names = within(list).getAllByRole("tab").map((entry) => entry.textContent);
    expect(names).toEqual(["Drill.java", "Hammer.java", "Saw.java", "Strategy.java", "Tool.java"]);
    expect(tab("Drill.java")).toHaveAttribute("aria-selected", "true");
    expect(tab("Drill.java")).toHaveAttribute("tabindex", "0");
    expect(tab("Hammer.java")).toHaveAttribute("tabindex", "-1");
    expect(tab(`Strategy.java, ${KIT_COPY.readOnly}`)).toHaveAttribute("data-readonly", "true");
    const panel = screen.getByRole("tabpanel");
    expect(panel).toHaveAttribute("aria-labelledby", tab("Drill.java").id);
    expect(tab("Drill.java")).toHaveAttribute("aria-controls", panel.id);
    expect(within(panel).getByRole("textbox")).not.toHaveAttribute("readonly");
  });

  it("shows a read-only file that can be read and not changed, and says so", async () => {
    render(await DevIslandPage(pageFor("tool-rack")));
    fireEvent.click(tab(`Strategy.java, ${KIT_COPY.readOnly}`));
    expect(tab(`Strategy.java, ${KIT_COPY.readOnly}`)).toHaveAttribute("aria-selected", "true");
    const panel = screen.getByRole("tabpanel");
    expect(panel).toHaveAttribute("data-readonly", "true");
    expect(within(panel).getByRole("textbox")).toHaveAttribute("readonly");
    expect(screen.getByText(KIT_COPY.readOnly, { selector: "span" })).toBeVisible();
  });

  it("keeps the edits of every tab, and a run sends all the files", async () => {
    if (TOOL_RACK === undefined) throw new Error("no tool-rack challenge");
    render(await DevIslandPage(pageFor("tool-rack")));
    fireEvent.change(within(screen.getByRole("tabpanel")).getByRole("textbox"), { target: { value: "// drill edit" } });
    fireEvent.click(tab("Saw.java"));
    fireEvent.change(within(screen.getByRole("tabpanel")).getByRole("textbox"), { target: { value: "// saw edit" } });
    fireEvent.click(tab("Drill.java"));
    expect(within(screen.getByRole("tabpanel")).getByRole("textbox")).toHaveValue("// drill edit");
    const files = selectEditorFiles("tool-rack")(useSessionStore.getState());
    expect(files?.find((file) => file.name === "Saw.java")?.content).toBe("// saw edit");
    const sent = buildSubmission(TOOL_RACK).files;
    expect(sent.map((file) => file.name)).toEqual(["Drill.java", "Hammer.java", "Saw.java", "Strategy.java", "Tool.java"]);
    expect(sent.find((file) => file.name === "Drill.java")?.content).toBe("// drill edit");
    expect(sent.find((file) => file.name === "Saw.java")?.content).toBe("// saw edit");
  });

  it("moves between tabs with the arrow keys, Home and End, wrapping, and opens the tab it lands on", async () => {
    render(await DevIslandPage(pageFor("tool-rack")));
    fireEvent.keyDown(tab("Drill.java"), { key: "ArrowRight" });
    expect(tab("Hammer.java")).toHaveAttribute("aria-selected", "true");
    expect(tab("Hammer.java")).toHaveFocus();
    fireEvent.keyDown(tab("Hammer.java"), { key: "End" });
    expect(tab(/^Tool\.java/)).toHaveAttribute("aria-selected", "true");
    fireEvent.keyDown(tab(/^Tool\.java/), { key: "ArrowRight" });
    expect(tab("Drill.java")).toHaveAttribute("aria-selected", "true");
    fireEvent.keyDown(tab("Drill.java"), { key: "ArrowLeft" });
    expect(tab(/^Tool\.java/)).toHaveAttribute("aria-selected", "true");
    fireEvent.keyDown(tab(/^Tool\.java/), { key: "Home" });
    expect(tab("Drill.java")).toHaveAttribute("aria-selected", "true");
  });

  it("holds 9 tabs for pattern-bench and none for a task with 1 file", async () => {
    const { unmount } = render(await DevIslandPage(pageFor("pattern-bench")));
    expect(screen.getAllByRole("tab")).toHaveLength(9);
    expect(tab("Bell.java")).toHaveAttribute("aria-selected", "true");
    act(() => unmount());
    render(await DevIslandPage({ params: Promise.resolve({ id: "home-farm" }), searchParams: Promise.resolve({}) }));
    expect(screen.queryByRole("tablist")).toBeNull();
  });
});
