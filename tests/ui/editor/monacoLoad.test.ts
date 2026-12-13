import { act, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

/** The loader @monaco-editor/react re-exports; replaced so no test downloads anything. */
const loader = vi.hoisted(() => ({ config: vi.fn(), init: vi.fn() }));
vi.mock("@monaco-editor/react", () => ({ loader }));

type LoadModule = typeof import("@/lib/editor/monacoLoad");

/** Each test gets the module fresh: its load state lives for the page's lifetime. */
async function freshModule(): Promise<LoadModule> {
  vi.resetModules();
  return import("@/lib/editor/monacoLoad");
}

const FAKE_MONACO = { editor: {}, languages: {} };

beforeEach(() => {
  loader.config.mockReset();
  loader.init.mockReset();
});

describe("monacoLoad: Monaco downloads only when the player reaches for the code", () => {
  it("stays idle until asked: rendering alone downloads nothing", async () => {
    const { useMonacoLoad } = await freshModule();
    const { result } = renderHook(() => useMonacoLoad());
    expect(result.current).toEqual({ status: "idle" });
    expect(loader.init).not.toHaveBeenCalled();
  });

  it("downloads once, from our own origin, however often it is asked", async () => {
    loader.init.mockResolvedValue(FAKE_MONACO);
    const { MONACO_VS_PATH, requestMonaco, useMonacoLoad } = await freshModule();
    const { result } = renderHook(() => useMonacoLoad());
    act(() => {
      requestMonaco();
      requestMonaco();
    });
    expect(result.current).toEqual({ status: "loading" });
    await waitFor(() => expect(result.current).toEqual({ status: "ready", monaco: FAKE_MONACO }));
    requestMonaco();
    expect(MONACO_VS_PATH).toBe("/monaco/vs");
    expect(loader.config).toHaveBeenCalledWith({ paths: { vs: "/monaco/vs" } });
    expect(loader.init).toHaveBeenCalledTimes(1);
  });

  it("reports a failed download with its error, and tries again when asked again", async () => {
    loader.init.mockRejectedValueOnce(new Error("script load failed")).mockResolvedValueOnce(FAKE_MONACO);
    const { requestMonaco, useMonacoLoad } = await freshModule();
    const { result } = renderHook(() => useMonacoLoad());
    act(() => requestMonaco());
    await waitFor(() => expect(result.current.status).toBe("failed"));
    expect(result.current).toMatchObject({ error: new Error("script load failed") });
    act(() => requestMonaco());
    await waitFor(() => expect(result.current).toEqual({ status: "ready", monaco: FAKE_MONACO }));
    expect(loader.init).toHaveBeenCalledTimes(2);
  });

  it("turns a non-Error rejection into an Error, never dropping it", async () => {
    loader.init.mockRejectedValueOnce("offline");
    const { requestMonaco, useMonacoLoad } = await freshModule();
    const { result } = renderHook(() => useMonacoLoad());
    act(() => requestMonaco());
    await waitFor(() => expect(result.current.status).toBe("failed"));
    expect(result.current).toMatchObject({ error: new Error("Monaco did not load: offline") });
  });
});
