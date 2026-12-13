import { describe, expect, it } from "vitest";
import {
  AMBIENT_FPS,
  MOTION_FPS,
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

  it.each(motionInputs)("runs at 60 fps while %s", (input) => {
    expect(decideFrameRate({ ...still, [input]: true })).toBe(MOTION_FPS);
    expect(MOTION_FPS).toBe(60);
  });

  it("runs at 30 fps when only ambient scenery moves", () => {
    expect(decideFrameRate({ ...still, ambient: true })).toBe(AMBIENT_FPS);
    expect(AMBIENT_FPS).toBe(30);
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
    expect(decideFrameRate({ ...still, reducedMotion: true, playing: true, [input]: true })).toBe(MOTION_FPS);
  });
});

describe("frameDue", () => {
  it("never asks for a frame at 0 fps", () => {
    expect(frameDue(0, 1e9)).toBe(false);
  });

  it("asks at 60 fps once a 60 Hz frame has passed, allowing timer jitter", () => {
    expect(frameDue(60, 10)).toBe(false);
    expect(frameDue(60, 15.5)).toBe(true);
    expect(frameDue(60, 16.7)).toBe(true);
  });

  it("asks at 30 fps every second 60 Hz frame", () => {
    expect(frameDue(30, 16.7)).toBe(false);
    expect(frameDue(30, 33.3)).toBe(true);
  });
});
