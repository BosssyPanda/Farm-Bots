"use client";
/**
 * The database screens' two doors (Archive Tower): a topic's lesson (its walk of steps, in the lesson's order) and a database
 * challenge. Each loads the island's database content when it opens (one chunk, lib/ui/sqlTask.ts); until it is there the player
 * reads the task and sees Bossy busy, and a failed download says so and offers to try again.
 */
import { useCallback, useEffect, useRef, useState, type ReactElement } from "react";
import { KIT_COPY, islandKicker, stepOfTotal } from "@/components/screens/kit/copy";
import { KitScreen } from "@/components/screens/kit/KitScreen";
import { usePanels, useSky } from "@/components/screens/kitIsland/KitIslandScreen";
import { useStepIndex } from "@/components/screens/lesson/LessonStepScreen";
import { requestCamera } from "@/lib/stores/cockpit";
import { selectMuted, toggleMuted, useSettingsStore } from "@/lib/stores/settings";
import { keepChallengeId, keepStepId } from "@/lib/ui/kit/place";
import type { KitChallenge } from "@/lib/ui/kit/challenge";
import { useRunKitGetter } from "@/lib/ui/run/runKitContext";
import { setCurrentStep } from "@/lib/game/steps";
import { markOffered, mayOfferToday, type PracticeCard } from "@/lib/game/practice";
import { usePracticeStore } from "@/lib/stores/practice";
import { usePracticeDue } from "@/lib/ui/practice/usePracticeDue";
import type { PracticeMode } from "@/lib/ui/practice/mode";
import { useSaveSnapshot } from "@/lib/ui/saveHooks";
import { saveGate as saveGateOf } from "@/lib/ui/saveStatus";
import { findChallenge, findStep, loadSqlIsland, type SqlIslandDef, type SqlStep } from "@/lib/ui/sqlTask";
import type { SqlLesson } from "@/lib/ui/sqlTypes";
import { SQL_COPY } from "./copy";
import { SqlSheet } from "./SqlSheet";
import { SqlTaskScreen } from "./SqlTaskScreen";

type Loaded = { readonly kind: "loading" } | { readonly kind: "failed"; readonly message: string } | { readonly kind: "ready"; readonly def: SqlIslandDef };

const LOAD_FAILED = "The database lessons did not load. Check the internet connection, then try again.";

function useIslandDef(islandId: string): readonly [Loaded, () => void] {
  const [state, setState] = useState<Loaded>({ kind: "loading" });
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let live = true;
    loadSqlIsland(islandId).then(
      (def) => live && setState({ kind: "ready", def }),
      () => live && setState({ kind: "failed", message: LOAD_FAILED }),
    );
    return () => {
      live = false;
    };
  }, [islandId, attempt]);
  const retry = useCallback((): void => {
    setState({ kind: "loading" });
    setAttempt((n) => n + 1);
  }, []);
  return [state, retry];
}

interface WaitingProps {
  readonly island: { readonly id: string; readonly name: string; readonly order: number };
  readonly goal: string;
  readonly state: Loaded;
  readonly retry: () => void;
}

/** The kit with the task's goal readable and the sheet saying Bossy is busy; Run waits until the tables are there. */
function Waiting({ island, goal, state, retry }: WaitingProps): ReactElement {
  const panels = usePanels();
  const sky = useSky(panels);
  const muted = useSettingsStore(selectMuted);
  const root = useRef<HTMLDivElement>(null);
  return (
    <div ref={root} data-kit-island={island.id}>
      <KitScreen
        island={{ id: island.id, kicker: islandKicker(island.order), name: island.name }}
        objective={{ objective: goal, hints: [], hintsOpen: 0, onNextHint: () => undefined, hintOpen: false, onHintToggle: () => undefined }}
        level={null}
        coins={null}
        crops={null}
        sky={sky}
        sound={{ muted, onToggle: toggleMuted }}
        code={{ fileName: SQL_COPY.fileName, tag: null, code: "", status: { text: KIT_COPY.statusReady, kind: "idle" }, folded: false, onFoldChange: () => undefined, paperKey: "waiting", sheet: null }}
        run={{ state: "idle", disabled: true, label: KIT_COPY.run, phase: null, tagged: false, onRun: () => undefined }}
        results={{ open: false, rows: [], xp: null, onAgain: () => undefined, onClose: () => undefined }}
        view={{ onTour: () => requestCamera("tour"), onReset: () => requestCamera("reset") }}
        veil={null}
        board={null}
      >
        <SqlSheet state={state.kind === "failed" ? { kind: "failed", message: state.message, retry } : { kind: "loading" }} root={root} />
      </KitScreen>
    </div>
  );
}

export interface SqlLessonScreenProps {
  readonly island: { readonly id: string; readonly name: string; readonly order: number };
  readonly lesson: SqlLesson;
  readonly stepParam: string | null;
  readonly onChallenge: () => void;
  readonly cameFromChallenge?: boolean;
  readonly challengeTitle: string;
}

export function SqlLessonScreen({ island, lesson, stepParam, onChallenge, challengeTitle, cameFromChallenge = false }: SqlLessonScreenProps): ReactElement {
  const getKit = useRunKitGetter();
  const [state, retry] = useIslandDef(island.id);
  const [index, go] = useStepIndex(island.id, lesson, stepParam);
  const info = lesson.steps[index];
  if (info === undefined) throw new Error("the lesson has no step to show");
  const { id: stepId } = info;
  useEffect(() => keepStepId(island.id, stepId), [island.id, stepId]);
  const remember = useCallback(
    (id: string | null): void => {
      getKit().saveStore.update((save) => {
        const result = setCurrentStep(save, id, Date.now());
        return result.ok ? result.value : save;
      });
    },
    [getKit],
  );
  const last = index === lesson.steps.length - 1;
  // After the lesson: the "Quick practice" card, once a day and only while questions are due (as on the Java lesson screen).
  const [offering, setOffering] = useState(false);
  const offered = usePracticeDue([lesson.concept]);
  const startPractice = usePracticeStore((state) => state.start);
  const saveGate = saveGateOf(useSaveSnapshot());
  const advance = useCallback((): void => {
    if (last) {
      if (!offering && offered.cards.length > 0 && saveGate.kind === "ready" && mayOfferToday(saveGate.save, offered.today)) {
        getKit().saveStore.update((save) => markOffered(save, offered.today));
        setOffering(true);
        return;
      }
      remember(null);
      onChallenge();
      return;
    }
    const next = lesson.steps[index + 1];
    if (next === undefined) throw new Error("no next step");
    remember(next.id);
    go(index + 1);
  }, [go, index, last, lesson.steps, onChallenge, remember, offering, offered, saveGate, getKit]);
  const goBack = useCallback((): void => {
    const previous = lesson.steps[index - 1];
    if (previous === undefined) return;
    remember(previous.id);
    go(index - 1);
  }, [go, index, lesson.steps, remember]);
  if (state.kind !== "ready") return <Waiting island={island} goal={info.goal} state={state} retry={retry} />;
  const found = findStep(state.def, stepId);
  if (found === null) throw new Error(`the database content has no step "${stepId}"`);
  const pegs = lesson.steps.map((_, i) => (i < index ? ("done" as const) : i === index ? ("now" as const) : ("todo" as const)));
  return (
    <SqlTaskScreen
      key={stepId}
      island={island}
      database={found.database}
      id={stepId}
      kind={found.step.kind}
      goal={found.step.goal}
      step={found.step}
      challenge={null}
      walk={{ label: stepOfTotal(index + 1, lesson.steps.length), pegs, title: found.step.title, onBack: index > 0 ? goBack : null, code: lesson.concept, hl: lesson.hl, onChallenge: cameFromChallenge ? onChallenge : null }}
      afterTag={last ? `${KIT_COPY.challenge} ${challengeTitle}` : stepOfTotal(index + 2, lesson.steps.length)}
      last={last}
      advance={advance}
      onNextChallenge={null}
      onLesson={null}
      concept={lesson.concept}
      autoCard={index === 0}
      offer={
        offering
          ? {
              topics: offered.cards.map((card) => card.concept),
              // Start: on to the challenge first (where the lesson was going), then the practice on top; Later: just on to the challenge.
              onStart: () => {
                setOffering(false);
                remember(null);
                onChallenge();
                startPractice(offered.cards, "lesson");
              },
              onLater: () => {
                setOffering(false);
                remember(null);
                onChallenge();
              },
            }
          : null
      }
    />
  );
}

export interface SqlChallengeScreenProps {
  readonly island: { readonly id: string; readonly name: string; readonly order: number };
  readonly challenge: KitChallenge;
  /** Next challenge's action; null on the island's last. */
  readonly onNext: (() => void) | null;
  /** The Lesson button's action; null when the topic has no lesson. */
  readonly onLesson: (() => void) | null;
  /** The topic the challenge teaches (its card). */
  readonly concept: string;
}

export function SqlChallengeScreen({ island, challenge, onNext, onLesson, concept }: SqlChallengeScreenProps): ReactElement {
  const [state, retry] = useIslandDef(island.id);
  const { id } = challenge;
  useEffect(() => keepChallengeId(island.id, id), [island.id, id]);
  if (state.kind !== "ready") return <Waiting island={island} goal={challenge.goal} state={state} retry={retry} />;
  const found = findChallenge(state.def, id);
  if (found === null) throw new Error(`the database content has no challenge "${id}"`);
  return (
    <SqlTaskScreen key={id} island={island} database={found.database} id={id} kind="challenge" goal={found.challenge.goal} step={null} challenge={found.challenge} walk={null} afterTag="" last={false} advance={() => undefined} onNextChallenge={onNext} onLesson={onLesson} concept={concept} autoCard={false} />
  );
}

export interface SqlPracticeScreenProps {
  readonly island: { readonly id: string; readonly name: string; readonly order: number };
  readonly card: PracticeCard;
  readonly practice: PracticeMode;
  /** The topic's "HL only" flag, for the ticket's tag. */
  readonly hl: boolean;
}

/** The practice file's question for a card, loaded when the practice reaches it (its own chunk, with the answers). */
async function practiceStepOf(island: string, id: string): Promise<SqlStep | null> {
  const file = (await import(`../../../lib/content/practice/sql-${island}.generated.json`)) as { default: { steps: readonly SqlStep[] } };
  return file.default.steps.find((step) => step.id === id) ?? null;
}

/**
 * One practice question of a database topic on the database screen: the tables at the left, the query on the clipboard, the choices
 * or blanks as in a lesson. The first return is the missed step itself (found in the island's database content); a new question comes
 * from the practice file. A right answer pays the practice card and moves the topic on (components/screens/practice/PracticeScreen.tsx).
 */
export function SqlPracticeScreen({ island, card, practice, hl }: SqlPracticeScreenProps): ReactElement | null {
  const [state, retry] = useIslandDef(island.id);
  const [extra, setExtra] = useState<{ readonly id: string; readonly step: SqlStep | null } | null>(null);
  const [failed, setFailed] = useState<Error | null>(null);
  useEffect(() => {
    if (card.kind === "step") return undefined;
    let live = true;
    practiceStepOf(island.id, card.step).then(
      (step) => live && setExtra({ id: card.step, step }),
      (error: unknown) => live && setFailed(error instanceof Error ? error : new Error(String(error))),
    );
    return () => {
      live = false;
    };
  }, [card.kind, card.step, island.id]);
  if (failed !== null) throw failed;
  if (state.kind !== "ready") return <Waiting island={island} goal="" state={state} retry={retry} />;
  const own = state.def.concepts.find((concept) => concept.code === card.concept);
  if (own === undefined) throw new RangeError(`the database content has no topic "${card.concept}"`);
  const step = card.kind === "step" ? (findStep(state.def, card.step)?.step ?? null) : extra !== null && extra.id === card.step ? extra.step : undefined;
  if (step === undefined) return null; // the question is still loading
  if (step === null) throw new RangeError(`the practice question ${card.step} is not in the database files`);
  const pegs = Array.from({ length: practice.total }, (_, i) => (i < practice.index ? ("done" as const) : i === practice.index ? ("now" as const) : ("todo" as const)));
  return (
    <SqlTaskScreen
      key={`${practice.index}:${card.step}`}
      island={island}
      database={own.database ?? state.def.database}
      id={card.step}
      kind={step.kind}
      goal={step.goal}
      step={step}
      challenge={null}
      walk={{ label: practice.label, pegs, title: step.title, onBack: null, code: card.concept, hl, onChallenge: null }}
      afterTag=""
      last={practice.last}
      advance={practice.onNext}
      onNextChallenge={null}
      onLesson={null}
      concept={card.concept}
      autoCard={false}
      practice={practice}
    />
  );
}
