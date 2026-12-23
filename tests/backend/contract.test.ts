// @vitest-environment node
// Contract v2 (AGENTS.md §5.5, M1 step 6): the run submission the server accepts, the runId it mints, the engine
// envelope it accepts (start keyframe, drone, shelf and ledger frames), the engine-exit mapping and the pass rule.
import { describe, expect, it } from "vitest";
import {
  MAX_CALL_RETURNED_CHARS,
  MAX_WRONG_TILES,
  MAX_ENVELOPE_BYTES,
  MAX_SOURCE_BYTES,
  PLAYER_CODE_MARKER,
  RUN_ID_PATTERN,
  type EngineExit,
  type RunRequestV2,
  type RunResponseV2,
  interpretEngineExit,
  isPassingRunResponse,
  mintRunId,
  parseEnvelope,
  parseRunSubmission,
  requestBytes,
  toRunRequest,
  utf8Length,
} from "@/lib/runner/contract";
import { NO_OPS } from "./fixtures/runOps";

const HASH = "0123456789abcdef";

function submission(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    v: 2,
    mode: "run",
    objectiveId: "first-sprout",
    wrapper: "strategy-body",
    files: [{ name: "Strategy.java", content: "drone.moveEast();\n" }],
    save: null,
    ...overrides,
  };
}

function request(overrides: Partial<RunRequestV2> = {}): RunRequestV2 {
  return {
    v: 2,
    runId: "run-1",
    mode: "run",
    objectiveId: "first-sprout",
    wrapper: "strategy-body",
    files: [{ name: "Strategy.java", content: "drone.moveEast();\n" }],
    save: null,
    ...overrides,
  };
}

const FREE_START = { width: 12, height: 8, x: 0, y: 0, d: {}, shelf: null, ledger: null };

/** A valid ok envelope of a run with one move; overrides replace top-level keys, runPart replaces run keys. */
function envelope(overrides: Record<string, unknown> = {}, runPart: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    v: 2,
    runId: "run-1",
    objectiveId: "first-sprout",
    status: "ok",
    diagnostics: [],
    run: {
      start: FREE_START,
      frames: [
        { t: 1, a: "move", x: 1, y: 0, d: {}, w: {} },
        { t: 1, a: "end", x: 1, y: 0, d: {}, w: {}, shelf: null },
      ],
      frameCount: 2,
      framesTruncated: false,
      ticks: 1,
      ops: NO_OPS,
      tickLimit: 5000,
      stdout: "",
      stdoutTruncated: false,
      runtimeError: null,
      watchNamesDropped: 0,
      call: null,
      ...runPart,
    },
    verdict: null,
    meta: { engineHash: HASH, elapsedMs: 412, frameBytes: 120 },
    ...overrides,
  };
}

const line = (value: unknown): string => `${JSON.stringify(value)}\n`;

/** A copy of the object without one key. */
const without = (value: Record<string, unknown>, key: string): Record<string, unknown> =>
  Object.fromEntries(Object.entries(value).filter(([name]) => name !== key));

function verdict(passed: boolean): Record<string, unknown> {
  return {
    passed,
    checks: [
      { id: "completes", passed: true, message: null },
      passed ? { id: "sorted", passed: true, message: null } : { id: "sorted", passed: false, message: "Not sorted. For the shelf [2, 1] it ended as [2, 1]." },
    ],
    seed: 9_007_199_254_740_991,
    codeHash: "fedcba9876543210",
    ops: { compares: 12, swaps: 3, probes: 0 },
    cases: passed ? { passed: 20, total: 20 } : { passed: 19, total: 20 },
  };
}

/** The envelope of a shelf and ledger run: compare, swap, probe frames and the end frame's shelf. */
function shelfRun(): Record<string, unknown> {
  return envelope(
    { objectiveId: "fixture-shelf-sort", verdict: verdict(true) },
    {
      start: { width: 4, height: 2, x: 0, y: 0, d: { "2,1": { crop: "WHEAT", plantedAt: -4, moisture: 0 } }, shelf: [5, 3, 9], ledger: [1, 4] },
      frames: [
        { t: 1, a: "compare", x: 0, y: 0, i: 0, j: 1, d: {}, w: {} },
        { t: 2, a: "swap", x: 0, y: 0, i: 0, j: 1, d: {}, w: { n: 1 } },
        { t: 3, a: "probe", x: 0, y: 0, i: 1, d: {}, w: {} },
        { t: 3, a: "end", x: 0, y: 0, d: {}, w: { n: 1 }, shelf: [3, 5, 9] },
      ],
      frameCount: 4,
      ticks: 3,
    },
  );
}

const shelfRequest = (): RunRequestV2 => request({ objectiveId: "fixture-shelf-sort" });

describe("Step by step on the own farm: a debug request with objectiveId farm", () => {
  const FARM_SAVE = { farm: { tick: 0, width: 2, height: 1, tiles: [] }, unlocks: [] };

  it("carries the save of the farm run it looks back at", () => {
    expect(parseRunSubmission(submission({ mode: "debug", objectiveId: "farm", save: FARM_SAVE })).ok).toBe(true);
    const bare = parseRunSubmission(submission({ mode: "debug", objectiveId: "farm", save: null }));
    expect(bare.ok).toBe(false);
    expect(!bare.ok && bare.message).toMatch(/carries save/);
  });

  it("a debug reply never carries run.farm: a look back is never saved or paid from", () => {
    const part = { farm: { field: { tick: 0, width: 1, height: 1, tiles: [] }, harvests: [], packs: [], deals: [] } };
    const asked = request({ mode: "debug", objectiveId: "farm", save: FARM_SAVE } as Partial<RunRequestV2>);
    const parsed = parseEnvelope(line(envelope({ objectiveId: "farm", trace: { steps: [], more: false } }, part)), asked);
    expect(parsed.ok).toBe(false);
    expect(!parsed.ok && parsed.message).toMatch(/run\.farm/);
  });
});

describe("run submission (the /api/run body)", () => {
  it("accepts a strategy-body submission and keeps only the contract's keys, in order", () => {
    const parsed = parseRunSubmission(submission());
    expect(parsed).toEqual({ ok: true, value: submission() });
    expect(parsed.ok && Object.keys(parsed.value)).toEqual(["v", "mode", "objectiveId", "wrapper", "files", "save"]);
  });

  it("refuses a client runId: the server mints every runId, so the hidden seed never comes from the client", () => {
    const parsed = parseRunSubmission(submission({ runId: "chosen-by-client" }));
    expect(parsed.ok).toBe(false);
    expect(!parsed.ok && parsed.message).toMatch(/runId/);
  });

  it.each([
    ["13 files", submission({ wrapper: "none", files: Array.from({ length: 13 }, (_, k) => ({ name: `File${k}.java`, content: "" })) })],
    ["no file", submission({ wrapper: "none", files: [] })],
    ["a lowercase file name", submission({ files: [{ name: "strategy.java", content: "" }] })],
    ["a name that is not .java", submission({ wrapper: "none", files: [{ name: "Strategy.txt", content: "" }] })],
    ["a 42-character stem", submission({ wrapper: "none", files: [{ name: `S${"a".repeat(41)}.java`, content: "" }] })],
    ["a path in the name", submission({ wrapper: "none", files: [{ name: "../Strategy.java", content: "" }] })],
    ["two files with one name", submission({ wrapper: "none", files: [{ name: "Strategy.java", content: "" }, { name: "Strategy.java", content: "" }] })],
    ["strategy-body with two files", submission({ files: [{ name: "Strategy.java", content: "" }, { name: "Helper.java", content: "" }] })],
    ["strategy-body without Strategy.java", submission({ files: [{ name: "Helper.java", content: "" }] })],
    ["a file with an extra key", submission({ files: [{ name: "Strategy.java", content: "", readOnly: true }] })],
    ["content that is not a string", submission({ files: [{ name: "Strategy.java", content: 7 }] })],
    ["content with a lone surrogate", submission({ files: [{ name: "Strategy.java", content: "// \ud800\n" }] })],
    ["v 1", submission({ v: 1 })],
    ["an unknown mode", submission({ mode: "trace" })],
    ["an uppercase objectiveId", submission({ objectiveId: "First-Sprout" })],
    ["a 65-character objectiveId", submission({ objectiveId: "a".repeat(65) })],
    ["an unknown wrapper", submission({ wrapper: "class" })],
    ["a save that is an array", submission({ save: [] })],
    ["an unknown key", submission({ code: "drone.moveEast();" })],
    ["a missing key", without(submission(), "save")],
    ["a body that is an array", [submission()]],
    ["a body that is null", null],
  ])("refuses %s", (_label, body) => {
    expect(parseRunSubmission(body).ok).toBe(false);
  });

  it("counts the 40,960-byte source limit in UTF-8 bytes, not characters", () => {
    const fits = "é".repeat(MAX_SOURCE_BYTES / 2);
    expect(utf8Length(fits)).toBe(MAX_SOURCE_BYTES);
    expect(parseRunSubmission(submission({ files: [{ name: "Strategy.java", content: fits }] })).ok).toBe(true);
    const over = `${fits}x`;
    const parsed = parseRunSubmission(submission({ files: [{ name: "Strategy.java", content: over }] }));
    expect(parsed.ok).toBe(false);
    expect(!parsed.ok && parsed.message).toMatch(/40960|40,960/);
  });

  it("counts the source limit over all files together", () => {
    const half = "a".repeat(MAX_SOURCE_BYTES / 2);
    const files = [
      { name: "Strategy.java", content: half },
      { name: "Helper.java", content: `${half}b` },
    ];
    expect(parseRunSubmission(submission({ wrapper: "none", files })).ok).toBe(false);
  });

  it("accepts 12 files with wrapper none, a debug mode and an object save", () => {
    const files = Array.from({ length: 12 }, (_, k) => ({ name: k === 0 ? "Strategy.java" : `Part${k}.java`, content: "" }));
    expect(parseRunSubmission(submission({ wrapper: "none", files, save: { schema: 2 } })).ok).toBe(true);
    expect(parseRunSubmission(submission({ mode: "debug" })).ok).toBe(true);
  });
});

describe("a drill submission (a step run)", () => {
  it("takes a step id and save null, and refuses an objective id, free-plot, a longer id and a save", () => {
    expect(parseRunSubmission(submission({ mode: "drill", objectiveId: "B2.3.1/tweak" })).ok).toBe(true);
    expect(parseRunSubmission(submission({ mode: "drill", objectiveId: "B2.3.4/write-2" })).ok).toBe(true);
    for (const objectiveId of ["first-sprout", "free-plot", "B2.3.1", "B2.3.1/Tweak", "B2.3.1/tweak/x", `B2.3.1/${"a".repeat(129)}`]) {
      expect(parseRunSubmission(submission({ mode: "drill", objectiveId })).ok, objectiveId).toBe(false);
    }
    expect(parseRunSubmission(submission({ mode: "drill", objectiveId: "B2.3.1/tweak", save: { schema: 3 } })).ok).toBe(false);
    expect(parseRunSubmission(submission({ mode: "run", objectiveId: "B2.3.1/tweak" })).ok).toBe(false);
    expect(parseRunSubmission(submission({ mode: "debug", objectiveId: "B2.3.1/tweak" })).ok).toBe(false);
  });
});

describe("runId and the engine request", () => {
  it("mints a cryptographically random runId of 24 base64url characters, a new one each time", () => {
    const ids = new Set(Array.from({ length: 2_000 }, () => mintRunId()));
    expect(ids.size).toBe(2_000);
    for (const id of ids) {
      expect(id).toMatch(RUN_ID_PATTERN);
      expect(id).toHaveLength(24);
    }
  });

  it("builds the engine request with the server's runId, keys in the engine's order", () => {
    const parsed = parseRunSubmission(submission());
    if (!parsed.ok) throw new Error(parsed.message);
    const built = toRunRequest(parsed.value, "server-run-1");
    expect(Object.keys(built)).toEqual(["v", "runId", "mode", "objectiveId", "wrapper", "files", "save"]);
    expect(built.runId).toBe("server-run-1");
    expect(requestBytes(built)).toBe(utf8Length(JSON.stringify(built)));
    expect(() => toRunRequest(parsed.value, "bad id!")).toThrow(/runId/);
  });
});

describe("engine envelope", () => {
  it("accepts a free-plot run that starts from the free plot's start keyframe", () => {
    const parsed = parseEnvelope(line(envelope()), request());
    expect(parsed.ok).toBe(true);
    expect(parsed.ok && parsed.value.run?.start).toEqual(FREE_START);
  });

  it("accepts shelf and ledger frames (compare and swap with i and j, probe with i) and the end frame's final shelf", () => {
    const parsed = parseEnvelope(line(shelfRun()), shelfRequest());
    if (!parsed.ok) throw new Error(parsed.message);
    const frames = parsed.value.run?.frames ?? [];
    expect(frames.map((frame) => frame.a)).toEqual(["compare", "swap", "probe", "end"]);
    const end = frames[frames.length - 1];
    expect(end.a === "end" && end.shelf).toEqual([3, 5, 9]);
    const swap = frames[1];
    expect(swap.a === "swap" && [swap.i, swap.j]).toEqual([0, 1]);
  });

  describe("autocorrect's optional fields: fixes with repaired, or an ask", () => {
    const FIX = { file: "Strategy.java", line: 1, col: 7, endCol: 15, from: "movEast", to: "moveEast" };
    const REPAIRED = [{ name: "Strategy.java", content: "drone.moveEast();" }];
    const ASK = { file: "Strategy.java", line: 1, col: 7, endCol: 14, from: "moveEst", options: ["moveEast", "moveWest"] };
    const compileError = { status: "compile_error", run: null, meta: { engineHash: HASH, elapsedMs: 9, frameBytes: 0 }, diagnostics: [{ code: "compiler.err.cant.resolve.location.args", file: "Strategy.java", line: 1, col: 6, endLine: 1, endCol: 6, message: "cannot find symbol" }] };

    it("a reply without them parses to exactly what it was", () => {
      const parsed = parseEnvelope(line(envelope()), request());
      expect(parsed.ok && "fixes" in parsed.value).toBe(false);
      expect(parsed.ok && "ask" in parsed.value).toBe(false);
    });

    it("accepts fixes with the repaired files, and passes them through", () => {
      const parsed = parseEnvelope(line(envelope({ fixes: [FIX], repaired: REPAIRED })), request());
      if (!parsed.ok) throw new Error(parsed.message);
      expect(parsed.value.fixes).toEqual([FIX]);
      expect(parsed.value.repaired).toEqual(REPAIRED);
    });

    it("accepts an ask on a compile_error", () => {
      const parsed = parseEnvelope(line(envelope({ ...compileError, ask: ASK })), request());
      if (!parsed.ok) throw new Error(parsed.message);
      expect(parsed.value.ask?.options).toEqual(["moveEast", "moveWest"]);
    });

    it.each([
      ["fixes without repaired", envelope({ fixes: [FIX] })],
      ["repaired without fixes", envelope({ repaired: REPAIRED })],
      ["4 fixes", envelope({ fixes: [FIX, FIX, FIX, FIX], repaired: REPAIRED })],
      ["a fix with an extra key", envelope({ fixes: [{ ...FIX, extra: 1 }], repaired: REPAIRED })],
      ["a fix that ends before it starts", envelope({ fixes: [{ ...FIX, endCol: 7 }], repaired: REPAIRED })],
      ["a repaired file listed twice", envelope({ fixes: [FIX], repaired: [...REPAIRED, ...REPAIRED] })],
      ["an ask with fixes", envelope({ ...compileError, fixes: [FIX], repaired: REPAIRED, ask: ASK })],
      ["an ask on an ok run", envelope({ ask: ASK })],
      ["an ask with 2 equal words", envelope({ ...compileError, ask: { ...ASK, options: ["moveEast", "moveEast"] } })],
      ["an ask with 3 words", envelope({ ...compileError, ask: { ...ASK, options: ["a", "b", "c"] } })],
    ])("refuses %s", (_label, value) => {
      expect(parseEnvelope(line(value), request()).ok).toBe(false);
    });
  });

  describe("trace, the step debugger's steps (mode debug)", () => {
    const STEP = { f: 0, l: 3, d: 0, m: "run", k: "test", v: [{ n: "x", to: "1", was: "0" }], t: { q: "x < 5", as: "1 < 5", a: true }, i: 0 };
    const debugRequest = (): RunRequestV2 => request({ mode: "debug" });

    it("accepts a trace and passes it through", () => {
      const parsed = parseEnvelope(line(envelope({ trace: { steps: [STEP, { f: 0, l: 9, d: 0, m: "run", k: "end", i: 0 }], more: false } })), debugRequest());
      if (!parsed.ok) throw new Error(parsed.message);
      expect(parsed.value.trace?.steps).toHaveLength(2);
      expect(parsed.value.trace?.steps[0].t?.as).toBe("1 < 5");
    });

    it.each([
      ["a step with an extra key", { steps: [{ ...STEP, extra: 1 }], more: false }],
      ["a step of an unknown kind", { steps: [{ ...STEP, k: "jump" }], more: false }],
      ["a line below 1", { steps: [{ ...STEP, l: 0 }], more: false }],
      ["a frame index below -1", { steps: [{ ...STEP, i: -2 }], more: false }],
      ["a trace without more", { steps: [] }],
      ["a variable change without a name", { steps: [{ ...STEP, v: [{ to: "1" }] }], more: false }],
    ])("refuses %s", (_label, trace) => {
      expect(parseEnvelope(line(envelope({ trace })), debugRequest()).ok).toBe(false);
    });
  });

  describe("run.wrongTiles, the tiles of the visible field that ended wrong", () => {
    const FIELD = { width: 5, height: 5, x: 0, y: 0, d: {}, shelf: null, ledger: null };
    const parsedTiles = (value: unknown) => parseEnvelope(line(envelope({}, { start: FIELD, wrongTiles: value })), request());

    it("accepts null, an absent key (a reply recorded before the key existed) and a list in reading order", () => {
      expect(parsedTiles(null).ok).toBe(true);
      const absent = parseEnvelope(line(envelope({}, { start: FIELD })), request());
      expect(absent.ok && absent.value.run?.wrongTiles).toBeUndefined();
      const listed = parsedTiles([
        { x: 1, y: 0, crop: "WHEAT" },
        { x: 4, y: 0, crop: "NONE" },
        { x: 0, y: 2, crop: "CARROT" },
      ]);
      expect(listed.ok && listed.value.run?.wrongTiles).toEqual([
        { x: 1, y: 0, crop: "WHEAT" },
        { x: 4, y: 0, crop: "NONE" },
        { x: 0, y: 2, crop: "CARROT" },
      ]);
    });

    it("accepts 24 tiles and refuses 25, an empty list, a tile off the field, a repeat, a wrong order, an unknown crop and extra keys", () => {
      const row = (count: number) => Array.from({ length: count }, (_, k) => ({ x: k % 5, y: Math.floor(k / 5), crop: "WHEAT" }));
      expect(parsedTiles(row(MAX_WRONG_TILES)).ok).toBe(true);
      for (const bad of [
        row(MAX_WRONG_TILES + 1),
        [],
        [{ x: 5, y: 0, crop: "WHEAT" }],
        [{ x: 0, y: 5, crop: "WHEAT" }],
        [{ x: -1, y: 0, crop: "WHEAT" }],
        [{ x: 1, y: 0, crop: "WHEAT" }, { x: 1, y: 0, crop: "WHEAT" }],
        [{ x: 2, y: 0, crop: "WHEAT" }, { x: 1, y: 0, crop: "WHEAT" }],
        [{ x: 1, y: 0, crop: "BEET" }],
        [{ x: 1, y: 0 }],
        [{ x: 1, y: 0, crop: "WHEAT", extra: 1 }],
        [{ x: "1", y: 0, crop: "WHEAT" }],
        "WHEAT",
        {},
      ]) {
        expect(parsedTiles(bad).ok, JSON.stringify(bad)).toBe(false);
      }
    });
  });

  describe("run.call, the visible call of a method challenge", () => {
    const call = (extra: Record<string, unknown> = {}): Record<string, unknown> => ({
      method: "fullBaskets",
      args: ["18", "4"],
      returned: "4",
      expected: "4",
      ...extra,
    });
    const parsedCall = (value: unknown) => parseEnvelope(line(envelope({}, { call: value })), request());

    it("accepts null, a call with a return value, a void or unreturned call, and the engine objects' names", () => {
      expect(parsedCall(null).ok).toBe(true);
      const parsed = parsedCall(call());
      expect(parsed.ok && parsed.value.run?.call).toEqual({ method: "fullBaskets", args: ["18", "4"], returned: "4", expected: "4" });
      expect(parsedCall(call({ returned: null })).ok).toBe(true);
      expect(parsedCall(call({ method: "find", args: ["ledger", "{1, 2}", "\"a\\n\"", "Double.NaN"], returned: "-1" })).ok).toBe(true);
      expect(parsedCall(call({ args: [] })).ok).toBe(true);
    });

    it("carries the expected value: a literal like returned, or null when the checks name no single right value", () => {
      const wrong = parsedCall(call({ returned: "5", expected: "4" }));
      expect(wrong.ok && wrong.value.run?.call?.expected).toBe("4");
      const none = parsedCall(call({ args: ["{3, 1, 2}"], returned: "{1, 2, 3}", expected: null }));
      expect(none.ok && none.value.run?.call?.expected).toBeNull();
      expect(parsedCall(call({ returned: null, expected: "true" })).ok).toBe(true);
    });

    it("accepts a return value or expected value of 1,000 characters plus the marker and refuses a longer one", () => {
      for (const key of ["returned", "expected"]) {
        expect(parsedCall(call({ [key]: `${"1".repeat(MAX_CALL_RETURNED_CHARS)}\u2026` })).ok, key).toBe(true);
        expect(parsedCall(call({ [key]: "1".repeat(MAX_CALL_RETURNED_CHARS + 2) })).ok, key).toBe(false);
      }
    });

    it("refuses a missing call key, a missing member, wrong types and extra keys", () => {
      const noCall = envelope();
      const part = noCall.run as Record<string, unknown>;
      expect(parseEnvelope(line({ ...noCall, run: without(part, "call") }), request()).ok).toBe(false);
      for (const bad of [
        without(call(), "method"),
        without(call(), "args"),
        without(call(), "returned"),
        without(call(), "expected"),
        call({ expected: 4 }),
        call({ expected: undefined }),
        call({ method: 5 }),
        call({ args: "18" }),
        call({ args: [18, 4] }),
        call({ args: [null] }),
        call({ returned: 4 }),
        call({ returned: undefined }),
        call({ extra: 1 }),
        "fullBaskets(18, 4)",
        [],
      ]) {
        expect(parsedCall(bad).ok, JSON.stringify(bad)).toBe(false);
      }
    });
  });

  it("accepts a step drill's envelope with the case 0 run and a verdict, as an objective run's", () => {
    const drill = request({ mode: "drill", objectiveId: "B2.3.1/tweak" });
    expect(parseEnvelope(line(envelope({ objectiveId: "B2.3.1/tweak", verdict: verdict(true) })), drill).ok).toBe(true);
    expect(parseEnvelope(line(envelope({ objectiveId: "B2.3.1/tweak", verdict: verdict(false) })), drill).ok).toBe(true);
    expect(parseEnvelope(line(envelope({ verdict: verdict(false) })), request()).ok).toBe(true);
  });

  it("a step drill's verdict counts the engine's 3 mini-cases; a run's verdict still needs 10 or more", () => {
    const three = (passed: boolean): Record<string, unknown> => ({ ...verdict(passed), cases: passed ? { passed: 3, total: 3 } : { passed: 1, total: 3 } });
    const drill = request({ mode: "drill", objectiveId: "B2.3.1/tweak" });
    expect(parseEnvelope(line(envelope({ objectiveId: "B2.3.1/tweak", verdict: three(true) })), drill).ok).toBe(true);
    expect(parseEnvelope(line(envelope({ objectiveId: "B2.3.1/tweak", verdict: three(false) })), drill).ok).toBe(true);
    expect(parseEnvelope(line(envelope({ verdict: three(true) })), request()).ok).toBe(false);
  });

  it("accepts a step drill's runtime_error with the error in its run part, and a time_limit in the reference phase with neither", () => {
    const drill = request({ mode: "drill", objectiveId: "B2.3.1/write" });
    const crashed = envelope({ objectiveId: "B2.3.1/write", status: "runtime_error", verdict: verdict(false) }, { runtimeError: { type: "ArithmeticException", message: "/ by zero", file: "Strategy.java", line: 3 } });
    expect(parseEnvelope(line(crashed), drill).ok).toBe(true);
    const early = envelope({
      runId: null,
      objectiveId: null,
      status: "time_limit",
      run: null,
      verdict: null,
      diagnostics: [{ code: "time-limit", file: null, line: 0, col: 0, endLine: 0, endCol: 0, message: "The program did not start running before the time limit." }],
      meta: { engineHash: HASH, elapsedMs: 6_250, frameBytes: 0 },
    });
    expect(parseEnvelope(line(early), drill).ok).toBe(true);
  });

  it("accepts the engine's own infra_error (null ids, one infra diagnostic) and a time_limit before the request was read", () => {
    const infra = envelope({
      runId: null,
      objectiveId: null,
      status: "infra_error",
      run: null,
      diagnostics: [{ code: "infra-request", file: null, line: 0, col: 0, endLine: 0, endCol: 0, message: "the request is over the 262144-byte limit" }],
      meta: { engineHash: HASH, elapsedMs: 3, frameBytes: 0 },
    });
    expect(parseEnvelope(line(infra), request()).ok).toBe(true);
    const early = envelope({
      runId: null,
      objectiveId: null,
      status: "time_limit",
      run: null,
      diagnostics: [{ code: "time-limit", file: null, line: 0, col: 0, endLine: 0, endCol: 0, message: "The program did not start running before the time limit." }],
      meta: { engineHash: HASH, elapsedMs: 6_250, frameBytes: 0 },
    });
    expect(parseEnvelope(line(early), request()).ok).toBe(true);
  });

  const shelf = shelfRun();
  const shelfPart = shelf.run as Record<string, unknown>;
  const shelfFrames = shelfPart.frames as Array<Record<string, unknown>>;
  const withFrames = (frames: Array<Record<string, unknown>>, extra: Record<string, unknown> = {}) =>
    envelope({ objectiveId: "fixture-shelf-sort", verdict: verdict(true) }, { ...shelfPart, frames, frameCount: frames.length, ...extra });

  it.each([
    ["no start keyframe", { ...shelf, run: without(shelfPart, "start") }],
    ["an unknown frame action", withFrames([{ t: 1, a: "fly", x: 0, y: 0, d: {}, w: {} }, shelfFrames[3]])],
    ["a swap without j", withFrames([{ t: 1, a: "swap", x: 0, y: 0, i: 0, d: {}, w: {} }, shelfFrames[3]])],
    ["a swap index outside the shelf", withFrames([{ t: 1, a: "swap", x: 0, y: 0, i: 0, j: 3, d: {}, w: {} }, shelfFrames[3]])],
    ["a probe outside the ledger", withFrames([{ t: 1, a: "probe", x: 0, y: 0, i: 2, d: {}, w: {} }, shelfFrames[3]])],
    ["a shelf frame that changes a tile", withFrames([{ t: 1, a: "compare", x: 0, y: 0, i: 0, j: 1, d: { "0,0": { crop: "NONE", plantedAt: -1, moisture: 0 } }, w: {} }, shelfFrames[3]])],
    ["an end frame without its shelf", withFrames([{ t: 3, a: "end", x: 0, y: 0, d: {}, w: {} }])],
    ["an end frame whose shelf has another length", withFrames([{ t: 3, a: "end", x: 0, y: 0, d: {}, w: {}, shelf: [3, 5] }])],
    ["an end frame that is not last", withFrames([shelfFrames[3], shelfFrames[0]])],
    ["a frame off the plot", withFrames([{ t: 1, a: "move", x: 4, y: 0, d: {}, w: {} }, shelfFrames[3]])],
    ["a tile key off the plot", withFrames([{ t: 2, a: "plant", x: 0, y: 0, d: { "0,2": { crop: "WHEAT", plantedAt: 2, moisture: 0 } }, w: {} }, shelfFrames[3]])],
    ["an unknown crop", withFrames([{ t: 2, a: "plant", x: 0, y: 0, d: { "0,0": { crop: "MANGO", plantedAt: 2, moisture: 0 } }, w: {} }, shelfFrames[3]])],
    ["a decreasing tick", withFrames([{ t: 5, a: "move", x: 1, y: 0, d: {}, w: {} }, { ...shelfFrames[3], t: 3 }])],
    ["framesTruncated that disagrees with frameCount", withFrames(shelfFrames, { frameCount: 9 })],
    ["ticks above tickLimit", withFrames(shelfFrames, { ticks: 5001 })],
  ])("refuses %s", (_label, value) => {
    expect(parseEnvelope(line(value), shelfRequest()).ok).toBe(false);
  });

  it("accepts a run.ops of three non-negative integers and returns it on the run part", () => {
    const parsed = parseEnvelope(line(envelope({}, { ops: { compares: 12, swaps: 3, probes: 0 } })), request());
    expect(parsed.ok).toBe(true);
    expect(parsed.ok && parsed.value.run?.ops).toEqual({ compares: 12, swaps: 3, probes: 0 });
  });

  it.each([
    ["a run part without ops", envelope({}, { ops: undefined })],
    ["run.ops that is null", envelope({}, { ops: null })],
    ["a negative run.ops count", envelope({}, { ops: { compares: -1, swaps: 0, probes: 0 } })],
    ["a fractional run.ops count", envelope({}, { ops: { compares: 1.5, swaps: 0, probes: 0 } })],
    ["a string run.ops count", envelope({}, { ops: { compares: "1", swaps: 0, probes: 0 } })],
    ["a run.ops count above the safe integers", envelope({}, { ops: { compares: 2 ** 53, swaps: 0, probes: 0 } })],
    ["run.ops missing a key", envelope({}, { ops: { compares: 0, swaps: 0 } })],
    ["run.ops with an extra key", envelope({}, { ops: { compares: 0, swaps: 0, probes: 0, extra: 1 } })],
  ])("refuses %s", (_label, value) => {
    expect(parseEnvelope(line(value), request()).ok).toBe(false);
  });

  it.each([
    ["a runId that is not the request's", envelope({ runId: "run-2" })],
    ["an objectiveId that is not the request's", envelope({ objectiveId: "harvest-til-done" })],
    ["an infra_error that echoes the request", envelope({ status: "infra_error", run: null, diagnostics: [{ code: "infra-engine", file: null, line: 0, col: 0, endLine: 0, endCol: 0, message: "x" }] })],
    ["ok with a runtime error", envelope({}, { runtimeError: { type: "ArithmeticException", message: "/ by zero", file: "Strategy.java", line: 3 } })],
    ["runtime_error without one", envelope({ status: "runtime_error" })],
    ["a runtime error with a file but no line", envelope({ status: "runtime_error" }, { runtimeError: { type: "X", message: "", file: "Strategy.java", line: null } })],
    ["compile_error with a run", envelope({ status: "compile_error", diagnostics: [{ code: "compiler.err.expected", file: "Strategy.java", line: 1, col: 3, endLine: 1, endCol: 3, message: "';' expected" }] })],
    ["compile_error without a diagnostic", envelope({ status: "compile_error", run: null })],
    ["objective_locked from the engine", envelope({ status: "objective_locked", run: null })],
    ["runner_busy from the engine", envelope({ status: "runner_busy", run: null })],
    ["a verdict that passed with a failed check", envelope({ verdict: { ...verdict(false), passed: true } })],
    ["a verdict without completes first", envelope({ verdict: { ...verdict(true), checks: [{ id: "sorted", passed: true, message: null }] } })],
    ["a seed above 2^53 - 1", envelope({ verdict: { ...verdict(true), seed: 2 ** 53 } })],
    ["a drill envelope without a run", envelope({ objectiveId: "B2.3.1/tweak", run: null, verdict: verdict(true), meta: { engineHash: HASH, elapsedMs: 9, frameBytes: 0 } })],
    ["a drill envelope without a verdict", envelope({ objectiveId: "B2.3.1/tweak", verdict: null })],
    ["an engineHash that is not 16 hex characters", envelope({ meta: { engineHash: "xyz", elapsedMs: 1, frameBytes: 1 } })],
    ["a delta the engine does not write yet", envelope({ delta: {} })],
    ["an unknown top-level key", envelope({ extra: 1 })],
    ["v 1", envelope({ v: 1 })],
  ])("refuses %s", (label, value) => {
    const forRequest = label.startsWith("a drill envelope") ? request({ mode: "drill", objectiveId: "B2.3.1/tweak" }) : request();
    expect(parseEnvelope(line(value), forRequest).ok).toBe(false);
  });

  it("refuses text that is not one JSON line ending in a newline", () => {
    expect(parseEnvelope(JSON.stringify(envelope()), request()).ok).toBe(false);
    expect(parseEnvelope(`${line(envelope())}${line(envelope())}`, request()).ok).toBe(false);
    expect(parseEnvelope("{not json\n", request()).ok).toBe(false);
    expect(parseEnvelope("", request()).ok).toBe(false);
  });

  it("refuses an envelope over 2,000,000 bytes, counted in UTF-8 bytes", () => {
    const base = line(envelope({}, { stdout: "" }));
    const padding = MAX_ENVELOPE_BYTES - (utf8Length(base) - 1);
    const fits = line(envelope({}, { stdout: "a".repeat(padding) }));
    expect(utf8Length(fits) - 1).toBe(MAX_ENVELOPE_BYTES);
    expect(parseEnvelope(fits, request()).ok).toBe(true);
    const over = line(envelope({}, { stdout: `${"a".repeat(padding - 1)}é` }));
    expect(utf8Length(over) - 1).toBe(MAX_ENVELOPE_BYTES + 1);
    const parsed = parseEnvelope(over, request());
    expect(parsed.ok).toBe(false);
    expect(!parsed.ok && parsed.message).toMatch(/2,000,000|2000000/);
  });

  it("refuses more than 5,000 frames", () => {
    const frames = Array.from({ length: 5_000 }, (_, k) => ({ t: k, a: "scan", x: 0, y: 0, d: {}, w: {} }));
    frames.push({ t: 5_000, a: "end", x: 0, y: 0, d: {}, w: {}, shelf: null } as (typeof frames)[number]);
    const value = envelope({}, { frames, frameCount: 5_001, framesTruncated: false, ticks: 0 });
    expect(parseEnvelope(line(value), request()).ok).toBe(false);
  });
});

describe("engine exit", () => {
  const context = { request: request(), engineHash: HASH, elapsedMs: 900 };
  const exit = (overrides: Partial<EngineExit>): EngineExit => ({ code: 0, signal: null, stdout: line(envelope()), markerSeen: true, ...overrides });

  it("exit 0 with a valid envelope answers that envelope", () => {
    const response = interpretEngineExit(exit({}), context);
    expect(response.status).toBe("ok");
    expect(response.runId).toBe("run-1");
    expect(response.meta.engineHash).toBe(HASH);
  });

  it("exit 0 with a malformed or oversized envelope is infra_error, never the player's status", () => {
    for (const stdout of ["{\"v\":2}\n", "garbage", `${"x".repeat(MAX_ENVELOPE_BYTES + 1)}\n`]) {
      const response = interpretEngineExit(exit({ stdout }), context);
      expect(response).toMatchObject({ status: "infra_error", runId: null, objectiveId: null, run: null, verdict: null });
      expect(response.diagnostics).toHaveLength(1);
      expect(response.diagnostics[0]).toMatchObject({ code: "infra-runner", file: null, line: 0 });
      expect(response.diagnostics[0].message.length).toBeGreaterThan(10);
    }
  });

  it("exit 2 passes the engine's infra_error through; an exit code that disagrees with the envelope is infra_error", () => {
    const infra = envelope({
      runId: null,
      objectiveId: null,
      status: "infra_error",
      run: null,
      diagnostics: [{ code: "infra-engine", file: null, line: 0, col: 0, endLine: 0, endCol: 0, message: "the engine failed" }],
      meta: { engineHash: HASH, elapsedMs: 3, frameBytes: 0 },
    });
    expect(interpretEngineExit(exit({ code: 2, stdout: line(infra) }), context).diagnostics[0].code).toBe("infra-engine");
    expect(interpretEngineExit(exit({ code: 2 }), context).diagnostics[0].code).toBe("infra-runner");
    expect(interpretEngineExit(exit({ code: 0, stdout: line(infra) }), context).diagnostics[0].code).toBe("infra-runner");
  });

  it("exit 3 after the marker is memory_limit, echoing the ids, with no run; before it, compile_error", () => {
    const memory = interpretEngineExit(exit({ code: 3, stdout: "", markerSeen: true }), context);
    expect(memory).toMatchObject({ v: 2, runId: "run-1", objectiveId: "first-sprout", status: "memory_limit", run: null, verdict: null });
    expect(memory.diagnostics.map((d) => d.code)).toEqual(["memory-limit"]);
    const compile = interpretEngineExit(exit({ code: 3, stdout: "", markerSeen: false }), context);
    expect(compile).toMatchObject({ status: "compile_error", runId: "run-1", objectiveId: "first-sprout", run: null, verdict: null });
    expect(compile.diagnostics.map((d) => d.code)).toEqual(["compiler.crash"]);
  });

  it("a signal or any other exit code is infra_error that names it", () => {
    const killed = interpretEngineExit(exit({ code: null, signal: "SIGKILL", stdout: "" }), context);
    expect(killed.status).toBe("infra_error");
    expect(killed.diagnostics[0].message).toMatch(/SIGKILL/);
    const other = interpretEngineExit(exit({ code: 1, stdout: "" }), context);
    expect(other.diagnostics[0].message).toMatch(/1/);
  });

  it("reads no stderr text: whether the marker line came is the only stderr fact (bug C8)", () => {
    expect(PLAYER_CODE_MARKER).toBe("farmbots-marker: player code starts");
    // @ts-expect-error EngineExit has no stderr: a status never comes from stderr text.
    const withStderr: EngineExit = { code: 0, signal: null, stdout: line(envelope()), markerSeen: true, stderr: "Picked up JAVA_TOOL_OPTIONS: -Xss1m" };
    expect(interpretEngineExit(withStderr, context).status).toBe("ok");
  });
});

describe("pass rule", () => {
  const parsedResponse = (value: Record<string, unknown>, forRequest = request()): RunResponseV2 => {
    const parsed = parseEnvelope(line(value), forRequest);
    if (!parsed.ok) throw new Error(parsed.message);
    return parsed.value;
  };

  it("passes exactly when status is ok and the verdict passed", () => {
    expect(isPassingRunResponse(parsedResponse(envelope({ verdict: verdict(true) })))).toBe(true);
    expect(isPassingRunResponse(parsedResponse(envelope({ verdict: verdict(false) })))).toBe(false);
    expect(isPassingRunResponse(parsedResponse(envelope()))).toBe(false);
    const timedOut = envelope({ status: "time_limit", verdict: { ...verdict(true), cases: { passed: 20, total: 20 } } });
    expect(isPassingRunResponse(parsedResponse(timedOut))).toBe(false);
  });
});
