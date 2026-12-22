/**
 * One built world per island, shared by every user, freed exactly once (port plan must-have 3).
 *
 * Each `acquire` is one user; its lease's `release` counts once however often it is called. When the last
 * user leaves, the free waits one deferred task (a macrotask by default): React StrictMode's fake unmount
 * and remount, or an island switch that comes back, re-acquires inside that window and nothing is freed or
 * rebuilt. A world whose build is still running when its last user leaves is freed as soon as the build ends,
 * unless a user comes back first. A failed build rejects every lease and is forgotten, so the next acquire
 * builds again. The entry is forgotten before `free` runs, so a free that throws cannot leave it half alive.
 */

export interface WorldLease<W> {
  /** The built world, shared by every lease of the island. */
  readonly world: Promise<W>;
  /** Leaves the world. The first call counts; later calls do nothing. */
  readonly release: () => void;
}

export interface WorldCache<W> {
  readonly acquire: (islandId: string) => WorldLease<W>;
  /** Users of the island now (0 when it is not held). */
  readonly users: (islandId: string) => number;
  /** True while the cache holds the island: built, building, or waiting to be freed. */
  readonly has: (islandId: string) => boolean;
  /** The island's built world, or null while it builds or when the cache does not hold it (a render may read it; only a lease keeps it). */
  readonly peek: (islandId: string) => W | null;
}

export interface WorldCacheOptions<W> {
  readonly build: (islandId: string) => Promise<W>;
  readonly free: (world: W) => void;
  /** Runs a task later and returns its cancel. Default: the next macrotask. */
  readonly defer?: (task: () => void) => () => void;
}

interface Entry<W> {
  readonly world: Promise<W>;
  users: number;
  built: { readonly value: W } | null;
  cancelFree: (() => void) | null;
  freeWhenBuilt: boolean;
}

const nextMacrotask = (task: () => void): (() => void) => {
  const handle = setTimeout(task, 0);
  return () => clearTimeout(handle);
};

/** The cache's shared state; the helpers below take it instead of closing over it. */
interface Cache<W> {
  readonly build: (islandId: string) => Promise<W>;
  readonly free: (world: W) => void;
  readonly defer: (task: () => void) => () => void;
  readonly entries: Map<string, Entry<W>>;
}

function forgetAndFree<W>(cache: Cache<W>, islandId: string, entry: Entry<W>, value: W): void {
  if (cache.entries.get(islandId) === entry) cache.entries.delete(islandId);
  cache.free(value);
}

function open<W>(cache: Cache<W>, islandId: string): Entry<W> {
  const world = cache.build(islandId);
  const entry: Entry<W> = { world, users: 0, built: null, cancelFree: null, freeWhenBuilt: false };
  world.then(
    (value) => {
      entry.built = { value };
      if (entry.freeWhenBuilt && entry.users === 0) forgetAndFree(cache, islandId, entry, value);
    },
    () => {
      // The error reaches every lease through `world`; the cache only forgets the island.
      if (cache.entries.get(islandId) === entry) cache.entries.delete(islandId);
    },
  );
  cache.entries.set(islandId, entry);
  return entry;
}

function lastUserLeft<W>(cache: Cache<W>, islandId: string, entry: Entry<W>): void {
  entry.cancelFree = cache.defer(() => {
    entry.cancelFree = null;
    if (entry.users > 0) return;
    if (entry.built !== null) forgetAndFree(cache, islandId, entry, entry.built.value);
    else entry.freeWhenBuilt = true;
  });
}

function acquire<W>(cache: Cache<W>, islandId: string): WorldLease<W> {
  const entry = cache.entries.get(islandId) ?? open(cache, islandId);
  entry.cancelFree?.();
  entry.cancelFree = null;
  entry.freeWhenBuilt = false;
  entry.users += 1;
  let released = false;
  const release = (): void => {
    if (released) return;
    released = true;
    if (cache.entries.get(islandId) !== entry) return;
    entry.users -= 1;
    if (entry.users === 0) lastUserLeft(cache, islandId, entry);
  };
  return { world: entry.world, release };
}

export function createWorldCache<W>(options: WorldCacheOptions<W>): WorldCache<W> {
  const cache: Cache<W> = { build: options.build, free: options.free, defer: options.defer ?? nextMacrotask, entries: new Map() };
  return {
    acquire: (islandId) => acquire(cache, islandId),
    users: (islandId) => cache.entries.get(islandId)?.users ?? 0,
    has: (islandId) => cache.entries.has(islandId),
    peek: (islandId) => cache.entries.get(islandId)?.built?.value ?? null,
  };
}
