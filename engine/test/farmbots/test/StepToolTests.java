package farmbots.test;

import static farmbots.test.TestKit.check;
import static farmbots.test.TestKit.equal;

import farmbots.content.Content;
import farmbots.core.JsonOut;
import farmbots.tools.ContentTool;
import farmbots.tools.Plan;
import farmbots.tools.ToolReport;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.function.Function;

/**
 * The lesson-step half of the content tool (StepChecker; docs/design/u2-step-runs.md section 5.3): lint compiles the
 * given program, variants and fakes through the step's Gate; verify runs the reference on every seed twice, then the
 * given program (must fail, the visible case included), the variants (must pass) and the fakes (must fail).
 */
final class StepToolTests {
    private StepToolTests() {
    }

    static String program(String name, String role, String text) {
        return "{\"name\":" + JsonOut.quote(name) + ",\"role\":" + JsonOut.quote(role) + ",\"files\":[{\"name\":\"Strategy.java\",\"content\":" + JsonOut.quote(text)
                + "}]}";
    }

    static String fake(String name, String fails, String text) {
        return "{\"name\":" + JsonOut.quote(name) + ",\"role\":\"fake\",\"fails\":" + JsonOut.quote(fails) + ",\"files\":[{\"name\":\"Strategy.java\",\"content\":" + JsonOut.quote(text)
                + "}]}";
    }

    static String step(String id, String... programs) {
        return "{\"id\":" + JsonOut.quote(id) + ",\"programs\":[" + String.join(",", programs) + "]}";
    }

    static Plan plan(int seeds, int otherSeeds, int jvmSeeds, String... steps) throws Exception {
        return Plan.parse("{\"pass\":\"first\",\"seeds\":" + seeds + ",\"otherSeeds\":" + otherSeeds + ",\"jvmSeeds\":" + jvmSeeds + ",\"objectives\":[],\"steps\":["
                + String.join(",", steps) + "]}");
    }

    static ToolReport run(String mode, Plan plan) {
        return ContentTool.checkWithSteps(mode, plan, Content.registry(), Content.features(), StepFixtures.registry());
    }

    static List<String> problems(ToolReport report) {
        List<String> out = new ArrayList<>();
        for (ToolReport.Problem problem : report.problems()) {
            out.add(problem.render());
        }
        return out;
    }

    private static String tweakStep(String... extra) {
        List<String> programs = new ArrayList<>(List.of(program("given", "given", StepFixtures.TWEAK_SCAFFOLD)));
        programs.addAll(List.of(extra));
        return step(StepFixtures.TWEAK_ID, programs.toArray(new String[0]));
    }

    static void register(TestKit kit) {
        kit.test("step tool: a well-made tweak verifies: given and fake fail, a spaced variant passes, the reference is timed and its verdicts printed", () -> {
            Plan plan = plan(6, 6, 2, tweakStep(program("variants/spaced", "variant", DrillCommandTests.tweak(" WHEAT ")),
                    program("fakes/pumpkin", "fake", DrillCommandTests.tweak("PUMPKIN"))));
            ToolReport report = run(ContentTool.VERIFY, plan);
            equal(List.of(), problems(report), "problems");
            equal(1, report.timings().size(), "the reference's timing");
            equal(6, report.timings().get(0).seeds(), "seeds timed");
            equal(2 * 4, report.verdicts().size(), "the first 2 seeds of the reference, the given program, the variant and the fake");
        });

        kit.test("step tool: a given program that already solves the step, a variant that fails and a fake that passes are each a problem", () -> {
            Plan plan = plan(3, 3, 1, step(StepFixtures.TWEAK_ID, program("given", "given", StepFixtures.TWEAK_REFERENCE),
                    program("variants/wrong", "variant", DrillCommandTests.tweak("CORN")), program("fakes/right", "fake", DrillCommandTests.tweak("WHEAT"))));
            List<String> problems = problems(run(ContentTool.VERIFY, plan));
            check(problems.stream().anyMatch(p -> p.startsWith(StepFixtures.TWEAK_ID + " given: should fail") && p.contains("already solves the step")), "given: " + problems);
            check(problems.stream().anyMatch(p -> p.startsWith(StepFixtures.TWEAK_ID + " variants/wrong: should pass, but on seed")), "variant: " + problems);
            check(problems.stream().anyMatch(p -> p.startsWith(StepFixtures.TWEAK_ID + " fakes/right: should fail, but on seed")), "fake: " + problems);
        });

        kit.test("step tool: a fix and a write verify; a write's placeholder that does not compile counts as failing", () -> {
            String fix = step(StepFixtures.FIX_ID, program("given", "given", StepFixtures.FIX_SCAFFOLD),
                    program("variants/other", "variant", "for (int x = 0; x < farm.width(); x++) {\n    drone.plant(Crop.WHEAT);\n    if (x != farm.width() - 1) {\n        drone.moveEast();\n    }\n}\n"));
            String broken = StepFixtures.WRITE_PREFIX + "        return;\n" + StepFixtures.WRITE_SUFFIX;
            String write = step(StepFixtures.WRITE_ID, program("given", "given", broken),
                    program("variants/plus", "variant", DrillCommandTests.write("        return n + n;\n")),
                    program("fakes/triple", "fake", DrillCommandTests.write("        return n * 3;\n")));
            equal(List.of(), problems(run(ContentTool.VERIFY, plan(4, 4, 1, fix, write))), "problems");
            equal(List.of(), problems(run(ContentTool.LINT, plan(4, 4, 1, fix, write))), "lint problems");
        });

        kit.test("step tool: lint finds an unknown step, a fake that does not compile, a gate refusal, an edit that breaks the rules and other files", () -> {
            Plan plan = plan(2, 2, 1, step("Z9.9/tweak", program("given", "given", "x")),
                    tweakStep(program("fakes/syntax", "fake", DrillCommandTests.tweak("NOPE")),
                            program("variants/two", "variant", DrillCommandTests.tweak("WHEAT); drone.plant(Crop.WHEAT")),
                            program("fakes/locked", "fake", DrillCommandTests.tweak("WHEAT").replace("moveEast", "moveWest"))),
                    step(StepFixtures.FIX_ID, program("fakes/exit", "fake", "System.exit(0);\n")),
                    "{\"id\":" + JsonOut.quote(StepFixtures.WRITE_ID) + ",\"programs\":[{\"name\":\"fakes/other\",\"role\":\"fake\",\"files\":[{\"name\":\"Other.java\",\"content\":\"x\"}]}]}");
            List<String> problems = problems(run(ContentTool.LINT, plan));
            check(problems.stream().anyMatch(p -> p.startsWith("Z9.9/tweak: is not in the engine's step registry")), "unknown: " + problems);
            check(problems.stream().anyMatch(p -> p.startsWith(StepFixtures.TWEAK_ID + " fakes/syntax: does not compile")), "syntax: " + problems);
            check(problems.stream().anyMatch(p -> p.startsWith(StepFixtures.TWEAK_ID + " variants/two: breaks the step's edit rules (step-one-token)")), "token: " + problems);
            check(problems.stream().anyMatch(p -> p.startsWith(StepFixtures.TWEAK_ID + " fakes/locked: breaks the step's edit rules (step-locked-part)")), "locked: " + problems);
            check(problems.stream().anyMatch(p -> p.startsWith(StepFixtures.FIX_ID + " fakes/exit: the Gate refuses it")), "gate: " + problems);
            check(problems.stream().anyMatch(p -> p.startsWith(StepFixtures.WRITE_ID + " fakes/other: has other files")), "files: " + problems);
            equal(0, run(ContentTool.LINT, plan).verdicts().size(), "lint runs nothing");
        });

        kit.test("step tool: a fake that says how it fails must fail exactly that way", () -> {
            String write = step(StepFixtures.WRITE_ID, program("given", "given", StepFixtures.WRITE_SCAFFOLD),
                    fake("fakes/triple", "matches-goal", DrillCommandTests.write("        return n * 3;\n")),
                    fake("fakes/long", "too-long", DrillCommandTests.write("        int a = n;\n        int b = a;\n        int c = b;\n        return c * 2;\n")),
                    fake("fakes/syntax", "compile", DrillCommandTests.write("        return;\n")),
                    fake("fakes/exit", "gate", DrillCommandTests.write("        System.exit(0);\n        return n;\n")));
            equal(List.of(), problems(run(ContentTool.VERIFY, plan(3, 3, 1, write))), "each fake fails as it says");
            String wrong = step(StepFixtures.WRITE_ID,
                    fake("fakes/a", "matches-goal", DrillCommandTests.write("        return;\n")),
                    fake("fakes/b", "matches-goal", DrillCommandTests.write("        return n / 0;\n")),
                    fake("fakes/c", "compile", DrillCommandTests.write("        return n * 3;\n")),
                    fake("fakes/d", "gate", DrillCommandTests.write("        return;\n")),
                    fake("fakes/e", "too-long", DrillCommandTests.write("        return n * 3;\n")),
                    fake("fakes/f", "too-long", DrillCommandTests.write("        return n * 3;\n").replace("public int", "public long")),
                    fake("fakes/g", "gate", DrillCommandTests.write("        return n * 3;\n").replace("public int", "public long")),
                    fake("fakes/h", "gate", DrillCommandTests.write("        return n * 3;\n")));
            List<String> problems = problems(run(ContentTool.VERIFY, plan(3, 3, 1, wrong)));
            check(problems.stream().anyMatch(p -> p.startsWith(StepFixtures.WRITE_ID + " fakes/a: should fail by end state (matches-goal)") || p.startsWith(StepFixtures.WRITE_ID + " fakes/a:")), "a: " + problems);
            check(problems.stream().anyMatch(p -> p.startsWith(StepFixtures.WRITE_ID + " fakes/b: should fail by end state (matches-goal), but on seed")), "b: " + problems);
            check(problems.stream().anyMatch(p -> p.startsWith(StepFixtures.WRITE_ID + " fakes/c: should fail by compile, but it compiles")), "c: " + problems);
            check(problems.stream().anyMatch(p -> p.startsWith(StepFixtures.WRITE_ID + " fakes/d: should fail by gate, but it ends as compile_error")), "d: " + problems);
            check(problems.stream().anyMatch(p -> p.startsWith(StepFixtures.WRITE_ID + " fakes/e: should be refused as too long (step-too-long), but the step's edit rules let it through")), "e: " + problems);
            check(problems.stream().anyMatch(p -> p.startsWith(StepFixtures.WRITE_ID + " fakes/f: should be refused as too long") && p.contains("step-locked-part")), "f: " + problems);
            check(problems.stream().anyMatch(p -> p.startsWith(StepFixtures.WRITE_ID + " fakes/g: should fail by gate, but the step's edit rules refuse it first")), "g: " + problems);
            check(problems.stream().anyMatch(p -> p.startsWith(StepFixtures.WRITE_ID + " fakes/h: should fail by gate, but it compiles")), "h: " + problems);
        });

        kit.test("step tool: a reference that does not pass its own cases is a problem on the reference, and a reference that does not compile stops the step", () -> {
            Function<String, String> failing = StepFixtures.registryOf(StepFixtures.WRITE_ID, StepFixtures.writeWithReference(StepFixtures.WRITE_PREFIX
                    + "        return n / 0;\n" + StepFixtures.WRITE_SUFFIX));
            Plan plan = plan(2, 2, 1, step(StepFixtures.WRITE_ID, program("given", "given", StepFixtures.WRITE_SCAFFOLD)));
            List<String> problems = problems(ContentTool.checkWithSteps(ContentTool.VERIFY, plan, Content.registry(), Content.features(), failing));
            check(problems.stream().anyMatch(p -> p.startsWith(StepFixtures.WRITE_ID + " reference: should pass")), "reference: " + problems);
            Function<String, String> broken = StepFixtures.registryOf(StepFixtures.WRITE_ID, StepFixtures.writeWithReference(StepFixtures.WRITE_PREFIX
                    + "        return ;\n" + StepFixtures.WRITE_SUFFIX));
            List<String> compile = problems(ContentTool.checkWithSteps(ContentTool.LINT, plan, Content.registry(), Content.features(), broken));
            check(compile.stream().anyMatch(p -> p.startsWith(StepFixtures.WRITE_ID + " reference: does not compile")), "compile: " + compile);
        });

        kit.test("step tool: verdicts mode prints the first jvmSeeds verdicts of every compiled program and nothing else", () -> {
            Plan plan = plan(5, 5, 2, tweakStep(program("fakes/pumpkin", "fake", DrillCommandTests.tweak("PUMPKIN"))));
            ToolReport report = run(ContentTool.VERDICTS, plan);
            equal(List.of(), problems(report), "problems");
            equal(2 * 3, report.verdicts().size(), "2 seeds of the reference, the given program and the fake");
            equal(0, report.timings().size(), "no timing outside verify");
            Map<String, Integer> byProgram = new java.util.TreeMap<>();
            for (ToolReport.VerdictLine line : report.verdicts()) {
                byProgram.merge(line.program(), 1, Integer::sum);
            }
            equal(Map.of("reference", 2, "given", 2, "fakes/pumpkin", 2), byProgram, "per program");
        });
    }
}
