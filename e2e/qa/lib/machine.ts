import { execFileSync } from "node:child_process";

export interface MachineSnapshot {
  /** kern.memorystatus_vm_pressure_level: 1 normal, 2 warning, 4 critical. */
  pressureLevel: number;
  swapUsedMB: number;
  /** Swap-ins over one bounded 5 s vm_stat sample. */
  swapInsMBps: number;
  /** True only inside a quiet window announced to the other lanes. */
  quietWindow: boolean;
  sampledAt: string;
}

const run = (cmd: string, args: string[]): string => execFileSync(cmd, args, { encoding: "utf8" });

/**
 * The lane memory gate (docs/lanes.md): pressure level plus swap-in rate.
 * `vm_stat 5` never exits on its own, so the read is bounded to its first
 * delta sample (line 4) with `head`.
 */
export function sampleMachine(quietWindow: boolean): MachineSnapshot {
  const pressureLevel = Number(run("sysctl", ["-n", "kern.memorystatus_vm_pressure_level"]).trim());
  const swapLine = run("sysctl", ["vm.swapusage"]);
  const used = /used = ([\d.]+)M/.exec(swapLine);
  const lines = run("/bin/sh", ["-c", "vm_stat 5 | head -n 4"]).trim().split("\n");
  const pageSize = Number(/page size of (\d+) bytes/.exec(lines[0] ?? "")?.[1] ?? 16384);
  const cols = (lines[3] ?? "").trim().split(/\s+/);
  const swapInPages = Number(cols[cols.length - 2]);
  return {
    pressureLevel,
    swapUsedMB: used ? Number(used[1]) : Number.NaN,
    swapInsMBps: Math.round(((swapInPages * pageSize) / 5 / 1e6) * 10) / 10,
    quietWindow,
    sampledAt: new Date().toISOString(),
  };
}
