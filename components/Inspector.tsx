"use client";

import { useMemo, useState } from "react";
import { motion } from "motion/react";
import { describeFrame, type DerivedState } from "@/lib/animate";
import { inspectorValueClassName } from "@/lib/animate";
import { explainStrategy } from "@/lib/explainCode";
import { hudTick } from "@/lib/motion";
import type { Frame, RunResponse } from "@/lib/types";

// A value that re-pops whenever it changes (keyed on the rendered value).
function LiveValue({ value }: { value: string | number | boolean }) {
  return (
    <motion.b
      key={String(value)}
      className={inspectorValueClassName(value)}
      variants={hudTick}
      initial="hidden"
      animate="show"
      style={{ display: "inline-block", fontFamily: "var(--font-mono)", textAlign: "right" }}
    >
      {String(value)}
    </motion.b>
  );
}

// The Inspector has two modes:
//  • Live — the runtime debugger: drone position, your watch() variables, what
//    you've harvested, AND a step-by-step trace that narrates each action as the
//    panda replays your code, frame by frame.
//  • Explain — a static, line-by-line plain-English breakdown of your current code.
export default function Inspector({
  state,
  result,
  code,
  frames,
  index,
  playing,
}: {
  state: DerivedState;
  result: RunResponse | null;
  code: string;
  frames: Frame[];
  index: number;
  playing: boolean;
}) {
  const [tab, setTab] = useState<"live" | "explain">("live");
  const watchEntries = Object.entries(state.watch);
  const resourceEntries = Object.entries(state.resources);
  const explained = useMemo(() => explainStrategy(code), [code]);

  // Trace: the current step + a few preceding ones, narrated.
  const trace = useMemo(() => {
    if (frames.length === 0) return null;
    const idx = Math.min(Math.max(index, 0), frames.length - 1);
    const start = Math.max(0, idx - 3);
    const steps = [];
    for (let i = start; i <= idx; i++) steps.push({ n: i + 1, text: describeFrame(frames[i]), current: i === idx });
    return { total: frames.length, current: idx + 1, steps };
  }, [frames, index]);

  return (
    <div className="panel inspector">
      <div className="panel-head">
        <h2>Inspector</h2>
        <div className="tabbar inspector-tabs" role="tablist">
          <button role="tab" aria-selected={tab === "live"} className={`tabbar-btn${tab === "live" ? " active" : ""}`} onClick={() => setTab("live")}>
            Live
          </button>
          <button role="tab" aria-selected={tab === "explain"} className={`tabbar-btn${tab === "explain" ? " active" : ""}`} onClick={() => setTab("explain")}>
            Explain
          </button>
        </div>
      </div>

      {tab === "live" ? (
        <>
          <div className="section-label">trace{playing ? " · running" : ""}</div>
          {trace ? (
            <div className="inspector-trace">
              <div className="trace-now">
                <span className="trace-step">
                  step {trace.current}/{trace.total}
                </span>
                <span className="trace-text">{trace.steps[trace.steps.length - 1]?.text}</span>
              </div>
              {trace.steps.length > 1 ? (
                <ol className="trace-history">
                  {trace.steps.slice(0, -1).map((s) => (
                    <li key={s.n}>
                      <span className="trace-step-dim">{s.n}</span> {s.text}
                    </li>
                  ))}
                </ol>
              ) : null}
            </div>
          ) : (
            <p className="muted small">Press Run — each step the panda takes is narrated here.</p>
          )}

          <div className="section-label">drone</div>
          <div className="kv">
            <span>x · column</span>
            <LiveValue value={state.drone.x} />
          </div>
          <div className="kv">
            <span>y · row</span>
            <LiveValue value={state.drone.y} />
          </div>
          <div className="kv">
            <span>carrying</span>
            <LiveValue value={state.drone.carrying} />
          </div>

          <div className="section-label">your watched variables</div>
          {watchEntries.length === 0 ? (
            <p className="muted small">
              Track a value with <code>drone.watch(&quot;name&quot;, value)</code> and it shows up here.
            </p>
          ) : (
            watchEntries.map(([key, value]) => (
              <div className="kv" key={key}>
                <span>{key}</span>
                <LiveValue value={value} />
              </div>
            ))
          )}

          <div className="section-label">harvested</div>
          {resourceEntries.length === 0 ? (
            <p className="muted small">No harvested resources yet.</p>
          ) : (
            resourceEntries.map(([key, value]) => (
              <div className="kv" key={key}>
                <span>{key}</span>
                <LiveValue value={value} />
              </div>
            ))
          )}

          <div className="kv">
            <span>tick</span>
            <LiveValue value={state.tick} />
          </div>

          {result && !result.notice ? <div className="run-meta muted small">ran {result.ticks}/{result.tickLimit} ticks</div> : null}
        </>
      ) : (
        <>
          <p className="inspector-help muted small">A plain-English read of your code, line by line.</p>
          <div className="explain-list">
            {explained.length === 0 ? (
              <p className="muted small">Write some code in the editor to see it explained here.</p>
            ) : (
              explained.map((l, i) => (
                <div className="explain-row" key={i}>
                  <code className="explain-code" style={{ paddingLeft: 4 + l.indent * 5 }}>
                    {l.code.trim() || " "}
                  </code>
                  {l.note ? <span className="explain-note">{l.note}</span> : null}
                </div>
              ))
            )}
          </div>
        </>
      )}
    </div>
  );
}
