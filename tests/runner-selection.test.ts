import { afterEach, describe, expect, it, vi } from "vitest";

async function loadGetRunner() {
  vi.resetModules();
  return import("@/lib/runner");
}

describe("getRunner", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  it("rejects the local runner on Vercel (no untrusted Java on the function host)", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("VERCEL", "1");
    vi.stubEnv("FARM_BOTS_RUNNER", "local");
    await expect(async () => (await loadGetRunner()).getRunner()).rejects.toThrow(/FARM_BOTS_RUNNER=local/i);
  });

  it("allows the explicit local runner for local production verification", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("VERCEL", undefined);
    vi.stubEnv("FARM_BOTS_RUNNER", "local");

    const { getRunner } = await loadGetRunner();
    expect(getRunner().constructor.name).toBe("LocalRunner");
  });

  it("defaults the deployed app to the demo runner (code runs locally only)", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("VERCEL", "1");
    vi.stubEnv("FARM_BOTS_RUNNER", undefined);

    const { getRunner } = await loadGetRunner();
    expect(getRunner().constructor.name).toBe("DemoRunner");
  });

  it("defaults dev to the local runner", async () => {
    vi.stubEnv("NODE_ENV", "development");
    vi.stubEnv("VERCEL", undefined);
    vi.stubEnv("FARM_BOTS_RUNNER", undefined);

    const { getRunner } = await loadGetRunner();
    expect(getRunner().constructor.name).toBe("LocalRunner");
  });
});
