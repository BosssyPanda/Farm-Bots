import { act, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { renderWithKit as render } from "./lib/fixtureKitProvider";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import MapPage, { metadata } from "@/app/map/page";
import { MapSky } from "@/components/world/map/MapSky";
import { MAP_COPY, islandLinkName } from "@/components/screens/map/copy";
import { WHEEL_QUIET_MS, wheelWay } from "@/components/screens/map/useMapSteering";
import { useMapView } from "@/lib/stores/mapView";
import { setMotionOverride } from "@/lib/stores/settings";
import { islandConceptCodes } from "@/lib/ui/concepts";
import { setTestKit } from "./lib/kitMock";
import { ISLAND_IDS, resetAvailability, setPlayable } from "./lib/registryMock";
import { fakeSaveStore, freshSave, kitWithStore, snapshotOf, withConcept } from "./lib/runFixtures";
import { resetShellState, stubShellGlobals } from "./lib/shellEnv";

const router = vi.hoisted(() => ({ push: vi.fn() }));

vi.mock("@/lib/audio/bus", () => ({ getAudioBus: () => ({ playSfx: () => undefined, unlock: async () => "running" }) }));
vi.mock("@/components/screens/worldStage", () => import("./lib/worldStageMock"));
vi.mock("@/components/world/islands/registry", () => import("./lib/registryMock"));
vi.mock("@/lib/ui/run/kit", async (importOriginal) => (await import("./lib/kitMock")).kitModule(importOriginal));
vi.mock("next/font/local", () => ({ default: (options: { readonly variable?: string }) => ({ className: "nf", variable: options.variable ?? "v", style: { fontFamily: "x" } }) }));
vi.mock("next/navigation", () => ({ useRouter: () => router }));

const map = () => useMapView.getState();
const resetMap = (): void => useMapView.setState({ order: [], at: null, to: null, way: 1, phase: "opening", wish: null, flight: 2 });
const land = (): void => act(() => map().arrived());
const row = () => within(screen.getByRole("navigation", { name: MAP_COPY.islandsLabel }));
const numberButton = (index: number): HTMLElement => row().getAllByRole("button")[index];
const playLink = (): HTMLElement | null => document.querySelector<HTMLElement>("[data-play]");
const wheel = (deltaY: number, deltaX = 0, timeStamp?: number): void => {
  const event = new WheelEvent("wheel", { deltaY, deltaX, bubbles: true });
  if (timeStamp !== undefined) Object.defineProperty(event, "timeStamp", { value: timeStamp });
  act(() => void window.dispatchEvent(event));
};

/** Opens the map (every island playable; with `soon` the public site's rule: all 9 are live, and only Home Farm is open for a new player) and lets the 3D half land. */
function openMap({ soon = false }: { soon?: boolean } = {}): void {
  if (soon) vi.stubEnv("VERCEL_ENV", "production");
  else setPlayable(...ISLAND_IDS);
  render(<MapPage />);
  land();
}

beforeEach(() => {
  stubShellGlobals();
  resetMap();
});

afterEach(() => {
  resetShellState();
  resetAvailability();
  vi.unstubAllEnvs();
  router.push.mockReset();
});

describe("the map opens on the island the save suggests", () => {
  it("lists the 9 islands in unlock order, marks the one on show, and signs it with name, progress and Play", async () => {
    openMap();
    expect(metadata.title).toBe(MAP_COPY.pageTitle);
    expect(map().order).toEqual(ISLAND_IDS);
    expect(map().at).toBe("home-farm");
    const buttons = row().getAllByRole("button");
    expect(buttons).toHaveLength(9);
    expect(buttons.map((button) => button.closest("li")?.getAttribute("data-island"))).toEqual(ISLAND_IDS);
    expect(buttons.filter((button) => button.getAttribute("aria-current") === "true")).toEqual([buttons[0]]);
    expect(buttons[0]).toHaveAccessibleName("1, Home Farm, Next, 0 of 12 concepts done, suggested next");
    expect(await screen.findByRole("heading", { name: "Home Farm" })).toBeInTheDocument();
    expect(screen.getByText("0 of 12 concepts done")).toBeInTheDocument();
    expect(playLink()).toHaveAttribute("href", "/island/home-farm");
    expect(playLink()).toHaveAccessibleName("Play, Home Farm");
  });

  it("opens on the island the player comes from, not the suggested one", () => {
    useMapView.setState({ at: "hedge-maze" });
    openMap();
    expect(map().at).toBe("hedge-maze");
    expect(numberButton(7)).toHaveAttribute("aria-current", "true");
  });

  it("does not open before the save is read, so the first visit lands on its suggested island", () => {
    let save = freshSave();
    for (const code of islandConceptCodes("home-farm")) save = withConcept(save, code, { mastered: true });
    setPlayable(...ISLAND_IDS);
    setTestKit(kitWithStore(fakeSaveStore(snapshotOf(save))));
    render(<MapPage />);
    expect(map().at).toBe("market-town");
  });

  it("announces the island on show, politely", async () => {
    openMap();
    // Two polite lines live on the map: the island's own (for screen readers only) and the sun sign's.
    const status = screen.getAllByRole("status").find((line) => line.classList.contains("sr-only"));
    if (status === undefined) throw new Error("no line for the island on show");
    expect(status).toHaveAttribute("aria-live", "polite");
    expect(status).toHaveTextContent(/^Home Farm, Next, 0 of 12 concepts done/);
    act(() => map().goTo("market-town"));
    land();
    await waitFor(() => expect(status).toHaveTextContent(/^Market Town/));
  });
});

describe("Play", () => {
  it("sends the camera down and opens the island's page at once; a modified click is left to the browser", async () => {
    openMap();
    const link = await waitFor(() => {
      const found = playLink();
      if (!found) throw new Error("no Play yet");
      return found;
    });
    fireEvent.click(link, { metaKey: true });
    expect(router.push).not.toHaveBeenCalled();
    expect(map().phase).toBe("here");
    fireEvent.click(link);
    expect(map().phase).toBe("entering");
    expect(router.push).toHaveBeenCalledExactlyOnceWith("/island/home-farm");
  });

  it("a click on a sign that is leaving does nothing: only the sign at rest plays", async () => {
    openMap();
    const link = await waitFor(() => {
      const found = playLink();
      if (!found) throw new Error("no Play yet");
      return found;
    });
    act(() => map().step(1));
    expect(map().phase).toBe("flying");
    fireEvent.click(link);
    expect(router.push).not.toHaveBeenCalled();
    expect(map().phase).toBe("flying");
  });

  it("tells the 3D map which islands are closed (the same ones the signs call closed)", async () => {
    openMap({ soon: true });
    await screen.findByRole("heading", { name: "Home Farm" });
    const closed = useMapView.getState().closed;
    expect(closed).not.toContain("home-farm");
    expect(closed).toContain("market-town");
    expect(closed).toHaveLength(ISLAND_IDS.length - 1);
  });

  it("is missing on an island the chain has not opened, which shows the lock and what is missing", async () => {
    openMap({ soon: true });
    expect(await screen.findByRole("heading", { name: "Home Farm" })).toBeInTheDocument();
    act(() => map().goTo("market-town"));
    land();
    expect(await screen.findByRole("heading", { name: "Market Town" })).toBeInTheDocument();
    expect(playLink()).toBeNull();
    const missing = "Opens after 9 of 12 lesson challenges on Home Farm. You have 0.";
    expect(screen.getByText(missing, { selector: "p" })).toBeInTheDocument();
    expect(screen.queryByText(MAP_COPY.comingSoonTag)).toBeNull();
    expect(numberButton(1).querySelector('svg[data-icon="lock"]')).not.toBeNull();
    expect(numberButton(1)).toHaveAccessibleName(`2, ${islandLinkName({ name: "Market Town", done: 0, total: 5, suggested: false, hlOnly: false, locked: true, comingSoon: false, chainSentence: missing })}`);
  });
});

describe("flying: arrows, the row and the wish", () => {
  it("shows an arrow to each neighbour with its name, and none past the first and the last island", () => {
    openMap();
    const arrows = (): HTMLElement[] => [...document.querySelectorAll<HTMLElement>("[data-way]")];
    expect(arrows().map((arrow) => arrow.dataset.way)).toEqual(["next"]);
    act(() => map().goTo("market-town"));
    land();
    expect(arrows().map((arrow) => arrow.dataset.way)).toEqual(["back", "next"]);
    expect(arrows()[0]).toHaveAccessibleName(/^Home Farm/);
    expect(arrows()[1]).toHaveAccessibleName(/^Clockwork Workshop/);
    act(() => map().goTo("observatory"));
    land();
    expect(arrows().map((arrow) => arrow.dataset.way)).toEqual(["back"]);
  });

  it("flies on an arrow press and on a number press, and keeps the latest wish while flying", () => {
    openMap();
    fireEvent.click(document.querySelector<HTMLElement>('[data-way="next"]') as HTMLElement);
    expect(map()).toMatchObject({ phase: "flying", to: "market-town", way: 1 });
    expect(numberButton(1)).toHaveAttribute("aria-current", "true");
    fireEvent.click(numberButton(4));
    fireEvent.click(numberButton(2));
    expect(map()).toMatchObject({ to: "market-town", wish: "clockwork-workshop" });
    expect(numberButton(2)).toHaveAttribute("aria-current", "true");
    land();
    expect(map()).toMatchObject({ at: "market-town", to: "clockwork-workshop", phase: "flying" });
  });

  it("shows the green tick on a finished island", () => {
    let save = freshSave();
    for (const code of islandConceptCodes("home-farm")) save = withConcept(save, code, { mastered: true });
    setPlayable(...ISLAND_IDS);
    setTestKit(kitWithStore(fakeSaveStore(snapshotOf(save))));
    render(<MapPage />);
    land();
    expect(numberButton(0).querySelector('svg[data-icon="check"]')).not.toBeNull();
    expect(numberButton(1).querySelector('svg[data-icon="check"]')).toBeNull();
  });

  it("keeps the keyboard focus when the sign it was on leaves", async () => {
    openMap();
    const link = await waitFor(() => {
      const found = playLink();
      if (!found) throw new Error("no Play yet");
      return found;
    });
    link.focus();
    act(() => map().goTo("market-town"));
    expect(document.activeElement).toBe(numberButton(1));
  });
});

describe("the wheel", () => {
  it("reads the stronger axis, up-down or sideways", () => {
    expect(wheelWay(0, 100)).toBe(1);
    expect(wheelWay(-80, 5)).toBe(-1);
    expect(wheelWay(2, 1)).toBeNull();
  });

  it("makes 1 flight of 1 swipe, however long its run-out, and listens again only after the landing and a quiet wheel", () => {
    openMap();
    // a trackpad swipe: 20 events 16 ms apart, longer than the flight is allowed to ask twice
    for (let i = 0; i < 20; i += 1) wheel(60 - i * 2, 0, 1000 + i * 16);
    expect(map()).toMatchObject({ phase: "flying", to: "market-town", wish: null });
    land();
    // landed, but the wheel was not quiet: the run-out goes on
    wheel(5, 0, 1000 + 20 * 16 + 10);
    expect(map().phase).toBe("here");
    // quiet for WHEEL_QUIET_MS: a new notch counts
    wheel(100, 0, 1000 + 20 * 16 + 10 + WHEEL_QUIET_MS + 1);
    expect(map()).toMatchObject({ phase: "flying", to: "clockwork-workshop" });
  });

  it("leaves a pinch zoom (wheel with ctrl) and a cmd-scroll alone", () => {
    openMap();
    for (const flags of [{ ctrlKey: true }, { metaKey: true }]) {
      act(() => void window.dispatchEvent(new WheelEvent("wheel", { deltaY: 100, bubbles: true, ...flags })));
      expect(map().phase).toBe("here");
    }
  });

  it("does not listen over a text field or a dialog", () => {
    openMap();
    const input = document.createElement("input");
    document.body.append(input);
    act(() => void input.dispatchEvent(new WheelEvent("wheel", { deltaY: 100, bubbles: true })));
    input.remove();
    expect(map().phase).toBe("here");
  });
});

describe("the keys", () => {
  const press = (key: string, target: EventTarget = window): void => {
    act(() => void target.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true })));
  };

  it("Right and Down go on, Left and Up go back", () => {
    useMapView.setState({ at: "clockwork-workshop" });
    openMap();
    press("ArrowRight");
    expect(map().to).toBe("harbor-warehouse");
    land();
    press("ArrowUp");
    expect(map().to).toBe("clockwork-workshop");
    land();
    press("ArrowLeft");
    expect(map().to).toBe("market-town");
    land();
    press("ArrowDown");
    expect(map().to).toBe("clockwork-workshop");
  });

  it("1 to 9 fly straight to that island, in 1 flight whatever the distance", () => {
    openMap();
    press("7");
    expect(map()).toMatchObject({ phase: "flying", to: "windmill-works", wish: null });
    press("0");
    press("x");
    expect(map().wish).toBeNull();
  });

  it("Enter plays the island on show once; with the Play link focused only the link acts, never both", async () => {
    openMap();
    press("Enter");
    expect(router.push).toHaveBeenCalledExactlyOnceWith("/island/home-farm");
    expect(map().phase).toBe("entering");
    press("Enter");
    expect(router.push).toHaveBeenCalledTimes(1);
  });

  it("leaves Enter to a focused button or link, and does nothing on a closed island", async () => {
    openMap();
    const link = await waitFor(() => {
      const found = playLink();
      if (!found) throw new Error("no Play yet");
      return found;
    });
    press("Enter", link);
    expect(router.push).not.toHaveBeenCalled();
    press("Enter", numberButton(2));
    expect(router.push).not.toHaveBeenCalled();
  });

  it("does not play a closed island with Enter", async () => {
    openMap({ soon: true });
    act(() => map().goTo("market-town"));
    land();
    await screen.findByRole("heading", { name: "Market Town" });
    press("Enter");
    expect(router.push).not.toHaveBeenCalled();
    expect(map().phase).toBe("here");
  });

  it("stays quiet while a text field has the focus, and at the end of the line", () => {
    openMap();
    const input = document.createElement("input");
    document.body.append(input);
    press("ArrowRight", input);
    input.remove();
    expect(map().phase).toBe("here");
    press("ArrowLeft");
    expect(map().phase).toBe("here");
  });
});

describe("the owner's choice of flight", () => {
  it("flies behind Bossy, and the buttons to try the flights are gone", () => {
    expect(useMapView.getInitialState().flight).toBe(2);
    openMap();
    expect(screen.queryByRole("group", { name: "Flight" })).toBeNull();
  });
});

describe("reduced motion", () => {
  it("still shows the sign of the island on show, without a swing", async () => {
    setMotionOverride("reduce");
    openMap();
    expect(await screen.findByRole("heading", { name: "Home Farm" })).toBeInTheDocument();
    act(() => map().goTo("market-town"));
    land();
    expect(await screen.findByRole("heading", { name: "Market Town" })).toBeInTheDocument();
  });
});

describe("Back and a direct open", () => {
  it("opens again on the island the player left by Play, in the opening phase, when the map comes back", () => {
    const first = render(<MapPage />);
    land();
    act(() => map().goTo("harbor-warehouse"));
    land();
    act(() => map().enter());
    first.unmount();
    // the island page reports where it stands, then Back mounts the map again
    act(() => map().visit("harbor-warehouse"));
    render(<MapPage />);
    expect(map()).toMatchObject({ at: "harbor-warehouse", phase: "opening" });
    land();
    expect(numberButton(3)).toHaveAttribute("aria-current", "true");
  });
});

describe("without WebGL (the sky stands in for the canvas)", () => {
  it("reports the landing at once, so the signs, the wheel and Play work on a plain sky", async () => {
    setPlayable(...ISLAND_IDS);
    render(
      <>
        <MapPage />
        <MapSky />
      </>,
    );
    expect(map().phase).toBe("here");
    expect(await screen.findByRole("heading", { name: "Home Farm" })).toBeInTheDocument();
    act(() => map().goTo("market-town"));
    expect(map()).toMatchObject({ phase: "here", at: "market-town" });
    wheel(100, 0, 5000);
    expect(map().at).toBe("clockwork-workshop");
  });
});
