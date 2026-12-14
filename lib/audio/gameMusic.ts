/**
 * The game music for the remake's screens (founder request 2026-12-14; defaults in musicConfig.ts).
 * One audio element for the whole visit, created on the first start(), which the caller makes from a
 * click or key handler (browsers block sound before one). Songs load one at a time: the element's
 * source is set only when a song is due, with preload "none", so nothing joins the first page load.
 * The volume is the music volume from Settings, 0 while everything is muted.
 */
import { MUSIC_ORDER, type MusicOrder } from "./musicConfig";
import { browserMusicPassStore, type MusicPassStore } from "./musicPass";
import { MUSIC_TRACKS } from "./tracks";

/** The part of HTMLAudioElement the player uses. */
export interface MusicElement {
  src: string;
  preload: string;
  volume: number;
  readonly paused: boolean;
  play(): Promise<void>;
  pause(): void;
  addEventListener(type: "ended" | "error", listener: () => void): void;
}

export interface GameMusicDeps {
  readonly tracks: readonly string[];
  readonly order: MusicOrder;
  /** 0 to 1, for the shuffle. */
  readonly random: () => number;
  readonly createElement: () => MusicElement;
  /** Keeps the pass between page loads (founder answer line 175); without it the pass lives only in memory. */
  readonly passStore?: MusicPassStore;
}

export interface GameMusic {
  /** Plays: the first call creates the element and picks the first song; later calls resume the same song. */
  start(): void;
  /** Pauses where it is. */
  stop(): void;
  /** 0 to 1. */
  setVolume(volume: number): void;
  /** The song playing or paused, or null before the first start(). */
  current(): string | null;
}

/** One time round the list: in order, or shuffled with the first song never the song just played. */
export function playlistPass(tracks: readonly string[], order: MusicOrder, random: () => number, previous: string | null): string[] {
  const pass = [...tracks];
  if (order === "fixed") return pass;
  for (let i = pass.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [pass[i], pass[j]] = [pass[j], pass[i]];
  }
  if (pass.length > 1 && pass[0] === previous) [pass[0], pass[1]] = [pass[1], pass[0]];
  return pass;
}

export function createGameMusic(deps: GameMusicDeps): GameMusic {
  if (deps.tracks.length === 0) throw new RangeError("the game music needs at least one song");
  let element: MusicElement | null = null;
  let queue: string[] = [];
  let current: string | null = null;
  /** The song played last before this page, from the stored pass. */
  let previous: string | null = null;
  let loaded = false;
  let volume = 1;
  let wanted = false;
  let failuresInRow = 0;

  function play(audio: MusicElement): void {
    if (!wanted) return;
    // A refused play() (no click yet) leaves it paused; the next start() tries again. Promise.resolve
    // also covers an element whose play() returns nothing (older engines, jsdom).
    void Promise.resolve(audio.play()).then(
      () => {
        failuresInRow = 0;
      },
      () => undefined,
    );
  }

  function loadPass(): void {
    if (loaded) return;
    loaded = true;
    const stored = deps.passStore?.load() ?? null;
    if (stored === null) return;
    queue = [...stored.remaining];
    previous = stored.last;
  }

  function advance(audio: MusicElement): void {
    loadPass();
    if (queue.length === 0) queue = playlistPass(deps.tracks, deps.order, deps.random, current ?? previous);
    current = queue.shift() ?? deps.tracks[0];
    deps.passStore?.save({ remaining: queue, last: current });
    audio.src = current;
    play(audio);
  }

  function create(): MusicElement {
    const audio = deps.createElement();
    audio.preload = "none";
    audio.volume = volume;
    audio.addEventListener("ended", () => advance(audio));
    audio.addEventListener("error", () => {
      failuresInRow += 1;
      // A song that cannot load is skipped; when every song failed in a row, the music stops.
      if (failuresInRow < deps.tracks.length) advance(audio);
      else wanted = false;
    });
    return audio;
  }

  return {
    start(): void {
      wanted = true;
      if (element === null) element = create();
      if (current === null) advance(element);
      else if (element.paused) play(element);
    },
    stop(): void {
      wanted = false;
      element?.pause();
    },
    setVolume(next: number): void {
      if (!Number.isFinite(next)) throw new RangeError(`music volume must be a finite number, got ${next}`);
      volume = Math.min(1, Math.max(0, next));
      if (element !== null) element.volume = volume;
    },
    current(): string | null {
      return current;
    },
  };
}

let shared: GameMusic | null = null;

/** The visit's one game music player. */
export function getGameMusic(): GameMusic {
  if (shared === null) {
    shared = createGameMusic({
      tracks: MUSIC_TRACKS,
      order: MUSIC_ORDER,
      random: Math.random,
      createElement: () => new Audio(),
      passStore: browserMusicPassStore(MUSIC_TRACKS),
    });
  }
  return shared;
}

/** Drops the shared player (tests). */
export function resetGameMusic(): void {
  shared?.stop();
  shared = null;
}
