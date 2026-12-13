"use client";
/**
 * The Foreman's kit over the island (brief-ui-w5-kitprep item 4): the kit screen in place of the old island
 * bar and Concepts column, on the world the AppShell draws behind it. Runs answer from the FIXTURE transport
 * until /api/run, so the clipboard carries the "Fixture run" stamp. The pieces are wired to the app:
 * Run and Run again to the page's loop, Close and Escape to the end of the result, the Sky plate to the sky
 * store, the sound plate to the settings store's mute (the audio bus follows it), Tour and Reset view to
 * camera requests for [world]'s camera, the code to the session's editor files through the kit editor,
 * and what the clipboard covers to the world insets. The single-letter keys stay on until the Settings
 * switch lands (cut until after the reset).
 */
import { useCallback, useEffect, useMemo, useRef, useState, type ReactElement } from "react";
import { CODE_AREA_CLASS, CodeLines, type CodeClipboardProps } from "@/components/screens/kit/CodeClipboard";
import { KIT_COPY } from "@/components/screens/kit/copy";
import { KitScreen, type KitScreenProps } from "@/components/screens/kit/KitScreen";
import type { SkyPlateProps } from "@/components/screens/kit/Plates";
import type { PlayerFile } from "@/fixtures/engine/first-pass/types";
import { KitEditor } from "@/lib/editor/KitEditor";
import { requestMonaco } from "@/lib/editor/monacoLoad";
import { requestCamera } from "@/lib/stores/cockpit";
import { openChallenge, selectEditorFiles, setEditorFile, useSessionStore } from "@/lib/stores/session";
import { selectMuted, toggleMuted, useSettingsStore } from "@/lib/stores/settings";
import { selectSkyCycle, selectSkyTime, selectSkyWeather, setCycle, setTime, setWeather, useSkyStore } from "@/lib/stores/sky";
import { getObjective } from "@/lib/ui/content";
import { codeFontFamily } from "@/lib/ui/fonts";
import { useClipboardFold, type ClipboardFold } from "@/lib/ui/kit/useClipboardFold";
import { useScreenKeys } from "@/lib/ui/kit/useScreenKeys";
import type { KitIsland, KitViewModel } from "@/lib/ui/kit/viewModel";
import { KIT_ISLAND_COPY } from "./copy";
import { markedLinesOf, plankOf, printoutOf, resultRows, statusOf } from "./kitProps";
import { useClipboardInsets } from "./useClipboardInsets";
import { useKitRun, type KitRun } from "./useKitRun";

export interface KitIslandScreenProps {
  readonly island: KitIsland;
  /** The objective the clipboard holds; one of the island's. */
  readonly objectiveId: string;
}

interface EditorFile {
  readonly name: string;
  readonly code: string;
  readonly onChange: (code: string) => void;
}

interface Panels {
  readonly hintOpen: boolean;
  readonly skyOpen: boolean;
  readonly printoutOpen: boolean;
  readonly toggleHint: () => void;
  readonly toggleSky: () => void;
  readonly togglePrintout: () => void;
  readonly closePopovers: () => void;
}

/** The clipboard shows the objective's first file the player can edit (every Home Farm objective has one: Strategy.java). */
function editableFile(files: readonly PlayerFile[], objectiveId: string): PlayerFile {
  const file = files.find((candidate) => candidate.readOnly !== true);
  if (file === undefined) throw new Error(`objective "${objectiveId}" has no file the player can edit`);
  return file;
}

function useEditorFile(objectiveId: string, starter: readonly PlayerFile[]): EditorFile {
  const files = useSessionStore(selectEditorFiles(objectiveId)) ?? starter;
  const file = editableFile(files, objectiveId);
  const name = file.name;
  const onChange = useCallback((code: string): void => setEditorFile(objectiveId, name, code), [objectiveId, name]);
  return { name, code: file.content, onChange };
}

function usePanels(): Panels {
  const [hintOpen, setHintOpen] = useState(false);
  const [skyOpen, setSkyOpen] = useState(false);
  const [printoutOpen, setPrintoutOpen] = useState(true);
  const toggleHint = useCallback((): void => setHintOpen((open) => !open), []);
  const toggleSky = useCallback((): void => setSkyOpen((open) => !open), []);
  const togglePrintout = useCallback((): void => setPrintoutOpen((open) => !open), []);
  const closePopovers = useCallback((): void => {
    setHintOpen(false);
    setSkyOpen(false);
  }, []);
  return { hintOpen, skyOpen, printoutOpen, toggleHint, toggleSky, togglePrintout, closePopovers };
}

function useSky(panels: Panels): SkyPlateProps {
  const time = useSkyStore(selectSkyTime);
  const cycle = useSkyStore(selectSkyCycle);
  const weather = useSkyStore(selectSkyWeather);
  return { open: panels.skyOpen, onToggle: panels.toggleSky, time, onTime: setTime, cycle, onCycle: setCycle, weather, onWeather: setWeather };
}

function useKitKeys(model: KitViewModel, run: KitRun, panels: Panels, fold: ClipboardFold, resultsOpen: boolean): void {
  useScreenKeys(
    {
      letters: true,
      blocked: false,
      hasHint: model.objective !== null && model.objective.hint !== null,
      popoverOpen: panels.hintOpen || panels.skyOpen,
      resultsOpen,
      canRun: model.runBlock === null,
    },
    {
      onRun: run.run,
      onClosePopover: panels.closePopovers,
      onCloseResults: run.closeResults,
      onMute: toggleMuted,
      onToggleHint: panels.toggleHint,
      onFoldClipboard: fold.toggleByPlayer,
      onResetView: () => requestCamera("reset"),
    },
  );
}

function useClipboard(model: KitViewModel, file: EditorFile, panels: Panels, fold: ClipboardFold): CodeClipboardProps {
  const marked = markedLinesOf(model.markedLine, file.name);
  const printout = printoutOf(model.printout);
  const editor = (
    <KitEditor
      code={file.code}
      fileName={file.name}
      onChange={file.onChange}
      diagnostics={model.diagnostics}
      label={`${file.name} ${KIT_ISLAND_COPY.editorLabel}`}
      fontFamily={codeFontFamily}
      fallback={<CodeLines code={file.code} marked={marked} />}
      className={CODE_AREA_CLASS}
      markedLine={marked[0] ?? null}
    />
  );
  return {
    fileName: file.name,
    tag: KIT_ISLAND_COPY.fixtureTag,
    code: file.code,
    status: statusOf(model.run),
    markedLines: marked,
    printout: printout === null ? null : { ...printout, expanded: panels.printoutOpen, onToggle: panels.togglePrintout },
    folded: fold.folded,
    onFoldChange: fold.setByPlayer,
    editor,
    onReach: requestMonaco,
  };
}

interface ScreenParts {
  readonly model: KitViewModel;
  readonly run: KitRun;
  readonly panels: Panels;
  readonly code: CodeClipboardProps;
  readonly sky: SkyPlateProps;
  readonly muted: boolean;
  readonly resultsOpen: boolean;
}

function screenProps({ model, run, panels, code, sky, muted, resultsOpen }: ScreenParts): KitScreenProps {
  const ticket = model.objective;
  if (ticket === null) throw new Error("the island kit screen has no objective to show");
  const plank = plankOf(model);
  return {
    island: { kicker: KIT_COPY.islandKicker, name: model.island.name },
    objective: { objective: ticket.sign, hint: ticket.hint, hintOpen: panels.hintOpen, onHintToggle: panels.toggleHint },
    level: model.level,
    coins: model.coins,
    crops: model.cropsThisRun,
    sky,
    sound: { muted, onToggle: toggleMuted },
    code,
    run: { ...plank, onRun: run.run },
    results: { open: resultsOpen, rows: resultRows(model.results), xp: null, againDisabled: plank.disabled, onAgain: run.run, onClose: run.closeResults },
    view: { onTour: () => requestCamera("tour"), onReset: () => requestCamera("reset") },
    veil: null,
  };
}

export function KitIslandScreen({ island, objectiveId }: KitIslandScreenProps): ReactElement {
  const objective = useMemo(() => getObjective(objectiveId), [objectiveId]);
  useEffect(() => openChallenge(objective.id), [objective.id]);
  const root = useRef<HTMLDivElement>(null);
  const run = useKitRun(island, objective);
  const { model } = run;
  const resultsOpen = model.results !== null;
  const panels = usePanels();
  const fold = useClipboardFold({ busy: model.run.kind === "running" || resultsOpen, root });
  useClipboardInsets(root, fold.folded);
  useKitKeys(model, run, panels, fold, resultsOpen);
  const file = useEditorFile(objective.id, objective.starter);
  const code = useClipboard(model, file, panels, fold);
  const sky = useSky(panels);
  const muted = useSettingsStore(selectMuted);
  return (
    <div ref={root} data-kit-island={island.id}>
      <KitScreen {...screenProps({ model, run, panels, code, sky, muted, resultsOpen })} />
    </div>
  );
}
