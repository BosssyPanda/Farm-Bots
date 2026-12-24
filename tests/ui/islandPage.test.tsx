import { act, fireEvent, screen, within } from "@testing-library/react";
import { renderWithKit as render, renderWithLiveKit } from "./lib/fixtureKitProvider";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import IslandPage, { dynamicParams, generateMetadata, generateStaticParams } from "@/app/island/[id]/page";
import { SHELL_COPY } from "@/components/screens/copy";
import { ISLAND_COPY } from "@/components/screens/island/copy";
import { IslandScreen } from "@/components/screens/island/IslandScreen";
import { KIT_COPY, islandKicker } from "@/components/screens/kit/copy";
import { KIT_ISLAND_COPY } from "@/components/screens/kitIsland/copy";
import styles from "@/components/screens/shell.module.css";
import { useCockpitStore } from "@/lib/stores/cockpit";
import { usePlainStage } from "@/lib/stores/plainStage";
import { INTRO_COPY, ISLAND_INTROS } from "@/lib/ui/islandIntro";
import { setTestKit } from "./lib/kitMock";
import { ISLAND_IDS, getIsland, resetAvailability, setPlayable } from "./lib/registryMock";
import { fakeSaveStore, freshSave, kitWithStore, snapshotOf, withConcept, withObjective } from "./lib/runFixtures";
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
  vi.unstubAllEnvs();
});

const paramsOf = (id: string): { params: Promise<{ id: string }> } => ({ params: Promise.resolve({ id }) });
const NOT_FOUND = { digest: expect.stringMatching(/;404$/) };

describe("/island/[id] routing", () => {
  it("prerenders exactly the 9 islands and answers 404 for any other id", async () => {
    expect(generateStaticParams()).toEqual(ISLAND_IDS.map((id) => ({ id })));
    expect(dynamicParams).toBe(false);
    await expect(IslandPage(paramsOf("not-an-island"))).rejects.toMatchObject(NOT_FOUND);
    await expect(generateMetadata(paramsOf("not-an-island"))).rejects.toMatchObject(NOT_FOUND);
  });

  it("titles the page after the island", async () => {
    await expect(generateMetadata(paramsOf("home-farm"))).resolves.toEqual({ title: "Home Farm · Aetherscript" });
    await expect(generateMetadata(paramsOf("hedge-maze"))).resolves.toEqual({ title: "Hedge Maze · Aetherscript" });
  });
});

describe("/island/home-farm: the Foreman's kit on the live kit (Update 5)", () => {
  it("shows the kit over the world with real runs: Home Farm is not coming soon, and no FIXTURE wording anywhere", async () => {
    const { container } = renderWithLiveKit(await IslandPage({ ...paramsOf("home-farm"), searchParams: Promise.resolve({ challenge: "first-sprout" }) }));
    expect(screen.queryByText(ISLAND_COPY.comingSoon)).toBeNull();
    expect(screen.queryByRole("navigation", { name: SHELL_COPY.navLabel })).toBeNull();
    const kit = container.querySelector<HTMLElement>('[data-kit-island="home-farm"] [data-kit-root]');
    if (kit === null) throw new Error("no kit over the island");
    expect(within(kit).getByText("Home Farm")).toBeInTheDocument();
    expect(within(kit).getAllByText("Plant wheat on just the 3 tiles east of Bossy.").length).toBeGreaterThan(0);
    const clipboard = screen.getByRole("complementary", { name: "Strategy.java" });
    expect(within(clipboard).queryByText(KIT_ISLAND_COPY.fixtureTag)).toBeNull();
    expect(within(clipboard).getByRole("status")).toHaveTextContent(KIT_ISLAND_COPY.statusReady);
    expect(screen.getByRole("button", { name: KIT_COPY.run })).toBeInTheDocument();
    expect(container.textContent ?? "").not.toMatch(/fixture/i);
    expect(screen.getByTestId("world-stage")).toBeInTheDocument();
  });
});

describe("which islands open: decided on the server, from the deployment", () => {
  const live = (id: string) => ({ ...paramsOf(id), searchParams: Promise.resolve({}) });

  it("on the public site (VERCEL_ENV exactly production) Market Town is closed for a new player: the page says what is missing, no kit", async () => {
    vi.stubEnv("VERCEL_ENV", "production");
    const { container, unmount } = renderWithLiveKit(await IslandPage(live("market-town")));
    expect(await screen.findByText("Opens after 9 of 12 lesson challenges on Home Farm. You have 0.")).toBeInTheDocument();
    expect(screen.queryByText(ISLAND_COPY.comingSoon)).toBeNull();
    expect(container.querySelector("[data-kit-island]")).toBeNull();
    // The 3D stage hears it from the page, so it shows no loading picture over the closed page; leaving the page takes it back.
    expect(usePlainStage.getState().closed).toBe("market-town");
    unmount();
    expect(usePlainStage.getState().closed).toBeNull();
  });

  it("on the public site Market Town opens for a save the chain has opened it for", async () => {
    vi.stubEnv("VERCEL_ENV", "production");
    const save = freshSave();
    setTestKit(kitWithStore(fakeSaveStore(snapshotOf({ ...save, unlocks: { ...save.unlocks, islands: ["home-farm", "market-town"] } }))));
    const { container } = render(await IslandPage(live("market-town")));
    expect(screen.queryByText(/^Opens after/)).toBeNull();
    expect(container.querySelector('[data-kit-island="market-town"]')).not.toBeNull();
    expect(usePlainStage.getState().closed).toBeNull();
  });

  it("on production Home Farm (live true) still opens: its greeting is up, and it is not coming soon", async () => {
    vi.stubEnv("VERCEL_ENV", "production");
    renderWithLiveKit(await IslandPage(live("home-farm")));
    expect(screen.queryByText(ISLAND_COPY.comingSoon)).toBeNull();
    expect(screen.getByText(ISLAND_INTROS["home-farm"]?.[0] ?? "")).toBeInTheDocument();
    expect(screen.getByText(INTRO_COPY.speaker)).toBeInTheDocument();
  });

  it.each([["development", undefined], ["a preview", "preview"], ["a local build", ""]])("in %s Market Town opens the kit, named from its own data, with its own lesson and no greeting", async (_where, env) => {
    if (env !== undefined) vi.stubEnv("VERCEL_ENV", env);
    const { container } = renderWithLiveKit(await IslandPage(live("market-town")));
    expect(screen.queryByText(ISLAND_COPY.comingSoon)).toBeNull();
    const kit = container.querySelector<HTMLElement>('[data-kit-island="market-town"]');
    if (kit === null) throw new Error("no kit over Market Town");
    expect(within(kit).getAllByText("Market Town").length).toBeGreaterThan(0);
    expect(within(kit).getAllByText(islandKicker(2)).length).toBeGreaterThan(0);
    expect(kit).toHaveAttribute("data-lesson-step", expect.stringMatching(/^B2\.2\.2\//));
    expect(screen.queryByText(ISLAND_INTROS["home-farm"]?.[0] ?? "")).toBeNull();
  });

  it("an island with no game screen stays coming soon everywhere, a preview included", async () => {
    vi.stubEnv("VERCEL_ENV", "preview");
    render(await IslandPage(paramsOf("signal-lighthouse")));
    expect(screen.getByText(ISLAND_COPY.comingSoon)).toBeInTheDocument();
  });
});

describe("a coming-soon island", () => {
  it("shows only its name, its goal in quotes, Coming soon and a link back to the map", async () => {
    vi.stubEnv("VERCEL_ENV", "production");
    render(await IslandPage(paramsOf("signal-lighthouse")));
    const main = screen.getByRole("main");
    const card = within(main).getByRole("region", { name: "Signal Lighthouse" });
    expect(within(card).getByRole("heading", { level: 1, name: "Signal Lighthouse" })).toBeInTheDocument();
    expect(within(card).getByText(`“${getIsland("signal-lighthouse").goal}”`)).toBeInTheDocument();
    expect(within(card).getByText(ISLAND_COPY.comingSoon)).toBeInTheDocument();
    expect(within(card).getByRole("link", { name: ISLAND_COPY.backLabel })).toHaveAttribute("href", "/map");
    expect(screen.queryByText(SHELL_COPY.fixtureChip)).toBeNull();
  });

  it("has no concepts, no cockpit slots and no 3D scene: a still picture of the island is behind it", async () => {
    const { container } = render(await IslandPage(paramsOf("signal-lighthouse")));
    expect(screen.queryByRole("region", { name: ISLAND_COPY.concepts })).toBeNull();
    expect(screen.queryByRole("button", { name: ISLAND_COPY.concepts })).toBeNull();
    expect(container.querySelector("[data-slot]")).toBeNull();
    expect(container.querySelectorAll('[data-testid="world-stage"]')).toHaveLength(0);
  });
});

describe("the full island screen, as a playable island without a kit screen shows it", () => {
  it("is what /island/<id> shows for a playable island the kit gate does not hold", async () => {
    setPlayable("signal-lighthouse");
    render(await IslandPage(paramsOf("signal-lighthouse")));
    expect(screen.getByRole("region", { name: ISLAND_COPY.concepts })).toBeInTheDocument();
    expect(screen.queryByText(ISLAND_COPY.comingSoon)).toBeNull();
  });

  it("puts the island bar and the Concepts column in the left slot as panels, with no scene of its own", async () => {
    setPlayable("home-farm");
    const { container } = render(<IslandScreen island={getIsland("home-farm")} />);
    const slot = container.querySelector<HTMLElement>('[data-slot="left"]');
    if (!slot) throw new Error("no left slot");
    const bar = slot.querySelector<HTMLElement>('[data-panel="island-bar"]');
    expect(bar?.className).toContain(styles.panel);
    expect(within(slot).getByRole("link", { name: ISLAND_COPY.backLabel })).toHaveAttribute("href", "/map");
    expect(within(slot).getByRole("heading", { level: 1, name: "Home Farm" })).toBeInTheDocument();
    expect(within(slot).getByText("“Fields won't plant themselves.”")).toBeInTheDocument();
    expect(slot.querySelector('svg[data-progress="0/12"]')).not.toBeNull();
    expect(within(slot).getByText("0 of 12 concepts done")).toBeInTheDocument();
    const column = within(slot).getByRole("region", { name: ISLAND_COPY.concepts });
    expect(column.className).toContain(styles.panel);
    expect(within(screen.getByRole("banner")).queryByRole("heading")).toBeNull();
    expect(container.querySelectorAll('[data-testid="world-stage"]')).toHaveLength(1);
  });

  it("lists the island's concepts with code, working title and status", async () => {
    setPlayable("home-farm");
    render(<IslandScreen island={getIsland("home-farm")} />);
    const column = screen.getByRole("region", { name: ISLAND_COPY.concepts });
    const rows = within(column).getAllByRole("listitem");
    expect(rows).toHaveLength(12);
    expect(rows[0]).toHaveTextContent("B1.1.1");
    expect(rows[0]).toHaveTextContent("Problem specification");
    expect(rows[0]).toHaveTextContent(ISLAND_COPY.status["not-started"]);
    expect(within(column).getByText(SHELL_COPY.fixtureChip)).toBeInTheDocument();
    expect(within(column).getByText(SHELL_COPY.fixtureTabOnly)).toBeInTheDocument();
  });

  it("reads each concept's status and the bar's count from the save store", async () => {
    setPlayable("home-farm");
    let save = withObjective(freshSave(), "first-sprout", { status: "passed" });
    save = withObjective(save, "sweep-the-field", {});
    save = withConcept(save, "B2.3.4", { credits: 3, mastered: true });
    setTestKit(kitWithStore(fakeSaveStore(snapshotOf(save))));
    const { container } = render(<IslandScreen island={getIsland("home-farm")} />);
    const rows = within(screen.getByRole("region", { name: ISLAND_COPY.concepts })).getAllByRole("listitem");
    const status = (code: string): string | null =>
      rows.find((row) => row.textContent?.includes(code))?.querySelector("[data-status]")?.getAttribute("data-status") ?? null;
    expect(["B1.1.1", "B2.1.2", "B2.3.1", "B2.3.3", "B2.3.4"].map(status)).toEqual(["not-started", "not-started", "done", "in-progress", "mastered"]);
    expect(rows.find((row) => row.textContent?.includes("B2.3.4"))).toHaveTextContent(ISLAND_COPY.status.mastered);
    expect(container.querySelector('svg[data-progress="2/12"]')).not.toBeNull();
    expect(screen.getByText("2 of 12 concepts done")).toBeInTheDocument();
  });

  it("claims no status and no count while the save would not load", async () => {
    setPlayable("home-farm");
    const corrupt = { error: { code: "bad-json" as const, message: "the save is not JSON" }, backupKey: null };
    setTestKit(kitWithStore(fakeSaveStore(snapshotOf(null, { corrupt }))));
    const { container } = render(<IslandScreen island={getIsland("home-farm")} />);
    const column = screen.getByRole("region", { name: ISLAND_COPY.concepts });
    for (const word of Object.values(ISLAND_COPY.status)) expect(within(column).queryByText(word)).toBeNull();
    expect(container.querySelector('svg[data-progress="unknown"]')).not.toBeNull();
    expect(screen.queryByText(/concepts done/)).toBeNull();
    expect(within(screen.getByRole("banner")).getByRole("alert")).toBeInTheDocument();
  });

  it("lets the keyboard scroll the column: a focusable region named by its heading, with the inset focus ring", async () => {
    setPlayable("home-farm");
    render(<IslandScreen island={getIsland("home-farm")} />);
    const column = screen.getByRole("region", { name: ISLAND_COPY.concepts });
    expect(column).toHaveAttribute("tabindex", "0");
    expect(column.className).toContain("overflow-y-auto");
    expect(column.className).toContain("focus-visible:focus-ring-inset");
    expect(column.className).not.toMatch(/focus-visible:focus-ring(\s|$)/);
    column.focus();
    expect(column).toHaveFocus();
  });

  it("opens the column as a drawer below 1440 px with the Concepts button, and Escape closes it", async () => {
    setPlayable("signal-lighthouse");
    render(await IslandPage(paramsOf("signal-lighthouse")));
    const toggle = screen.getByRole("button", { name: ISLAND_COPY.concepts });
    const column = screen.getByRole("region", { name: ISLAND_COPY.concepts });
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    expect(toggle).toHaveAttribute("aria-controls", column.id);
    expect(column.className).toContain("max-wide:hidden");
    expect(column.className).toContain("max-wide:z-(--fb-z-overlay)");
    expect(toggle.parentElement?.className).toContain("wide:hidden");
    expect(toggle.parentElement?.className).toContain(styles.interactive);
    fireEvent.click(toggle);
    expect(useCockpitStore.getState().drawerOpen).toBe(true);
    expect(toggle).toHaveAttribute("aria-expanded", "true");
    expect(column.className).not.toContain("max-wide:hidden");
    expect(within(column).getByRole("button", { name: ISLAND_COPY.closeConcepts })).toHaveFocus();
    fireEvent.keyDown(column, { key: "Escape" });
    expect(useCockpitStore.getState().drawerOpen).toBe(false);
    expect(toggle).toHaveFocus();
  });

  it("closes the drawer when the player leaves the island", async () => {
    setPlayable("home-farm");
    const { unmount } = render(<IslandScreen island={getIsland("home-farm")} />);
    act(() => useCockpitStore.setState({ drawerOpen: true }));
    unmount();
    expect(useCockpitStore.getState().drawerOpen).toBe(false);
  });
});
