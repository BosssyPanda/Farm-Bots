import { renderHook, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createWebGLProbe, openWebGL2, useWebGL } from "@/components/world/fallback/webgl";

/** A probe whose opener counts its calls and answers `available`. */
function countingProbe(available: boolean): { readonly opens: () => number; readonly probe: ReturnType<typeof createWebGLProbe> } {
  let opens = 0;
  const probe = createWebGLProbe(() => {
    opens += 1;
    return available;
  });
  return { opens: () => opens, probe };
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe("createWebGLProbe", () => {
  it("probes once, in a later task, then answers from memory", async () => {
    const { opens, probe } = countingProbe(true);
    const first = probe.probe();
    expect(opens()).toBe(0);
    expect(probe.peek()).toBeNull();
    await expect(first).resolves.toBe(true);
    await expect(probe.probe()).resolves.toBe(true);
    expect(opens()).toBe(1);
    expect(probe.peek()).toBe(true);
  });

  it("answers false where WebGL2 cannot open", async () => {
    await expect(countingProbe(false).probe.probe()).resolves.toBe(false);
  });
});

describe("openWebGL2", () => {
  it("opens a WebGL2 context and releases it at once", () => {
    let released = 0;
    const context = { getExtension: (name: string) => (name === "WEBGL_lose_context" ? { loseContext: () => (released += 1) } : null) };
    const getContext = vi.spyOn(HTMLCanvasElement.prototype, "getContext");
    getContext.mockImplementation(((kind: string) => (kind === "webgl2" ? context : null)) as unknown as HTMLCanvasElement["getContext"]);
    expect(openWebGL2()).toBe(true);
    expect(released).toBe(1);
  });

  it("says no when the context does not open", () => {
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation((() => null) as unknown as HTMLCanvasElement["getContext"]);
    expect(openWebGL2()).toBe(false);
  });
});

describe("useWebGL", () => {
  it("is null until the probe answers, then the answer", async () => {
    const { probe } = countingProbe(true);
    const { result } = renderHook(() => useWebGL(false, probe));
    expect(result.current).toBeNull();
    await waitFor(() => expect(result.current).toBe(true));
  });

  it("is false at once, without probing, when the page turns 3D off", async () => {
    const { opens, probe } = countingProbe(true);
    const { result } = renderHook(() => useWebGL(true, probe));
    expect(result.current).toBe(false);
    await new Promise((resolve) => setTimeout(resolve, 5));
    expect(opens()).toBe(0);
  });
});
