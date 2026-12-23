"use client";
/**
 * The skill map (the owner's pick of 23 Dec 2026, "The growing tree"): a big block tree in the sky with 1 branch for each island and a
 * marker on it for each of the 112 topics. The player sees 1 branch close up and flies round the trunk to the next, like on the
 * world map: arrows, the numbers 1 to 9, the arrow keys and the wheel all fly. Everything on top of the picture is DOM: the signs, the
 * topic name tags (real text, under their markers), the paper of the topic under the pointer or in focus, and a list of every topic
 * for screen readers; with no 3D the same list is the whole page.
 *
 * The scene itself is its own chunk (components/world/skilltree/skillScene.ts), loaded after the page can be used.
 */
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactElement } from "react";
import { Icon } from "@/components/icons/Icon";
import { ArrowPlank } from "@/components/screens/map/ArrowPlank";
import { IslandRow } from "@/components/screens/map/IslandRow";
import type { MapIsland } from "@/components/screens/map/mapTypes";
import signs from "@/components/screens/map/signs.module.css";
import type { BranchLayout, BranchLook, SkillScene } from "@/components/world/skilltree/skillScene";
import { acquireWorldAudio, type WorldAudio } from "@/lib/audio/worldAudio";
import { cx } from "@/lib/ui/cx";
import { kitFontVariable } from "@/lib/ui/kitFont";
import { useMotionPolicy } from "@/lib/ui/motionPolicy";
import { STATE_WORDS, newBlooms, readSeen, seenFrom, writeSeen, type Bloom, type SeenMap, type SkillBranch, type SkillState, type SkillTopic } from "@/lib/ui/skillTree";
import { SKILL_COPY, lessonHref } from "./copy";
import { placeTags } from "./tagLayout";
import styles from "./skills.module.css";

export interface SkillMapScreenProps {
  readonly state: SkillState;
  /** True once the save is read: until then nothing claims progress and no blossom opens. */
  readonly ready: boolean;
  /** The branch to open on (the island the player works on). */
  readonly initialBranch: number;
  /** Where the world map is. */
  readonly worldHref?: string;
  /** Another way to make the scene (the picture tool); the page loads the real one. */
  readonly loadScene?: () => Promise<typeof import("@/components/world/skilltree/skillScene")>;
  /** For a passed topic that is not mastered: whether its 2 questions for gold can be asked now, and the call that opens them (null: not offered). */
  readonly goForGold?: (code: string) => { readonly quiet: boolean; readonly go: () => void } | null;
  /** The seen-marks store; null in a test or the picture tool. */
  readonly storage?: Pick<Storage, "getItem" | "setItem"> | null;
}

const MARK_HALF: Readonly<Record<string, number>> = { mastered: 1.9, passed: 2.7, next: 2.9, todo: 1.4, closed: 1.1 };

function looksOf(state: SkillState): readonly BranchLook[] {
  return state.branches.map((branch) => ({ open: branch.open, states: branch.topics.map((topic) => topic.state) }));
}

function mapIsland(branch: SkillBranch): MapIsland {
  return { id: branch.id, name: branch.name, hlOnly: false, locked: !branch.open, availability: "playable", done: branch.open ? branch.passed : null, total: branch.topics.length };
}

function TopicList({ state, hidden }: { readonly state: SkillState; readonly hidden: boolean }): ReactElement {
  return (
    <div className={styles.list} data-hidden={hidden ? "true" : undefined} data-skill-list>
      {!hidden && (
        <p style={{ textAlign: "center", margin: "0 0 16px" }}>
          <Link href="/map">{SKILL_COPY.worldMap}</Link>
        </p>
      )}
      {state.branches.map((branch) => (
        <section key={branch.id} className={styles.listBranch} aria-label={`${branch.index + 1}, ${branch.name}`}>
          <h2>
            {branch.index + 1} {branch.name}
          </h2>
          <p>{branch.open ? SKILL_COPY.branchProgress(branch.passed, branch.topics.length) : (branch.closedText ?? SKILL_COPY.closedFallback)}</p>
          <ol>
            {branch.topics.map((topic) => (
              <li key={topic.code}>
                {branch.open ? <Link href={lessonHref(branch.id, topic.code)}>{topic.title}</Link> : topic.title}
                {`, ${STATE_WORDS[topic.state]}`}
              </li>
            ))}
          </ol>
        </section>
      ))}
    </div>
  );
}

export function SkillMapScreen({ state, ready, initialBranch, worldHref = "/map", loadScene, goForGold, storage = null }: SkillMapScreenProps): ReactElement {
  const reduced = useMotionPolicy() === "reduce";
  // The page is drawn before the save is read, so until the player picks a branch it follows `initialBranch`: the island they work on.
  const [chosen, setChosen] = useState<number | null>(null);
  const branchIndex = chosen ?? initialBranch;
  const [layout, setLayout] = useState<BranchLayout | null>(null);
  const [failed, setFailed] = useState(false);
  const [hot, setHot] = useState<{ readonly k: number; readonly pinned: boolean } | null>(null);
  const [fading, setFading] = useState(false);
  const [grown, setGrown] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const sceneRef = useRef<SkillScene | null>(null);
  const audioRef = useRef<WorldAudio | null>(null);
  const seenRef = useRef<SeenMap | null>(null);
  const leaveTimer = useRef<number | null>(null);
  const branch = state.branches[branchIndex];
  const looks = useMemo(() => looksOf(state), [state]);
  const counts = useMemo(() => state.branches.map((b) => b.topics.length), [state.branches]);
  // What the scene is made with. Its code loads while the save is being read, so it must get the newest state at that moment, not the
  // empty one of the first render; later changes reach it through setLooks and goTo.
  const latest = useRef({ looks, counts, branch: branchIndex, reduced });
  useEffect(() => {
    latest.current = { looks, counts, branch: branchIndex, reduced };
  }, [looks, counts, branchIndex, reduced]);

  const goTo = useCallback(
    (to: number) => {
      const target = Math.max(0, Math.min(state.branches.length - 1, to));
      if (target === branchIndex) return;
      setHot(null);
      if (reduced) {
        setFading(true);
        window.setTimeout(() => setFading(false), 160);
      }
      setChosen(target);
    },
    [branchIndex, state.branches.length, reduced],
  );

  // ---- the scene: made once, after the page can be used ----
  useEffect(() => {
    const canvas = canvasRef.current;
    if (canvas === null) return undefined;
    let cancelled = false;
    let mounted: SkillScene | null = null;
    audioRef.current = acquireWorldAudio({ armed: true });
    const load = loadScene ?? (() => import("@/components/world/skilltree/skillScene"));
    void load()
      .then((module) => {
        if (cancelled) return;
        try {
          mounted = module.mountSkillScene({
            canvas,
            counts: latest.current.counts,
            looks: latest.current.looks,
            branch: latest.current.branch,
            reduced: latest.current.reduced,
            onLayout: setLayout,
            onBloom: (bloom: Bloom) => {
              audioRef.current?.play(bloom.to === "apple" ? "bell" : "pluck");
              const seen = { ...(seenRef.current ?? {}), [bloom.code]: bloom.to === "apple" ? ("m" as const) : ("p" as const) };
              seenRef.current = seen;
              if (storage !== null) writeSeen(storage, seen);
            },
            onFailed: () => setFailed(true),
          });
          sceneRef.current = mounted;
          setGrown(true);
          if (process.env.NODE_ENV !== "production") (window as unknown as { __skillScene?: SkillScene }).__skillScene = mounted;
        } catch {
          setFailed(true);
        }
      })
      .catch(() => setFailed(true));
    return () => {
      cancelled = true;
      mounted?.dispose();
      sceneRef.current = null;
      audioRef.current?.release();
      audioRef.current = null;
    };
    // The scene is made once; later changes reach it through the effects below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    sceneRef.current?.setLooks(looks);
  }, [looks]);
  useEffect(() => {
    sceneRef.current?.goTo(branchIndex);
  }, [branchIndex]);
  useEffect(() => {
    sceneRef.current?.highlight(branchIndex, hot === null ? null : hot.k);
  }, [branchIndex, hot]);

  // ---- what is new since the last visit: shown as it was, then opened while the player looks ----
  const bloomedFor = useRef(false);
  useEffect(() => {
    if (!ready || bloomedFor.current || sceneRef.current === null) return;
    bloomedFor.current = true;
    const seen = storage === null ? null : readSeen(storage);
    if (seen === null) {
      // the first visit: everything that is passed is simply there
      const all = seenFrom(state);
      seenRef.current = all;
      if (storage !== null) writeSeen(storage, all);
      return;
    }
    seenRef.current = seen;
    const fresh = newBlooms(seen, state);
    if (fresh.length > 0) sceneRef.current.queueBlooms(fresh);
  }, [ready, state, storage, layout]);

  // ---- keys and the wheel ----
  useEffect(() => {
    const onKey = (event: globalThis.KeyboardEvent): void => {
      if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey) return;
      const target = event.target;
      if (target instanceof HTMLElement && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName))) return;
      if (event.key === "ArrowRight") goTo(branchIndex + 1);
      else if (event.key === "ArrowLeft") goTo(branchIndex - 1);
      else if (/^[1-9]$/.test(event.key)) goTo(Number(event.key) - 1);
      else return;
      event.preventDefault();
    };
    let lastWheel = 0;
    const onWheel = (event: WheelEvent): void => {
      const now = performance.now();
      if (Math.abs(event.deltaY) < 8 || now - lastWheel < 700) return;
      lastWheel = now;
      goTo(branchIndex + (event.deltaY > 0 ? 1 : -1));
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("wheel", onWheel, { passive: true });
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("wheel", onWheel);
    };
  }, [branchIndex, goTo]);

  const islands = useMemo(() => state.branches.map(mapIsland), [state.branches]);
  const back = branchIndex > 0 ? state.branches[branchIndex - 1] : undefined;
  const next = branchIndex < state.branches.length - 1 ? state.branches[branchIndex + 1] : undefined;
  const buttons = useRef(new Map<string, HTMLButtonElement>());
  const setButton = useCallback((id: string, node: HTMLButtonElement | null) => {
    if (node) buttons.current.set(id, node);
    else buttons.current.delete(id);
  }, []);

  const enter = (k: number): void => {
    if (leaveTimer.current !== null) window.clearTimeout(leaveTimer.current);
    setHot((now) => (now?.pinned && now.k !== k ? now : { k, pinned: now?.k === k ? now.pinned : false }));
  };
  const leave = (): void => {
    if (leaveTimer.current !== null) window.clearTimeout(leaveTimer.current);
    leaveTimer.current = window.setTimeout(() => setHot((now) => (now?.pinned ? now : null)), 160);
  };
  const press = (k: number): void => setHot((now) => (now?.k === k && now.pinned ? null : { k, pinned: true }));
  const onTagKey = (event: KeyboardEvent): void => {
    if (event.key === "Escape") setHot(null);
  };

  const placedTags = useMemo(() => {
    if (branch === undefined || layout === null || layout.branch !== branchIndex) return [];
    return placeTags(
      branch.topics.flatMap((topic, k) => {
        const point = layout.points.find((p) => p.k === k);
        return point === undefined ? [] : [{ k, title: topic.title, x: point.x, y: point.y, half: (MARK_HALF[branch.open ? topic.state : "closed"] ?? 2) * layout.blockPx }];
      }),
      layout.width,
    );
  }, [branch, layout, branchIndex]);
  const shownTopic: SkillTopic | undefined = branch && hot !== null ? branch.topics[hot.k] : undefined;
  const goldOffer = shownTopic !== undefined && shownTopic.state === "passed" && goForGold !== undefined ? goForGold(shownTopic.code) : null;
  const hotPoint = layout !== null && layout.branch === branchIndex && hot !== null ? layout.points.find((p) => p.k === hot.k) : undefined;

  return (
    <div className={cx(kitFontVariable, styles.root)} data-skill-map data-ready={ready ? "true" : undefined}>
      <canvas ref={canvasRef} className={styles.canvas} aria-hidden="true" data-skill-canvas />
      <div className={styles.fade} data-on={fading ? "true" : undefined} />
      {!failed && !grown && (
        <p className={styles.growing} role="status">
          {SKILL_COPY.growing}
        </p>
      )}
      <h1 className="sr-only">{SKILL_COPY.pageHeading}</h1>
      <TopicList state={state} hidden={!failed} />
      {!failed && (
        <div className={cx(signs.layer)} data-skill-layer>
          <div className={styles.top}>
            <div className={styles.title}>
              <h2 aria-hidden="true">
                {SKILL_COPY.title}
              </h2>
              <p>
                {ready ? (
                  <>
                    {SKILL_COPY.passedOf(state.passed, state.total)} · <b>{SKILL_COPY.gold(state.gold)}</b>
                  </>
                ) : (
                  SKILL_COPY.total(state.total)
                )}
              </p>
            </div>
            <Link href={worldHref} className={styles.world}>
              {SKILL_COPY.worldMap}
            </Link>
          </div>
          {branch && layout !== null && layout.branch === branchIndex && (
            <div className={styles.tags} data-skill-tags={branch.id}>
              {branch.topics.map((topic, k) => {
                const spot = placedTags.find((p) => p.k === k);
                if (spot === undefined) return null;
                const isHot = hot?.k === k;
                return (
                  <button
                    key={topic.code}
                    type="button"
                    className={styles.tag}
                    data-state={branch.open ? topic.state : "todo"}
                    data-closed={branch.open ? undefined : "true"}
                    data-hot={isHot ? "true" : undefined}
                    data-topic={topic.code}
                    style={{ left: spot.left, top: spot.top, width: spot.width, ['--lead' as string]: `${spot.shift}px` }}
                    aria-label={`${topic.title}, ${branch.open ? STATE_WORDS[topic.state] : SKILL_COPY.closedState}`}
                    aria-expanded={isHot}
                    onPointerEnter={() => enter(k)}
                    onPointerLeave={leave}
                    onFocus={() => enter(k)}
                    onBlur={leave}
                    onClick={() => press(k)}
                    onKeyDown={onTagKey}
                  >
                    {topic.title}
                  </button>
                );
              })}
              {shownTopic && hotPoint && (
                <div
                  className={styles.paperTopic}
                  role="group"
                  aria-label={shownTopic.title}
                  style={paperStyle(hotPoint.x, hotPoint.y, layout)}
                  onPointerEnter={() => enter(hot?.k ?? 0)}
                  onPointerLeave={leave}
                >
                  <h2>{shownTopic.title}</h2>
                  <div className={styles.meta}>
                    <span className={styles.badge} data-state={branch.open ? shownTopic.state : "todo"}>
                      {branch.open ? STATE_WORDS[shownTopic.state] : SKILL_COPY.closedState}
                    </span>
                    <span>{shownTopic.code}</span>
                  </div>
                  {branch.open ? (
                    <>
                      <Link href={lessonHref(branch.id, shownTopic.code)} className={styles.openLesson}>
                        {SKILL_COPY.openLesson}
                      </Link>
                      {shownTopic.state === "passed" && goldOffer !== null && goldOffer !== undefined && (
                        goldOffer.quiet ? (
                          <p>{SKILL_COPY.goldTomorrow}</p>
                        ) : (
                          <button type="button" className={styles.gold} onClick={goldOffer.go}>
                            {SKILL_COPY.goForGold}
                          </button>
                        )
                      )}
                    </>
                  ) : (
                    <p>{branch.closedText ?? SKILL_COPY.closedFallback}</p>
                  )}
                </div>
              )}
            </div>
          )}
          {back && <ArrowPlank way={-1} name={back.name} label={`${back.index + 1}, ${back.name}`} onPress={() => goTo(back.index)} />}
          {next && <ArrowPlank way={1} name={next.name} label={`${next.index + 1}, ${next.name}`} onPress={() => goTo(next.index)} />}
          <div className={signs.bottom}>
            <div className={signs.signArea}>
              {branch && (
                <div className={signs.swing} data-skill-sign={branch.id}>
                  <div className={signs.board} data-closed={branch.open ? undefined : "true"}>
                    <div className={signs.paper}>
                      <span className={signs.chip}>
                        <span className={signs.chipNumber}>{branch.index + 1}</span>
                      </span>
                      <span className={signs.words}>
                        <h2 className={signs.name}>{branch.name}</h2>
                        {branch.open ? (
                          <p className={signs.line}>{ready ? SKILL_COPY.branchProgress(branch.passed, branch.topics.length) : SKILL_COPY.total(branch.topics.length)}</p>
                        ) : (
                          <p className={signs.line}>
                            <Icon name="lock" size={16} className={signs.lock} />
                            {branch.closedText ?? SKILL_COPY.closedFallback}
                          </p>
                        )}
                      </span>
                    </div>
                    {branch.open && (
                      <span className={signs.slot}>
                        <Link href={`/island/${branch.id}`} aria-label={`Play, ${branch.name}`} className={signs.play}>
                          <svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true" focusable="false" className={signs.playArrow}>
                            <path d="M7 5l12 7-12 7z" fill="currentColor" stroke="currentColor" strokeWidth="3" strokeLinejoin="round" />
                          </svg>
                          <span aria-hidden="true">Play</span>
                        </Link>
                      </span>
                    )}
                  </div>
                </div>
              )}
            </div>
            <IslandRow islands={islands} current={branch?.id ?? null} suggested={null} onGo={(id) => goTo(state.branches.findIndex((b) => b.id === id))} buttonRef={setButton} />
          </div>
        </div>
      )}
    </div>
  );
}

function paperStyle(x: number, y: number, layout: BranchLayout): { left: number; top: number } {
  const left = Math.max(8, Math.min(layout.width - 240, x - 116));
  const below = y + 112;
  const top = below + 165 < layout.height * 0.82 ? below : Math.max(80, y - 215);
  return { left, top };
}
