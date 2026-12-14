import { describe, expect, it } from "vitest";
import {
  DISPLAY_FPS,
  STILL_FPS,
  decideFrameRate,
  frameDue,
  type GovernorInput,
} from "@/components/world/scene/renderGovernor";

const still: GovernorInput = {
  documentHidden: false,
  canvasOnScreen: true,
  contextLost: false,
  reducedMotion: false,
  playing: false,
  cameraMoving: false,
  bossyMoving: false,
  liftMoving: false,
  hoverChanged: false,
  frameChanged: false,
  ambient: false,
  waiting: false,
};

const motionInputs = ["playing", "waiting", "cameraMoving", "bossyMoving", "liftMoving", "hoverChanged", "frameChanged"] as const;
const changeInputs = ["cameraMoving", "bossyMoving", "liftMoving", "hoverChanged", "frameChanged"] as const;
const everything: GovernorInput = {
  ...still,
  playing: true,
  cameraMoving: true,
  bossyMoving: true,
  liftMoving: true,
  hoverChanged: true,
  frameChanged: true,
  ambient: true,
  waiting: true,
};

describe("decideFrameRate", () => {
  it("draws nothing when nothing moves and nothing is ambient", () => {
    expect(decideFrameRate(still)).toBe(STILL_FPS);
    expect(STILL_FPS).toBe(0);
  });

  it.each(motionInputs)("draws at the display's rate while %s", (input) => {
    expect(decideFrameRate({ ...still, [input]: true })).toBe(DISPLAY_FPS);
  });

  it("draws at the display's rate when only ambient scenery moves (founder answer line 183), not 30 fps", () => {
    expect(decideFrameRate({ ...still, ambient: true })).toBe(DISPLAY_FPS);
  });

  it("stops when the document is hidden, the canvas is off-screen or the context is lost, whatever moves", () => {
    expect(decideFrameRate({ ...everything, documentHidden: true })).toBe(0);
    expect(decideFrameRate({ ...everything, canvasOnScreen: false })).toBe(0);
    expect(decideFrameRate({ ...everything, contextLost: true })).toBe(0);
  });

  it("stops under reduced motion while nothing changes, even during playback and with ambient scenery", () => {
    expect(decideFrameRate({ ...still, reducedMotion: true })).toBe(0);
    expect(decideFrameRate({ ...still, reducedMotion: true, playing: true, ambient: true })).toBe(0);
  });

  it("keeps a waiting run's still prep pose at 0 fps under reduced motion, and idle stays at 0 with nothing changing", () => {
    expect(decideFrameRate({ ...still, reducedMotion: true, waiting: true })).toBe(0);
    expect(decideFrameRate({ ...still, waiting: false })).toBe(0);
  });

  it.each(changeInputs)("draws under reduced motion when %s", (input) => {
    expect(decideFrameRate({ ...still, reducedMotion: true, playing: true, [input]: true })).toBe(DISPLAY_FPS);
  });
});

describe("frameDue", () => {
  it("never asks for a frame at 0 fps", () => {
    expect(frameDue(STILL_FPS)).toBe(false);
  });

  it("asks on every animation frame at the display's rate", () => {
    expect(frameDue(DISPLAY_FPS)).toBe(true);
  });
});
