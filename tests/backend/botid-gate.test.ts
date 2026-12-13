// BotID runs only in a build made on Vercel, both halves (AGENTS.md §5.2). The route calls checkBotId() only when
// VERCEL is set at run time; the browser half (instrumentation-client.ts) starts only when next.config.ts baked the
// build's VERCEL into FARM_BOTS_BOTID. Off Vercel, BotID's challenge script does not exist, so a browser half started
// there made every Run of a local production build (next build && next start) fail before reaching /api/run.
import { afterEach, describe, expect, it, vi } from "vitest";

const { initBotId } = vi.hoisted(() => ({ initBotId: vi.fn() }));
vi.mock("botid/client/core", () => ({ initBotId }));

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
  initBotId.mockClear();
});

/** Builds with `vercel` as the build's VERCEL, then loads the browser half with the value the build baked in. */
async function buildThenLoad(vercel: string | undefined): Promise<string | undefined> {
  vi.stubEnv("VERCEL", vercel);
  vi.resetModules();
  const { default: config } = await import("@/next.config");
  const baked = config.env?.FARM_BOTS_BOTID;
  // Next.js inlines next.config.ts's env into the client bundle at build time: the browser sees exactly `baked`.
  vi.unstubAllEnvs();
  vi.stubEnv("FARM_BOTS_BOTID", baked);
  vi.resetModules();
  await import("@/instrumentation-client");
  return baked;
}

describe("BotID's browser half starts only in a build made on Vercel", () => {
  it("on Vercel (VERCEL=1 at build time) it protects POST /api/run, which the route checks", async () => {
    expect(await buildThenLoad("1")).toBe("on");
    expect(initBotId).toHaveBeenCalledTimes(1);
    expect(initBotId).toHaveBeenCalledWith({ protect: [{ path: "/api/run", method: "POST" }] });
  });

  it("off Vercel (no VERCEL at build time: next dev, or next build && next start) it never starts", async () => {
    expect(await buildThenLoad(undefined)).toBe("");
    expect(await buildThenLoad("")).toBe("");
    expect(initBotId).not.toHaveBeenCalled();
  });
});
