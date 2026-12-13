// @vitest-environment node
import { describe, expect, it } from "vitest";
import { WORLD_COLORS } from "@/components/world/palette";
import { diorama, ui } from "@/lib/design/tokens";

describe("WORLD_COLORS", () => {
  it("uses only design-token hexes", () => {
    const tokenHexes = new Set([...Object.values(diorama), ...Object.values(ui)]);
    for (const [role, hex] of Object.entries(WORLD_COLORS)) expect(tokenHexes.has(hex), `${role} ${hex}`).toBe(true);
  });

  it("keeps the hexes the brief names", () => {
    expect(WORLD_COLORS.sun).toBe("#FFD27A");
    expect([WORLD_COLORS.hemisphereSky, WORLD_COLORS.hemisphereGround]).toEqual(["#8FB8DE", "#6E9F45"]);
    expect([WORLD_COLORS.skyTop, WORLD_COLORS.skyHorizon, WORLD_COLORS.fog]).toEqual(["#8FB8DE", "#F4D9B0", "#F4D9B0"]);
    expect([WORLD_COLORS.grass, WORLD_COLORS.rock, WORLD_COLORS.water, WORLD_COLORS.soil]).toEqual([
      "#6E9F45",
      "#8A7F73",
      "#3E8FB0",
      "#5A3B28",
    ]);
    expect([WORLD_COLORS.wheat, WORLD_COLORS.pumpkin, WORLD_COLORS.cursor]).toEqual(["#D8A84E", "#E0653C", "#E0653C"]);
  });

  it("draws the World Map's suggested ring in sun and its highlighted ring in accent, as the brief names", () => {
    expect([WORLD_COLORS.suggestedRing, WORLD_COLORS.highlightRing]).toEqual(["#FFD27A", "#E0653C"]);
  });
});
