/**
 * The tactile feel (founder ruling, tokens.json `feel`). A press sinks the face
 * 2 px in step with the 40 ms click and springs back in 150 ms; hover lifts it
 * 1 px and lights a warm #FFD27A glow. Raised controls (Button, IconButton) move;
 * inset controls (segments, tabs, the toggle and slider knobs) only glow and sink
 * their shadow, because lifting them out of their well would read as broken.
 *
 * Reduced motion: nothing moves (every offset is 0, and DsRoot also sets Motion's
 * reducedMotion to "always"); the sunk shadow and the glow still fade, opacity
 * only, so every state stays visible. Mute silences the click (lib/audio/bus.ts).
 */
import type { Transition, Variants } from "motion/react";
import tokens from "@/lib/design/tokens.json";
import { EASE } from "@/lib/motion";

export const FACE_STATES = ["rest", "hover", "pressed"] as const;
export type FaceState = (typeof FACE_STATES)[number];

const MS_PER_S = 1000;
/** DRAFT feel values (not rulings): a little overshoot on the way back, glow in faster than out. */
const SPRING_BOUNCE = 0.3;
const GLOW_IN_S = 0.09;
const GLOW_OUT_S = 0.16;
const PRESSED_GLOW_OPACITY = 0.55;

/** The sink lasts exactly as long as the click, so the face lands as the sound ends. */
export const PRESS_IN: Transition = {
  type: "tween",
  duration: tokens.feel.pressSoundMs / MS_PER_S,
  ease: EASE.standard,
};

/** Release and hover: a spring that settles in the ruled 150 ms. */
export const SPRING_BACK: Transition = {
  type: "spring",
  visualDuration: tokens.feel.pressReturnMs / MS_PER_S,
  bounce: SPRING_BOUNCE,
};

/** Vertical face offset in px: positive sinks, negative lifts. */
export function faceOffset(state: FaceState, reduce: boolean): number {
  if (reduce) return 0;
  if (state === "pressed") return tokens.feel.pressSinkPx;
  if (state === "hover") return -tokens.feel.hoverLiftPx;
  return 0;
}

export function faceVariants(reduce: boolean): Variants {
  return {
    rest: { y: faceOffset("rest", reduce), transition: SPRING_BACK },
    hover: { y: faceOffset("hover", reduce), transition: SPRING_BACK },
    pressed: { y: faceOffset("pressed", reduce), transition: PRESS_IN },
  };
}

const glowOut: Transition = { duration: GLOW_OUT_S, ease: EASE.standard };
const glowIn: Transition = { duration: GLOW_IN_S, ease: EASE.standard };

/** The warm hover glow; it dims while pressed so the sink reads first. */
export const glowVariants: Variants = {
  rest: { opacity: 0, transition: glowOut },
  hover: { opacity: 1, transition: glowIn },
  pressed: { opacity: PRESSED_GLOW_OPACITY, transition: glowIn },
};

const sunkOut: Transition = { duration: tokens.feel.pressReturnMs / MS_PER_S, ease: EASE.standard };

/** The inner shadow of a pressed face. */
export const sunkVariants: Variants = {
  rest: { opacity: 0, transition: sunkOut },
  hover: { opacity: 0, transition: sunkOut },
  pressed: { opacity: 1, transition: PRESS_IN },
};
