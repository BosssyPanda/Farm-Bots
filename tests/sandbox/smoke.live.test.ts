// @vitest-environment node
// Live smoke for SandboxRunner (M1 step 7): 10 real runs in Vercel Sandbox. It costs sandbox CPU time and needs
// Vercel credentials and a golden snapshot, so it is skipped unless FARM_BOTS_SANDBOX_SMOKE=1:
//   npm run test:sandbox   (FARM_BOTS_SANDBOX_SMOKE=1 vitest run --project sandbox)
// Needs: runner/snapshot.json (npm run runner:snapshot), build/farmbots/farmbots.jar (npm run engine:build) and
// the credentials @vercel/sandbox 2.2.1 reads from the environment (VERCEL_OIDC_TOKEN, or VERCEL_TOKEN with
// VERCEL_TEAM_ID and VERCEL_PROJECT_ID). Credentials are never read or printed here.
// Pass criteria (AGENTS.md §8, spike S1): every run has the expected outcome and p50 end-to-end <= 4,500 ms.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { type RunRequestV2, type RunResponseV2, mintRunId } from "@/lib/runner/contract";
import { SandboxRunner, type SandboxRunStats } from "@/lib/runner/sandbox";

const ENABLED = process.env.FARM_BOTS_SANDBOX_SMOKE === "1";
const OBJECTIVES = join(process.cwd(), "content", "islands", "home-farm", "objectives");
const P50_LIMIT_MS = 4_500;

interface Plan {
  readonly objectiveId: string;
  readonly kind: "solution" | "starter";
}

/** 10 runs: first-sprout's solution (4) and starter (3), split-the-harvest's solution (3). */
const PLAN: ReadonlyArray<Plan> = [
  ...Array.from({ length: 4 }, (): Plan => ({ objectiveId: "first-sprout", kind: "solution" })),
  ...Array.from({ length: 3 }, (): Plan => ({ objectiveId: "first-sprout", kind: "starter" })),
  ...Array.from({ length: 3 }, (): Plan => ({ objectiveId: "split-the-harvest", kind: "solution" })),
];

function wrapperOf(objectiveId: string): RunRequestV2["wrapper"] {
  const spec = JSON.parse(readFileSync(join(OBJECTIVES, objectiveId, "spec.json"), "utf8")) as { wrapper?: unknown };
  if (spec.wrapper !== "strategy-body" && spec.wrapper !== "none") {
    throw new Error(`${objectiveId}/spec.json names no wrapper.`);
  }
  return spec.wrapper;
}

/** A run request the way app/api/run builds one: a submission plus a server-minted runId. */
function requestFor(plan: Plan): RunRequestV2 {
  const content = readFileSync(join(OBJECTIVES, plan.objectiveId, plan.kind, "Strategy.java"), "utf8");
  return {
    v: 2,
    runId: mintRunId(),
    mode: "run",
    objectiveId: plan.objectiveId,
    wrapper: wrapperOf(plan.objectiveId),
    files: [{ name: "Strategy.java", content }],
    save: null,
  };
}

function percentile(sorted: ReadonlyArray<number>, fraction: number): number {
  return sorted[Math.min(sorted.length - 1, Math.ceil(fraction * sorted.length) - 1)];
}

interface Row {
  readonly run: string;
  readonly endToEndMs: number;
  readonly createMs: number | null;
  readonly status: string;
  readonly verdict: string;
  readonly cpuMs: number | null;
  readonly billedDurationMs: number | null;
}

describe.runIf(ENABLED)("SandboxRunner live smoke (real Vercel Sandbox)", () => {
  it("10 runs: expected outcomes, p50 end-to-end within 4,500 ms", async () => {
    const stats: SandboxRunStats[] = [];
    const runner = new SandboxRunner({ onRunStats: (value) => stats.push(value) });
    const rows: Row[] = [];
    const unexpected: string[] = [];
    for (const plan of PLAN) {
      const request = requestFor(plan);
      const before = stats.length;
      const started = performance.now();
      // No `defer`: the runner awaits the stop, so the stats of this run exist when run() returns.
      const response: RunResponseV2 = await runner.run(request);
      const endToEndMs = Math.round(performance.now() - started);
      const stat = stats.length > before ? stats[stats.length - 1] : undefined;
      const verdict = response.verdict === null ? "none" : `${response.verdict.passed ? "passed" : "failed"} ${response.verdict.cases.passed}/${response.verdict.cases.total}`;
      const label = `${plan.objectiveId} ${plan.kind}`;
      rows.push({
        run: label,
        endToEndMs,
        createMs: stat?.createMs ?? null,
        status: response.status,
        verdict,
        cpuMs: stat?.activeCpuMs ?? null,
        billedDurationMs: stat?.durationMs ?? null,
      });
      const expectPass = plan.kind === "solution";
      const ok = response.status === "ok" && response.verdict !== null && response.verdict.passed === expectPass;
      if (!ok) {
        // The diagnostic text is the engine's or the runner's own (never stderr or credentials).
        unexpected.push(`${label}: status ${response.status}, verdict ${verdict}, ${response.diagnostics[0]?.message ?? "no diagnostic"}`);
      }
    }

    const times = rows.map((row) => row.endToEndMs).sort((a, b) => a - b);
    const cpu = rows.flatMap((row) => (row.cpuMs === null ? [] : [row.cpuMs])).sort((a, b) => a - b);
    const p50 = percentile(times, 0.5);
    const p95 = percentile(times, 0.95);
    const lines = [
      "SandboxRunner live smoke",
      ...rows.map(
        (row) =>
          `  ${row.run.padEnd(28)} e2e ${String(row.endToEndMs).padStart(5)} ms  create ${String(row.createMs ?? "?").padStart(5)} ms  ${row.status}  ${row.verdict}  cpu ${row.cpuMs ?? "n/a"} ms  billed ${row.billedDurationMs ?? "n/a"} ms`,
      ),
      `  end-to-end p50 ${p50} ms, p95 ${p95} ms (limits: p50 <= ${P50_LIMIT_MS} ms, p95 <= 9000 ms)`,
      cpu.length === 0
        ? "  active CPU: the SDK reported none after stop"
        : `  active CPU mean ${Math.round(cpu.reduce((sum, value) => sum + value, 0) / cpu.length)} ms, p95 ${percentile(cpu, 0.95)} ms (budget: 3000 ms per run)`,
    ];
    process.stdout.write(`${lines.join("\n")}\n`);

    expect(unexpected, unexpected.join("\n")).toEqual([]);
    expect(p50).toBeLessThanOrEqual(P50_LIMIT_MS);
  });
});

describe.skipIf(ENABLED)("SandboxRunner live smoke", () => {
  it("is skipped: set FARM_BOTS_SANDBOX_SMOKE=1 to make 10 real sandbox runs", () => {
    expect(ENABLED).toBe(false);
  });
});
