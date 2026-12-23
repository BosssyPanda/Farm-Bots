import { readdirSync } from "node:fs";
import path from "node:path";
import { act, fireEvent, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import GameMusic, { isMusicRoute } from "@/components/ui/GameMusic";
import { createGameMusic, playlistPass, resetGameMusic, type MusicElement } from "@/lib/audio/gameMusic";
import { MUSIC_DEFAULT_VOLUME, MUSIC_ON_BY_DEFAULT, MUSIC_ORDER } from "@/lib/audio/musicConfig";
import { MUSIC_PASS_KEY, browserMusicPassStore, parseMusicPass } from "@/lib/audio/musicPass";
import { MUSIC_TRACKS } from "@/lib/audio/tracks";
import { MUSIC_PREF_KEY, loadMusicPref, resetMusicPref, setMusicOn, useMusicStore } from "@/lib/stores/music";
import { DEFAULT_SETTINGS, resetSettings, setBusVolume, setMuted } from "@/lib/stores/settings";

const pathname = vi.hoisted(() => ({ value: "/" }));
vi.mock("next/navigation", () => ({ usePathname: () => pathname.value }));

/** A stand-in audio element that records what the player asks of it. */
class FakeAudio implements MusicElement {
  static made: FakeAudio[] = [];
  src = "";
  preload = "auto";
  volume = 1;
  paused = true;
  plays = 0;
  srcs: string[] = [];
  private listeners: Record<string, Array<() => void>> = {};
  constructor() {
    FakeAudio.made.push(this);
    let src = "";
    Object.defineProperty(this, "src", {
      get: () => src,
      set: (value: string) => {
        src = value;
        this.srcs.push(value);
      },
    });
  }
  play(): Promise<void> {
    this.plays += 1;
    this.paused = false;
    return Promise.resolve();
  }
  pause(): void {
    this.paused = true;
  }
  addEventListener(type: "ended" | "error", listener: () => void): void {
    (this.listeners[type] ??= []).push(listener);
  }
  fire(type: "ended" | "error"): void {
    for (const listener of this.listeners[type] ?? []) listener();
  }
}

/** Seeded 0-1 values, so the shuffle is repeatable. */
function seeded(seed: number): () => number {
  let s = seed;
  return () => {
    s = (s * 1_103_515_245 + 12_345) % 2_147_483_648;
    return s / 2_147_483_648;
  };
}

function player(order: "shuffle" | "fixed" = "shuffle", tracks: readonly string[] = MUSIC_TRACKS) {
  return createGameMusic({ tracks, order, random: seeded(7), createElement: () => new FakeAudio() });
}

beforeEach(() => {
  FakeAudio.made = [];
  pathname.value = "/";
  window.localStorage.clear();
});

afterEach(() => {
  resetGameMusic();
  resetMusicPref();
  resetSettings();
  vi.unstubAllGlobals();
});

describe("the songs and the defaults (founder answer line 159)", () => {
  it("lists exactly the 21 songs in public/music, unchanged", () => {
    const files = readdirSync(path.join(process.cwd(), "public", "music")).filter((name) => name.endsWith(".m4a"));
    expect(MUSIC_TRACKS).toHaveLength(21);
    expect([...MUSIC_TRACKS].sort()).toEqual(files.map((name) => `/music/${name}`).sort());
  });

  it("is on by default, quiet at 30 percent, and shuffled", () => {
    expect(MUSIC_ON_BY_DEFAULT).toBe(true);
    expect(MUSIC_DEFAULT_VOLUME).toBe(0.3);
    expect(DEFAULT_SETTINGS.volumes.music).toBe(0.3);
    expect(MUSIC_ORDER).toBe("shuffle");
    expect(useMusicStore.getState().on).toBe(true);
  });
});

describe("the playlist", () => {
  it("plays every song once per time round, shuffled, never the last song twice in a row", () => {
    const first = playlistPass(MUSIC_TRACKS, "shuffle", seeded(3), null);
    expect([...first].sort()).toEqual([...MUSIC_TRACKS].sort());
    expect(first).not.toEqual(MUSIC_TRACKS);
    const second = playlistPass(MUSIC_TRACKS, "shuffle", () => 0.999, first[first.length - 1]);
    expect(second[0]).not.toBe(first[first.length - 1]);
  });

  it("keeps the list order when set to fixed", () => {
    expect(playlistPass(MUSIC_TRACKS, "fixed", seeded(3), null)).toEqual(MUSIC_TRACKS);
  });
});

describe("the player", () => {
  it("creates nothing and loads no song before start()", () => {
    const music = player();
    music.setVolume(0.3);
    expect(FakeAudio.made).toHaveLength(0);
    expect(music.current()).toBeNull();
  });

  it("loads one song at a time on demand, at the set volume", () => {
    const music = player();
    music.setVolume(0.3);
    music.start();
    const [audio] = FakeAudio.made;
    expect(FakeAudio.made).toHaveLength(1);
    expect(audio.preload).toBe("none");
    expect(audio.volume).toBe(0.3);
    expect(audio.srcs).toHaveLength(1);
    expect(audio.plays).toBe(1);
    expect(MUSIC_TRACKS).toContain(music.current());
  });

  it("goes through all 21 songs before any repeats, then starts a new round", () => {
    const music = player();
    music.start();
    const [audio] = FakeAudio.made;
    for (let i = 0; i < 21; i += 1) audio.fire("ended");
    expect(new Set(audio.srcs.slice(0, 21)).size).toBe(21);
    expect(audio.srcs).toHaveLength(22);
    expect(audio.srcs[21]).not.toBe(audio.srcs[20]);
  });

  it("skips a song that fails to load, and stops when every song failed in a row", () => {
    const music = player("fixed", ["/music/a.mp3", "/music/b.mp3"]);
    music.start();
    const [audio] = FakeAudio.made;
    audio.fire("error");
    expect(audio.srcs).toEqual(["/music/a.mp3", "/music/b.mp3"]);
    audio.fire("error");
    expect(audio.srcs).toHaveLength(2);
  });

  it("pauses on stop() and resumes the same song on start()", () => {
    const music = player();
    music.start();
    const [audio] = FakeAudio.made;
    const song = music.current();
    music.stop();
    expect(audio.paused).toBe(true);
    music.start();
    expect(audio.paused).toBe(false);
    expect(music.current()).toBe(song);
    expect(audio.srcs).toHaveLength(1);
  });

  it("refuses a volume that is not a number and clamps to 0-1", () => {
    const music = player();
    expect(() => music.setVolume(Number.NaN)).toThrow(RangeError);
    music.setVolume(4);
    music.start();
    expect(FakeAudio.made[0].volume).toBe(1);
  });
});

describe("<GameMusic /> in the root layout", () => {
  beforeEach(() => {
    vi.stubGlobal("Audio", FakeAudio);
  });

  it("fetches no song before the first click or key, then starts one on the first key", () => {
    render(<GameMusic />);
    expect(FakeAudio.made).toHaveLength(0);
    fireEvent.keyDown(window, { key: "Tab" });
    expect(FakeAudio.made).toHaveLength(1);
    expect(FakeAudio.made[0].srcs).toHaveLength(1);
    expect(FakeAudio.made[0].volume).toBeCloseTo(0.3, 10);
    fireEvent.pointerDown(window);
    expect(FakeAudio.made).toHaveLength(1);
    expect(FakeAudio.made[0].srcs).toHaveLength(1);
  });

  it("stays silent on the v1 page at /classic and on the /dev tools", () => {
    expect(isMusicRoute("/")).toBe(true);
    expect(isMusicRoute("/island/home-farm")).toBe(true);
    expect(isMusicRoute("/classic")).toBe(false);
    expect(isMusicRoute("/dev/ui")).toBe(false);
    expect(isMusicRoute("/classical")).toBe(true);
    pathname.value = "/classic";
    render(<GameMusic />);
    fireEvent.pointerDown(window);
    expect(FakeAudio.made).toHaveLength(0);
  });

  it("follows the music switch, the music volume and mute", () => {
    render(<GameMusic />);
    fireEvent.pointerDown(window);
    const [audio] = FakeAudio.made;
    act(() => setMusicOn(false));
    expect(audio.paused).toBe(true);
    act(() => setMusicOn(true));
    expect(audio.paused).toBe(false);
    act(() => setBusVolume("music", 0.5));
    expect(audio.volume).toBeCloseTo(0.5, 10);
    act(() => setMuted(true));
    expect(audio.volume).toBe(0);
  });

  it("does not start when the player turned music off on an earlier visit", () => {
    window.localStorage.setItem(MUSIC_PREF_KEY, JSON.stringify({ v: 1, on: false }));
    render(<GameMusic />);
    fireEvent.pointerDown(window);
    expect(FakeAudio.made).toHaveLength(0);
  });
});

describe("the stored music switch", () => {
  it("remembers off between visits and ignores a malformed value", () => {
    setMusicOn(false);
    expect(JSON.parse(window.localStorage.getItem(MUSIC_PREF_KEY) ?? "null")).toEqual({ v: 1, on: false });
    resetMusicPref();
    loadMusicPref();
    expect(useMusicStore.getState().on).toBe(false);
    window.localStorage.setItem(MUSIC_PREF_KEY, "{not json");
    resetMusicPref();
    loadMusicPref();
    expect(useMusicStore.getState().on).toBe(true);
  });
});

/** A storage stand-in shared by two players, as two page loads of the same browser share localStorage. */
function fakeStorage(): Pick<Storage, "getItem" | "setItem"> & { readonly map: Map<string, string> } {
  const map = new Map<string, string>();
  return { map, getItem: (key) => map.get(key) ?? null, setItem: (key, value) => void map.set(key, value) };
}

function storedPlayer(storage: Pick<Storage, "getItem" | "setItem">, seed: number) {
  return createGameMusic({
    tracks: MUSIC_TRACKS,
    order: "shuffle",
    random: seeded(seed),
    createElement: () => new FakeAudio(),
    passStore: browserMusicPassStore(MUSIC_TRACKS, () => storage),
  });
}

describe("the stored pass (founder answer line 175)", () => {
  it("reads only known songs, each once, in stored order, and anything else as no pass", () => {
    const [a, b] = MUSIC_TRACKS;
    expect(parseMusicPass(null, MUSIC_TRACKS)).toBeNull();
    expect(parseMusicPass("{not json", MUSIC_TRACKS)).toBeNull();
    expect(parseMusicPass(JSON.stringify({ v: 2, remaining: [a], last: null }), MUSIC_TRACKS)).toBeNull();
    expect(parseMusicPass(JSON.stringify({ v: 1, remaining: "x", last: null }), MUSIC_TRACKS)).toBeNull();
    expect(parseMusicPass(JSON.stringify({ v: 1, remaining: [b, "/music/gone.mp3", b, 4, a], last: "/music/gone.mp3" }), MUSIC_TRACKS)).toEqual({
      remaining: [b, a],
      last: null,
    });
  });

  it("never throws when storage is blocked: it loads nothing and the save is dropped", () => {
    const blocked = {
      getItem: (): string | null => {
        throw new Error("blocked");
      },
      setItem: (): void => {
        throw new Error("blocked");
      },
    };
    const store = browserMusicPassStore(MUSIC_TRACKS, () => blocked);
    expect(store.load()).toBeNull();
    expect(() => store.save({ remaining: [], last: null })).not.toThrow();
    const music = storedPlayer(blocked, 5);
    music.start();
    expect(MUSIC_TRACKS).toContain(music.current());
  });

  it("carries one pass across two page loads: no song repeats until all 21 have played, then a new pass", () => {
    const storage = fakeStorage();
    const first = storedPlayer(storage, 11);
    first.start();
    const firstAudio = FakeAudio.made[0];
    for (let i = 0; i < 7; i += 1) firstAudio.fire("ended");
    expect(firstAudio.srcs).toHaveLength(8);
    first.stop();

    const second = storedPlayer(storage, 99);
    second.start();
    const secondAudio = FakeAudio.made[1];
    for (let i = 0; i < 12; i += 1) secondAudio.fire("ended");
    const played = [...firstAudio.srcs, ...secondAudio.srcs];
    expect(played).toHaveLength(21);
    expect(new Set(played).size).toBe(21);

    secondAudio.fire("ended");
    expect(secondAudio.srcs[secondAudio.srcs.length - 1]).not.toBe(played[20]);
    const saved = JSON.parse(storage.map.get(MUSIC_PASS_KEY) ?? "null") as { remaining: string[]; last: string };
    expect(saved.remaining).toHaveLength(20);
    expect(saved.last).toBe(secondAudio.srcs[secondAudio.srcs.length - 1]);
  });

  it("skips a stored song that is no longer in the list", () => {
    const storage = fakeStorage();
    storage.setItem(MUSIC_PASS_KEY, JSON.stringify({ v: 1, remaining: ["/music/gone.mp3", MUSIC_TRACKS[3]], last: MUSIC_TRACKS[2] }));
    const music = storedPlayer(storage, 1);
    music.start();
    expect(music.current()).toBe(MUSIC_TRACKS[3]);
    FakeAudio.made[0].fire("ended");
    expect(music.current()).not.toBe(MUSIC_TRACKS[3]);
  });
});
