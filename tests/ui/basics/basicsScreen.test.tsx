import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { BasicsScreen } from "@/components/screens/basics/BasicsScreen";
import { BASICS_KEY, readBasicsState } from "@/lib/ui/basics/progress";
import type { BasicsStage, CreateBasicsStage, StageOutcome, StageSpot } from "@/lib/ui/basics/stageApi";
import { BASICS_WORDS, stepAt } from "@/lib/ui/basics/words";
import { resetShellState, stubShellGlobals } from "../lib/shellEnv";

const push = vi.fn();
vi.mock("next/font/local", () => ({ default: (options: { readonly variable?: string }) => ({ className: "nf", variable: options.variable ?? "v", style: { fontFamily: "x" } }) }));
vi.mock("@/components/screens/basics/loadStage", () => ({ loadBasicsStage: async () => { throw new Error("the tests give their own stage"); } }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }), usePathname: () => "/basics" }));

const BUTTONS = BASICS_WORDS.buttons;

interface StandIn {
  readonly create: CreateBasicsStage;
  readonly shown: string[];
  readonly acts: { id: string; data?: unknown }[];
  answer: (id: string, data?: unknown) => StageOutcome;
  code: string | null;
  spots: StageSpot[];
  fire: () => void;
  disposed: number;
}

/** A small stand-in for the 3D stage: the screen is tested against the contract, not the pictures. */
function standIn(): StandIn {
  let listener: () => void = () => undefined;
  const me: StandIn = {
    shown: [],
    acts: [],
    answer: () => ({ result: "right" }),
    code: null,
    spots: [{ id: "3", label: "Eggs: 3", x: 10, y: 20, w: 50, h: 40 }],
    fire: () => listener(),
    disposed: 0,
    create: () => {
      const stage: BasicsStage = {
        show: async (id) => {
          me.shown.push(id);
        },
        act: (id, data) => {
          me.acts.push({ id, data });
          return me.answer(id, data);
        },
        spots: () => me.spots,
        code: () => me.code,
        carry: () => ({}),
        setReduced: () => undefined,
        resize: () => undefined,
        dispose: () => {
          me.disposed += 1;
        },
        onChange: (fn) => {
          listener = fn;
        },
      };
      return stage;
    },
  };
  return me;
}

function open(stage: StandIn, step?: number): ReturnType<typeof render> {
  if (step !== undefined) window.history.replaceState(null, "", `/basics?step=${step}`);
  return render(<BasicsScreen loadStage={async () => stage.create} />);
}

async function ready(stage: StandIn, count = 1): Promise<void> {
  await waitFor(() => expect(stage.shown.length).toBeGreaterThanOrEqual(count));
  await screen.findByRole("button", { name: stage.spots[0]?.label ?? "" });
}

beforeEach(() => {
  stubShellGlobals();
  push.mockClear();
  window.history.replaceState(null, "", "/basics");
});
afterEach(resetShellState);

describe("the Basics screen", () => {
  it("opens on step 1, with its words on screen, and Next dark until the try is done", async () => {
    const stage = standIn();
    open(stage);
    expect(screen.getByRole("heading", { level: 2, name: stepAt(1).title })).toBeInTheDocument();
    expect(screen.getByText("Step 1 of 14")).toBeInTheDocument();
    expect(screen.getByText(stepAt(1).try.ask)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: BUTTONS.next })).toBeDisabled();
    expect(screen.getByRole("button", { name: BUTTONS.back })).toBeDisabled();
    await ready(stage);
    expect(stage.shown).toEqual(["value"]);
  });

  it("marks the new word in the step's text", () => {
    open(standIn());
    const marked = document.querySelector("mark");
    expect(marked?.textContent?.toLowerCase()).toBe("value");
  });

  it("lays a real focusable button over every clickable 3D thing, and says right and wrong", async () => {
    const stage = standIn();
    stage.answer = (id) => (id === "3" ? { result: "right" } : { result: "wrong" });
    stage.spots = [
      { id: "3", label: "Eggs: 3", x: 10, y: 20, w: 50, h: 40 },
      { id: "Sunny", label: "Sunny", x: 80, y: 20, w: 50, h: 40 },
    ];
    open(stage);
    await ready(stage);
    const wrong = screen.getByRole("button", { name: "Sunny" });
    expect(wrong).toHaveStyle({ left: "80px", width: "50px" });
    fireEvent.click(wrong);
    expect(stage.acts).toEqual([{ id: "Sunny", data: undefined }]);
    expect(screen.getByText(stepAt(1).try.wrong as string)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: BUTTONS.next })).toBeDisabled();
    fireEvent.click(screen.getByRole("button", { name: "Eggs: 3" }));
    expect(screen.getByText(stepAt(1).try.right)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: BUTTONS.next })).toBeEnabled();
    expect(readBasicsState().done).toEqual([1]);
  });

  it("says nothing while the stage answers 'more'", async () => {
    const stage = standIn();
    stage.answer = () => ({ result: "more" });
    open(stage, 3);
    await ready(stage);
    fireEvent.click(screen.getByRole("button", { name: "Eggs: 3" }));
    expect(screen.queryByText(stepAt(3).try.right)).toBeNull();
    expect(screen.getByRole("button", { name: BUTTONS.next })).toBeDisabled();
  });

  it("goes on with Next after the try, back freely, and keeps the step for a return", async () => {
    const stage = standIn();
    open(stage);
    await ready(stage);
    fireEvent.click(screen.getByRole("button", { name: "Eggs: 3" }));
    fireEvent.click(screen.getByRole("button", { name: BUTTONS.next }));
    expect(screen.getByRole("heading", { level: 2, name: stepAt(2).title })).toBeInTheDocument();
    expect(window.location.search).toBe("?step=2");
    expect(readBasicsState().step).toBe(2);
    fireEvent.click(screen.getByRole("button", { name: BUTTONS.back }));
    expect(screen.getByRole("heading", { level: 2, name: stepAt(1).title })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: BUTTONS.next })).toBeEnabled();
  });

  it("comes back to the step it was left on", async () => {
    window.localStorage.setItem(BASICS_KEY, JSON.stringify({ v: 1, status: "started", step: 8, done: [1, 2], carry: null }));
    const stage = standIn();
    open(stage);
    expect(screen.getByRole("heading", { level: 2, name: stepAt(8).title })).toBeInTheDocument();
    await ready(stage);
    expect(stage.shown.at(-1)).toBe("variable");
  });

  it("shows step 9's 'Your turn' once, in the label, and the task without it", () => {
    open(standIn(), 9);
    expect(screen.getAllByText(/Your turn/)).toHaveLength(1);
    expect(screen.getByText("Make a box called weight that holds 2.5.")).toBeInTheDocument();
  });

  it("shows the stage's code line, and the step's own line until the stage has built it", async () => {
    const stage = standIn();
    stage.code = "int eggs = 3;";
    open(stage, 9);
    expect(document.querySelector("code")?.textContent).toBe("int eggs = 5;");
    await ready(stage);
    await waitFor(() => expect(document.querySelector("code")?.textContent).toBe("int eggs = 3;"));
    stage.code = "double weight = 2.5;";
    act(() => stage.fire());
    expect(document.querySelector("code")?.textContent).toBe("double weight = 2.5;");
  });

  it("sends the key step a letter key, and not Tab, Enter, arrows or modifiers", async () => {
    const stage = standIn();
    stage.spots = [{ id: "flag", label: "Flag", x: 0, y: 0, w: 10, h: 10 }];
    open(stage, 5);
    await ready(stage);
    for (const key of ["Tab", "Enter", " ", "ArrowLeft", "Shift", "Escape"]) fireEvent.keyDown(window, { key });
    fireEvent.keyDown(window, { key: "c", ctrlKey: true });
    expect(stage.acts).toHaveLength(0);
    fireEvent.keyDown(window, { key: "q" });
    expect(stage.acts).toEqual([{ id: "key", data: { key: "q" } }]);
  });

  it("sends the text step every change and Enter, and names the field by its task", async () => {
    const stage = standIn();
    stage.spots = [{ id: "sign", label: "Sign", x: 0, y: 0, w: 10, h: 10 }];
    stage.answer = (id) => (id === "enter" ? { result: "right" } : { result: "more" });
    open(stage, 6);
    await ready(stage);
    const field = screen.getByRole("textbox", { name: /Type a name for your farm/ });
    expect(field).toHaveAttribute("maxlength", "12");
    fireEvent.change(field, { target: { value: "Sunny" } });
    fireEvent.keyDown(field, { key: "Enter" });
    expect(stage.acts).toEqual([
      { id: "type", data: { value: "Sunny" } },
      { id: "enter", data: { value: "Sunny" } },
    ]);
    expect(screen.getByText(stepAt(6).try.right)).toBeInTheDocument();
  });

  it("Skip marks the tutorial skipped and opens the map", async () => {
    open(standIn());
    fireEvent.click(screen.getByRole("button", { name: BUTTONS.skip }));
    expect(readBasicsState().status).toBe("skipped");
    expect(push).toHaveBeenCalledWith("/map");
  });

  it("ends on 'To the islands', which finishes the tutorial and opens the map", async () => {
    window.localStorage.setItem(BASICS_KEY, JSON.stringify({ v: 1, status: "started", step: 14, done: [14], carry: null }));
    open(standIn());
    expect(screen.queryByRole("button", { name: BUTTONS.next })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: BUTTONS.toIslands }));
    expect(readBasicsState().status).toBe("done");
    expect(push).toHaveBeenCalledWith("/map");
  });

  it("opens the Word list as a dialog, jumps with See it, and Escape gives the focus back", async () => {
    open(standIn());
    const opener = screen.getByRole("button", { name: BUTTONS.glossary });
    fireEvent.click(opener);
    const dialog = screen.getByRole("dialog", { name: BUTTONS.glossary });
    expect(within(dialog).getAllByRole("heading", { level: 3 }).length).toBe(BASICS_WORDS.glossary.length);
    expect(within(dialog).getByRole("button", { name: BUTTONS.closeGlossary })).toHaveFocus();
    fireEvent.keyDown(dialog, { key: "Escape" });
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(opener).toHaveFocus();
    fireEvent.click(opener);
    fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: `${BUTTONS.showStep}: array` }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.getByRole("heading", { level: 2, name: stepAt(10).title })).toBeInTheDocument();
  });

  it("frees the stage when it leaves", async () => {
    const stage = standIn();
    const view = open(stage);
    await ready(stage);
    view.unmount();
    expect(stage.disposed).toBe(1);
  });

  it("says so when the stage cannot start, and the words stay", async () => {
    render(<BasicsScreen loadStage={async () => { throw new Error("no webgl"); }} />);
    expect(await screen.findByRole("alert")).toBeInTheDocument();
    expect(document.body.textContent).toContain(stepAt(1).text);
  });
});
