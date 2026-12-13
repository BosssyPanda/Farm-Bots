/**
 * The icon set (M2.4): drawn in-house on one 24 px grid with one 2 px stroke,
 * round caps and joins, at least 2 px clear of the edge. A path marked `fill`
 * is also filled (the transport glyphs and dots read as solid shapes); `solid`
 * is filled with no stroke, for small grains a stroke would merge.
 */

export interface IconPath {
  readonly d: string;
  readonly fill?: true;
  readonly solid?: true;
}

export const ICON_NAMES = [
  "play",
  "pause",
  "stop",
  "step-back",
  "step-forward",
  "skip-to-end",
  "speed",
  "settings",
  "sound",
  "mute",
  "close",
  "chevron",
  "lock",
  "check",
  "warning",
  "info",
  "wheat",
  "corn",
  "pumpkin",
  "carrot",
] as const;

export type IconName = (typeof ICON_NAMES)[number];

const GEAR =
  "M9.86 5.33L10.17 2.98L13.83 2.98L14.14 5.33A7 7 0 0 1 15.2 5.78L17.08 4.33L19.67 6.92L18.22 8.8" +
  "A7 7 0 0 1 18.67 9.86L21.02 10.17L21.02 13.83L18.67 14.14A7 7 0 0 1 18.22 15.2L19.67 17.08L17.08 19.67" +
  "L15.2 18.22A7 7 0 0 1 14.14 18.67L13.83 21.02L10.17 21.02L9.86 18.67A7 7 0 0 1 8.8 18.22L6.92 19.67" +
  "L4.33 17.08L5.78 15.2A7 7 0 0 1 5.33 14.14L2.98 13.83L2.98 10.17L5.33 9.86A7 7 0 0 1 5.78 8.8" +
  "L4.33 6.92L6.92 4.33L8.8 5.78A7 7 0 0 1 9.86 5.33Z";

const SPEAKER = "M3.5 9.5h3.5l4.5-4v13l-4.5-4H3.5z";

export const ICON_PATHS: Readonly<Record<IconName, readonly IconPath[]>> = {
  play: [{ d: "M7.5 4.5l11.5 7.5-11.5 7.5z", fill: true }],
  pause: [{ d: "M7.5 5.5h2v13h-2zM14.5 5.5h2v13h-2z", fill: true }],
  stop: [{ d: "M6.5 6.5h11v11h-11z", fill: true }],
  "step-back": [{ d: "M6 5.5v13" }, { d: "M18.5 6l-9 6 9 6z", fill: true }],
  "step-forward": [{ d: "M18 5.5v13" }, { d: "M5.5 6l9 6-9 6z", fill: true }],
  "skip-to-end": [{ d: "M3.5 6.5l6.5 5.5-6.5 5.5zM10.5 6.5l6.5 5.5-6.5 5.5z", fill: true }, { d: "M20 6v12" }],
  speed: [
    { d: "M4.6 17.5a8.5 8.5 0 1 1 14.8 0" },
    { d: "M12 13.5l4-4.5" },
    { d: "M13.5 13.5a1.5 1.5 0 1 1-3 0 1.5 1.5 0 0 1 3 0z", fill: true },
  ],
  settings: [{ d: GEAR }, { d: "M15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0z" }],
  sound: [{ d: SPEAKER, fill: true }, { d: "M15 9a4 4 0 0 1 0 6" }, { d: "M17.8 6.2a8 8 0 0 1 0 11.6" }],
  mute: [{ d: SPEAKER, fill: true }, { d: "M15.5 9.5l5 5M20.5 9.5l-5 5" }],
  close: [{ d: "M6 6l12 12M18 6L6 18" }],
  chevron: [{ d: "M9.5 5.5l6.5 6.5-6.5 6.5" }],
  lock: [{ d: "M5.5 11h13v9.5h-13z" }, { d: "M8 11V8a4 4 0 0 1 8 0v3" }, { d: "M12 14.5v2.5" }],
  check: [{ d: "M4.5 12.5l5 5L19.5 7" }],
  warning: [{ d: "M12 3.5l9.5 16.5h-19z" }, { d: "M12 10v4" }, { d: "M12 17h.01" }],
  info: [{ d: "M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0z" }, { d: "M12 11v5.5" }, { d: "M12 7.5h.01" }],
  wheat: [
    { d: "M12 22V9.5" },
    { d: "M12 9.5a4.2 4.2 0 0 1 0-7 4.2 4.2 0 0 1 0 7z", solid: true },
    { d: "M12 13a4.6 4.6 0 0 1-5-5 4.6 4.6 0 0 1 5 5zM12 13a4.6 4.6 0 0 0 5-5 4.6 4.6 0 0 0-5 5z", solid: true },
    { d: "M12 19.5a4.6 4.6 0 0 1-5-5 4.6 4.6 0 0 1 5 5zM12 19.5a4.6 4.6 0 0 0 5-5 4.6 4.6 0 0 0-5 5z", solid: true },
  ],
  corn: [
    { d: "M12 2.5c2.3 0 3.8 3.3 3.8 7.2 0 3.6-1.5 6.3-3.8 6.3s-3.8-2.7-3.8-6.3c0-3.9 1.5-7.2 3.8-7.2z" },
    { d: "M12 3.5v11.5M8.7 7.2h6.6M8.4 11h7.2" },
    { d: "M12 21.5c-4-1.4-6.5-5-6.2-10 2.2 1 3.6 2.6 4.3 4.8" },
    { d: "M12 21.5c4-1.4 6.5-5 6.2-10-2.2 1-3.6 2.6-4.3 4.8" },
  ],
  pumpkin: [
    { d: "M12 7.5c-4.7 0-8.5 2.8-8.5 6.5s3.8 6.5 8.5 6.5 8.5-2.8 8.5-6.5-3.8-6.5-8.5-6.5z" },
    { d: "M12 7.5c-1.9 1.4-2.9 3.9-2.9 6.5s1 5.1 2.9 6.5c1.9-1.4 2.9-3.9 2.9-6.5S13.9 8.9 12 7.5z" },
    { d: "M12 7.5V5c0-1.2.9-2 2.3-2" },
  ],
  carrot: [
    { d: "M7.5 10h9L12 21.5z", fill: true },
    { d: "M12 9.5V4" },
    { d: "M10.8 9.5C10.4 7.2 9 5.6 6.8 5" },
    { d: "M13.2 9.5c.4-2.3 1.8-3.9 4-4.5" },
  ],
};
