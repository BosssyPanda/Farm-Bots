import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  DEFAULT_SETTINGS,
  getSettings,
  pickPrefs,
  resetSettings,
  setBusVolume,
  setMotionOverride,
  setMuted,
  setTextScale,
  type PlayerPrefs,
} from "@/lib/stores/settings";
import {
  PREFS_KEY,
  PREFS_VERSION,
  parsePrefs,
  prefsPrepaintScript,
  readPrefs,
  serializePrefs,
  writePrefs,
  type PrefsStorage,
} from "@/lib/ui/prefsStorage";
import { connectPrefs, disconnectPrefs, startPrefs } from "@/lib/ui/prefsSync";

/** A Storage stand-in that records every write. */
class MemoryStorage implements PrefsStorage {
  readonly values = new Map<string, string>();
  readonly writes: [string, string][] = [];
  failWrites = false;

  getItem(key: string): string | null {
    return this.values.get(key) ?? null;
  }

  setItem(key: string, value: string): void {
    if (this.failWrites) throw new DOMException("quota exceeded", "QuotaExceededError");
    this.writes.push([key, value]);
    this.values.set(key, value);
  }
}

const PREFS: PlayerPrefs = { motion: "reduce", textScale: 120, muted: true, singleKeys: false, volumes: { music: 0.2, sfx: 0.4, voice: 0.6, ambient: 0.8 } };
const stored = (overrides: Record<string, unknown> = {}): string => JSON.stringify({ ...JSON.parse(serializePrefs(PREFS)), ...overrides });

let stops: (() => void)[] = [];
const start = (storage: PrefsStorage | null): void => {
  stops.push(startPrefs(storage));
};

beforeEach(() => {
  resetSettings();
});

afterEach(() => {
  for (const stop of stops) stop();
  stops = [];
  disconnectPrefs();
  resetSettings();
  window.localStorage.clear();
  document.documentElement.removeAttribute("style");
  document.documentElement.removeAttribute("data-motion");
  window.history.replaceState(null, "", "/");
});

describe("farmbots.prefs.v1 format", () => {
  it("round-trips the four preference groups as versioned JSON", () => {
    expect(PREFS_KEY).toBe("farmbots.prefs.v1");
    expect(JSON.parse(serializePrefs(PREFS))).toEqual({ v: PREFS_VERSION, ...PREFS });
    expect(parsePrefs(serializePrefs(PREFS))).toEqual({ status: "stored", prefs: PREFS });
  });

  it("writes nothing but the version and the four groups, whatever else the state holds", () => {
    const storage = new MemoryStorage();
    writePrefs(storage, { ...PREFS, prefsStatus: "stored", progress: [1, 2], files: "class Strategy {}" } as PlayerPrefs);
    expect(storage.writes.map(([key]) => key)).toEqual([PREFS_KEY]);
    const written = JSON.parse(storage.writes[0][1]) as Record<string, unknown>;
    expect(Object.keys(written).sort()).toEqual(["motion", "muted", "singleKeys", "textScale", "v", "volumes"]);
    expect(Object.keys(written.volumes as object).sort()).toEqual(["ambient", "music", "sfx", "voice"]);
  });

  it("reads nothing stored as default, and refuses a bad, partial or newer value as unreadable", () => {
    expect(readPrefs(new MemoryStorage())).toEqual({ status: "default" });
    const cases: readonly [string, RegExp][] = [
      ["{not json", /not JSON/],
      ["[]", /not an object/],
      [stored({ v: 2 }), /newer version \(v2\)/],
      [stored({ v: "1" }), /version "1" is not 1/],
      [stored({ motion: "fast" }), /motion "fast"/],
      [stored({ textScale: 125 }), /text size 125/],
      [stored({ muted: "yes" }), /mute "yes"/],
      [stored({ volumes: { music: 2, sfx: 0, voice: 0, ambient: 0 } }), /volumes/],
      [stored({ volumes: { music: 0, sfx: 0, voice: 0 } }), /volumes/],
      [stored({ singleKeys: "yes" }), /single-key shortcuts "yes"/],
      [stored({ progress: { home: 3 } }), /fields are/],
    ];
    for (const [raw, reason] of cases) {
      const read = parsePrefs(raw);
      expect(read.status, raw).toBe("unreadable");
      expect(read.status === "unreadable" ? read.reason : "", raw).toMatch(reason);
    }
  });

  it("reads preferences saved before the single-key switch existed exactly as they were, with the switch on", () => {
    const { singleKeys: _dropped, ...before } = PREFS;
    void _dropped;
    const old = JSON.stringify({ v: PREFS_VERSION, ...before });
    expect(Object.keys(JSON.parse(old) as object)).not.toContain("singleKeys");
    expect(parsePrefs(old)).toEqual({ status: "stored", prefs: { ...before, singleKeys: true } });
    const storage = new MemoryStorage();
    storage.values.set(PREFS_KEY, old);
    start(storage);
    expect(getSettings()).toMatchObject({ motion: "reduce", textScale: 120, muted: true, volumes: PREFS.volumes, singleKeys: true, prefsStatus: "stored" });
    expect(storage.writes).toEqual([]);
  });

  it("treats a browser that refuses storage as unavailable, not as a bad saved value (lead ruling, wave 3d)", () => {
    expect(readPrefs(null)).toEqual({ status: "unavailable", reason: "this browser does not allow local storage" });
    const throwing: PrefsStorage = {
      getItem: () => {
        throw new DOMException("denied", "SecurityError");
      },
      setItem: () => undefined,
    };
    expect(readPrefs(throwing)).toMatchObject({ status: "unavailable", reason: expect.stringMatching(/denied/) });
  });
});

describe("loading and saving through the settings store", () => {
  it("applies a stored value and saves each later change", () => {
    const storage = new MemoryStorage();
    storage.values.set(PREFS_KEY, serializePrefs(PREFS));
    start(storage);
    expect(pickPrefs(getSettings())).toEqual(PREFS);
    expect(getSettings().prefsStatus).toBe("stored");
    expect(storage.writes).toEqual([]);
    setTextScale(150);
    expect(parsePrefs(storage.values.get(PREFS_KEY) ?? "")).toEqual({ status: "stored", prefs: { ...PREFS, textScale: 150 } });
  });

  it("keeps the defaults with nothing stored, writes on the first change, then reports stored", () => {
    const storage = new MemoryStorage();
    start(storage);
    expect(getSettings()).toEqual(DEFAULT_SETTINGS);
    expect(storage.writes).toEqual([]);
    setMuted(true);
    expect(storage.writes).toHaveLength(1);
    expect(getSettings().prefsStatus).toBe("stored");
  });

  it("keeps an unreadable value through loading, then the player's first change replaces it (wave 3c ruling)", () => {
    const storage = new MemoryStorage();
    storage.values.set(PREFS_KEY, stored({ v: 3 }));
    start(storage);
    expect(getSettings()).toEqual({ ...DEFAULT_SETTINGS, prefsStatus: "unreadable" });
    expect(storage.writes).toEqual([]);
    expect(storage.values.get(PREFS_KEY)).toBe(stored({ v: 3 }));
    setMotionOverride("full");
    expect(storage.writes).toHaveLength(1);
    expect(parsePrefs(storage.values.get(PREFS_KEY) ?? "")).toEqual({ status: "stored", prefs: { ...pickPrefs(DEFAULT_SETTINGS), motion: "full" } });
    expect(getSettings().prefsStatus).toBe("stored");
    setBusVolume("music", 0.1);
    expect(storage.writes).toHaveLength(2);
  });

  it("reports unavailable when a write throws, and saves again on the next change that succeeds", () => {
    const storage = new MemoryStorage();
    start(storage);
    storage.failWrites = true;
    setMuted(true);
    expect(getSettings()).toMatchObject({ muted: true, prefsStatus: "unavailable" });
    expect(storage.writes).toEqual([]);
    storage.failWrites = false;
    setMuted(false);
    expect(storage.writes).toHaveLength(1);
    expect(getSettings().prefsStatus).toBe("stored");
  });

  it("stays unavailable where the browser refuses storage: changes apply until reload, nothing is written", () => {
    start(null);
    expect(getSettings().prefsStatus).toBe("unavailable");
    setMuted(true);
    expect(getSettings()).toMatchObject({ muted: true, prefsStatus: "unavailable" });
  });

  it("reads this browser's storage once per page, however many screens mount", () => {
    window.localStorage.setItem(PREFS_KEY, serializePrefs(PREFS));
    connectPrefs();
    setTextScale(140);
    window.localStorage.setItem(PREFS_KEY, serializePrefs({ ...PREFS, textScale: 100 }));
    connectPrefs();
    expect(getSettings().textScale).toBe(140);
  });
});

describe("the pre-paint script", () => {
  const run = (path: string, raw: string | null): void => {
    window.history.replaceState(null, "", path);
    if (raw === null) window.localStorage.removeItem(PREFS_KEY);
    else window.localStorage.setItem(PREFS_KEY, raw);
    document.documentElement.removeAttribute("style");
    document.documentElement.removeAttribute("data-motion");
    new Function(prefsPrepaintScript())();
  };
  const root = document.documentElement;

  it("applies a stored text size and motion on the new screens, as TextScaleSync does", () => {
    run("/map", serializePrefs(PREFS));
    expect(root.style.fontSize).toBe("120%");
    expect(root.style.getPropertyValue("--text-scale")).toBe("1.2");
    expect(root).toHaveAttribute("data-motion", "reduce");
    run("/island/home-farm", serializePrefs({ ...PREFS, motion: "full", textScale: 150 }));
    expect(root.style.fontSize).toBe("150%");
    expect(root.style.getPropertyValue("--text-scale")).toBe("1.5");
    expect(root).toHaveAttribute("data-motion", "full");
  });

  it("leaves v1's page at / and the dev gallery alone, and does nothing with nothing stored", () => {
    for (const path of ["/", "/dev/ui", "/mapping"]) {
      run(path, serializePrefs(PREFS));
      expect(root.style.fontSize, path).toBe("");
    }
    run("/settings", null);
    expect(root.style.fontSize).toBe("");
    expect(root).not.toHaveAttribute("data-motion");
  });

  it("applies exactly the values parsePrefs accepts, and never throws into the page", () => {
    const values = [
      serializePrefs(PREFS),
      "{not json",
      "null",
      stored({ v: 2 }),
      stored({ textScale: 125 }),
      stored({ motion: "fast" }),
      stored({ muted: 1 }),
      stored({ volumes: { music: 0, sfx: 0, voice: 0, ambient: 1.5 } }),
      stored({ volumes: { music: 0, sfx: 0, voice: 0, ambient: 0, extra: 0 } }),
      stored({ extra: true }),
    ];
    for (const raw of values) {
      expect(() => run("/title", raw)).not.toThrow();
      expect(root.style.fontSize !== "", raw).toBe(parsePrefs(raw).status === "stored");
    }
  });

  it("cannot be closed early by the data it carries", () => {
    expect(prefsPrepaintScript()).not.toMatch(/<\/script/i);
  });
});
