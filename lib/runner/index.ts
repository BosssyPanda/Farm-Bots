import type { ObjectiveCatalog, RunRequest, RunResponse } from "../types";
import { DemoRunner } from "./demo";
import { LocalRunner } from "./local";
import { MockRunner } from "./mock";
import { SandboxRunner } from "./sandbox";

export interface JavaRunner {
  run(req: RunRequest): Promise<RunResponse>;
  catalog(): Promise<ObjectiveCatalog>;
}

export function getRunner(): JavaRunner {
  const mode = process.env.FARM_BOTS_RUNNER;
  const onVercel = process.env.VERCEL === "1";
  // Safety: never run untrusted Java on the Vercel function host.
  if (onVercel && mode === "local") {
    throw new Error("Vercel cannot use FARM_BOTS_RUNNER=local — running untrusted Java on the function host is unsafe. Use demo/sandbox or leave it unset.");
  }
  // Explicit overrides win (tests / self-hosting with a JVM available).
  if (mode === "mock") return new MockRunner();
  if (mode === "sandbox") return new SandboxRunner();
  if (mode === "demo") return new DemoRunner();
  if (mode === "local") return new LocalRunner();
  // Deployed (Vercel / production): code-running is local-only for now, so the
  // demo returns an instant notice instead of spinning up a JDK-installing
  // sandbox (~60s/run). Dev runs the real local JVM.
  if (onVercel || process.env.NODE_ENV === "production") return new DemoRunner();
  return new LocalRunner();
}
