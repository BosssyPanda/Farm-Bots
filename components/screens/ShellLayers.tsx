"use client";
/**
 * The AppShell's layers (brief-ui-w3b steps 2-5), in DOM order: the top bar, main#main (the
 * panels layer) and the world layer with [world]'s stage. Stacking comes from the tokens.json
 * z-indexes in shell.module.css (world < panels < chrome < overlay), never from this order.
 *
 * main holds the narrow-window notice and the game: the content box, the left and right panel
 * slots, and the named slots the approved page brief will position (addendum 3: the HUD layer,
 * the slim control bar, the foldable code card, run progress, the results card). Each named
 * slot renders only when a screen fills it, unstyled until that brief; none is filled today,
 * and the HUD counters stay empty (save scope: no crop or resource counts yet).
 *
 * The slot widths are the cockpit store's column widths (tokens.json cockpitColumnsPx), as
 * custom properties shared with the world view, and useWorldInsets reports what the docked
 * chrome and panels cover for the stage, unless the screen reports its own (worldInsets "screen").
 * Static: no motion.
 */
import { usePathname } from "next/navigation";
import { createContext, useContext, useMemo, useRef, type CSSProperties, type ReactElement, type ReactNode } from "react";
import { DsRoot } from "@/components/ui/DsRoot";
import type { ShellArrangement } from "@/lib/design/theme.mjs";
import { selectColumnWidth, useCockpitStore } from "@/lib/stores/cockpit";
import type { OpenIslands } from "@/lib/ui/availability";
import { cx } from "@/lib/ui/cx";
import styles from "./shell.module.css";
import { useWorldInsets, type InsetTargets, type WorldInsetSource } from "./useWorldInsets";
import { TitleHoldLayer } from "./TitleHoldLayer";
import { usePlainStage } from "@/lib/stores/plainStage";
import { LazyWorldStage } from "./worldStage";

/** The page brief's HUD pieces (founder asks 2026-12-12: "Game HUD pieces"). */
export interface HudSlots {
  readonly nameBadge?: ReactNode;
  readonly objectiveChip?: ReactNode;
  /** Stays empty until the deeper pass: the save-scope ruling shows no crop or resource counts. */
  readonly counters?: ReactNode;
  readonly hint?: ReactNode;
}

export interface ShellSlots {
  /** Docked flush to the left window edge below the chrome, or floating; each panel inside takes the pointer. */
  readonly left?: ReactNode;
  readonly right?: ReactNode;
  readonly hud?: HudSlots;
  readonly controlBar?: ReactNode;
  /** Folds away; its fold state is the cockpit store's codeCardFolded. */
  readonly codeCard?: ReactNode;
  readonly runProgress?: ReactNode;
  readonly resultsCard?: ReactNode;
}

export interface ShellLayersProps extends ShellSlots {
  readonly arrangement: ShellArrangement;
  readonly mainId: string;
  /** The top bar's contents; null for none (the title poster). */
  readonly header: ReactNode;
  readonly notice: ReactNode;
  readonly world: boolean;
  /** "screen": the screen draws its own HUD over the world and publishes the insets (usePublishWorldInsets). */
  readonly worldInsets?: WorldInsetSource;
  readonly contentClassName?: string;
  /** False: no 3D stage in the world layer (the screen draws its own picture, see AppShell). Default true. */
  readonly stage?: boolean;
  /** The islands a player may enter here, decided on the server (lib/ui/openIslands.ts); the world stage reads it. */
  readonly openIslands: OpenIslands;
  readonly children?: ReactNode;
}

/** No bar behind the signs: they float on the sky (the wooden signs of the plain pages). 76 px stay free at the top. */
const HEADER = "pointer-events-none flex items-start justify-between gap-x-6 px-5 max-laptop:hidden";
const MAIN = "flex min-h-0 flex-1 flex-col focus-visible:outline-none focus-visible:[box-shadow:none]";
const HUD_PARTS = [
  ["nameBadge", "hud-name-badge"],
  ["objectiveChip", "hud-objective-chip"],
  ["counters", "hud-counters"],
  ["hint", "hud-hint"],
] as const;

function filled(node: ReactNode): boolean {
  return node !== undefined && node !== null && node !== false;
}

function Hud({ hud }: { readonly hud: HudSlots }): ReactElement | null {
  const parts = HUD_PARTS.filter(([key]) => filled(hud[key]));
  if (parts.length === 0) return null;
  return (
    <div data-layer="hud">
      {parts.map(([key, slot]) => (
        <div key={slot} data-slot={slot}>
          {hud[key]}
        </div>
      ))}
    </div>
  );
}

function NamedSlot({ name, children }: { readonly name: string; readonly children: ReactNode }): ReactElement | null {
  return filled(children) ? <div data-slot={name}>{children}</div> : null;
}

function slotWidths(left: number | null, right: number | null): CSSProperties {
  const px = (width: number | null): string => `${width ?? 0}px`;
  return { "--fb-slot-left": px(left), "--fb-slot-right": px(right) } as CSSProperties;
}

/**
 * True where the root layout's WorldHost keeps the stage mounted (the map and the island pages), so a page's own shell
 * draws no world layer there: going from the map to an island (Play, the Map button) never unmounts the canvas, the
 * world cache or the camera director, which is what lets the camera go down into the same running island.
 */
const WorldHostedContext = createContext(false);

/** The pages the persistent stage lives under: /map, /island/<id> and /settings (the island beside the paper). Every other page mounts its own layer. */
export function isHostedPath(pathname: string): boolean {
  return pathname === "/map" || pathname === "/settings" || pathname.startsWith("/island/");
}

/** The pages where the running island stands beside the paper: settings, and an island that is not open (its coming-soon page). */
function isPlainPath(pathname: string, openIslands: OpenIslands): boolean {
  if (pathname === "/settings") return true;
  if (!pathname.startsWith("/island/")) return false;
  return !(openIslands as ReadonlyArray<string>).includes(pathname.slice("/island/".length));
}

/** Mounted once by the root layout. Hosts the stage on the map and the island pages and tells their shells not to. */
export function WorldHost({ openIslands, children }: { readonly openIslands: OpenIslands; readonly children?: ReactNode }): ReactElement {
  const pathname = usePathname();
  const hosted = isHostedPath(pathname);
  const plain = isPlainPath(pathname, openIslands);
  const drawn = usePlainStage((state) => state.ready);
  return (
    <WorldHostedContext.Provider value={hosted}>
      {hosted && (
        <DsRoot>
          <div data-layer="world" className={cx(styles.world, plain && styles.worldPlain)}>
            <LazyWorldStage openIslands={openIslands} />
          </div>
        </DsRoot>
      )}
      {/* While the stage lives here, the page shell's own backdrop is clear (shell.module.css), so the world shows through it. */}
      <div style={{ display: "contents" }} data-world-hosted={hosted ? "true" : undefined} data-plain-ready={plain && drawn ? "true" : undefined}>
        {children}
      </div>
      <TitleHoldLayer />
    </WorldHostedContext.Provider>
  );
}

export function ShellLayers(props: ShellLayersProps): ReactElement {
  const { arrangement, mainId, header, notice, world, worldInsets = "panels", contentClassName, stage = true, openIslands, children, left, right, hud } = props;
  const hosted = useContext(WorldHostedContext);
  const headerRef = useRef<HTMLElement>(null);
  const leftRef = useRef<HTMLDivElement>(null);
  const rightRef = useRef<HTMLDivElement>(null);
  const targets = useMemo<InsetTargets>(() => ({ header: headerRef, left: leftRef, right: rightRef }), []);
  const leftWidth = useCockpitStore(selectColumnWidth("left"));
  const rightWidth = useCockpitStore(selectColumnWidth("right"));
  const hasHeader = filled(header);
  const hasLeft = filled(left);
  const hasRight = filled(right);
  const layout = [hasHeader && "header", hasLeft && "left", hasRight && "right"].filter(Boolean).join();
  useWorldInsets(arrangement, targets, layout, worldInsets);
  const content = cx("flex min-h-0 flex-1", world && "absolute inset-0", contentClassName ?? "flex-col");
  return (
    <>
      {hasHeader && (
        <header ref={headerRef} className={cx(HEADER, styles.chrome)} style={{ height: 76 }}>
          {header}
        </header>
      )}
      <main id={mainId} tabIndex={-1} className={cx(MAIN, world ? styles.panels : styles.flow, !hasHeader && styles.noChrome)}>
        {notice}
        <div data-game className={styles.game} style={slotWidths(hasLeft ? leftWidth : null, hasRight ? rightWidth : null)}>
          <div className={content}>{children}</div>
          {hasLeft && (
            <div ref={leftRef} data-slot="left" className={cx(styles.slot, styles.left)}>
              {left}
            </div>
          )}
          {hasRight && (
            <div ref={rightRef} data-slot="right" className={cx(styles.slot, styles.right)}>
              {right}
            </div>
          )}
          {hud && <Hud hud={hud} />}
          <NamedSlot name="control-bar">{props.controlBar}</NamedSlot>
          <NamedSlot name="code-card">{props.codeCard}</NamedSlot>
          <NamedSlot name="run-progress">{props.runProgress}</NamedSlot>
          <NamedSlot name="results-card">{props.resultsCard}</NamedSlot>
        </div>
      </main>
      {!hosted && (
        <div data-layer="world" className={styles.world}>
          {stage && <LazyWorldStage openIslands={openIslands} />}
        </div>
      )}
    </>
  );
}
