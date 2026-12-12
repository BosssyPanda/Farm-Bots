import { act, render } from "@testing-library/react";
import { motion } from "motion/react";
import type { ReactElement } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { DsRoot } from "@/components/ui/DsRoot";
import { LOOKS } from "@/components/ui/buttonStyles";
import { PressableFace } from "@/components/ui/PressableFace";
import { SegmentedControl, type SegmentOption } from "@/components/ui/SegmentedControl";
import { Slider } from "@/components/ui/Slider";
import { Spinner } from "@/components/ui/Spinner";
import { Tabs, type TabItem } from "@/components/ui/Tabs";
import { Toggle } from "@/components/ui/Toggle";
import { Tooltip } from "@/components/ui/Tooltip";

const SPEEDS: readonly SegmentOption<string>[] = [
  { value: "1", label: "1x" },
  { value: "2", label: "2x" },
];
const TABS: readonly TabItem[] = [
  { id: "lesson", label: "Lesson", content: "Steps in order" },
  { id: "hints", label: "Hints", content: "Look at the row" },
];
const ignore = (): undefined => undefined;

/** Every design-system component that animates, with the least it needs to render. */
const ANIMATED: ReadonlyArray<readonly [string, () => ReactElement]> = [
  [
    "PressableFace",
    () => (
      <PressableFace state="rest" look={LOOKS.secondary} className="px-4">
        Run
      </PressableFace>
    ),
  ],
  ["Tabs", () => <Tabs label="Lesson" items={TABS} value="lesson" onChange={ignore} />],
  ["SegmentedControl", () => <SegmentedControl label="Replay speed" options={SPEEDS} value="1" onChange={ignore} />],
  ["Toggle", () => <Toggle label="Music" checked onCheckedChange={ignore} />],
  ["Slider", () => <Slider label="Music volume" value={50} onChange={ignore} min={0} max={100} step={5} />],
  ["Spinner", () => <Spinner label="Checking your code" />],
  [
    "Tooltip",
    () => (
      <Tooltip content="Run your code" forceOpen>
        {(trigger) => (
          <button type="button" {...trigger}>
            Run
          </button>
        )}
      </Tooltip>
    ),
  ],
];

afterEach(() => {
  vi.restoreAllMocks();
});

describe("DsRoot loads Motion's features lazily, in strict mode", () => {
  it.each(ANIMATED)("renders %s without the strict error, before and after the features arrive", async (_name, Animated) => {
    expect(() =>
      render(
        <DsRoot>
          <Animated />
        </DsRoot>,
      ),
    ).not.toThrow();
    await act(() => import("@/components/ui/motionFeatures"));
  });

  it("throws for a motion.* element inside, the guard that keeps the full bundle off first loads", () => {
    vi.spyOn(console, "error").mockImplementation(ignore);
    expect(() =>
      render(
        <DsRoot>
          <motion.span>full bundle</motion.span>
        </DsRoot>,
      ),
    ).toThrow(/LazyMotion/);
  });
});
