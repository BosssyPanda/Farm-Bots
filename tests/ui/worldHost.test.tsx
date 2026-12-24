import { render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AppShell } from "@/components/screens/AppShell";
import { WorldHost, isHostedPath } from "@/components/screens/WorldHost";
import { usePlainStage } from "@/lib/stores/plainStage";
import { resetShellState, stubShellGlobals } from "./lib/shellEnv";

const route = vi.hoisted(() => ({ pathname: "/map" }));

vi.mock("next/navigation", () => ({ usePathname: () => route.pathname }));
vi.mock("next/font/local", () => ({ default: (options: { readonly variable?: string }) => ({ className: "nf", variable: options.variable ?? "v", style: { fontFamily: "x" } }) }));
vi.mock("@/lib/audio/bus", () => ({ getAudioBus: () => ({ playSfx: () => undefined, unlock: async () => "running" }) }));
vi.mock("@/components/screens/worldStage", () => import("./lib/worldStageMock"));

beforeEach(stubShellGlobals);
afterEach(resetShellState);

const page = (
  <WorldHost openIslands={[]}>
    <AppShell world>
      <p>page</p>
    </AppShell>
  </WorldHost>
);
const layers = (container: HTMLElement): NodeListOf<Element> => container.querySelectorAll('[data-layer="world"]');

describe("the persistent world layer", () => {
  it("is mounted by the host, once, on the map and the island pages, and the page's own shell adds none", () => {
    for (const pathname of ["/map", "/island/home-farm"]) {
      route.pathname = pathname;
      const { container, unmount } = render(page);
      expect(layers(container)).toHaveLength(1);
      expect(layers(container)[0].parentElement?.contains(container.querySelector("main"))).toBe(false);
      unmount();
    }
  });

  it("stays the same element when the route changes from the map to an island", () => {
    route.pathname = "/map";
    const { container, rerender } = render(page);
    const layer = layers(container)[0];
    route.pathname = "/island/home-farm";
    rerender(page);
    expect(layers(container)[0]).toBe(layer);
  });

  it("leaves every other page to its own shell", () => {
    route.pathname = "/title";
    const { container } = render(page);
    expect(layers(container)).toHaveLength(1);
    // the layer sits in the page's own shell, next to its main
    expect(layers(container)[0].parentElement?.contains(container.querySelector("main"))).toBe(true);
  });

  it("marks a plain page's still as given way at once when the stage already ran on the map", () => {
    usePlainStage.setState({ ready: true });
    route.pathname = "/settings";
    const { container } = render(page);
    expect(container.querySelector("[data-plain-ready='true']")).not.toBeNull();
    route.pathname = "/map";
    const map = render(page);
    expect(map.container.querySelector("[data-plain-ready]")).toBeNull();
    usePlainStage.setState({ ready: false });
  });

  it("stands beside the paper of an island the chain has not opened for this player, although the server lists it", () => {
    const market = (
      <WorldHost openIslands={["home-farm", "market-town"]}>
        <p>page</p>
      </WorldHost>
    );
    route.pathname = "/island/market-town";
    usePlainStage.setState({ ready: true });
    const open = render(market);
    expect(open.container.querySelector("[data-plain-ready]")).toBeNull();
    expect((layers(open.container)[0] as HTMLElement).style.pointerEvents).toBe("");
    open.unmount();
    usePlainStage.setState({ closed: "market-town" });
    const shut = render(market);
    expect(shut.container.querySelector("[data-plain-ready='true']")).not.toBeNull();
    expect((layers(shut.container)[0] as HTMLElement).style.pointerEvents).toBe("none");
    usePlainStage.setState({ ready: false, closed: null });
  });

  it("knows its paths", () => {
    expect(["/map", "/island/market-town", "/title", "/settings", "/dev/island/x", "/mapx"].map(isHostedPath)).toEqual([true, true, false, true, false, false]);
  });
});
