import { act, fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Badge, FixtureBadge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { DsRoot } from "@/components/ui/DsRoot";
import { IconButton } from "@/components/ui/IconButton";
import { Kbd } from "@/components/ui/Kbd";
import { Notice, ScreenGate } from "@/components/ui/Notice";
import { Panel } from "@/components/ui/Panel";
import { SegmentedControl, type SegmentOption } from "@/components/ui/SegmentedControl";
import { Slider } from "@/components/ui/Slider";
import { Spinner } from "@/components/ui/Spinner";
import { Tabs, type TabItem } from "@/components/ui/Tabs";
import { Toggle } from "@/components/ui/Toggle";
import { Tooltip } from "@/components/ui/Tooltip";
import { UI_COPY } from "@/components/ui/copy";
import { resetSettings, setMotionOverride } from "@/lib/stores/settings";
import { faceOffset } from "@/lib/ui/feel";
import tokens from "@/lib/design/tokens.json";

const sfx = vi.hoisted(() => ({ playSfx: vi.fn(), unlock: vi.fn(async () => "running") }));
vi.mock("@/lib/audio/bus", () => ({ getAudioBus: () => sfx }));

beforeEach(() => {
  sfx.playSfx.mockClear();
  sfx.unlock.mockClear();
});

afterEach(() => {
  resetSettings();
  vi.useRealTimers();
});

const FOCUS_RING = "focus-visible:focus-ring";

describe("tactile feel (tokens.json feel)", () => {
  it("sinks 2 px when pressed and lifts 1 px on hover, and never moves under reduced motion", () => {
    expect(faceOffset("pressed", false)).toBe(tokens.feel.pressSinkPx);
    expect(faceOffset("hover", false)).toBe(-tokens.feel.hoverLiftPx);
    expect(faceOffset("rest", false)).toBe(0);
    for (const state of ["rest", "hover", "pressed"] as const) expect(faceOffset(state, true)).toBe(0);
  });
});

describe("Button", () => {
  it("is a native button that reports clicks", () => {
    const onClick = vi.fn();
    render(<Button onClick={onClick}>Run code</Button>);
    const button = screen.getByRole("button", { name: "Run code" });
    expect(button).toHaveAttribute("type", "button");
    expect(button.className).toContain(FOCUS_RING);
    fireEvent.click(button);
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it("presses on pointer down with the click sound, and releases on pointer up", () => {
    render(<Button variant="primary">Run code</Button>);
    const button = screen.getByRole("button", { name: "Run code" });
    fireEvent.pointerDown(button, { button: 0, pointerType: "mouse" });
    expect(button).toHaveAttribute("data-state", "pressed");
    expect(sfx.unlock).toHaveBeenCalledTimes(1);
    expect(sfx.playSfx).toHaveBeenCalledWith("press");
    fireEvent.pointerUp(button);
    expect(button).toHaveAttribute("data-state", "rest");
  });

  it("presses from the keyboard too, once per key press", () => {
    render(<Button>Step</Button>);
    const button = screen.getByRole("button", { name: "Step" });
    fireEvent.keyDown(button, { key: " " });
    fireEvent.keyDown(button, { key: " ", repeat: true });
    expect(button).toHaveAttribute("data-state", "pressed");
    expect(sfx.playSfx).toHaveBeenCalledTimes(1);
    fireEvent.keyUp(button, { key: " " });
    expect(button).toHaveAttribute("data-state", "rest");
  });

  it("hovers with a mouse but not with touch", () => {
    render(<Button>Hover me</Button>);
    const button = screen.getByRole("button", { name: "Hover me" });
    fireEvent.pointerEnter(button, { pointerType: "touch" });
    expect(button).toHaveAttribute("data-state", "rest");
    fireEvent.pointerEnter(button, { pointerType: "mouse" });
    expect(button).toHaveAttribute("data-state", "hover");
  });

  it("does nothing while disabled: no press, no sound, no click", () => {
    const onClick = vi.fn();
    render(
      <Button disabled onClick={onClick}>
        Submit
      </Button>,
    );
    const button = screen.getByRole("button", { name: "Submit" });
    fireEvent.pointerDown(button, { button: 0, pointerType: "mouse" });
    fireEvent.click(button);
    expect(button).toBeDisabled();
    expect(button).toHaveAttribute("data-state", "rest");
    expect(sfx.playSfx).not.toHaveBeenCalled();
    expect(onClick).not.toHaveBeenCalled();
  });

  it("stays focusable while loading but ignores clicks and says it is busy", () => {
    const onClick = vi.fn();
    render(
      <Button isLoading onClick={onClick}>
        Checking
      </Button>,
    );
    const button = screen.getByRole("button", { name: "Checking" });
    expect(button).not.toBeDisabled();
    expect(button).toHaveAttribute("aria-busy", "true");
    expect(button).toHaveAttribute("aria-disabled", "true");
    fireEvent.click(button);
    expect(onClick).not.toHaveBeenCalled();
  });

  it("can be forced into a state for the gallery", () => {
    render(
      <>
        <Button forceState="hover">A</Button>
        <Button forceState="pressed">B</Button>
        <Button forceState="focus">C</Button>
      </>,
    );
    expect(screen.getByRole("button", { name: "A" })).toHaveAttribute("data-state", "hover");
    expect(screen.getByRole("button", { name: "B" })).toHaveAttribute("data-state", "pressed");
    const focused = screen.getByRole("button", { name: "C" });
    expect(focused).toHaveAttribute("data-force-state", "focus");
    expect(focused.className).toContain("data-[force-state=focus]:focus-ring");
  });
});

describe("IconButton", () => {
  it("is named by its label, with a decorative icon", () => {
    const { container } = render(<IconButton icon="settings" label="Settings" />);
    expect(screen.getByRole("button", { name: "Settings" })).toBeInTheDocument();
    expect(container.querySelector("svg")).toHaveAttribute("aria-hidden", "true");
  });
});

describe("Toggle", () => {
  function Harness({ disabled = false }: { disabled?: boolean }) {
    const [checked, setChecked] = useState(false);
    return <Toggle label="Music" checked={checked} onCheckedChange={setChecked} disabled={disabled} />;
  }

  it("is a switch that flips on click", () => {
    render(<Harness />);
    const toggle = screen.getByRole("switch", { name: "Music" });
    expect(toggle).toHaveAttribute("aria-checked", "false");
    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute("aria-checked", "true");
    expect(toggle.className).toContain(FOCUS_RING);
  });

  it("cannot be flipped while disabled", () => {
    render(<Harness disabled />);
    const toggle = screen.getByRole("switch", { name: "Music" });
    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute("aria-checked", "false");
  });
});

describe("SegmentedControl", () => {
  const speeds: readonly SegmentOption<string>[] = [
    { value: "0.5", label: "0.5x" },
    { value: "1", label: "1x" },
    { value: "2", label: "2x" },
  ];

  function Harness() {
    const [value, setValue] = useState("1");
    return <SegmentedControl label="Replay speed" options={speeds} value={value} onChange={setValue} />;
  }

  it("is a radio group with one tab stop on the selected option", () => {
    render(<Harness />);
    expect(screen.getByRole("radiogroup", { name: "Replay speed" })).toBeInTheDocument();
    const radios = screen.getAllByRole("radio");
    expect(radios.map((radio) => radio.getAttribute("aria-checked"))).toEqual(["false", "true", "false"]);
    expect(radios.map((radio) => radio.tabIndex)).toEqual([-1, 0, -1]);
  });

  it("moves selection and focus with arrow keys, wrapping, and Home/End", () => {
    render(<Harness />);
    const group = screen.getByRole("radiogroup");
    fireEvent.keyDown(group, { key: "ArrowRight" });
    expect(screen.getByRole("radio", { name: "2x" })).toHaveAttribute("aria-checked", "true");
    expect(screen.getByRole("radio", { name: "2x" })).toHaveFocus();
    fireEvent.keyDown(group, { key: "ArrowRight" });
    expect(screen.getByRole("radio", { name: "0.5x" })).toHaveAttribute("aria-checked", "true");
    fireEvent.keyDown(group, { key: "End" });
    expect(screen.getByRole("radio", { name: "2x" })).toHaveAttribute("aria-checked", "true");
    fireEvent.keyDown(group, { key: "Home" });
    expect(screen.getByRole("radio", { name: "0.5x" })).toHaveAttribute("aria-checked", "true");
  });

  it("refuses a value that is not one of its options", () => {
    const quiet = vi.spyOn(console, "error").mockImplementation(() => undefined);
    expect(() => render(<SegmentedControl label="Speed" options={speeds} value="16" onChange={() => undefined} />)).toThrow(
      /not one of the options/,
    );
    quiet.mockRestore();
  });
});

describe("Slider", () => {
  function Harness({ disabled = false }: { disabled?: boolean }) {
    const [value, setValue] = useState(50);
    return (
      <Slider label="Music volume" value={value} onChange={setValue} min={0} max={100} step={5} disabled={disabled} valueText={(v) => `${v} percent`} />
    );
  }

  it("exposes its value to assistive tech", () => {
    render(<Harness />);
    const slider = screen.getByRole("slider", { name: "Music volume" });
    expect(slider).toHaveAttribute("aria-valuenow", "50");
    expect(slider).toHaveAttribute("aria-valuemin", "0");
    expect(slider).toHaveAttribute("aria-valuemax", "100");
    expect(slider).toHaveAttribute("aria-valuetext", "50 percent");
    expect(slider.className).toContain(FOCUS_RING);
  });

  it("steps with arrows, jumps with Page keys, ends with Home/End, and clamps", () => {
    render(<Harness />);
    const slider = screen.getByRole("slider");
    fireEvent.keyDown(slider, { key: "ArrowRight" });
    expect(slider).toHaveAttribute("aria-valuenow", "55");
    fireEvent.keyDown(slider, { key: "ArrowDown" });
    expect(slider).toHaveAttribute("aria-valuenow", "50");
    fireEvent.keyDown(slider, { key: "PageUp" });
    expect(slider).toHaveAttribute("aria-valuenow", "100");
    fireEvent.keyDown(slider, { key: "ArrowRight" });
    expect(slider).toHaveAttribute("aria-valuenow", "100");
    fireEvent.keyDown(slider, { key: "Home" });
    expect(slider).toHaveAttribute("aria-valuenow", "0");
    fireEvent.keyDown(slider, { key: "End" });
    expect(slider).toHaveAttribute("aria-valuenow", "100");
  });

  it("ignores keys while disabled", () => {
    render(<Harness disabled />);
    const slider = screen.getByRole("slider");
    expect(slider).toHaveAttribute("aria-disabled", "true");
    fireEvent.keyDown(slider, { key: "ArrowRight" });
    expect(slider).toHaveAttribute("aria-valuenow", "50");
  });
});

describe("Tabs", () => {
  const items: readonly TabItem[] = [
    { id: "goal", label: "Goal", content: <p>Plant wheat</p> },
    { id: "hints", label: "Hints", content: <p>Use a loop</p> },
    { id: "log", label: "Log", content: <p>No runs yet</p> },
  ];

  function Harness() {
    const [value, setValue] = useState("goal");
    return <Tabs label="Lesson" items={items} value={value} onChange={setValue} />;
  }

  it("wires tabs to their panels and shows only the selected panel", () => {
    render(<Harness />);
    const tab = screen.getByRole("tab", { name: "Goal" });
    const panel = screen.getByRole("tabpanel", { name: "Goal" });
    expect(tab).toHaveAttribute("aria-selected", "true");
    expect(tab).toHaveAttribute("aria-controls", panel.id);
    expect(panel).toHaveTextContent("Plant wheat");
    expect(screen.queryByText("Use a loop")).not.toBeVisible();
  });

  it("selects with arrow keys (automatic activation) and Home/End", () => {
    render(<Harness />);
    const list = screen.getByRole("tablist", { name: "Lesson" });
    fireEvent.keyDown(list, { key: "ArrowRight" });
    expect(screen.getByRole("tab", { name: "Hints" })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("tab", { name: "Hints" })).toHaveFocus();
    expect(screen.getByText("Use a loop")).toBeVisible();
    fireEvent.keyDown(list, { key: "ArrowLeft" });
    fireEvent.keyDown(list, { key: "ArrowLeft" });
    expect(screen.getByRole("tab", { name: "Log" })).toHaveAttribute("aria-selected", "true");
    fireEvent.keyDown(list, { key: "Home" });
    expect(screen.getByRole("tab", { name: "Goal" })).toHaveAttribute("aria-selected", "true");
  });
});

describe("Tooltip", () => {
  function Harness({ forceOpen = false }: { forceOpen?: boolean }) {
    return (
      <Tooltip content="Run your code" forceOpen={forceOpen}>
        {(trigger) => (
          <button type="button" {...trigger}>
            Run
          </button>
        )}
      </Tooltip>
    );
  }

  it("opens at once on keyboard focus, describes its trigger, and closes on Escape", () => {
    render(<Harness />);
    const trigger = screen.getByRole("button", { name: "Run" });
    expect(screen.queryByRole("tooltip")).toBeNull();
    fireEvent.focus(trigger);
    const tooltip = screen.getByRole("tooltip");
    expect(tooltip).toHaveTextContent("Run your code");
    expect(trigger).toHaveAttribute("aria-describedby", tooltip.id);
    fireEvent.keyDown(document, { key: "Escape" });
    expect(trigger).not.toHaveAttribute("aria-describedby");
  });

  it("opens after a short delay on hover", () => {
    vi.useFakeTimers();
    render(<Harness />);
    const trigger = screen.getByRole("button", { name: "Run" });
    fireEvent.pointerEnter(trigger.parentElement as HTMLElement, { pointerType: "mouse" });
    expect(screen.queryByRole("tooltip")).toBeNull();
    act(() => {
      vi.advanceTimersByTime(600);
    });
    expect(screen.getByRole("tooltip")).toBeInTheDocument();
  });

  it("can be forced open for the gallery", () => {
    render(<Harness forceOpen />);
    expect(screen.getByRole("tooltip")).toHaveTextContent("Run your code");
  });
});

describe("Badge, Kbd, Panel, Spinner", () => {
  it("labels fixture-driven UI with a visible FIXTURE RUN badge", () => {
    render(<FixtureBadge />);
    const badge = screen.getByText(UI_COPY.fixtureRun);
    expect(badge.closest("[data-tone]")).toHaveAttribute("data-tone", "fixture");
    expect(UI_COPY.fixtureRun.toUpperCase()).toBe("FIXTURE RUN");
  });

  it("renders tones as data attributes", () => {
    render(<Badge tone="ok">Passed</Badge>);
    expect(screen.getByText("Passed").closest("[data-tone]")).toHaveAttribute("data-tone", "ok");
  });

  it("renders keys as kbd elements", () => {
    render(<Kbd>Ctrl</Kbd>);
    expect(screen.getByText("Ctrl").tagName).toBe("KBD");
  });

  it("names a panel by its title", () => {
    render(
      <Panel title="Objective">
        <p>Harvest 10 wheat</p>
      </Panel>,
    );
    expect(screen.getByRole("region", { name: "Objective" })).toHaveTextContent("Harvest 10 wheat");
  });

  it("announces a labelled loading state", () => {
    render(<Spinner label="Checking your code" />);
    expect(screen.getByRole("status")).toHaveTextContent("Checking your code");
  });
});

describe("narrow windows", () => {
  it("shows the notice below 1024 px and the content from 1024 px, with CSS only", () => {
    render(
      <ScreenGate>
        <p>Cockpit</p>
      </ScreenGate>,
    );
    expect(screen.getByText("Cockpit").parentElement?.className).toContain("max-laptop:hidden");
    const notice = screen.getByRole("heading", { name: UI_COPY.notice.title });
    expect(notice.closest(".laptop\\:hidden")).not.toBeNull();
    expect(tokens.layout.breakpointsPx.noticeBelow).toBe(1024);
  });

  it("can render the notice inline for the gallery", () => {
    render(<Notice headingLevel="h3" />);
    expect(screen.getByRole("heading", { level: 3, name: UI_COPY.notice.title })).toBeInTheDocument();
  });
});

describe("DsRoot", () => {
  it("marks its subtree with the design-system class and the motion policy", () => {
    const { container, rerender } = render(<DsRoot>content</DsRoot>);
    const root = container.firstElementChild;
    expect(root).toHaveClass("ds");
    expect(root).toHaveAttribute("data-motion", "full");
    act(() => setMotionOverride("reduce"));
    rerender(<DsRoot>content</DsRoot>);
    expect(container.firstElementChild).toHaveAttribute("data-motion", "reduce");
  });
});
