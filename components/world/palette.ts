/**
 * Every colour the world scene draws with, by role. Only design-token hexes (lib/design/tokens.ts);
 * roles the tokens do not name (barn, windmill, panda fur, hat, the placeholder landmarks) borrow the
 * nearest token until the art pass gives them their own.
 */
import { diorama, ui } from "@/lib/design/tokens";

export const WORLD_COLORS = Object.freeze({
  sun: diorama.sun,
  hemisphereSky: diorama.skyTop,
  hemisphereGround: diorama.grass,
  skyTop: diorama.skyTop,
  skyHorizon: diorama.skyHorizon,
  fog: diorama.skyHorizon,
  grass: diorama.grass,
  rock: diorama.rock,
  soil: diorama.soil,
  water: diorama.water,
  wheat: diorama.wheat,
  corn: diorama.grass,
  pumpkin: diorama.accent,
  carrot: diorama.grass,
  barnWall: ui["ink-dim"],
  barnRoof: ui["surface-3"],
  brass: diorama.sun,
  pad: diorama.rock,
  foliage: diorama.grass,
  trunk: diorama.soil,
  windmillTower: diorama.rock,
  windmillBlade: ui["ink-dim"],
  pandaWhite: ui.ink,
  pandaBlack: ui.surface,
  pandaDark: ui.bg,
  pandaHat: diorama.wheat,
  cursor: diorama.accent,
  timber: diorama.soil,
  crate: diorama.wheat,
  awningRed: diorama.accent,
  awningBlue: diorama.skyTop,
  awningGold: diorama.sun,
  wall: ui["ink-dim"],
  roof: ui["surface-3"],
  stone: diorama.rock,
  lighthouse: ui.ink,
  lighthouseCap: diorama.accent,
  lamp: diorama.sun,
  dome: ui.ink,
  hedge: diorama.grass,
  suggestedRing: diorama.sun,
  highlightRing: diorama.accent,
});

export type WorldColorRole = keyof typeof WORLD_COLORS;
