/*
 * The engine half's RECORDED real reply for "Sum the Row" (branch sprint/runner-engine, commit 295eab51; copied from
 * coordinator/sprint-2026-12-22/trace-sum-the-row.json), 38 steps, with the reference solution that ran. Tests and picture scripts only.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { parseTrace, type DebugTrace } from "@/lib/debug/trace";

export const SUM_THE_ROW_CODE = readFileSync(join(process.cwd(), "content/islands/home-farm/objectives/sum-the-row/solution/Strategy.java"), "utf8").replace(/\n$/, "");
const recorded: { trace: unknown } = JSON.parse(readFileSync(join(process.cwd(), "tests/fixtures/traceSumTheRow.json"), "utf8"));
const parsed = parseTrace(recorded.trace);
if (parsed === null) throw new Error("the recorded trace is not the agreed shape");
export const SUM_THE_ROW_TRACE: DebugTrace = parsed;
