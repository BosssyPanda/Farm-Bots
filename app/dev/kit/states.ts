/**
 * The dev page's screen states, to compare with the approved pictures (look-samples proof/kit-final,
 * commit 6362a5d). SAMPLE DATA: every number, name and the code below come from the sample, not from a save.
 */
import type { TimePreset } from "@/components/screens/kit/copy";

export const KIT_STATES = ["ready", "running", "winding", "passed", "hint", "sky", "night", "reduced", "veil", "fail-checks", "fail-compile", "fail-timeout", "fail-too-many-runs"] as const;
export type KitState = (typeof KIT_STATES)[number];

export function parseKitState(value: string | undefined): KitState {
  return KIT_STATES.find((state) => state === value) ?? "ready";
}

/** The sample's code card (look-samples index.html). */
export const SAMPLE_CODE = [
  "// Plant three rows of wheat.",
  "for (int row = 0; row < 3; row++) {",
  "    for (int col = 0; col < 12; col++) {",
  "        drone.plant(Crop.WHEAT);",
  "        drone.moveEast();",
  "    }",
  "    drone.moveSouth();",
  "}",
  "// Later, when the wheat is ripe:",
  "while (drone.harvest()) {",
  "    drone.moveEast();",
  "}",
].join("\n");

/** Flat stand-ins for the golden-hour and night fog colours (look-samples shared/timeofday.js). */
export const SKY_COLOUR: Record<"golden" | "night", string> = { golden: "#D97E86", night: "#11172A" };

/** Starting values for a state; the demo makes them interactive. */
export interface DemoStart {
  readonly hintOpen: boolean;
  readonly skyOpen: boolean;
  readonly time: TimePreset;
  readonly running: boolean;
  readonly winding: boolean;
  readonly veil: boolean;
  readonly passed: boolean;
  readonly folded: boolean;
  readonly reduce: boolean;
  readonly night: boolean;
}

export function startFor(state: KitState): DemoStart {
  const night = state === "night" || state === "reduced";
  return {
    hintOpen: state === "hint",
    skyOpen: state === "sky",
    time: night ? "night" : "golden",
    running: state === "running" || state === "night",
    winding: state === "winding",
    veil: state === "veil",
    passed: state === "passed" || state === "reduced",
    // The approved pictures fold the clipboard while a run is going and while the results card is up.
    folded: ["running", "winding", "passed", "night", "reduced"].includes(state),
    reduce: state === "reduced",
    night,
  };
}
