"use client";

import { AnimatePresence, motion } from "motion/react";
import { DURATION, EASE } from "@/lib/motion";
import { explainCompileError, explainRuntimeError, type ErrorExplanation } from "@/lib/explainError";
import type { RunResponse } from "@/lib/types";

type View =
  | { kind: "idle"; text: string }
  | { kind: "running"; text: string }
  | { kind: "notice"; text: string }
  | { kind: "error"; label: string; explanation: ErrorExplanation }
  | { kind: "result"; tone: "ok" | "warn"; text: string };

function viewFor(result: RunResponse | null): View {
  if (!result) return { kind: "idle", text: "Press Run to execute your Strategy." };
  if (result.notice) return { kind: "notice", text: result.notice };
  if (!result.compiled) {
    const raw = result.compileErrors || result.runtimeError || "Compilation failed.";
    return { kind: "error", label: "Compile error", explanation: explainCompileError(raw) };
  }
  if (result.runtimeError) {
    return { kind: "error", label: "Runtime error", explanation: explainRuntimeError(result.runtimeError) };
  }
  const lines: string[] = [];
  if (result.stdout) lines.push(result.stdout.trimEnd());
  lines.push(result.objective.passed ? "✔ Objective passed!" : "✗ Objective not met yet.");
  return { kind: "result", tone: result.objective.passed ? "ok" : "warn", text: lines.join("\n") };
}

export default function ConsolePanel({ result, running = false }: { result: RunResponse | null; running?: boolean }) {
  const view: View = running ? { kind: "running", text: "Compiling & running your code…" } : viewFor(result);
  const tone =
    view.kind === "error" ? "error" : view.kind === "result" ? view.tone : view.kind === "notice" ? "notice" : "muted";

  return (
    <div className="panel console">
      <div className="panel-head">
        <h2>Console</h2>
      </div>
      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={`${view.kind}:${tone}:${view.kind === "error" ? view.explanation.summary : "text" in view ? view.text : ""}`}
          className={`console-body ${tone}`}
          initial={{ opacity: 0, y: 4 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -4 }}
          transition={{ duration: DURATION.quick, ease: EASE.standard }}
        >
          {view.kind === "error" ? (
            <div className="console-explain">
              <div className="console-error-label">{view.label}</div>
              <p className="console-summary">{view.explanation.summary}</p>
              <p className="console-hint">
                <span className="console-hint-tag">try</span> {view.explanation.hint}
              </p>
              {view.explanation.raw && view.explanation.raw !== view.explanation.summary ? (
                <details className="console-raw">
                  <summary>See the exact compiler message</summary>
                  <pre>{view.explanation.raw.trim()}</pre>
                </details>
              ) : null}
            </div>
          ) : view.kind === "notice" ? (
            <p className="console-notice-text">{view.text}</p>
          ) : (
            <pre className="console-plain">{view.text}</pre>
          )}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
