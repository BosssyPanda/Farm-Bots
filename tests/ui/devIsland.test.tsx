import { screen, within } from "@testing-library/react";
import { renderWithKit as render } from "./lib/fixtureKitProvider";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import DevIslandPage, { dynamicParams, generateMetadata, generateStaticParams } from "@/app/dev/island/[id]/page";
import { arrangementParam } from "@/components/screens/arrangement";
import { SHELL_COPY } from "@/components/screens/copy";
import { ISLAND_COPY } from "@/components/screens/island/copy";
import { KIT_COPY, islandKicker } from "@/components/screens/kit/copy";
import { KIT_ISLAND_COPY } from "@/components/screens/kitIsland/copy";
import { islandAvailability } from "@/lib/ui/availability";
import { ISLAND_IDS, getIsland, resetAvailability } from "./lib/registryMock";
import { resetShellState, stubShellGlobals } from "./lib/shellEnv";

vi.mock("next/font/local", () => {
  const slugs: Readonly<Record<string, string>> = {
    "--font-display": "pixelify-sans",
    "--font-mono": "jetbrains-mono",
    "--font-fraunces": "fraunces",
    "--font-instrument-sans": "instrument-sans",
    "--font-fredoka": "fredoka",
  };
  return {
    default: (options: { readonly variable?: string }) => {
      const slug = slugs[options.variable ?? ""] ?? "font";
      return { className: `nf-${slug}`, variable: `nf-var-${slug}`, style: { fontFamily: slug } };
    },
  };
});
vi.mock("@/lib/audio/bus", () => ({ getAudioBus: () => ({ playSfx: () => undefined, unlock: async () => "running" }) }));
vi.mock("@/components/screens/worldStage", () => import("./lib/worldStageMock"));
vi.mock("@/components/world/islands/registry", () => import("./lib/registryMock"));
/** Every island has a game screen now. These tests still cover the full screen of an island without one, so Signal Lighthouse is taken off the kit list here. */
vi.mock("@/components/screens/kitIsland/kitIslands", async (importOriginal) => {
  const real = await importOriginal<typeof import("@/components/screens/kitIsland/kitIslands")>();
  const ids = real.KIT_ISLAND_IDS.filter((id) => id !== "signal-lighthouse");
  return { ...real, KIT_ISLAND_IDS: ids, hasKitScreen: (id: string) => (ids as readonly string[]).includes(id) };
});
vi.mock("@/lib/ui/run/kit", async (importOriginal) => (await import("./lib/kitMock")).kitModule(importOriginal));

beforeEach(() => {
  stubShellGlobals();
});

afterEach(() => {
  resetShellState();
  resetAvailability();
});

type Search = Readonly<Record<string, string | string[] | undefined>>;

function propsOf(id: string, search: Search = {}): { params: Promise<{ id: string }>; searchParams: Promise<Search> } {
  return { params: Promise.resolve({ id }), searchParams: Promise.resolve(search) };
}

describe("/dev/island/[id], the private full island screen", () => {
  it("exists for the 9 registry islands only and is labelled a dev page, kept out of search", async () => {
    expect(generateStaticParams()).toEqual(ISLAND_IDS.map((id) => ({ id })));
    expect(dynamicParams).toBe(false);
    await expect(generateMetadata(propsOf("home-farm"))).resolves.toEqual({
      title: "Home Farm | Farm Bots dev",
      robots: { index: false, follow: false },
    });
    await expect(DevIslandPage(propsOf("not-an-island"))).rejects.toMatchObject({ digest: expect.stringMatching(/;404$/) });
  });

  it("shows Home Farm as the Foreman's kit over its world: no top bar, no Concepts column, a FIXTURE run", async () => {
    const { container } = render(await DevIslandPage(propsOf("home-farm")));
    expect(screen.queryByRole("navigation", { name: SHELL_COPY.navLabel })).toBeNull();
    expect(screen.queryByText(ISLAND_COPY.devPage)).toBeNull();
    expect(screen.queryByRole("region", { name: ISLAND_COPY.concepts })).toBeNull();
    const kit = container.querySelector<HTMLElement>('[data-kit-island="home-farm"] [data-kit-root]');
    if (kit === null) throw new Error("no kit over the island");
    expect(within(kit).getByText("Home Farm")).toBeInTheDocument();
    expect(within(kit).getByText(islandKicker(1))).toBeInTheDocument();
    const clipboard = screen.getByRole("complementary", { name: "Strategy.java" });
    expect(within(clipboard).getByText(KIT_ISLAND_COPY.fixtureTag)).toBeInTheDocument();
    expect(within(clipboard).getByRole("status")).toHaveTextContent(KIT_ISLAND_COPY.statusReady);
    expect(screen.getByRole("button", { name: KIT_COPY.run })).toBeInTheDocument();
    expect(screen.getByTestId("world-stage")).toBeInTheDocument();
  });

  it("shows the full screen for any island without a game screen, coming soon or not: the bar and the Concepts column in the left slot", async () => {
    expect(islandAvailability(getIsland("signal-lighthouse"), [])).toBe("coming-soon");
    const { container } = render(await DevIslandPage(propsOf("signal-lighthouse")));
    const banner = screen.getByRole("banner");
    expect(within(banner).getByText(ISLAND_COPY.devPage)).toBeInTheDocument();
    expect(within(banner).getByText(SHELL_COPY.fixtureChip)).toBeInTheDocument();
    const slot = container.querySelector<HTMLElement>('[data-slot="left"]');
    if (!slot) throw new Error("no left slot");
    expect(within(slot).getByRole("heading", { level: 1, name: "Signal Lighthouse" })).toBeInTheDocument();
    expect(within(slot).getByRole("region", { name: ISLAND_COPY.concepts })).toBeInTheDocument();
    expect(screen.queryByText(ISLAND_COPY.comingSoon)).toBeNull();
    expect(container.querySelector(".ds")).toHaveAttribute("data-arrangement", "docked");
  });

  it("takes ?arrangement=floating or docked, and refuses anything else instead of ignoring it", async () => {
    const { container } = render(await DevIslandPage(propsOf("signal-lighthouse", { arrangement: "floating" })));
    expect(container.querySelector(".ds")).toHaveAttribute("data-arrangement", "floating");
    expect(arrangementParam(undefined)).toBeUndefined();
    expect(arrangementParam("docked")).toBe("docked");
    expect(() => arrangementParam("stacked")).toThrow(RangeError);
    expect(() => arrangementParam(["floating", "docked"])).toThrow(RangeError);
    await expect(DevIslandPage(propsOf("signal-lighthouse", { arrangement: "sideways" }))).rejects.toThrow(RangeError);
  });
});
