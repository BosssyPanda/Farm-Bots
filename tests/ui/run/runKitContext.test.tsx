import { render, renderHook, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import DevLayout from "@/app/dev/layout";
import IslandLayout from "@/app/island/layout";
import MapLayout from "@/app/map/layout";
import { LiveRunKitProvider } from "@/lib/ui/run/LiveRunKitProvider";
import { getFixtureKit } from "@/lib/ui/run/kit";
import { getLiveKit } from "@/lib/ui/run/liveKit";
import { MissingRunKitProviderError, useRunKitGetter } from "@/lib/ui/run/runKitContext";
import { FixtureKitWrapper } from "../lib/fixtureKitProvider";

// The map layout holds the surprise crate, which uses the kit's font (next/font).
vi.mock("next/font/local", () => ({ default: (options: { readonly variable?: string }) => ({ className: "nf", variable: options.variable ?? "v", style: { fontFamily: "x" } }) }));

/**
 * The page picks the kit (brief-ui-w5-kitprep Update 5 item 1): the player routes' layouts hand out the live
 * kit, the dev layout the FIXTURE kit, the nearer one wins, and a screen outside both throws.
 */

function KitKind(): React.ReactElement {
  const getKit = useRunKitGetter();
  return <p>{getKit().kind}</p>;
}

describe("useRunKitGetter", () => {
  it("throws a named error outside both providers: there is no default kit", () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    expect(() => renderHook(() => useRunKitGetter())).toThrow(MissingRunKitProviderError);
    vi.restoreAllMocks();
  });

  it("hands out the live kit under LiveRunKitProvider", () => {
    const { result } = renderHook(() => useRunKitGetter(), { wrapper: LiveRunKitProvider });
    expect(result.current).toBe(getLiveKit);
    expect(result.current().kind).toBe("live");
  });

  it("hands out the FIXTURE kit under the test helper's FixtureRunKitProvider", () => {
    const { result } = renderHook(() => useRunKitGetter(), { wrapper: FixtureKitWrapper });
    expect(result.current).toBe(getFixtureKit);
    expect(result.current().kind).toBe("fixture");
  });

  it("gives /map and /island/[id] the live kit through their layouts", () => {
    const { unmount } = render(
      <MapLayout>
        <KitKind />
      </MapLayout>,
    );
    expect(screen.getByText("live")).toBeInTheDocument();
    unmount();
    render(
      <IslandLayout>
        <KitKind />
      </IslandLayout>,
    );
    expect(screen.getByText("live")).toBeInTheDocument();
  });

  it("gives a dev page the FIXTURE kit even inside a live provider: the dev layout's provider is nearer", () => {
    render(
      <LiveRunKitProvider>
        <DevLayout>
          <KitKind />
        </DevLayout>
      </LiveRunKitProvider>,
    );
    expect(screen.getByText("fixture")).toBeInTheDocument();
  });
});
