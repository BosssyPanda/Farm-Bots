"use client";
/**
 * The player's own farm (owner, 23 Dec 2026, look 1 "On the field"): the lessons' view pulled back so the whole field, Bossy and the
 * program are on screen together; signs at the top, the clipboard on the right, the Run plank below, the paper "My farm · Run 2 of 4
 * today: full pay". A run goes to /api/run in mode "farm" (lib/client/farmSession.ts); its steps play on the 3D field through the
 * port in lib/stores/farmStage.ts; the coin sign counts up as coins arrive. Normal speed first, "Faster" plays it 4 times as fast,
 * "Skip to the end" shows the finished field. No XP, no goal. Without 3D graphics the 2D board shows the field.
 */
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactElement } from "react";
import { CODE_AREA_CLASS, CodeLines } from "@/components/screens/kit/CodeClipboard";
import { FixNote } from "@/components/screens/kit/FixNote";
import { islandKicker } from "@/components/screens/kit/copy";
import { KitScreen } from "@/components/screens/kit/KitScreen";
import { usePanels, useSky } from "@/components/screens/kitIsland/KitIslandScreen";
import { useClipboardInsets } from "@/components/screens/kitIsland/useClipboardInsets";
import { usePublishFieldView } from "@/components/screens/useWorldInsets";
import { probeWebGL2 } from "@/components/world/fallback/webgl";
import type { FarmCoinFlight, FarmStep } from "@/components/world/blocky/farm/farm.mjs";
import { FIRST_FARM_PROGRAM } from "@/content/farm/firstProgram";
import { openedOf } from "@/lib/client/farmOpened";
import { createFarmSession, nextRunNumber } from "@/lib/client/farmSession";
import { fieldAtFrame, standAtFrame } from "@/lib/client/farmFrames";
import { fieldViewOf } from "@/lib/client/farmSteps";
import { FARM_WORDS, payLines, paperLine } from "@/lib/client/farmWords";
import { topBar } from "@/lib/client/saveReadouts";
import { KitEditor } from "@/lib/editor/KitEditor";
import { requestMonaco } from "@/lib/editor/monacoLoad";
import { gameOrder } from "@/lib/editor/metCards";
import { useSuggestSource } from "@/lib/editor/useSuggestSource";
import { useStepByStep } from "@/components/screens/kit/stepper/useStepByStep";
import { createFarmLine, setFarmPort } from "@/lib/stores/farmStage";
import { stepFrame, type StepHost } from "@/lib/stores/stepByStep";
import { requestCamera } from "@/lib/stores/cockpit";
import { selectMuted, toggleMuted, useSettingsStore } from "@/lib/stores/settings";
import { codeFontFamily } from "@/lib/ui/fonts";
import { startedTopics } from "@/lib/ui/javaWords";
import { askStanding, clearFix, fixSentences, fixesStanding, showAsk, showFixes, useFixStore, withWord } from "@/lib/ui/kit/fixState";
import { useClipboardFold } from "@/lib/ui/kit/useClipboardFold";
import { useMotionPolicy } from "@/lib/ui/motionPolicy";
import { useRunKitGetter } from "@/lib/ui/run/runKitContext";
import { useSaveSnapshot } from "@/lib/ui/saveHooks";
import { KIT_ISLAND_COPY } from "@/components/screens/kitIsland/copy";
import { FarmGuide } from "./FarmGuide";
import { FARM_GUIDE } from "@/lib/content/farmGuide";
import type { RunResponseV2, RunSubmissionV2 } from "@/lib/runner/contract";
import { type GuidePage, GUIDE_WORDS, openPagesOf, pageOfFarmId, stillClosed } from "@/lib/ui/farmGuide";
import { useLettersIntoCode } from "@/lib/ui/kit/useLettersIntoCode";
import s from "./farm.module.css";

const FILE = "Strategy.java";
/** The paper's head, as on the owner's picked picture; the request keeps Strategy.java. */
const SHOWN_FILE = "Farm.java";
const SCOPE = "farm";
/** Before any lesson is begun (the farm opens with its challenge, First Sprout). */
const FIRST_TOPIC = "B2.3.1";
/** Development only (never in a production build): a recorded reply in localStorage answers the run in place of the engine, to look at a run in the middle. */
function devReply(): Response | null {
  if (process.env.NODE_ENV !== "development") return null;
  const text = window.localStorage.getItem("farmbots.dev.farmReply");
  return text === null ? null : new Response(text, { status: 200 });
}
const clockNow = (): number => Date.now();
const clockOffset = (): number => -new Date().getTimezoneOffset();

/** Seconds one step takes at normal speed (the 3D farm shortens it by the speed). */
function stepSeconds(step: FarmStep): number {
  switch (step.kind) {
    case "grow":
      return 0;
    case "rest":
      return 0.06;
    case "plant":
    case "water":
      return 0.2;
    case "harvest":
      return 0.26;
    default:
      return 0.15;
  }
}

const SEEN_KEY = "farmbots.farm.guideSeen";
function readSeen(): readonly string[] {
  try {
    const value: unknown = JSON.parse(window.localStorage.getItem(SEEN_KEY) ?? "[]");
    return Array.isArray(value) ? value.filter((entry): entry is string => typeof entry === "string") : [];
  } catch {
    return [];
  }
}

export function FarmScreen(): ReactElement {
  const getKit = useRunKitGetter();
  const kit = getKit();
  const snapshot = useSaveSnapshot();
  const save = snapshot?.save ?? null;
  if (save === null) throw new Error("the farm screen opened with no save");
  const reducedMotion = useMotionPolicy() === "reduce";
  const session = useMemo(
    () => createFarmSession({ fetch: (url, init) => Promise.resolve(devReply() ?? globalThis.fetch(url, init)), saveStore: kit.saveStore, now: clockNow, offsetMinutes: clockOffset }),
    [kit.saveStore],
  );
  const state = useSyncExternalStore(session.subscribe, session.getState, session.getState);
  const [text, setText] = useState<string>(() => save.farm.program?.files.find((file) => file.name === FILE)?.content ?? FIRST_FARM_PROGRAM);
  const [speed, setSpeed] = useState<1 | 4>(1);
  const [progress, setProgress] = useState(0);
  const [flown, setFlown] = useState(0);
  // The crops of this run that the player has seen being picked: the crop sign counts them while Bossy works, as in the lessons.
  const [picked, setPicked] = useState(0);
  const [boardOnly, setBoardOnly] = useState(false);
  const [inWorld, setInWorld] = useState(false);
  const inWorldNow = useRef(false);
  const [tab, setTab] = useState<"code" | "guide">("code");
  const [guideId, setGuideId] = useState("your-field");
  const [seen, setSeen] = useState<readonly string[]>(() => readSeen());
  const [hover, setHover] = useState<{ readonly id: string; readonly x: number; readonly y: number } | null>(null);
  const markSeen = useCallback((id: string): void => {
    setSeen((before) => {
      if (before.includes(id)) return before;
      const next = [...before, id];
      window.localStorage.setItem(SEEN_KEY, JSON.stringify(next));
      return next;
    });
  }, []);
  const showPage = useCallback(
    (id: string): void => {
      setGuideId(id);
      markSeen(id);
    },
    [markSeen],
  );
  const fieldNow = useRef(fieldViewOf(save.farm));
  const busyNow = useRef(false);
  const pagesRef = useRef<readonly GuidePage[]>([]);
  const line = useMemo(() => createFarmLine(), []);
  const speedRef = useRef<1 | 4>(1);
  const pendingRef = useRef(state.pending);
  useEffect(() => {
    pendingRef.current = state.pending;
  }, [state.pending]);

  // The world's end of the farm: a port with the saved field. Leaving the page writes a run that is still being shown.
  const mountedAt = useRef(save);
  useEffect(() => {
    const first = mountedAt.current;
    const opened = openedOf(first.unlocks.ids);
    setFarmPort({
      field: fieldViewOf(first.farm),
      opened,
      reduced: reducedMotion,
      coins: (flight: FarmCoinFlight) => {
        const percent = pendingRef.current?.percent ?? 100;
        setFlown((n) => n + (flight.coins * percent) / 100);
      },
      landed: () => setPicked((n) => n + 1),
      listen: line.listen,
      mounted: (on) => {
        inWorldNow.current = on;
        setInWorld(on);
      },
      cropAt: (x, y) => fieldNow.current.tiles[y * fieldNow.current.width + x]?.crop ?? null,
      canPick: () => !busyNow.current,
      pick: (id) => {
        const page = pageOfFarmId(pagesRef.current, id);
        if (page === undefined) return;
        showPage(page.id);
        setTab("guide");
        setHover(null);
      },
      hover: setHover,
    });
    void probeWebGL2().then((ok) => setBoardOnly(!ok));
    const leave = (): void => session.leave();
    window.addEventListener("pagehide", leave);
    return () => {
      window.removeEventListener("pagehide", leave);
      session.leave();
      setFarmPort(null);
    };
  }, [line, session, reducedMotion, showPage]);

  // The show: the steps one after the other, shortened by the speed; the end settles the field the run really ended on.
  const finishShow = useCallback((): void => {
    const play = session.getState().play;
    if (play !== null) {
      line.send({ kind: "settle", field: play.finalField });
      // Bossy ends where the run left him
      const last = [...play.steps].reverse().find((step) => step.kind === "move" || step.kind === "plant" || step.kind === "harvest" || step.kind === "water");
      if (last !== undefined && "x" in last) line.send({ kind: "stand", x: last.x, y: last.y, seconds: 0 });
    }
    session.finish();
    // Refused (another tab ran the farm on): the field shows what is saved, not what this run did.
    const farm = kit.saveStore.getSnapshot().save?.farm;
    if (play !== null && session.getState().last === null && farm !== undefined) line.send({ kind: "settle", field: fieldViewOf(farm) });
  }, [kit.saveStore, line, session]);
  useEffect(() => {
    const play = state.play;
    if (state.phase !== "playing" || play === null) return undefined;
    if (reducedMotion) {
      finishShow();
      return undefined;
    }
    let at = 0;
    let timer = 0;
    let stopped = false;
    const next = (): void => {
      if (stopped) return;
      if (at >= play.steps.length) {
        setProgress(1);
        // The last crops are still in the air: they land before the show ends.
        const airborne = play.steps.slice(-5).some((last) => last.kind === "harvest");
        timer = window.setTimeout(finishShow, (airborne ? 1500 : 700) / (speedRef.current > 1 ? 2 : 1));
        return;
      }
      const step = play.steps[at]!;
      at += 1;
      line.send({ kind: "step", step });
      // With the 3D farm the sign counts when the crop has landed in the cart (landed, above); without it, when it is picked.
      if (step.kind === "harvest" && !inWorldNow.current) setPicked((n) => n + 1);
      setProgress(at / play.steps.length);
      timer = window.setTimeout(next, (stepSeconds(step) * 1000) / speedRef.current);
    };
    next();
    return () => {
      stopped = true;
      window.clearTimeout(timer);
    };
  }, [state.play, state.phase, reducedMotion, line, finishShow]);

  const go = useCallback(
    (code: string): void => {
      clearFix();
      setFlown(0);
      setPicked(0);
      setProgress(0);
      speedRef.current = 1;
      setSpeed(1);
      line.send({ kind: "stand", x: 0, y: 0, seconds: 0 }); // every run starts at (0, 0)
      line.send({ kind: "speed", speed: 1 });
      void session.run({ wrapper: "strategy-body", files: [{ name: FILE, content: code }] }).then(() => {
        // Autocorrect on the farm run: the repaired text goes into the editor, marked, and said; 2 words that fit ask instead.
        const response = session.getState().response;
        if (response === null) return;
        if (response.fixes !== undefined && response.repaired !== undefined) {
          const texts: Record<string, string> = {};
          for (const file of response.repaired) texts[file.name] = file.content;
          const mine = texts[FILE];
          if (mine !== undefined) setText(mine);
          showFixes(SCOPE, response.fixes, texts);
        } else if (response.ask !== undefined) {
          showAsk(SCOPE, response.ask, code);
        }
      });
    },
    [line, session],
  );
  const faster = (): void => {
    const next = speedRef.current === 1 ? 4 : 1;
    speedRef.current = next;
    setSpeed(next);
    line.send({ kind: "speed", speed: next });
  };
  const skip = (): void => finishShow();

  const shown = useFixStore((store) => store.shown);
  const files = [{ name: FILE, content: text }];
  const fixSay = fixSentences(shown, SCOPE, files);
  const asking = askStanding(shown, SCOPE, files);
  const pick = (word: string): void => {
    if (asking === null) return;
    const next = withWord(text, asking.ask, word);
    setText(next);
    go(next);
  };

  const root = useRef<HTMLDivElement>(null);
  const panels = usePanels();
  const sky = useSky(panels);
  const muted = useSettingsStore(selectMuted);
  const fold = useClipboardFold({ busy: state.phase !== "idle", root });
  useClipboardInsets(root, fold.folded);
  usePublishFieldView(SCOPE);
  useLettersIntoCode();
  useEffect(() => requestCamera("field"), []);
  const bar = topBar(save);
  const busy = state.phase !== "idle";
  // Step by step on the farm: a look back at the run just played. The field of each step is built from the reply's frames and sent
  // to the 3D farm; closing puts the real field of the save back. Nothing here writes the save or pays.
  const saveNow = useRef(save);
  const lookBack = useRef<{ run: NonNullable<RunResponseV2["run"]>; startTick: number } | null>(null);
  const sentNow = useRef(state.sent);
  useEffect(() => {
    saveNow.current = save;
    sentNow.current = state.sent;
  }, [save, state.sent]);
  const stepHost = useMemo<StepHost>(() => {
    const place = (index: number): void => {
      const back = lookBack.current;
      if (back === null) return;
      const at = standAtFrame(back.run.start, back.run.frames, index);
      line.send({ kind: "stand", x: at.x, y: at.y, seconds: 0 });
    };
    return {
      open(_trace, reply) {
        const tick = (sentNow.current?.save as { farm?: { tick?: number } } | null | undefined)?.farm?.tick ?? 0;
        lookBack.current = reply?.run === null || reply?.run === undefined ? null : { run: reply.run, startTick: tick };
      },
      show(trace, index) {
        const back = lookBack.current;
        if (back === null) return;
        const frame = stepFrame(trace, index, back.run.frames.length);
        line.send({ kind: "settle", field: fieldAtFrame(back.run.start, back.run.frames, frame, back.startTick) });
        place(frame);
      },
      close() {
        const back = lookBack.current;
        lookBack.current = null;
        line.send({ kind: "settle", field: fieldViewOf(saveNow.current.farm) });
        if (back !== null) place(back.run.frames.length - 1);
      },
    };
  }, [line]);
  const stepper = useStepByStep(busy ? null : (state.sent as RunSubmissionV2 | null), false, stepHost);
  useEffect(() => {
    busyNow.current = busy;
    fieldNow.current = fieldViewOf(save.farm);
  }, [busy, save.farm]);
  // "How it works": the open crops and machines, and which pages were opened once
  const pages = useMemo(() => openPagesOf(FARM_GUIDE, save.unlocks.ids), [save.unlocks.ids]);
  useEffect(() => {
    pagesRef.current = pages;
  }, [pages]);
  const closed = useMemo(() => stillClosed(FARM_GUIDE, save.unlocks.ids), [save.unlocks.ids]);
  // The words offered while typing: every lesson up to the furthest one begun, the first program and the programs of the open pages.
  const reached = useMemo(() => {
    const begun = startedTopics(save);
    return gameOrder().filter((entry) => begun.has(entry.concept)).at(-1)?.concept ?? FIRST_TOPIC;
  }, [save]);
  const given = useMemo(() => [FIRST_FARM_PROGRAM, ...pages.flatMap((page) => page.program?.files.map((file) => file.lines.join("\n")) ?? [])], [pages]);
  const suggestSource = useSuggestSource({ taskId: `${reached}/farm`, given });
  // The row of code signs: what the programs of the open pages need (the first program at the start).
  const signsTask = useMemo(() => ({ start: "", finished: given.join("\n") }), [given]);
  const fresh = useMemo(() => new Set(pages.filter((page) => page.kind !== "intro" && !seen.includes(page.id)).map((page) => page.id)), [pages, seen]);
  useEffect(() => {
    if (tab === "guide") fold.setByPlayer(false);
  }, [tab, fold]);
  const runNumber = nextRunNumber(save, clockNow(), clockOffset());
  const coins = busy ? save.coins.count + Math.floor(flown) : save.coins.count;
  const marks = fixesStanding(shown, SCOPE, FILE, text);
  const failedLine = state.note !== null && state.note.kind === "not-yet" ? state.note.line : null;
  const markedLine = state.note !== null && state.note.kind === "not-yet" ? state.note.codeLine : null;
  const payed = state.last === null ? [] : payLines(state.last, state.lastCrops);

  const below = (
    <>
      <FixNote lines={fixSay} ask={asking === null ? null : { text: asking.text, options: asking.ask.options }} onPick={pick} />
      <div data-farm-lines>
        {busy && <p>{FARM_WORDS.working}</p>}
        {!busy && failedLine !== null && <p data-farm-failed>{failedLine}</p>}
        {!busy && payed.map((say) => <p key={say}>{say}</p>)}
      </div>
    </>
  );
  const code = {
    fileName: SHOWN_FILE,
    tag: null,
    code: text,
    status: failedLine !== null && !busy ? { text: failedLine, kind: "fail" as const, reason: failedLine } : busy ? { text: KIT_ISLAND_COPY.statusRunning, kind: "running" as const } : { text: KIT_ISLAND_COPY.statusReady, kind: "idle" as const },
    markedLines: markedLine === null ? [] : [markedLine],
    fileTabs: {
      tabs: [
        { name: SHOWN_FILE, readOnly: false },
        { name: GUIDE_WORDS.tab, readOnly: false },
      ],
      active: tab === "guide" ? GUIDE_WORDS.tab : SHOWN_FILE,
      onSelect: (name: string) => {
        setTab(name === GUIDE_WORDS.tab ? "guide" : "code");
        if (name === GUIDE_WORDS.tab) markSeen(guideId);
      },
    },
    folded: fold.folded,
    onFoldChange: fold.setByPlayer,
    onReach: requestMonaco,
    paperKey: SCOPE,
    resultTick: (state.response === null ? 0 : 1) + stepper.closes,
    foot: tab === "guide" ? <span /> : below,
    // The player's own farm has no hints: its code is what they see. The guide tab and the step-by-step paper have no row.
    signs: tab === "guide" || stepper.sheet !== null ? null : { task: signsTask, language: "java" as const, disabled: busy },
    sheet: stepper.sheet,
    editor: tab === "guide" ? (
      <FarmGuide pages={pages} openId={guideId} onOpen={showPage} fresh={fresh} closed={closed} />
    ) : (
      <KitEditor
        code={text}
        fileName={FILE}
        onChange={(next) => {
          setText(next);
          if (shown !== null) clearFix();
        }}
        diagnostics={state.failed?.diagnostics ?? []}
        label={`${FILE} ${KIT_ISLAND_COPY.editorLabel}`}
        readOnly={busy}
        fontFamily={codeFontFamily}
        fallback={<CodeLines code={text} marked={markedLine === null ? [] : [markedLine]} hanging={false} fixMarks={marks} />}
        className={CODE_AREA_CLASS}
        markedLine={busy ? null : markedLine}
        fixMarks={marks}
        documentKey={`${SCOPE}/${FILE}`}
        suggest={suggestSource}
      />
    ),
  };

  return (
    <div ref={root} data-farm-screen data-farm-3d={inWorld ? "true" : "false"}>
      <KitScreen
        island={{ id: "home-farm", kicker: islandKicker(1), name: "Home Farm" }}
        objective={{ objective: paperLine(runNumber), hints: [], hintsOpen: 1, onNextHint: () => undefined, hintOpen: false, onHintToggle: () => undefined }}
        level={bar === null ? null : { level: bar.level, xp: bar.into, xpForNext: bar.needed }}
        coins={coins}
        crops={busy ? picked : save.coins.cropsSeen}
        cropsMode={busy ? "run" : "all"}
        sky={sky}
        sound={{ muted, onToggle: toggleMuted }}
        code={code}
        run={busy ? { state: "running", disabled: true, progress, phase: FARM_WORDS.working, onRun: () => undefined } : { state: "idle", disabled: false, progress: 0, phase: null, onRun: () => go(text) }}
        results={{ open: false, rows: [], xp: null, next: null, onAgain: () => undefined, onClose: () => undefined }}
        view={{ onTour: () => requestCamera("tour"), onReset: () => requestCamera("field") }}
        reduce={reducedMotion}
      >
        {stepper.button}
        {stepper.reads}
        {state.phase === "playing" && (
          <div className={s.speed}>
            <button type="button" className={s.plank} aria-pressed={speed === 4} onClick={faster}>
              {speed === 4 ? FARM_WORDS.normalSpeed : FARM_WORDS.faster}
            </button>
            <button type="button" className={s.plank} onClick={skip}>
              {FARM_WORDS.fastest}
            </button>
          </div>
        )}
      </KitScreen>
      {hover !== null && tab !== "guide" ? <span className={s.nametag} style={{ left: hover.x, top: hover.y }}>{pageOfFarmId(pages, hover.id)?.name ?? hover.id}</span> : null}
      {boardOnly && <Board2D field={state.play?.finalField ?? fieldViewOf(save.farm)} />}
    </div>
  );
}

/** The field without 3D graphics: a grid of tiles with the crop's first letter. */
function Board2D({ field }: { readonly field: ReturnType<typeof fieldViewOf> }): ReactElement {
  return (
    <div className={s.board} style={{ gridTemplateColumns: `repeat(${field.width}, 34px)` }} role="img" aria-label="Your field">
      {field.tiles.map((tile, index) => (
        <div key={index} className={s.tile} data-crop={tile.crop ?? undefined} data-stage={tile.crop === null ? undefined : tile.stage}>
          {tile.crop === null ? "" : tile.crop.charAt(0)}
        </div>
      ))}
    </div>
  );
}
