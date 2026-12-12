/**
 * Narrows a handoff 1 envelope (untyped imported JSON) to the handoff 1 contract stub's RunResponseV2 and
 * returns a copy built field by field. Throws EnvelopeError naming the source and the path of the first
 * value that breaks that stub. Unused since handoff 3: the fixture replies now go through the real
 * contract's parseEnvelope. A deletion candidate, with its test and fixtures/engine/contract-v2/types.ts.
 */
import type {
  CropName,
  Diagnostic,
  Frame,
  FrameAction,
  RunMeta,
  RunPart,
  RunResponseV2,
  RuntimeError,
  TileKey,
  TileState,
  Verdict,
  VerdictCheck,
  WatchValue,
} from "@/fixtures/engine/contract-v2/types";
import { RUN_STATUSES } from "@/lib/ui/runTypes";

export class EnvelopeError extends Error {
  constructor(source: string, path: string, expected: string) {
    super(`fixture envelope ${source}: ${path} must be ${expected}`);
    this.name = "EnvelopeError";
  }
}

type JsonObject = Readonly<Record<string, unknown>>;

const CONTRACT_VERSION = 2;
const FRAME_ACTIONS: ReadonlyArray<FrameAction> = ["move", "plant", "harvest", "scan", "end"];
const CROPS: ReadonlyArray<CropName> = ["NONE", "WHEAT", "CORN", "PUMPKIN", "CARROT"];
const TILE_KEY = /^\d+,\d+$/;

const isObject = (value: unknown): value is JsonObject =>
  typeof value === "object" && value !== null && !Array.isArray(value);
const isTileKey = (key: string): key is TileKey => TILE_KEY.test(key);
const isWatchValue = (value: unknown): value is WatchValue =>
  value === null || typeof value === "number" || typeof value === "boolean" || typeof value === "string";

/** Reads one envelope; every failure names the envelope's source. */
class EnvelopeReader {
  constructor(private readonly source: string) {}

  fail(path: string, expected: string): EnvelopeError {
    return new EnvelopeError(this.source, path, expected);
  }

  object(value: unknown, path: string): JsonObject {
    if (!isObject(value)) throw this.fail(path, "an object");
    return value;
  }

  array(value: unknown, path: string): ReadonlyArray<unknown> {
    if (!Array.isArray(value)) throw this.fail(path, "an array");
    return value;
  }

  int(value: unknown, path: string, min = 0): number {
    if (typeof value !== "number" || !Number.isSafeInteger(value) || value < min) {
      throw this.fail(path, `an integer >= ${min}`);
    }
    return value;
  }

  number(value: unknown, path: string): number {
    if (typeof value !== "number" || !Number.isFinite(value)) throw this.fail(path, "a finite number");
    return value;
  }

  string(value: unknown, path: string): string {
    if (typeof value !== "string") throw this.fail(path, "a string");
    return value;
  }

  nullableString(value: unknown, path: string): string | null {
    return value === null ? null : this.string(value, path);
  }

  boolean(value: unknown, path: string): boolean {
    if (typeof value !== "boolean") throw this.fail(path, "a boolean");
    return value;
  }

  oneOf<T extends string>(value: unknown, options: ReadonlyArray<T>, path: string): T {
    const found = options.find((option) => option === value);
    if (found === undefined) throw this.fail(path, `one of ${options.join(", ")}`);
    return found;
  }

  diagnostic(value: unknown, path: string): Diagnostic {
    const o = this.object(value, path);
    const feature = o.feature === undefined ? {} : { feature: this.string(o.feature, `${path}.feature`) };
    const unlockedBy = o.unlockedBy === undefined ? {} : { unlockedBy: this.string(o.unlockedBy, `${path}.unlockedBy`) };
    return {
      code: this.string(o.code, `${path}.code`),
      file: this.nullableString(o.file, `${path}.file`),
      line: this.int(o.line, `${path}.line`),
      col: this.int(o.col, `${path}.col`),
      endLine: this.int(o.endLine, `${path}.endLine`),
      endCol: this.int(o.endCol, `${path}.endCol`),
      message: this.string(o.message, `${path}.message`),
      ...feature,
      ...unlockedBy,
    };
  }

  tile(value: unknown, path: string): TileState {
    const o = this.object(value, path);
    return {
      crop: this.oneOf(o.crop, CROPS, `${path}.crop`),
      plantedAt: this.int(o.plantedAt, `${path}.plantedAt`, -Number.MAX_SAFE_INTEGER),
      moisture: this.number(o.moisture, `${path}.moisture`),
    };
  }

  tiles(value: unknown, path: string): Readonly<Record<TileKey, TileState>> {
    const entries = Object.entries(this.object(value, path)).map(([key, tile]): [TileKey, TileState] => {
      if (!isTileKey(key)) throw this.fail(`${path}.${key}`, 'a tile key such as "3,0"');
      return [key, this.tile(tile, `${path}.${key}`)];
    });
    return Object.fromEntries(entries);
  }

  watches(value: unknown, path: string): Readonly<Record<string, WatchValue>> {
    const entries = Object.entries(this.object(value, path)).map(([name, watched]): [string, WatchValue] => {
      if (!isWatchValue(watched)) throw this.fail(`${path}.${name}`, "a number, boolean, string or null");
      return [name, watched];
    });
    return Object.fromEntries(entries);
  }

  frame(value: unknown, path: string): Frame {
    const o = this.object(value, path);
    return {
      t: this.int(o.t, `${path}.t`),
      a: this.oneOf(o.a, FRAME_ACTIONS, `${path}.a`),
      x: this.int(o.x, `${path}.x`),
      y: this.int(o.y, `${path}.y`),
      d: this.tiles(o.d, `${path}.d`),
      w: this.watches(o.w, `${path}.w`),
    };
  }

  runtimeError(value: unknown, path: string): RuntimeError | null {
    if (value === null) return null;
    const o = this.object(value, path);
    return {
      type: this.string(o.type, `${path}.type`),
      message: this.string(o.message, `${path}.message`),
      file: this.nullableString(o.file, `${path}.file`),
      line: o.line === null ? null : this.int(o.line, `${path}.line`, 1),
    };
  }

  run(value: unknown, path: string): RunPart | null {
    if (value === null) return null;
    const o = this.object(value, path);
    return {
      frames: this.array(o.frames, `${path}.frames`).map((frame, i) => this.frame(frame, `${path}.frames[${i}]`)),
      frameCount: this.int(o.frameCount, `${path}.frameCount`),
      framesTruncated: this.boolean(o.framesTruncated, `${path}.framesTruncated`),
      ticks: this.int(o.ticks, `${path}.ticks`),
      tickLimit: this.int(o.tickLimit, `${path}.tickLimit`),
      stdout: this.string(o.stdout, `${path}.stdout`),
      stdoutTruncated: this.boolean(o.stdoutTruncated, `${path}.stdoutTruncated`),
      runtimeError: this.runtimeError(o.runtimeError, `${path}.runtimeError`),
      watchNamesDropped: this.int(o.watchNamesDropped, `${path}.watchNamesDropped`),
    };
  }

  check(value: unknown, path: string): VerdictCheck {
    const o = this.object(value, path);
    const id = this.string(o.id, `${path}.id`);
    if (this.boolean(o.passed, `${path}.passed`)) {
      if (o.message !== null) throw this.fail(`${path}.message`, "null on a passed check");
      return { id, passed: true, message: null };
    }
    return { id, passed: false, message: this.string(o.message, `${path}.message`) };
  }

  verdict(value: unknown, path: string): Verdict | null {
    if (value === null) return null;
    const o = this.object(value, path);
    const ops = this.object(o.ops, `${path}.ops`);
    const cases = this.object(o.cases, `${path}.cases`);
    return {
      passed: this.boolean(o.passed, `${path}.passed`),
      checks: this.array(o.checks, `${path}.checks`).map((check, i) => this.check(check, `${path}.checks[${i}]`)),
      seed: this.int(o.seed, `${path}.seed`),
      codeHash: this.string(o.codeHash, `${path}.codeHash`),
      ops: {
        compares: this.int(ops.compares, `${path}.ops.compares`),
        swaps: this.int(ops.swaps, `${path}.ops.swaps`),
        probes: this.int(ops.probes, `${path}.ops.probes`),
      },
      cases: { passed: this.int(cases.passed, `${path}.cases.passed`), total: this.int(cases.total, `${path}.cases.total`) },
    };
  }

  meta(value: unknown, path: string): RunMeta {
    const o = this.object(value, path);
    return {
      engineHash: this.string(o.engineHash, `${path}.engineHash`),
      elapsedMs: this.int(o.elapsedMs, `${path}.elapsedMs`),
      frameBytes: this.int(o.frameBytes, `${path}.frameBytes`),
    };
  }
}

/** The envelope as RunResponseV2, copied; throws EnvelopeError at the first value that breaks the contract. */
export function parseRunResponse(value: unknown, source: string): RunResponseV2 {
  const reader = new EnvelopeReader(source);
  const o = reader.object(value, "envelope");
  if (o.v !== CONTRACT_VERSION) throw reader.fail("v", String(CONTRACT_VERSION));
  return {
    v: CONTRACT_VERSION,
    runId: reader.nullableString(o.runId, "runId"),
    objectiveId: reader.nullableString(o.objectiveId, "objectiveId"),
    status: reader.oneOf(o.status, RUN_STATUSES, "status"),
    diagnostics: reader.array(o.diagnostics, "diagnostics").map((d, i) => reader.diagnostic(d, `diagnostics[${i}]`)),
    run: reader.run(o.run, "run"),
    verdict: reader.verdict(o.verdict, "verdict"),
    meta: reader.meta(o.meta, "meta"),
  };
}
