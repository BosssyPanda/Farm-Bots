import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import IslandPage, { dynamicParams, generateMetadata, generateStaticParams } from "@/app/island/[id]/page";
import { SHELL_COPY } from "@/components/screens/copy";
import { ISLAND_COPY } from "@/components/screens/island/copy";
import { resetCockpit, useCockpitStore } from "@/lib/stores/cockpit";
import { ISLAND_IDS } from "./lib/registryMock";

vi.mock("@/lib/audio/bus", () => ({ getAudioBus: () => ({ playSfx: () => undefined, unlock: async () => "running" }) }));
vi.mock("@/components/world/islands/registry", () => import("./lib/registryMock"));
vi.mock("@/components/screens/island/worldScene", () => ({
  LazyIslandScene: ({ islandId }: { islandId: string }) => <div data-testid="island-scene" data-island={islandId} />,
}));

afterEach(() => {
  resetCockpit();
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
    await expect(generateMetadata(paramsOf("home-farm"))).resolves.toEqual({ title: "Home Farm · Farm Bots" });
    await expect(generateMetadata(paramsOf("hedge-maze"))).resolves.toEqual({ title: "Hedge Maze · Farm Bots" });
  });
});

describe("the island view", () => {
  it("puts the back link, the island name, its goal in quotes and the ring in the top bar", async () => {
    render(await IslandPage(paramsOf("home-farm")));
    const banner = screen.getByRole("banner");
    expect(within(banner).getByRole("link", { name: ISLAND_COPY.backLabel })).toHaveAttribute("href", "/map");
    expect(within(banner).getByRole("heading", { level: 1, name: "Home Farm" })).toBeInTheDocument();
    expect(within(banner).getByText("“Fields won't plant themselves.”")).toBeInTheDocument();
    expect(banner.querySelector('svg[data-progress="0/12"]')).not.toBeNull();
    expect(within(banner).getByText("0 of 12 concepts done")).toBeInTheDocument();
    expect(screen.getByTestId("island-scene")).toHaveAttribute("data-island", "home-farm");
  });

  it("lists the island's concepts with code, working title and status, under the FIXTURE chip", async () => {
    render(await IslandPage(paramsOf("home-farm")));
    const column = screen.getByRole("region", { name: ISLAND_COPY.concepts });
    const rows = within(column).getAllByRole("listitem");
    expect(rows).toHaveLength(12);
    expect(rows[0]).toHaveTextContent("B1.1.1");
    expect(rows[0]).toHaveTextContent("Problem specification");
    expect(rows[0]).toHaveTextContent(ISLAND_COPY.status["not-started"]);
    expect(within(column).getByText(SHELL_COPY.fixtureChip)).toBeInTheDocument();
  });

  it("lets the keyboard scroll the column: a focusable region named by its heading, with the focus ring", async () => {
    render(await IslandPage(paramsOf("home-farm")));
    const column = screen.getByRole("region", { name: ISLAND_COPY.concepts });
    expect(column).toHaveAttribute("tabindex", "0");
    expect(column.className).toContain("overflow-y-auto");
    expect(column.className).toContain("focus-visible:focus-ring");
    column.focus();
    expect(column).toHaveFocus();
  });

  it("opens the column as a drawer below 1440 px with the Concepts button, and Escape closes it", async () => {
    render(await IslandPage(paramsOf("market-town")));
    const toggle = screen.getByRole("button", { name: ISLAND_COPY.concepts });
    const column = screen.getByRole("region", { name: ISLAND_COPY.concepts });
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    expect(toggle).toHaveAttribute("aria-controls", column.id);
    expect(column.className).toContain("max-wide:hidden");
    expect(toggle.parentElement?.className).toContain("wide:hidden");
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
    const { unmount } = render(await IslandPage(paramsOf("home-farm")));
    act(() => useCockpitStore.setState({ drawerOpen: true }));
    unmount();
    expect(useCockpitStore.getState().drawerOpen).toBe(false);
  });
});
