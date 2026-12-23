package farmbots.test;

import static farmbots.test.TestKit.check;
import static farmbots.test.TestKit.equal;
import static farmbots.test.TestKit.thrown;

import farmbots.content.Content;
import farmbots.content.ContentObjective;
import farmbots.core.JsonOut;
import farmbots.harness.Check;
import farmbots.harness.ObjectiveSpec;
import farmbots.islands.homefarm.FirstSproutChecks;
import farmbots.tools.ContentTool;
import farmbots.tools.Plan;
import farmbots.tools.ToolReport;
import farmbots.verify.AllowList;
import farmbots.verify.FeatureSet;
import farmbots.verify.StructureRules;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.PrintStream;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.Stream;

/**
 * The content tool behind content:lint and content:verify (M1 step 5a; engine/tools/farmbots/tools): the plan
 * it reads, the problems lint finds without running anything (check ids, the Gate, deferred items (a) and (b)),
 * and what verify finds by running the hidden cases (R1, R4, determinism, timing). The real content's plan is
 * the one scripts/content/tool.mjs writes; scripts/engine-test.mjs passes its path as farmbots.content.plan.
 */
final class ContentToolTests {
    private static final String SPROUT = "first-sprout";
    /** The step 5a exemplars: they keep their deep-pass fakes, while first-pass ports may have none (user ruling 2026-12-08). */
    private static final List<String> EXEMPLARS = List.of(SPROUT, "harvest-til-done", "sweep-the-field");
    private static final Check ALWAYS = new Check("always", "Always", (state, result) -> result.pass());
    private static final String MOVE_AND_PLANT_TWICE = "drone.moveEast();\ndrone.plant(Crop.WHEAT);\ndrone.moveEast();\ndrone.plant(Crop.WHEAT);\n";

    private ContentToolTests() {
    }

    static String program(String name, String role, String expect, String content) {
        return "{\"name\":" + JsonOut.quote(name) + ",\"role\":" + JsonOut.quote(role) + ",\"expect\":" + JsonOut.quote(expect)
                + ",\"files\":[{\"name\":\"Strategy.java\",\"content\":" + JsonOut.quote(content) + "}]}";
    }

    static String objective(String id, String... programs) {
        return "{\"id\":" + JsonOut.quote(id) + ",\"wrapper\":\"strategy-body\",\"programs\":[" + String.join(",", programs) + "]}";
    }

    /** A plan in the deep pass, where every rule of today applies (the coverage rule among them). */
    static String plan(int seeds, int otherSeeds, int jvmSeeds, String... objectives) {
        return plan("deep", seeds, otherSeeds, jvmSeeds, objectives);
    }

    /** A plan in the named content pass ("first" or "deep"; the tool refuses anything else). */
    static String plan(String pass, int seeds, int otherSeeds, int jvmSeeds, String... objectives) {
        return "{\"pass\":" + JsonOut.quote(pass) + ",\"seeds\":" + seeds + ",\"otherSeeds\":" + otherSeeds + ",\"jvmSeeds\":" + jvmSeeds
                + ",\"objectives\":[" + String.join(",", objectives) + "]}";
    }

    /** The same plan in another content pass. */
    static Plan inPass(Plan.Pass pass, Plan plan) {
        return new Plan(pass, plan.seeds(), plan.otherSeeds(), plan.jvmSeeds(), plan.objectives());
    }

    /** The same plan with only the named objectives, in the plan's order. */
    static Plan only(Plan plan, List<String> ids) {
        List<Plan.Objective> kept = new ArrayList<>();
        for (Plan.Objective objective : plan.objectives()) {
            if (ids.contains(objective.id())) {
                kept.add(objective);
            }
        }
        return new Plan(plan.pass(), plan.seeds(), plan.otherSeeds(), plan.jvmSeeds(), kept);
    }

    static String sproutSolution() {
        return ContentTests.single(ContentTests.program(ContentTests.objective(SPROUT), "solution"));
    }

    /** The plan of the real content (every exemplar's programs), as content:verify writes it with 2 seeds. */
    static Plan contentPlan() throws Exception {
        String path = System.getProperty("farmbots.content.plan");
        if (path == null) {
            throw new IllegalStateException("farmbots.content.plan is not set; scripts/engine-test.mjs sets it");
        }
        return Plan.parse(Files.readString(Path.of(path), StandardCharsets.UTF_8));
    }

    static ToolReport report(String mode, Plan plan) {
        return ContentTool.check(mode, plan, Content.registry(), Content.features());
    }

    /** Lint's problem for a check that no starter or fake is expected to fail (fix round 1 item 2). */
    static String uncovered(String objective, String check) {
        return objective + ": no starter or fake is expected to fail the check " + check + ", so nothing shows that it catches a wrong program; "
                + "add a fake that fails it";
    }

    static List<String> problems(ToolReport report) {
        List<String> lines = new ArrayList<>();
        for (ToolReport.Problem problem : report.problems()) {
            lines.add(problem.render());
        }
        return lines;
    }

    static void register(TestKit kit) {
        kit.test("content tool: a plan holds its seed counts and each objective's programs; a bad plan names its problem", () -> {
            Plan plan = Plan.parse(plan(5, 2, 1, objective(SPROUT, program("solution", "solution", "pass", "drone.moveEast();\n"),
                    program("fakes/gated", "fake", "gate:requires-nested-loop", "drone.moveEast();\n"))));
            equal(Plan.Pass.DEEP, plan.pass(), "pass");
            equal(Plan.Pass.FIRST, Plan.parse(plan("first", 5, 2, 1, objective(SPROUT, program("solution", "solution", "pass", "x();\n")))).pass(),
                    "the first pass");
            String second = plan("second", 5, 2, 1, objective(SPROUT, program("solution", "solution", "pass", "x();\n")));
            equal("pass must be first or deep, not second", thrown(IllegalArgumentException.class, () -> Plan.parse(second)).getMessage(), "an unknown pass");
            String passless = "{\"seeds\":5,\"otherSeeds\":2,\"jvmSeeds\":1,\"objectives\":[]}";
            equal("pass must be a string", thrown(IllegalArgumentException.class, () -> Plan.parse(passless)).getMessage(), "no pass: no silent default");
            equal(5, plan.seeds(), "seeds");
            equal(2, plan.otherSeeds(), "otherSeeds");
            equal(1, plan.jvmSeeds(), "jvmSeeds");
            Plan.Objective sprout = plan.objectives().get(0);
            equal("solution", sprout.solution().name(), "the solution");
            Plan.Expect gated = sprout.programs().get(1).expect();
            equal("requires-nested-loop", gated.gateCode(), "a gate expectation");
            equal("gate:requires-nested-loop", gated.toString(), "printed as written");
            check(Plan.Expect.parse("pass").passes(), "pass passes");
            equal("targets-planted", Plan.Expect.parse("targets-planted").check(), "a check expectation");
            String noSolution = plan(5, 2, 1, objective(SPROUT, program("fakes/a", "fake", "targets-planted", "x();\n")));
            equal("first-sprout needs exactly one solution, not 0", thrown(IllegalArgumentException.class, () -> Plan.parse(noSolution)).getMessage(),
                    "no solution");
            String failingSolution = plan(5, 2, 1, objective(SPROUT, program("solution", "solution", "targets-planted", "x();\n")));
            check(thrown(IllegalArgumentException.class, () -> Plan.parse(failingSolution)).getMessage().contains("a solution or variant must pass"),
                    "a solution must pass");
            String moreJvmSeeds = plan(5, 2, 3, objective(SPROUT, program("solution", "solution", "pass", "x();\n")));
            check(thrown(IllegalArgumentException.class, () -> Plan.parse(moreJvmSeeds)).getMessage().contains("jvmSeeds <= otherSeeds"),
                    "jvmSeeds within otherSeeds");
            thrown(IllegalArgumentException.class, () -> Plan.parse(plan(0, 0, 0)));
            thrown(IllegalArgumentException.class, () -> Plan.Expect.parse("gate:"));
            thrown(IllegalArgumentException.class, () -> Plan.Role.parse("reference"));
        });

        kit.test("content tool: lint and verify find no problem in the real content; verify times each reference and prints jvmSeeds verdicts", () -> {
            Plan plan = contentPlan();
            equal(List.of(), problems(report(ContentTool.LINT, inPass(Plan.Pass.FIRST, plan))), "lint in the first pass");
            // First-pass ports may have no fakes (user ruling 2026-12-08), so the deep pass is checked on the exemplars only.
            Plan exemplars = only(plan, EXEMPLARS);
            equal(EXEMPLARS.size(), exemplars.objectives().size(), "the real content holds the 3 exemplars");
            equal(List.of(), problems(report(ContentTool.LINT, inPass(Plan.Pass.DEEP, exemplars))), "lint in the deep pass: the exemplars keep their fakes");
            ToolReport verify = report(ContentTool.VERIFY, plan);
            equal(List.of(), problems(verify), "verify");
            equal(plan.objectives().size(), verify.timings().size(), "one timing per objective");
            for (ToolReport.Timing timing : verify.timings()) {
                equal(plan.seeds(), timing.seeds(), timing.objective() + ": the reference runs every seed");
            }
            int compiled = 0;
            for (Plan.Objective objective : plan.objectives()) {
                for (Plan.Program program : objective.programs()) {
                    compiled += program.expect().gateCode() == null ? 1 : 0;
                }
            }
            equal(compiled * plan.jvmSeeds(), verify.verdicts().size(), "one verdict line per compiled program and JVM seed");
            equal(verify.verdicts(), report(ContentTool.VERDICTS, plan).verdicts(), "the verdicts mode prints the same verdict lines");
        });

        kit.test("content tool: lint names an unknown objective, a check the objective lacks, a wrong Gate expectation and code the Gate refuses", () -> {
            Plan plan = Plan.parse(plan(2, 1, 1, objective("no-such-objective", program("solution", "solution", "pass", sproutSolution())),
                    objective(SPROUT, program("solution", "solution", "pass", sproutSolution()),
                            program("fakes/ghost-check", "fake", "no-such-check", MOVE_AND_PLANT_TWICE),
                            program("fakes/gate-expected", "fake", "gate:requires-nested-loop", sproutSolution()),
                            program("fakes/broken", "fake", "targets-planted", "int x = ;\n"),
                            program("variants/uses-a-list", "variant", "pass", "ArrayList<Integer> seen = new ArrayList<Integer>();\n"
                                    + sproutSolution()))));
            List<String> problems = problems(report(ContentTool.LINT, plan));
            equal(6, problems.size(), "six problems: " + problems);
            equal("no-such-objective: is not in the engine's content registry (ContentIndex); run npm run engine:build", problems.get(0), "unknown");
            equal("first-sprout fakes/ghost-check: expects the check no-such-check, which first-sprout does not have; its checks are completes, "
                    + "targets-planted, nothing-else-planted", problems.get(1), "unknown check");
            equal("first-sprout fakes/gate-expected: should be refused by the Gate with requires-nested-loop, but the Gate lets it through",
                    problems.get(2), "gate expectation");
            check(problems.get(3).startsWith("first-sprout fakes/broken: does not compile: Strategy.java:1: "), "javac: " + problems.get(3));
            check(problems.get(4).startsWith("first-sprout variants/uses-a-list: the Gate refuses it: feature-locked at Strategy.java:1: "),
                    "the Gate: " + problems.get(4));
            equal(uncovered(SPROUT, "nothing-else-planted"), problems.get(5), "no fake left for nothing-else-planted");
        });

        kit.test("content tool: lint in the deep pass wants every check (but completes) to be the expected failure of the starter or a fake", () -> {
            // Fix round 1 item 2: a check no program is expected to fail is never shown to catch anything. A gate:<code>
            // expectation covers no check, and completes is the harness's own check (HarnessTests prove it). The first
            // pass (user ruling 2026-12-08) ships no fakes, so the rule waits for the deep pass.
            Check planted = new Check("planted", "Planted", (state, result) -> result.pass());
            String nested = "for (int y = 0; y < 2; y++) {\n    for (int x = 0; x < 2; x++) {\n        drone.moveEast();\n    }\n}\n";
            Map<String, ObjectiveSpec> registry = Map.of("two-checks", AdHocSpec.of(ALWAYS, planted),
                    "gated-only", AdHocSpec.of(ALWAYS).withRules(StructureRules.requiresNestedLoop()),
                    "covered", AdHocSpec.of(ALWAYS, planted));
            Plan plan = Plan.parse(plan(2, 1, 1, objective("two-checks", program("solution", "solution", "pass", "drone.moveEast();\n"),
                    program("starter", "starter", "always", "drone.moveEast();\n"), program("variants/other", "variant", "pass", "drone.moveWest();\n")),
                    objective("gated-only", program("solution", "solution", "pass", nested),
                            program("fakes/flat", "fake", "gate:requires-nested-loop", "drone.moveEast();\n")),
                    objective("covered", program("solution", "solution", "pass", "drone.moveEast();\n"),
                            program("starter", "starter", "planted", "drone.moveEast();\n"), program("fakes/a", "fake", "always", "drone.moveWest();\n"))));
            equal(List.of(uncovered("two-checks", "planted"), uncovered("gated-only", "always")),
                    problems(ContentTool.check(ContentTool.LINT, plan, registry, Map.of())), "one problem per uncovered check");
            equal(List.of(), problems(ContentTool.check(ContentTool.LINT, inPass(Plan.Pass.FIRST, plan), registry, Map.of())),
                    "the first pass: no coverage rule");
            equal(List.of(), problems(ContentTool.check(ContentTool.VERIFY, Plan.parse(plan(1, 1, 1, objective("two-checks",
                    program("solution", "solution", "pass", "drone.moveEast();\n")))), registry, Map.of())), "a lint rule: verify runs the cases");
        });

        kit.test("content tool: an unlocks id the AllowList does not know is one problem for the objective that unlocks it, and nothing runs", () -> {
            // Fix round 1 item 1: featuresUnlocked is derived from the unlocks before each objective, so a misspelt id would
            // lock or unlock nothing; every Gate would refuse the registry, so the tool reports the id and stops.
            Map<String, FeatureSet.Unlock> features = Map.of("java.treemap", new FeatureSet.Unlock(SPROUT, "First Sprout", "Home Farm"));
            Plan plan = Plan.parse(plan(2, 1, 1, objective(SPROUT, program("solution", "solution", "pass", sproutSolution()))));
            for (String mode : List.of(ContentTool.LINT, ContentTool.VERIFY)) {
                ToolReport report = ContentTool.check(mode, plan, Content.registry(), features);
                equal(List.of("first-sprout: unlocks java.treemap, which the AllowList does not know (it knows java.arraylist, java.files, java.hashmap, "
                        + "java.hashset); fix the id in spec.json's unlocks"), problems(report), mode);
                equal(List.of(), report.verdicts(), mode + ": nothing runs");
            }
        });

        kit.test("content tool: lint deferred (a): a forbidsSymbol naming a type or member JDK 17 lacks is a problem, not a silent pass", () -> {
            Map<String, ObjectiveSpec> registry = Map.of("ad-hoc", AdHocSpec.of(ALWAYS).withRules(StructureRules.forbidsSymbol("java.util.NoSuchType")),
                    "missing-member", AdHocSpec.of(ALWAYS).withRules(StructureRules.forbidsSymbol("java.util.ArrayList#noSuchMember")));
            Plan plan = Plan.parse(plan(2, 1, 1, objective("ad-hoc", program("solution", "solution", "pass", "drone.moveEast();\n")),
                    objective("missing-member", program("solution", "solution", "pass", "drone.moveEast();\n"))));
            List<String> problems = problems(ContentTool.check(ContentTool.LINT, plan, registry, Map.of()));
            equal(List.of("ad-hoc solution: the Gate threw java.lang.IllegalArgumentException: forbidsSymbol names a type JDK 17 does not have: "
                    + "java.util.NoSuchType; fix the objective's structure rules", uncovered("ad-hoc", "always"), "missing-member solution: the Gate threw "
                            + "java.lang.IllegalArgumentException: forbidsSymbol names a member java.util.ArrayList does not have: "
                            + "java.util.ArrayList#noSuchMember; fix the objective's structure rules", uncovered("missing-member", "always")), problems,
                    "both rules fail lint (and neither plan has a fake for always)");
        });

        kit.test("content tool: lint deferred (b): an allowlisted member open under the unlocked features must not return a type locked there", () -> {
            Map<String, FeatureSet.Unlock> unlocks = Map.of("java.hashset", new FeatureSet.Unlock("count-the-kinds", "Count the Kinds", "Market Town"));
            String needsSet = " returns java.util.Set, which needs java.hashset (unlocked by count-the-kinds on Market Town)";
            equal(List.of("java.util.AbstractMap.entrySet()" + needsSet, "java.util.AbstractMap.keySet()" + needsSet, "java.util.HashMap.entrySet()"
                    + needsSet, "java.util.HashMap.keySet()" + needsSet, "java.util.Map.entrySet()" + needsSet, "java.util.Map.keySet()" + needsSet),
                    ContentTool.lateReturnTypes(AllowList.STANDARD, Set.of("java.hashmap"), unlocks), "HashMap before HashSet");
            check(ContentTool.lateReturnTypes(AllowList.STANDARD, Set.of("java.hashmap"), Map.of())
                    .contains("java.util.Map.keySet() returns java.util.Set, which needs java.hashset, which no objective unlocks"), "never unlocked");
            equal(List.of(), ContentTool.lateReturnTypes(AllowList.STANDARD, Set.of(), unlocks), "with nothing unlocked, nothing gated is reachable");
            equal(List.of(), ContentTool.lateReturnTypes(AllowList.STANDARD, Set.of("java.arraylist", "java.hashmap", "java.hashset"), unlocks),
                    "with every feature unlocked");
            equal(List.of("java.lang.System.out returns java.io.PrintStream, which needs java.printing, which no objective unlocks"),
                    ContentTool.lateReturnTypes(AllowList.of(List.of(AllowList.TypeRule.only("java.lang.System", "out"),
                            AllowList.TypeRule.only("java.io.PrintStream", "println").withFeature("java.printing"))), Set.of(), Map.of()),
                    "fields count too");
            ContentObjective early = new ContentObjective("map-early", "home-farm", 20, Set.of("java.hashmap"), List.of(), List.of(), false,
                    new FirstSproutChecks());
            Plan plan = Plan.parse(plan(2, 1, 1, objective("map-early", program("solution", "solution", "pass", sproutSolution()))));
            List<String> problems = problems(ContentTool.check(ContentTool.LINT, plan, Map.of("map-early", early), unlocks));
            check(problems.contains("map-early: java.util.Map.keySet()" + needsSet), "lint runs it for each objective: " + problems);
        });

        kit.test("content tool: verify names a failing variant, a passing fake, a fake failing another check and a starter the Gate lets through", () -> {
            Plan plan = Plan.parse(plan(3, 2, 1, objective(SPROUT, program("solution", "solution", "pass", sproutSolution()),
                    program("variants/short", "variant", "pass", MOVE_AND_PLANT_TWICE),
                    program("fakes/passes", "fake", "targets-planted", sproutSolution()),
                    program("fakes/other-check", "fake", "nothing-else-planted", MOVE_AND_PLANT_TWICE),
                    program("starter", "starter", "gate:requires-nested-loop", "drone.moveEast();\n"))));
            ToolReport report = report(ContentTool.VERIFY, plan);
            List<String> problems = problems(report);
            equal(4, problems.size(), "four problems: " + problems);
            check(problems.get(0).matches("first-sprout variants/short: should pass, but on seed \\d+ it fails targets-planted: Missing wheat\\. .*"),
                    "variant: " + problems.get(0));
            check(problems.get(1).matches("first-sprout fakes/passes: should fail targets-planted, but on seed \\d+ it passes every check"),
                    "fake that passes: " + problems.get(1));
            check(problems.get(2).matches("first-sprout fakes/other-check: should fail nothing-else-planted, but on seed \\d+ it fails only "
                    + "targets-planted"), "fake failing another check: " + problems.get(2));
            equal("first-sprout starter: should be refused by the Gate with requires-nested-loop, but the Gate lets it through", problems.get(3),
                    "starter");
            equal(1, report.timings().size(), "the reference is timed");
            check(report.timings().get(0).medianMillis() <= report.timings().get(0).maxMillis(), "median <= max");
            equal(4, report.verdicts().size(), "verdict lines for the 4 compiled programs on the first seed");
            equal(problems, problems(report(ContentTool.VERIFY, inPass(Plan.Pass.FIRST, plan))),
                    "the first pass judges the same: a fake that exists, the starter and the variants");
        });

        kit.test("content tool: verify reports a start program that passes the visible case, and the crops the case starts with", () -> {
            // Right on the 7 by 1 field the player sees, wrong on every other: the board would say right to code nobody has touched.
            String onlyHere = "if (farm.width() == 7 && farm.height() == 1) {\n    for (int i = 0; i < 3; i++) {\n        drone.moveEast();\n        drone.plant(Crop.WHEAT);\n    }\n}\n";
            Plan plan = Plan.parse(plan(1, 1, 1, objective(SPROUT, program("solution", "solution", "pass", sproutSolution()),
                    program("starter", "starter", "targets-planted", onlyHere))));
            List<String> problems = problems(report(ContentTool.VERIFY, plan));
            check(problems.stream().anyMatch(problem -> problem.contains("should fail the visible case too")), "the passing start program: " + problems);
            Plan told = Plan.parse(plan(1, 1, 1, objective(SPROUT, program("solution", "solution", "pass", sproutSolution()),
                    program("starter", "starter", "targets-planted", "drone.moveEast();\ndrone.plant(Crop.WHEAT);\n"))));
            equal(List.of(), problems(report(ContentTool.VERIFY, told)), "a start program that fails it");
            Path planFile = Files.createTempFile("farmbots-content-tool-", ".json");
            try {
                String swap = ContentTests.single(ContentTests.program(ContentTests.objective("store-the-reading"), "solution"));
                Files.writeString(planFile, plan(1, 1, 1, objective("store-the-reading", program("solution", "solution", "pass", swap))), StandardCharsets.UTF_8);
                ByteArrayOutputStream out = new ByteArrayOutputStream();
                equal(0, ContentTool.run(new String[] {ContentTool.VERIFY, planFile.toString()}, print(out), print(new ByteArrayOutputStream())), "exit code");
                equal("{\"kind\":\"start\",\"objective\":\"store-the-reading\",\"width\":5,\"height\":2,\"crops\":[{\"x\":0,\"y\":0,\"crop\":\"CORN\",\"ripe\":true},"
                        + "{\"x\":1,\"y\":0,\"crop\":\"PUMPKIN\",\"ripe\":true}]}", out.toString(StandardCharsets.UTF_8).split("\n")[0], "2 different ripe crops to swap");
            } finally {
                Files.deleteIfExists(planFile);
            }
        });

        kit.test("content tool: verify holds every seed of the reference to 1 s (Q6), naming the slowest seed and the median", () -> {
            // Fix round 1 item 3: S4-Q5 read literally. A median gate let one slow seed in 50 through.
            equal(null, new ToolReport.Timing(SPROUT, 50, 40, 1_000, 7L).overLimit(), "1000 ms on the slowest seed is within the limit");
            equal("takes 1001 ms on seed 123, over the 1000 ms limit for each seed (S4-Q5); the median of its 50 seeds is 40 ms",
                    new ToolReport.Timing(SPROUT, 50, 40, 1_001, 123L).overLimit(), "one slow seed fails, though the median is fast");
        });

        kit.test("content tool: run() reads the plan file and prints one JSON line per record; bad usage or a bad plan exits 2", () -> {
            Path dir = Files.createTempDirectory("farmbots-content-tool-");
            try {
                Path planFile = dir.resolve("plan.json");
                Files.writeString(planFile, plan(1, 1, 1, objective(SPROUT, program("solution", "solution", "pass", sproutSolution()))),
                        StandardCharsets.UTF_8);
                ByteArrayOutputStream out = new ByteArrayOutputStream();
                ByteArrayOutputStream err = new ByteArrayOutputStream();
                int code = ContentTool.run(new String[] {ContentTool.VERIFY, planFile.toString()}, print(out), print(err));
                equal(0, code, "exit code; stderr: " + err.toString(StandardCharsets.UTF_8));
                String[] lines = out.toString(StandardCharsets.UTF_8).split("\n");
                equal(4, lines.length, "the visible case's field, a verdict line, a timing line and the done line: " + String.join(" | ", lines));
                equal("{\"kind\":\"start\",\"objective\":\"first-sprout\",\"width\":7,\"height\":1,\"crops\":[]}", lines[0], "the field the visible case starts on");
                check(lines[1].startsWith("{\"kind\":\"verdict\",\"objective\":\"first-sprout\",\"program\":\"solution\",\"seed\":"), lines[1]);
                check(lines[2].startsWith("{\"kind\":\"timing\",\"objective\":\"first-sprout\",\"seeds\":1,\"medianMillis\":"), lines[2]);
                String seed = lines[1].replaceAll(".*\"seed\":(-?\\d+),.*", "$1");
                check(lines[2].endsWith(",\"slowestSeed\":" + seed + "}"), "the timing names its slowest seed, " + seed + ": " + lines[2]);
                check(lines[3].startsWith("{\"kind\":\"done\",\"mode\":\"verify\",\"objectives\":1,\"programs\":1,\"runs\":2,\"millis\":"), lines[3]);
                Files.writeString(planFile, "{\"seeds\":1}", StandardCharsets.UTF_8);
                ByteArrayOutputStream badErr = new ByteArrayOutputStream();
                equal(2, ContentTool.run(new String[] {ContentTool.LINT, planFile.toString()}, print(new ByteArrayOutputStream()), print(badErr)),
                        "a bad plan");
                check(badErr.toString(StandardCharsets.UTF_8).startsWith("content tool: cannot read the plan "), badErr.toString(StandardCharsets.UTF_8));
                equal(2, ContentTool.run(new String[] {"check"}, print(new ByteArrayOutputStream()), print(new ByteArrayOutputStream())), "bad usage");
                equal(2, ContentTool.run(new String[] {ContentTool.LINT, dir.resolve("missing.json").toString()}, print(new ByteArrayOutputStream()),
                        print(new ByteArrayOutputStream())), "a missing plan");
            } finally {
                deleteTree(dir);
            }
        });
    }

    private static PrintStream print(ByteArrayOutputStream bytes) {
        return new PrintStream(bytes, true, StandardCharsets.UTF_8);
    }

    private static void deleteTree(Path dir) throws IOException {
        try (Stream<Path> paths = Files.walk(dir)) {
            List<Path> all = new ArrayList<>(paths.toList());
            Collections.reverse(all);
            for (Path path : all) {
                Files.deleteIfExists(path);
            }
        }
    }
}
