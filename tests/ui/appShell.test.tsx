import { act, render, screen, within } from "@testing-library/react";
import type { ReactElement } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AppShell, type AppShellProps } from "@/components/screens/AppShell";
import { usePublishWorldInsets } from "@/components/screens/useWorldInsets";
import { SHELL_COPY } from "@/components/screens/copy";
import styles from "@/components/screens/shell.module.css";
import tokens from "@/lib/design/tokens.json";
import { selectWorldInsets, setColumnWidth, useCockpitStore, type WorldInsets } from "@/lib/stores/cockpit";
import { setMotionOverride, setTextScale } from "@/lib/stores/settings";
import { FakeResizeObserver } from "./lib/fakeResizeObserver";
import { resetShellState, stubShellGlobals } from "./lib/shellEnv";

vi.mock("next/font/local", () => ({ default: (options: { readonly variable?: string }) => ({ className: "nf", variable: options.variable ?? "v", style: { fontFamily: "x" } }) }));
vi.mock("@/lib/audio/bus", () => ({ getAudioBus: () => ({ playSfx: () => undefined, unlock: async () => "running" }) }));
vi.mock("@/components/screens/worldStage", () => import("./lib/worldStageMock"));

/** Border-box sizes the browser would report: the 56 px chrome and both slots at their token minimum. */
const MEASURED = { header: { height: 56 }, left: { width: 320 }, right: { width: 440 } };

function stubLayout(sizes: typeof MEASURED): void {
  vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(function measure(this: Element) {
    const slot = this.getAttribute("data-slot");
    const box = this.tagName === "HEADER" ? sizes.header : slot === "left" ? sizes.left : slot === "right" ? sizes.right : {};
    return { x: 0, y: 0, top: 0, left: 0, right: 0, bottom: 0, width: 0, height: 0, ...box, toJSON: () => ({}) } as DOMRect;
  });
}

beforeEach(() => {
  stubShellGlobals();
  stubLayout(MEASURED);
});

afterEach(() => {
  vi.restoreAllMocks();
  resetShellState();
});

/** What the browser can focus with Tab, in DOM order. */
const TABBABLE = 'a[href], button:not([disabled]), input, select, textarea, [tabindex]:not([tabindex="-1"])';
const GAME = "Game content";
const insets = () => selectWorldInsets(useCockpitStore.getState());

function renderShell(props: Omit<AppShellProps, "children"> = {}): ReturnType<typeof render> {
  const page: ReactElement = (
    <AppShell {...props}>
      <p>{GAME}</p>
    </AppShell>
  );
  return render(page);
}

const worldLayer = (container: HTMLElement): HTMLElement => {
  const layer = container.querySelector<HTMLElement>('div[data-layer="world"]');
  if (!layer) throw new Error("no world layer");
  return layer;
};

describe("AppShell frame", () => {
  it("puts the skip link first in the tab order, pointing at main#main", () => {
    const { container } = renderShell({ current: "map", barContent: <button type="button">Bar action</button> });
    const skip = screen.getByRole("link", { name: SHELL_COPY.skipLink });
    expect(container.querySelector(TABBABLE)).toBe(skip);
    expect(skip).toHaveAttribute("href", "#main");
    expect(skip.className).toContain("z-(--fb-z-overlay)");
    // Parked above the window, its shadow would reach into a page with no top bar (the kit, the title poster).
    expect(skip.className.split(/\s+/)).not.toContain("shadow-overlay");
    expect(skip.className.split(/\s+/)).toContain("focus:shadow-overlay");
    const main = screen.getByRole("main");
    expect(main).toHaveAttribute("id", "main");
    expect(main).toHaveAttribute("tabindex", "-1");
  });

  it("shows the top bar: the wordmark to /map, Map and Settings with the current page marked, and the slot", () => {
    renderShell({ current: "settings", barContent: <span>Bar slot</span> });
    const banner = screen.getByRole("banner");
    expect(within(banner).getByRole("link", { name: SHELL_COPY.wordmark })).toHaveAttribute("href", "/map");
    const nav = within(banner).getByRole("navigation", { name: SHELL_COPY.navLabel });
    const map = within(nav).getByRole("link", { name: SHELL_COPY.nav.map });
    const settings = within(nav).getByRole("link", { name: SHELL_COPY.nav.settings });
    expect(map).toHaveAttribute("href", "/map");
    expect(map).not.toHaveAttribute("aria-current");
    expect(settings).toHaveAttribute("href", "/settings");
    expect(settings).toHaveAttribute("aria-current", "page");
    expect(within(banner).getByText("Bar slot")).toBeInTheDocument();
  });

  it("leaves the top bar out on request (the title poster), and main starts at the window's top", () => {
    renderShell({ topBar: false });
    expect(screen.queryByRole("banner")).toBeNull();
    const main = screen.getByRole("main");
    expect(main).toContainElement(screen.getByText(GAME));
    expect(main.className).toContain(styles.noChrome);
  });

  it("below 1024 px keeps main visible with the notice inside it and hides the rest, in CSS alone", () => {
    const { container } = renderShell({ current: "map" });
    const main = screen.getByRole("main");
    const notice = main.querySelector('section[data-fb-notice="narrow-viewport"]');
    expect(notice).not.toBeNull();
    expect(within(main).getByRole("heading", { level: 1, name: SHELL_COPY.notice })).toBeInTheDocument();
    expect(notice?.className).toMatch(/(^|\s)laptop:hidden(\s|$)/);
    expect(main.className).not.toContain("hidden");
    expect(screen.getByText(GAME).closest("[data-game]")?.className).toBe(styles.game);
    expect(screen.getByRole("banner").className).toContain("max-laptop:hidden");
    expect(screen.getByRole("link", { name: SHELL_COPY.skipLink }).className).toContain("max-laptop:hidden");
    expect(worldLayer(container).className).toBe(styles.world);
  });
});

describe("AppShell layers", () => {
  it("orders the DOM skip link, header, main, world layer, each with its layer's class", () => {
    const { container } = renderShell({ current: "map", world: true });
    const root = container.querySelector<HTMLElement>(".ds");
    const order = [...(root?.children ?? [])].map((element) => element.tagName.toLowerCase());
    expect(order).toEqual(["a", "header", "main", "div"]);
    expect(screen.getByRole("banner").className).toContain(styles.chrome);
    expect(screen.getByRole("main").className).toContain(styles.panels);
    expect(within(worldLayer(container)).getByTestId("world-stage")).toBeInTheDocument();
  });

  it("keeps a page screen (settings) in the normal flow above the world layer instead of the panels layer", () => {
    renderShell({ current: "settings" });
    const main = screen.getByRole("main");
    expect(main.className).toContain(styles.flow);
    expect(main.className).not.toContain(styles.panels);
  });

  it("carries the tokens.json arrangement on the root, which only a dev page overrides", () => {
    const { container, unmount } = renderShell();
    expect(container.querySelector(".ds")).toHaveAttribute("data-arrangement", tokens.layout.shell.arrangement);
    unmount();
    const floating = renderShell({ arrangement: "floating" });
    expect(floating.container.querySelector(".ds")).toHaveAttribute("data-arrangement", "floating");
  });

  it("renders the left and right slots only when filled, as wide as the cockpit store's columns", () => {
    const { container, unmount } = renderShell({ world: true, left: <section>Left panel</section> });
    const game = container.querySelector<HTMLElement>("[data-game]");
    const left = container.querySelector<HTMLElement>('[data-slot="left"]');
    expect(left?.className).toBe(`${styles.slot} ${styles.left}`);
    expect(within(left as HTMLElement).getByText("Left panel")).toBeInTheDocument();
    expect(container.querySelector('[data-slot="right"]')).toBeNull();
    expect(game?.style.getPropertyValue("--fb-slot-left")).toBe(`${tokens.layout.cockpitColumnsPx.left[0]}px`);
    expect(game?.style.getPropertyValue("--fb-slot-right")).toBe("0px");
    act(() => setColumnWidth("left", 344));
    expect(game?.style.getPropertyValue("--fb-slot-left")).toBe("344px");
    unmount();
  });

  it("names the page brief's slots and renders none of them until a screen fills one", () => {
    const empty = renderShell({ world: true });
    expect(empty.container.querySelector("[data-slot]")).toBeNull();
    expect(empty.container.querySelector('[data-layer="hud"]')).toBeNull();
    empty.unmount();
    const { container } = renderShell({
      world: true,
      hud: { nameBadge: <span>Badge</span>, hint: <button type="button">Hint</button> },
      controlBar: <span>Bar</span>,
      codeCard: <span>Code</span>,
      runProgress: <span>Progress</span>,
      resultsCard: <span>Results</span>,
    });
    const slots = [...container.querySelectorAll("[data-slot]")].map((slot) => slot.getAttribute("data-slot"));
    expect(slots).toEqual(["hud-name-badge", "hud-hint", "control-bar", "code-card", "run-progress", "results-card"]);
    expect(container.querySelector('[data-slot="hud-counters"]')).toBeNull();
  });
});

describe("AppShell world insets", () => {
  it("reports what the docked chrome and slots cover, and zeros when the panels float", () => {
    const { unmount } = renderShell({ world: true, left: <section>L</section>, right: <section>R</section> });
    expect(insets()).toEqual({ top: 56, right: 440, bottom: 0, left: 320 });
    unmount();
    expect(insets()).toEqual({ top: 0, right: 0, bottom: 0, left: 0 });
    renderShell({ world: true, arrangement: "floating", left: <section>L</section> });
    expect(insets()).toEqual({ top: 0, right: 0, bottom: 0, left: 0 });
  });

  it("re-measures when the chrome or a slot resizes, e.g. a bigger text size", () => {
    renderShell({ world: true, left: <section>L</section> });
    expect(insets()).toEqual({ top: 56, right: 0, bottom: 0, left: 320 });
    stubLayout({ ...MEASURED, header: { height: 61.6 } });
    act(() => FakeResizeObserver.of(screen.getByRole("banner")).resize(1440, 61.6));
    expect(insets()).toEqual({ top: 61.6, right: 0, bottom: 0, left: 320 });
  });
});

describe("AppShell world insets from the screen itself", () => {
  function Hud({ given }: { readonly given: WorldInsets | null }): null {
    usePublishWorldInsets(given);
    return null;
  }

  function screenShell(given: WorldInsets | null): ReactElement {
    return (
      <AppShell world topBar={false} worldInsets="screen">
        <Hud given={given} />
      </AppShell>
    );
  }

  it("leaves them to a screen that draws its own HUD over the world, which publishes and clears them", () => {
    const { rerender, unmount } = render(screenShell({ top: 0, right: 440, bottom: 0, left: 0 }));
    expect(insets()).toEqual({ top: 0, right: 440, bottom: 0, left: 0 });
    rerender(screenShell({ top: 0, right: 64, bottom: 0, left: 0 }));
    expect(insets()).toEqual({ top: 0, right: 64, bottom: 0, left: 0 });
    rerender(screenShell(null));
    expect(insets()).toEqual({ top: 0, right: 0, bottom: 0, left: 0 });
    rerender(screenShell({ top: 0, right: 440, bottom: 0, left: 0 }));
    unmount();
    expect(insets()).toEqual({ top: 0, right: 0, bottom: 0, left: 0 });
  });
});

describe("AppShell text size and motion on <html>", () => {
  it("applies them while mounted, follows changes, and removes both on unmount", () => {
    setTextScale(130);
    setMotionOverride("reduce");
    const { unmount } = renderShell();
    const root = document.documentElement;
    expect(root.style.fontSize).toBe("130%");
    expect(root.style.getPropertyValue("--text-scale")).toBe("1.3");
    expect(root).toHaveAttribute("data-motion", "reduce");
    act(() => {
      setTextScale(110);
      setMotionOverride("full");
    });
    expect(root.style.fontSize).toBe("110%");
    expect(root).toHaveAttribute("data-motion", "full");
    unmount();
    expect(root.style.fontSize).toBe("");
    expect(root).not.toHaveAttribute("data-motion");
  });
});
