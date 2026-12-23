// @vitest-environment node
// content:lint and content:verify (M1 step 5a; AGENTS.md §5.3 R1-R5, §5.8; docs/content/STYLE.md): the Node half
// (scripts/content/lint.mjs, verify.mjs, tool.mjs) writes a plan from the loaded content and reads the JSON lines
// of the content tool (engine/tools, in a JVM). Node checks the STYLE counts itself: caseCount 20-40, exactly 3
// hints, 8-underscore hint blanks, and in the deep pass at least 2 fakes and a structure rule's required fakes.
// verify compares a second JVM's verdict bytes with the first's.
// Content passes (user ruling 2026-12-08, breadth-first): CONTENT_PASS is "first" now and "deep" later. The tests
// set the pass through a parameter or the plan, never by editing the constant.
// The JDK 17 tests run (and fail) when no JDK 17 is installed; ALLOW_NO_JDK=1 skips them instead.
import { spawnSync } from "node:child_process";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { CONTENT_PASS, CONTENT_PASSES, HINT_BLANK, REQUIRED_FAKES, loadContent } from "../../scripts/content/lib.mjs";
import { STYLE, hintBlankProblems, lint, styleProblems } from "../../scripts/content/lint.mjs";
import { buildPlan, objectivePlan, parseArgs, parseRecord, renderProblem, selectObjectives, stepPlan, toolFailure } from "../../scripts/content/tool.mjs";
import { DEFAULT_SEEDS, SECOND_JVM_ARGS, compareVerdicts, projectMillis, verify } from "../../scripts/content/verify.mjs";
import { resolveJava17 } from "../../scripts/java-env.mjs";

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..");
const LINT = join(REPO_ROOT, "scripts", "content", "lint.mjs");
const VERIFY = join(REPO_ROOT, "scripts", "content", "verify.mjs");
const content = loadContent(REPO_ROOT);
// The step 5a exemplars, which keep their deep-pass fakes (first-pass ports may have none).
const EXEMPLARS = ["first-sprout", "harvest-til-done", "sweep-the-field"];

function jdk17Available() {
  try {
    resolveJava17();
    return true;
  } catch {
    return false;
  }
}

const runJdkTests = jdk17Available() || process.env.ALLOW_NO_JDK !== "1";

function objective(id) {
  return content.objectives.find((item) => item.id === id);
}

describe("the plan the content tool reads", () => {
  it("lists each objective's solution, starter, variants and fakes with what each must do", () => {
    const plan = objectivePlan(objective("sweep-the-field"));
    expect(plan.id).toBe("sweep-the-field");
    expect(plan.wrapper).toBe("strategy-body");
    expect(plan.programs.map((program) => [program.name, program.role, program.expect])).toEqual([
      ["solution", "solution", "pass"],
      ["starter", "starter", "gate:requires-nested-loop"],
      ["variants/fencepost", "variant", "pass"],
      ["variants/row-zero-apart", "variant", "pass"],
      ["variants/size-first", "variant", "pass"],
      ["variants/snake", "variant", "pass"],
      ["fakes/empty-inner-loop", "fake", "nested-loops-used"],
      ["fakes/dead-branch", "fake", "nested-loops-used"],
      ["fakes/single-loop", "fake", "gate:requires-nested-loop"],
      ["fakes/first-row-only", "fake", "every-tile-planted"],
      ["fakes/watch-count", "fake", "every-tile-planted"],
      ["fakes/nested-first-rows", "fake", "nested-loops-used"],
    ]);
    expect(plan.programs[0].files).toEqual([{ name: "Strategy.java", content: objective("sweep-the-field").solution[0].content }]);
    const seeds = { seeds: 50, otherSeeds: 10, jvmSeeds: 3 };
    expect(buildPlan(content.objectives, seeds, "first")).toMatchObject({ pass: "first", seeds: 50, otherSeeds: 10, jvmSeeds: 3 });
    expect(buildPlan(content.objectives, seeds, "deep").pass).toBe("deep");
    expect(() => buildPlan(content.objectives, seeds)).toThrow("unknown content pass undefined; the passes are first and deep");
  });

  it("selects every objective by default, or those named by --objective or on an --island; an unknown name throws", () => {
    expect(selectObjectives(content).map((item) => item.id)).toEqual(content.objectives.map((item) => item.id));
    expect(selectObjectives(content, { objectives: ["harvest-til-done"] }).map((item) => item.id)).toEqual(["harvest-til-done"]);
    const homeFarm = content.islands.find((island) => island.id === "home-farm").data.objectives;
    expect(homeFarm.slice(0, 2)).toEqual(["first-sprout", "store-the-reading"]);
    expect(selectObjectives(content, { islands: ["home-farm"] }).map((item) => item.id)).toEqual(homeFarm);
    expect(() => selectObjectives(content, { objectives: ["no-such"], islands: ["nowhere"] })).toThrow("no objective no-such; no island nowhere");
  });

  it("reads the options: repeatable --objective and --island, whole numbers for the numeric ones; anything else throws", () => {
    expect(parseArgs(["--objective", "a", "--island", "b", "--objective", "c", "--seeds", "7"], { seeds: 50 })).toEqual({
      objectives: ["a", "c"],
      islands: ["b"],
      seeds: 7,
    });
    expect(parseArgs(["--other-seeds", "4"], { otherSeeds: 10 })).toMatchObject({ otherSeeds: 4 });
    expect(() => parseArgs(["--seeds", "many"], { seeds: 50 })).toThrow("--seeds");
    expect(() => parseArgs(["--fast"])).toThrow("--fast");
    expect(() => parseArgs(["--objective"])).toThrow("--objective");
  });
});

describe("the content tool's output", () => {
  it("is one JSON record per line, each with a kind; problems print as objective, program and message", () => {
    const record = parseRecord('{"kind":"problem","objective":"first-sprout","program":"fakes/two-tiles","message":"should fail"}');
    expect(renderProblem(record)).toBe("first-sprout fakes/two-tiles: should fail");
    expect(renderProblem({ ...record, program: null })).toBe("first-sprout: should fail");
    expect(() => parseRecord("Exception in thread main")).toThrow("not a JSON line");
    expect(() => parseRecord('{"objective":"x"}')).toThrow("without a kind");
  });

  it("counts a run as finished only with exit 0 and a done record", () => {
    const done = { kind: "done" };
    expect(toolFailure({ code: 0, signal: null, records: [done], stderr: "" })).toBeNull();
    expect(toolFailure({ code: 2, signal: null, records: [], stderr: "content tool: cannot read the plan\n" })).toBe(
      "the content tool ended early (exit 2): content tool: cannot read the plan",
    );
    expect(toolFailure({ code: 0, signal: null, records: [], stderr: "" })).toBe("the content tool ended early (exit 0)");
    expect(toolFailure({ code: null, signal: "SIGKILL", records: [done], stderr: "" })).toBe("the content tool ended early (killed by SIGKILL)");
  });
});

describe("content passes", () => {
  it("runs the first pass now (user ruling 2026-12-08: breadth-first), and knows the deep pass that comes later", () => {
    expect(CONTENT_PASS).toBe("first");
    expect(CONTENT_PASSES).toEqual(["first", "deep"]);
    expect(() => styleProblems(objective("first-sprout"), "second")).toThrow("unknown content pass second; the passes are first and deep");
  });
});

describe("content:lint's STYLE counts", () => {
  it("wants 20 to 40 cases and exactly 3 hints in both passes, and at least 2 fakes only in the deep pass", () => {
    expect(STYLE).toEqual({ minCases: 20, maxCases: 40, hints: 3, minFakes: { first: 0, deep: 2 } });
    const sprout = objective("first-sprout");
    for (const pass of CONTENT_PASSES) expect(styleProblems(sprout, pass), pass).toEqual([]);
    const thin = { ...sprout, spec: { ...sprout.spec, caseCount: 19, hints: sprout.spec.hints.slice(0, 2), fakes: sprout.spec.fakes.slice(0, 1) } };
    expect(styleProblems(thin, "deep")).toEqual([
      "caseCount is 19; STYLE wants 20 to 40 hidden cases",
      "has 2 hints; STYLE wants exactly 3 (look at, approach, skeleton)",
      "has 1 fake; STYLE wants at least 2 in the deep pass",
    ]);
    expect(styleProblems(thin, "first")).toEqual([
      "caseCount is 19; STYLE wants 20 to 40 hidden cases",
      "has 2 hints; STYLE wants exactly 3 (look at, approach, skeleton)",
    ]);
    const noFakes = { ...sprout, spec: { ...sprout.spec, fakes: [] } };
    expect(styleProblems(noFakes, "first")).toEqual([]);
    expect(styleProblems(noFakes, "deep")).toEqual(["has 0 fakes; STYLE wants at least 2 in the deep pass"]);
    expect(styleProblems({ ...sprout, spec: { ...sprout.spec, caseCount: 40, hints: [...sprout.spec.hints, "four"] } }, "first")).toEqual([
      "has 4 hints; STYLE wants exactly 3 (look at, approach, skeleton)",
    ]);
  });
});

describe("content:lint's fake rules (deep pass) and hint rules (both passes)", () => {
  it("in the deep pass wants the fakes a requiresNestedLoop or requiresRecursion rule needs, each failing a check; the first pass wants none", () => {
    expect(REQUIRED_FAKES).toEqual({ requiresNestedLoop: ["dead-branch", "empty-inner-loop"], requiresRecursion: ["dead-branch", "never-recurses"] });
    const sweep = objective("sweep-the-field");
    for (const pass of CONTENT_PASSES) expect(styleProblems(sweep, pass), pass).toEqual([]);
    const thin = { ...sweep, spec: { ...sweep.spec, fakes: sweep.spec.fakes.filter((fake) => fake.name !== "empty-inner-loop") } };
    expect(styleProblems(thin, "deep")).toEqual(["has a requiresNestedLoop rule, so it needs the fakes dead-branch and empty-inner-loop; it lacks empty-inner-loop"]);
    expect(styleProblems(thin, "first")).toEqual([]);
    const recursive = { ...sweep, spec: { ...sweep.spec, structureRules: [{ kind: "requiresRecursion", method: "search" }] } };
    expect(styleProblems(recursive, "deep")).toEqual([
      "has a requiresRecursion rule, so it needs the fakes dead-branch and never-recurses; it lacks never-recurses",
    ]);
    expect(styleProblems(recursive, "first")).toEqual([]);
    const gated = sweep.spec.fakes.map((fake) => (fake.name === "dead-branch" ? { ...fake, fails: "gate:requires-nested-loop" } : fake));
    expect(styleProblems({ ...sweep, spec: { ...sweep.spec, fakes: gated } }, "deep")).toEqual([
      "fake dead-branch expects gate:requires-nested-loop, but it must fail a check on the hidden cases: the Gate cannot see code that never runs",
    ]);
    expect(styleProblems({ ...sweep, spec: { ...sweep.spec, fakes: gated } }, "first")).toEqual([]);
    // Without either rule the names are free: a fake called dead-branch may then expect the Gate to refuse it.
    expect(styleProblems({ ...sweep, spec: { ...sweep.spec, structureRules: [], fakes: gated } }, "deep")).toEqual([]);
    // The first pass: a nested-loop objective with a lesson, a starter and a reference, and no fake at all.
    expect(styleProblems({ ...sweep, spec: { ...sweep.spec, fakes: [] } }, "first")).toEqual([]);
  });

  it("wants every hint blank to be exactly 8 underscores in both passes", () => {
    const sprout = objective("first-sprout");
    const fiveUnderscores = { ...sprout, spec: { ...sprout.spec, hints: [...sprout.spec.hints.slice(0, 2), "drone.plant(Crop._____);"] } };
    for (const pass of CONTENT_PASSES) {
      expect(styleProblems(fiveUnderscores, pass), pass).toEqual([
        "hint 3 has a blank of 5 underscores; every blank is exactly 8 (________), so its length gives nothing away",
      ]);
    }
  });

  it("wants every blank in a hint to be exactly 8 underscores, so its length never hints at the answer", () => {
    expect(HINT_BLANK).toBe("________");
    expect(hintBlankProblems(["Look at Integer.MAX_VALUE.", "drone.________();", "drone.plant(Crop.________);"])).toEqual([]);
    expect(hintBlankProblems(["a _ b", "drone.____();\nx__y", `${HINT_BLANK}_`])).toEqual([
      "hint 1 has a blank of 1 underscore; every blank is exactly 8 (________), so its length gives nothing away",
      "hint 2 has a blank of 4 underscores; every blank is exactly 8 (________), so its length gives nothing away",
      "hint 2 has a blank of 2 underscores; every blank is exactly 8 (________), so its length gives nothing away",
      "hint 3 has a blank of 9 underscores; every blank is exactly 8 (________), so its length gives nothing away",
    ]);
    for (const id of ["first-sprout", "harvest-til-done", "sweep-the-field"]) expect(hintBlankProblems(objective(id).spec.hints), id).toEqual([]);
  });
});

describe("content:verify's checks between JVMs and its time budget", () => {
  const line = (program, seed, verdict) => ({ kind: "verdict", objective: "first-sprout", program, seed, status: "ok", verdict });

  it("runs 50 seeds for every program and 3 of them in a second JVM with another locale and zone", () => {
    expect(DEFAULT_SEEDS).toEqual({ seeds: 50, otherSeeds: 50, jvmSeeds: 3 });
    expect(SECOND_JVM_ARGS).toEqual(["-Duser.language=tr", "-Duser.country=TR", "-Duser.timezone=Asia/Kathmandu"]);
  });

  it("names every verdict that differs between the JVMs or that one JVM lacks", () => {
    const first = [line("solution", 1, '{"passed":true}'), line("fakes/a", 1, '{"passed":false}'), line("fakes/b", 1, "{}")];
    expect(compareVerdicts(first, [...first].reverse())).toEqual([]);
    expect(compareVerdicts(first, [line("solution", 1, '{"passed":true}'), line("fakes/a", 1, '{"passed":true}')])).toEqual([
      'first-sprout fakes/a: seed 1 gives different verdict bytes in a second JVM: ok {"passed":false} then ok {"passed":true}',
      "first-sprout fakes/b: seed 1 has a verdict in the first JVM only",
    ]);
    expect(compareVerdicts([], [line("solution", 2, "{}")])).toEqual(["first-sprout solution: seed 2 has a verdict in the second JVM only"]);
  });

  it("refuses seed counts the plan cannot hold before it builds anything, --jvm-seeds 0 among them", async () => {
    await expect(verify({ seeds: 3, log: () => {} })).rejects.toThrow("the seed counts need 1 <= --other-seeds <= --seeds");
    await expect(verify({ seeds: 5, otherSeeds: 5, jvmSeeds: 6, log: () => {} })).rejects.toThrow("1 <= --jvm-seeds <= --other-seeds");
    // Fix round 1 item 3: 0 would skip the second-JVM check silently. The root holds no content: the counts are
    // checked before anything is read, so the refusal never depends on the content or the JDK.
    const nowhere = join(REPO_ROOT, "build", "no-such-root");
    await expect(verify({ root: nowhere, jvmSeeds: 0, log: () => {} })).rejects.toThrow("1 <= --jvm-seeds <= --other-seeds");
  });

  it("projects a run of 3 objectives to the step's 33", () => {
    expect(projectMillis({ fixedMillis: 10_000, objectiveMillis: 30_000, objectives: 3 })).toBe(10_000 + 30_000 * 11);
    expect(projectMillis({ fixedMillis: 5_000, objectiveMillis: 0, objectives: 0 })).toBe(5_000);
  });
});

describe.runIf(runJdkTests)("content:lint and content:verify on the real content with the pinned JDK 17", () => {
  const node = (script, args) => spawnSync(process.execPath, [script, ...args], { cwd: REPO_ROOT, encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });

  it("lint finds no problem in the real content in the CLI's pass (CONTENT_PASS), nor in the 3 exemplars in the deep pass", async () => {
    const run = node(LINT, []);
    expect(run.stderr).toBe("");
    expect(run.status).toBe(0);
    expect(run.stdout).toMatch(new RegExp(`content:lint: ${content.objectives.length} objectives, 0 problems\\n$`));
    // The exemplars keep their fakes and structure rules, so they meet the deep pass's rules too. First-pass ports
    // may have no fakes (user ruling 2026-12-08), so the deep pass is checked on the exemplars only.
    const lines = [];
    const deep = await lint({ objectives: EXEMPLARS, pass: "deep", log: (line) => lines.push(line) });
    expect(deep).toEqual({ exitCode: 0, problems: [] });
    // The lesson steps whose gate challenge is an exemplar are linted with it (the pilot's B2.3.x steps since 2026-12-13).
    expect(lines.at(-1)).toBe("content:lint: 3 objectives, 0 problems");
    expect(lines.filter((line) => !line.endsWith(" 0 problems"))).toEqual([]);
  }, 300_000);

  it("verify passes one objective on a few seeds, reports its timing and compares 2 JVMs", () => {
    const run = node(VERIFY, ["--objective", "harvest-til-done", "--seeds", "3", "--other-seeds", "2", "--jvm-seeds", "1"]);
    expect(run.stderr).toBe("");
    expect(run.status).toBe(0);
    expect(run.stdout).toMatch(/content:verify: harvest-til-done: reference median \d+ ms per seed \(slowest \d+ ms\) over 3 seeds/);
    // 9 programs (solution, starter, 2 variants, 5 fakes), each on the first seed.
    expect(run.stdout).toMatch(/content:verify: 10 verdicts match between 2 JVMs/);
    expect(run.stdout).toMatch(/content:verify: 1 objective, 0 problems\n$/);
  }, 300_000);

  it("refuses an unknown objective with exit 2 and one stderr line", () => {
    const run = node(VERIFY, ["--objective", "no-such-objective"]);
    expect(run.status).toBe(2);
    expect(run.stderr).toBe("content:verify: no objective no-such-objective\n");
  }, 60_000);
});

describe.skipIf(runJdkTests)("content:lint and content:verify with the pinned JDK 17", () => {
  it("SKIPPED: no JDK 17 on this machine and ALLOW_NO_JDK=1", () => {});
});

describe("stepPlan (lesson steps in the content tool's plan)", () => {
  const text = (name, body) => ({ name, text: body });
  const step = {
    id: "B2.3.1/tweak",
    scaffold: { files: [text("Strategy.java", "given")] },
    variants: [{ name: "spaced", files: [text("Strategy.java", "variant")] }],
    fakes: [{ name: "wrong-crop", fails: "matches-goal", files: [text("Strategy.java", "fake")] }, { name: "free", files: [text("Strategy.java", "fake2")] }],
  };

  it("lists the given program, the variants and the fakes with how each fake must fail, and no reference", () => {
    expect(stepPlan(step)).toEqual({
      id: "B2.3.1/tweak",
      programs: [
        { name: "given", role: "given", files: [{ name: "Strategy.java", content: "given" }] },
        { name: "variants/spaced", role: "variant", files: [{ name: "Strategy.java", content: "variant" }] },
        { name: "fakes/wrong-crop", role: "fake", files: [{ name: "Strategy.java", content: "fake" }], fails: "matches-goal" },
        { name: "fakes/free", role: "fake", files: [{ name: "Strategy.java", content: "fake2" }], fails: null },
      ],
    });
  });

  it("buildPlan carries the steps, and none by default", () => {
    const seeds = { seeds: 5, otherSeeds: 5, jvmSeeds: 1 };
    expect(buildPlan([], seeds, "first").steps).toEqual([]);
    expect(buildPlan([], seeds, "first", [step]).steps.map((entry) => entry.id)).toEqual(["B2.3.1/tweak"]);
  });
});
