/**
 * The player's real preferences in this browser (brief-ui-w3b step 7): the motion override, the
 * text size, the audio bus volumes, mute and the single-key switch, as versioned JSON under farmbots.prefs.v1. This is
 * the one module that reads or writes that key, the pre-paint script included, so the later SaveV2
 * migration (farmbots.save.v2) has one place to change. Nothing else is ever written there: no
 * progress, no editor files, no fixture data.
 *
 * A value that is not JSON, breaks a rule, or comes from a newer version reads as "unreadable":
 * the caller keeps the defaults and writes over it only when the player next changes a setting
 * (prefsSync.ts). A browser that refuses storage (no localStorage, or reading it throws) reads as
 * "unavailable" (lead ruling, wave 3d): changes then last until reload. Pure apart from the storage
 * it is handed, so the server-side root layout can build the pre-paint script from it.
 */
import {
  AUDIO_BUSES,
  MOTION_OVERRIDES,
  REDUCED_MOTION_QUERY,
  ROOT_MOTION_ATTRIBUTE,
  TEXT_SCALES,
  isMotionOverride,
  isTextScale,
  isVolume,
  type BusVolumes,
  type PlayerPrefs,
} from "./prefsSchema";

export const PREFS_KEY = "farmbots.prefs.v1";
export const PREFS_VERSION = 1;
/** The stored object's fields, sorted: exactly these, nothing more. */
const STORED_FIELDS = ["motion", "muted", "singleKeys", "textScale", "v", "volumes"] as const;
/** What was saved before the single-key switch existed: still read, and the switch counts as on. */
const LEGACY_FIELDS = ["motion", "muted", "textScale", "v", "volumes"] as const;
const SORTED_BUSES = [...AUDIO_BUSES].sort().join();
/** The new screens that mount the AppShell's TextScaleSync; v1's page at / never gets the text size. */
export const PREPAINT_PATH_PREFIXES = ["/title", "/map", "/island", "/settings", "/dev/island"] as const;

export type PrefsStorage = Pick<Storage, "getItem" | "setItem">;

export type PrefsRead =
  | { readonly status: "stored"; readonly prefs: PlayerPrefs }
  | { readonly status: "default" }
  | { readonly status: "unreadable"; readonly reason: string }
  | { readonly status: "unavailable"; readonly reason: string };

type Fields = Readonly<Record<string, unknown>>;

function isFields(value: unknown): value is Fields {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

const fieldNames = (fields: Fields): string => Object.keys(fields).sort().join();
const unreadable = (reason: string): PrefsRead => ({ status: "unreadable", reason });
const unavailable = (reason: string): PrefsRead => ({ status: "unavailable", reason });

function readVolumes(value: unknown): BusVolumes | null {
  if (!isFields(value) || fieldNames(value) !== SORTED_BUSES) return null;
  const { music, sfx, voice, ambient } = value;
  return isVolume(music) && isVolume(sfx) && isVolume(voice) && isVolume(ambient) ? { music, sfx, voice, ambient } : null;
}

function readFields(fields: Fields): PrefsRead {
  const { motion, textScale, muted } = fields;
  const singleKeys = "singleKeys" in fields ? fields.singleKeys : true;
  if (typeof singleKeys !== "boolean") return unreadable(`single-key shortcuts ${JSON.stringify(singleKeys)} is not true or false`);
  if (!isMotionOverride(motion)) return unreadable(`motion ${JSON.stringify(motion)} is not one of ${MOTION_OVERRIDES.join(", ")}`);
  if (!isTextScale(textScale)) return unreadable(`text size ${JSON.stringify(textScale)} is not one of ${TEXT_SCALES.join(", ")}`);
  if (typeof muted !== "boolean") return unreadable(`mute ${JSON.stringify(muted)} is not true or false`);
  const volumes = readVolumes(fields.volumes);
  if (volumes === null) return unreadable(`volumes ${JSON.stringify(fields.volumes)} are not ${SORTED_BUSES} between 0 and 1`);
  return { status: "stored", prefs: { motion, textScale, muted, singleKeys, volumes } };
}

export function parsePrefs(raw: string): PrefsRead {
  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch {
    return unreadable("the saved value is not JSON");
  }
  if (!isFields(value)) return unreadable("the saved value is not an object");
  if (typeof value.v === "number" && value.v > PREFS_VERSION) return unreadable(`a newer version (v${value.v}) saved it`);
  if (value.v !== PREFS_VERSION) return unreadable(`its version ${JSON.stringify(value.v)} is not ${PREFS_VERSION}`);
  const names = fieldNames(value);
  if (names !== STORED_FIELDS.join() && names !== LEGACY_FIELDS.join()) return unreadable(`its fields are ${names}, not ${STORED_FIELDS.join()}`);
  return readFields(value);
}

/** Exactly the four groups and the version, field by field: nothing else can reach storage. */
export function serializePrefs(prefs: PlayerPrefs): string {
  const { music, sfx, voice, ambient } = prefs.volumes;
  const volumes = { music, sfx, voice, ambient };
  return JSON.stringify({ v: PREFS_VERSION, motion: prefs.motion, textScale: prefs.textScale, volumes, muted: prefs.muted, singleKeys: prefs.singleKeys });
}

/** null storage, or a read that throws, means the browser refused it (blocked cookies and site data): unavailable. */
export function readPrefs(storage: PrefsStorage | null): PrefsRead {
  if (storage === null) return unavailable("this browser does not allow local storage");
  let raw: string | null;
  try {
    raw = storage.getItem(PREFS_KEY);
  } catch (error) {
    return unavailable(`reading failed: ${error instanceof Error ? error.message : String(error)}`);
  }
  return raw === null ? { status: "default" } : parsePrefs(raw);
}

/** Throws what the storage throws (quota, blocked storage); the caller decides what that means. */
export function writePrefs(storage: PrefsStorage, prefs: PlayerPrefs): void {
  storage.setItem(PREFS_KEY, serializePrefs(prefs));
}

/** The browser's localStorage, or null where reaching it throws (a SecurityError when site data is blocked). */
export function browserPrefsStorage(): PrefsStorage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

/**
 * A script for the root layout that applies stored preferences before the first paint, on the
 * new screens only: <html>'s font-size and data-motion, as TextScaleSync sets them after
 * hydration. It applies a stored value only when the same rules as parsePrefs accept it whole
 * (tests/ui/prefsStorage.test.ts runs both on the same values). It never throws into the page: any
 * error leaves the defaults, and prefsSync reports the problem through the store after hydration.
 * Built from constants only; "<" is escaped so the JSON cannot close the script element.
 */
export function prefsPrepaintScript(): string {
  const config = JSON.stringify({
    key: PREFS_KEY,
    version: PREFS_VERSION,
    fields: [STORED_FIELDS.join(), LEGACY_FIELDS.join()],
    motions: MOTION_OVERRIDES,
    scales: TEXT_SCALES,
    buses: SORTED_BUSES,
    query: REDUCED_MOTION_QUERY,
    attribute: ROOT_MOTION_ATTRIBUTE,
    paths: PREPAINT_PATH_PREFIXES,
  }).replace(/</g, "\\u003c");
  return `(function(c){try{
var path=location.pathname;
if(!c.paths.some(function(p){return path===p||path.indexOf(p+"/")===0;}))return;
var raw=localStorage.getItem(c.key);if(raw===null)return;
var p=JSON.parse(raw),ok=function(o){return o!==null&&typeof o==="object"&&!Array.isArray(o);};
if(!ok(p)||p.v!==c.version||c.fields.indexOf(Object.keys(p).sort().join())<0)return;
if("singleKeys" in p&&typeof p.singleKeys!=="boolean")return;
if(c.motions.indexOf(p.motion)<0||c.scales.indexOf(p.textScale)<0||typeof p.muted!=="boolean")return;
var v=p.volumes;if(!ok(v)||Object.keys(v).sort().join()!==c.buses)return;
var b=c.buses.split(",");for(var i=0;i<b.length;i++){var x=v[b[i]];if(typeof x!=="number"||!isFinite(x)||x<0||x>1)return;}
var reduce=p.motion==="reduce"||(p.motion==="system"&&!!window.matchMedia&&window.matchMedia(c.query).matches);
document.documentElement.style.fontSize=p.textScale+"%";
document.documentElement.style.setProperty("--text-scale",String(p.textScale/100));
document.documentElement.setAttribute(c.attribute,reduce?"reduce":"full");
}catch(e){}})(${config});`;
}
