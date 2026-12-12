// @vitest-environment node
// Runner selection (lib/runner/select.ts, M1 step 6): FARM_BOTS_RUNNER picks where player code runs, and every
// typo or forbidden combination throws a typed RunnerConfigError (bugs C1 and C14). There is no silent default.
import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { LocalRunner } from "@/lib/runner/local";
import { MockRunner } from "@/lib/runner/mock";
import { SandboxRunner } from "@/lib/runner/sandbox";
import { RUNNER_KINDS, RunnerConfigError, type RunnerEnv, runnerKind, selectRunner } from "@/lib/runner/select";

const VERCEL = { VERCEL: "1" } as const;

function refusal(env: RunnerEnv): RunnerConfigError {
  try {
    runnerKind(env);
  } catch (error) {
    expect(error).toBeInstanceOf(RunnerConfigError);
    return error as RunnerConfigError;
  }
  throw new Error(`runnerKind accepted ${JSON.stringify(env)}`);
}

describe("runner selection", () => {
  it("on Vercel with FARM_BOTS_RUNNER unset the runner is the sandbox, in every NODE_ENV", () => {
    for (const NODE_ENV of ["production", "development", "test"]) {
      expect(runnerKind({ ...VERCEL, NODE_ENV })).toBe("sandbox");
    }
  });

  it("C1: no environment selects DemoRunner: the selection, the run API and the runner index never import it", () => {
    const importsDemo = /import[^;]*["'](\.\/demo|@\/lib\/runner\/demo|@\/lib\/runner)["']/;
    for (const file of ["lib/runner/select.ts", "app/api/run/route.ts", "app/api/objectives/route.ts"]) {
      expect(readFileSync(file, "utf8"), file).not.toMatch(importsDemo);
    }
  });

  it("C14: FARM_BOTS_RUNNER=mock is refused on Vercel and outside tests", () => {
    expect(refusal({ ...VERCEL, NODE_ENV: "production", FARM_BOTS_RUNNER: "mock" }).message).toMatch(/refused on Vercel/);
    expect(refusal({ ...VERCEL, NODE_ENV: "test", FARM_BOTS_RUNNER: "mock" }).message).toMatch(/refused on Vercel/);
    expect(refusal({ NODE_ENV: "production", FARM_BOTS_RUNNER: "mock" }).message).toMatch(/tests only/);
    expect(refusal({ NODE_ENV: "development", FARM_BOTS_RUNNER: "mock" }).message).toMatch(/tests only/);
  });

  it("C14: MockRunner cannot even be constructed outside NODE_ENV=test", () => {
    vi.stubEnv("NODE_ENV", "production");
    try {
      expect(() => new MockRunner()).toThrow(/tests only/);
    } finally {
      vi.unstubAllEnvs();
    }
    expect(new MockRunner().kind).toBe("mock");
  });

  it("refuses local on Vercel: untrusted code never runs on the function host", () => {
    expect(refusal({ ...VERCEL, NODE_ENV: "production", FARM_BOTS_RUNNER: "local" }).message).toMatch(/function host/);
  });

  it("sandbox stays selectable anywhere, on Vercel and off it", () => {
    expect(runnerKind({ ...VERCEL, NODE_ENV: "production", FARM_BOTS_RUNNER: "sandbox" })).toBe("sandbox");
    expect(runnerKind({ NODE_ENV: "development", FARM_BOTS_RUNNER: "sandbox" })).toBe("sandbox");
    expect(runnerKind({ NODE_ENV: "production", FARM_BOTS_RUNNER: "sandbox" })).toBe("sandbox");
  });

  it.each(["Local", "local ", "", "demo", "docker", "LOCAL", "mock\n"])("throws on the typo %j, naming the allowed values", (value) => {
    const error = refusal({ NODE_ENV: "development", FARM_BOTS_RUNNER: value });
    expect(error.message).toMatch(/exactly local, sandbox or mock/);
    expect(error.message).toContain(JSON.stringify(value));
  });

  it("off Vercel, unset means local only in development", () => {
    expect(runnerKind({ NODE_ENV: "development" })).toBe("local");
    expect(refusal({ NODE_ENV: "production" }).message).toMatch(/unset/);
    expect(refusal({ NODE_ENV: "test" }).message).toMatch(/unset/);
    expect(refusal({}).message).toMatch(/unset/);
  });

  it("off Vercel, an explicit local works in any mode (a local production check) and mock works under test", () => {
    expect(runnerKind({ NODE_ENV: "production", FARM_BOTS_RUNNER: "local" })).toBe("local");
    expect(runnerKind({ NODE_ENV: "test", FARM_BOTS_RUNNER: "local" })).toBe("local");
    expect(runnerKind({ NODE_ENV: "test", FARM_BOTS_RUNNER: "mock" })).toBe("mock");
  });

  it("selectRunner builds the selected runner and throws what runnerKind throws", () => {
    expect(selectRunner({ NODE_ENV: "development" })).toBeInstanceOf(LocalRunner);
    expect(selectRunner({ NODE_ENV: "test", FARM_BOTS_RUNNER: "mock" })).toBeInstanceOf(MockRunner);
    expect(selectRunner({ ...VERCEL })).toBeInstanceOf(SandboxRunner);
    expect(selectRunner({ NODE_ENV: "development", FARM_BOTS_RUNNER: "sandbox" })).toBeInstanceOf(SandboxRunner);
    expect(() => selectRunner({ ...VERCEL, FARM_BOTS_RUNNER: "local" })).toThrow(RunnerConfigError);
    expect(RUNNER_KINDS).toEqual(["local", "sandbox", "mock"]);
  });
});
