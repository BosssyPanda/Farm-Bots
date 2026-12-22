"use client";

import { useState, type ReactElement } from "react";
import type { WeatherPreset } from "@/components/screens/kit/copy";
import { KitScreen } from "@/components/screens/kit/KitScreen";
import { FAIL_SAMPLES, failStatus, isFailState } from "./fails";
import { startFor, SAMPLE_CODE, SKY_COLOUR, type KitState } from "./states";

/** DRAFT: dev page words. */
const NOTE = "No world on this page. Flat golden-hour colour; every number is SAMPLE DATA.";

const PASSED_ROWS = [
  { label: "Wheat harvested", value: "36" },
  { label: "Time", value: "13.6 s" },
  { label: "Lines of code", value: "12" },
] as const;

const NOTE_STYLE = {
  position: "absolute",
  left: "50%",
  top: "45%",
  transform: "translateX(-50%)",
  margin: 0,
  padding: "6px 12px",
  background: "#FAF4E6",
  border: "2px solid #2B1D14",
  color: "#2B1D14",
  font: "600 14px/1.2 sans-serif",
} as const;

/** The whole kit screen with local state only, so every control can be tried by hand. */
export function KitDemo({ state }: { readonly state: KitState }): ReactElement {
  const start = startFor(state);
  const [hintOpen, setHintOpen] = useState(start.hintOpen);
  const [skyOpen, setSkyOpen] = useState(start.skyOpen);
  const [time, setTime] = useState(start.time);
  const [cycle, setCycle] = useState(false);
  const [weather, setWeather] = useState<WeatherPreset>("clear");
  const [muted, setMuted] = useState(false);
  const [folded, setFolded] = useState(start.folded);
  const [resultsOpen, setResultsOpen] = useState(start.passed);
  const [running, setRunning] = useState(start.running);
  const [winding, setWinding] = useState(start.winding);
  const [printoutOpen, setPrintoutOpen] = useState(true);
  const fail = isFailState(state) ? FAIL_SAMPLES[state] : null;
  const idleStatus = fail !== null && isFailState(state) ? failStatus(state) : { text: "Ready", kind: "idle" as const };
  const status = running ? { text: "Running…", kind: "running" as const } : start.passed ? { text: "Passed", kind: "pass" as const } : idleStatus;
  return (
    <div style={{ position: "fixed", inset: 0, background: start.night ? SKY_COLOUR.night : SKY_COLOUR.golden }}>
      <p style={NOTE_STYLE}>{NOTE}</p>
      <KitScreen
        reduce={start.reduce}
        island={{ id: "home-farm", kicker: "Island 01", name: "Home Farm" }}
        objective={{ objective: "Plant 3 rows of wheat, then harvest them", hints: ["Use one loop inside another: rows outside, columns inside."], hintsOpen: 1, onNextHint: () => undefined, hintOpen, onHintToggle: () => setHintOpen((open) => !open) }}
        level={start.passed ? { level: 4, xp: 22, xpForNext: 100 } : { level: 3, xp: 42, xpForNext: 100 }}
        coins={120}
        crops={start.passed ? 36 : 0}
        sky={{ open: skyOpen, onToggle: () => setSkyOpen((open) => !open), time, onTime: setTime, cycle, onCycle: setCycle, weather, onWeather: setWeather }}
        sound={{ muted, onToggle: () => setMuted((value) => !value) }}
        code={{
          fileName: "Strategy.java",
          tag: "Scripted demo",
          code: fail?.code ?? SAMPLE_CODE,
          status,
          markedLines: fail?.markedLines ?? [],
          printout: fail?.printout ? { ...fail.printout, expanded: printoutOpen, onToggle: () => setPrintoutOpen((open) => !open) } : null,
          folded,
          onFoldChange: setFolded,
        }}
        run={{ state: running ? "running" : winding ? "winding" : "idle", progress: 0.45, phase: running ? "Planting" : null, onRun: () => { setWinding(false); setRunning(true); setFolded(true); } }}
        results={{ open: resultsOpen, rows: PASSED_ROWS, xp: 60, onAgain: () => setResultsOpen(false), onClose: () => setResultsOpen(false) }}
        veil={start.veil ? { text: "Loading the island\u2026" } : null}
        view={{ onTour: () => undefined, onReset: () => undefined }}
      />
    </div>
  );
}
