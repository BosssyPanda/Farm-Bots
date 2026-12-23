/**
 * The world map's state (the owner's pick of 22 Dec 2026, "Fly island to island"): 1 living island fills the screen and the player
 * flies to the next one. The signs, the wheel and the keys ask (goTo, step, enter); the 3D map flies and reports back (arrived).
 * Nothing is saved: the first visit opens on the island the save suggests, a later one on the island the player comes from (visit).
 * A wish made during a flight is kept (the latest wins) and flown right after the landing.
 */
import { create } from "zustand";
import type { IslandId } from "@/fixtures/engine/first-pass/types";

/**
 * "opening": the island `at` is not drawn yet. "here": it stands and can be turned. "flying": on the way to `to`.
 * "entering": Play was pressed and the camera goes down into the island; the island's page opens when it ends.
 */
export type MapPhase = "opening" | "here" | "flying" | "entering";

/** 1: further along the unlock order, -1: back. */
export type MapWay = 1 | -1;

/** The flights the owner chooses from: 1 through the clouds, 2 behind Bossy, 3 down along the waterfall. */
/** The map's one flight ("Behind Bossy", the owner's pick). Kept as a field so a saved or test state still names it. */
export type MapFlight = 2;

export interface MapViewState {
  /** Every island in unlock order; empty until the map has been opened. */
  readonly order: ReadonlyArray<IslandId>;
  /** The island on show; during a flight the one it left. */
  readonly at: IslandId | null;
  /** Where the flight goes; null while none is under way. */
  readonly to: IslandId | null;
  readonly way: MapWay;
  readonly phase: MapPhase;
  readonly wish: IslandId | null;
  readonly flight: MapFlight;
  /** The islands the map shows closed ("Coming soon", or locked): the 3D map stands them in mist. Set by the map screen. */
  readonly closed: ReadonlyArray<IslandId>;
  /** The map screen opens: `start` is the island the save suggests, used only when no island was visited before. */
  readonly open: (order: ReadonlyArray<IslandId>, start: IslandId) => void;
  /** An island's own page is on show, so the map opens on that island next time. */
  readonly visit: (id: IslandId) => void;
  readonly goTo: (id: IslandId) => void;
  /** The island before or after; at either end of the order nothing happens. */
  readonly step: (way: MapWay) => void;
  readonly enter: () => void;
  readonly pickFlight: (flight: MapFlight) => void;
  /** Which islands are closed (the signs and the 3D map must agree). */
  readonly setClosed: (ids: ReadonlyArray<IslandId>) => void;
  /** The 3D map: the island is drawn and the camera has settled on it. */
  readonly arrived: () => void;
  /** An island has just opened on the chain: Bossy cheers there once the map is standing on it (the director reads `cheer.n`). */
  readonly cheer: { readonly id: IslandId | null; readonly n: number };
  readonly cheerOn: (id: IslandId) => void;
}

const wayTo = (order: ReadonlyArray<IslandId>, from: IslandId, to: IslandId): MapWay => (order.indexOf(to) < order.indexOf(from) ? -1 : 1);

function takeOff({ order, at }: MapViewState, to: IslandId): Partial<MapViewState> {
  if (at === null || to === at) return { to: null, wish: null, phase: "here" };
  return { to, wish: null, phase: "flying", way: wayTo(order, at, to) };
}

export const useMapView = create<MapViewState>()((set, get) => ({
  order: [],
  at: null,
  to: null,
  way: 1,
  phase: "opening",
  wish: null,
  flight: 2,
  closed: [],
  cheer: { id: null, n: 0 },
  cheerOn: (id) => set((state) => ({ cheer: { id, n: state.cheer.n + 1 } })),
  open: (order, start) => {
    if (!order.includes(start)) throw new RangeError(`the map has no island "${start}"`);
    const { at, to } = get();
    const from = to ?? at;
    // The map was left in the middle of a flight or a landing: it opens again standing on that island.
    set({ order, at: from !== null && order.includes(from) ? from : start, to: null, wish: null, phase: "opening" });
  },
  visit: (id) => set({ at: id, to: null, wish: null, phase: "here" }),
  goTo: (id) => {
    const state = get();
    if (!state.order.includes(id)) throw new RangeError(`the map has no island "${id}"`);
    if (state.phase === "here") set(takeOff(state, id));
    else if (state.phase === "flying") set({ wish: id === state.to ? null : id });
    else if (state.phase === "opening") set({ wish: id === state.at ? null : id });
  },
  step: (way) => {
    const { order, at, to, wish, goTo } = get();
    const from = wish ?? to ?? at;
    if (from === null) return;
    const next = order[order.indexOf(from) + way];
    if (next !== undefined) goTo(next);
  },
  enter: () => {
    if (get().phase === "here") set({ phase: "entering" });
  },
  pickFlight: (flight) => set({ flight }),
  setClosed: (ids) => {
    const now = get().closed;
    if (now.length !== ids.length || now.some((id, i) => id !== ids[i])) set({ closed: ids });
  },
  arrived: () => {
    const state = get();
    if (state.phase !== "opening" && state.phase !== "flying") return;
    const landed: MapViewState = { ...state, at: state.to ?? state.at, to: null, phase: "here", wish: null };
    set(state.wish === null ? landed : { ...landed, ...takeOff(landed, state.wish) });
  },
}));
