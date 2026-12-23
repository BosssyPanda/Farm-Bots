package farmbots.test;

import static farmbots.test.TestKit.check;
import static farmbots.test.TestKit.equal;
import static farmbots.test.TestKit.thrown;

import farmbots.api.Crop;
import farmbots.core.Diagnostic;
import farmbots.core.Plot;
import farmbots.harness.Call;
import farmbots.harness.Case;
import farmbots.harness.CaseRng;
import farmbots.harness.Check;
import farmbots.harness.Harness;
import farmbots.step.Fingerprint;
import farmbots.step.Splice;
import farmbots.step.StepDef;
import farmbots.step.StepError;
import farmbots.step.StepSpec;
import farmbots.verify.SourceFile;
import farmbots.verify.StructureRules;
import farmbots.verify.Wrapper;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;

/**
 * The parts of a step run (backend item U2; docs/design/u2-step-runs.md): the step's JSON (StepDef), the one-token and
 * line-cap rules and the read-only check (Splice), the generic mini-case generator (through StepSpec.makeCase), and the
 * fingerprint with its plain-words difference. The whole run, end to end, is DrillCommandTests.
 */
final class StepTests {
    private StepTests() {
    }

    /** What one finished case showed: its fingerprint and signature, recorded by a check of a throwaway objective. */
    record Print(Fingerprint fingerprint, String signature) {
    }

    private static Print print(Plot plot, Call call, StructureRules.Rule rule, Wrapper wrapper, String source, String returnType) {
        List<Print> seen = new ArrayList<>();
        AdHocSpec spec = AdHocSpec.of(new Check("record", "Record", (state, result) -> {
            seen.add(new Print(Fingerprint.of(state, returnType), Fingerprint.signature(state)));
            result.pass();
        })).withCases(10, (rng, index) -> new Case("the case", plot, call));
        if (rule != null) {
            spec = spec.withRules(rule);
        }
        HarnessRuns.run(spec, wrapper, source, HarnessRuns.SEED);
        check(!seen.isEmpty(), "the check saw a case");
        return seen.get(0);
    }

    private static Print drone(Plot plot, String body) {
        return print(plot, Call.run(), null, Wrapper.STRATEGY_BODY, body, "void");
    }

    private static Optional<String> diff(Print goal, Print mine) {
        return Fingerprint.diff(goal.fingerprint(), mine.fingerprint(), StepDef.Ops.EQUAL, false, false);
    }

    private static Optional<String> diff(Print goal, Print mine, StepDef.Ops ops, boolean position, boolean ticks) {
        return Fingerprint.diff(goal.fingerprint(), mine.fingerprint(), ops, position, ticks);
    }

    private static StepSpec spec(String cases) {
        return StepSpec.recording(StepDef.parse(StepFixtures.json("C1.1/tweak", "tweak", "strategy-body", cases, StepFixtures.COMPARE_DEFAULT, "null", null,
                StepFixtures.TWEAK_SCAFFOLD, StepFixtures.region("token", StepFixtures.TWEAK_PREFIX, "CORN", StepFixtures.TWEAK_SUFFIX),
                StepFixtures.TWEAK_REFERENCE)));
    }

    private static Case make(StepSpec spec, long seed, int index) {
        return spec.makeCase(CaseRng.forCase(seed, spec.id(), index), index);
    }

    private static final String ALL_KINDS = "{\"call\":{\"method\":\"m\",\"params\":[\"int\",\"boolean\",\"String\",\"int[]\",\"int[][]\"],\"returns\":\"int\","
            + "\"args\":[{\"kind\":\"int\",\"min\":3,\"max\":3},{\"kind\":\"boolean\"},{\"kind\":\"String\",\"pool\":[\"a\",\"b\"]},"
            + "{\"kind\":\"int[]\",\"length\":[2,4],\"min\":0,\"max\":9},{\"kind\":\"int[][]\",\"rows\":2,\"cols\":[1,3],\"min\":0,\"max\":9}]},"
            + "\"plot\":{\"width\":[3,5],\"height\":2,\"crops\":{\"density\":1.0,\"kinds\":[\"WHEAT\"],\"ripe\":1.0},\"moisture\":[10,20],"
            + "\"moistureReadings\":{\"length\":3,\"min\":0,\"max\":9}},"
            + "\"pinned\":{\"1\":{\"plot\":{\"width\":4,\"height\":1},\"args\":[7,true,\"q\",[1,2],[[3]]]}},\"tickLimit\":99}";

    static void register(TestKit kit) {
        kit.test("step def: parses the payload of each kind and refuses what content:gen would never write", () -> {
            StepDef tweak = StepDef.parse(StepFixtures.tweak());
            equal("T1.1/tweak", tweak.id(), "id");
            equal("t1-1-tweak", tweak.harnessId(), "harness id");
            equal(StepDef.Kind.TWEAK, tweak.kind(), "kind");
            equal(Wrapper.STRATEGY_BODY, tweak.wrapper(), "wrapper");
            equal(StepDef.Ops.EQUAL, tweak.ops(), "ops");
            equal(false, tweak.comparePosition(), "position");
            equal(0, tweak.maxLines(), "no cap on a tweak");
            equal(null, tweak.symptom(), "no symptom");
            equal(StepDef.Region.TOKEN, tweak.region().kind(), "region kind");
            equal(StepFixtures.TWEAK_SCAFFOLD, tweak.scaffold().get(0).content(), "scaffold");
            equal(StepFixtures.TWEAK_REFERENCE, tweak.reference().get(0).content(), "reference");
            StepDef fix = StepDef.parse(StepFixtures.fix());
            equal(null, fix.region(), "a fix has no region");
            equal("Bossy leaves the last tile bare.", fix.symptom(), "symptom");
            equal(3, StepDef.parse(StepFixtures.write()).maxLines(), "a write's cap");
            for (String ops : List.of("atMost", "ignore")) {
                StepDef other = StepDef.parse(StepFixtures.tweak().replace("\"ops\":\"equal\"", "\"ops\":\"" + ops + "\""));
                equal(ops.equals("atMost") ? StepDef.Ops.AT_MOST : StepDef.Ops.IGNORE, other.ops(), ops);
            }
            thrown(StepError.class, () -> StepDef.parse("{\"id\":"));
            thrown(StepError.class, () -> StepDef.parse("[]"));
            thrown(StepError.class, () -> StepDef.parse(StepFixtures.tweak().replace("\"kind\":\"tweak\"", "\"kind\":\"build\"")));
            thrown(StepError.class, () -> StepDef.parse(StepFixtures.tweak().replace("\"ops\":\"equal\"", "\"ops\":\"most\"")));
            thrown(StepError.class, () -> StepDef.parse(StepFixtures.tweak().replace("\"wrapper\":\"strategy-body\"", "\"wrapper\":\"jar\"")));
            thrown(StepError.class, () -> StepDef.parse(StepFixtures.tweak().replace("\"symptom\":null", "\"symptom\":3")));
            thrown(StepError.class, () -> StepDef.parse(StepFixtures.tweak().replace("\"position\":false", "\"position\":0")));
            thrown(StepError.class, () -> StepDef.parse(StepFixtures.tweak().replace("\"features\":[]", "\"features\":{}")));
            thrown(StepError.class, () -> StepDef.parse(StepFixtures.write().replace("\"maxLines\":3", "\"maxLines\":\"3\"")));
            thrown(StepError.class, () -> StepDef.parse(StepFixtures.tweak().replace("\"files\":[{\"name\":\"Strategy.java\",\"text\":", "\"files\":[{\"name\":\"Strategy.java\",\"x\":")));
            thrown(StepError.class, () -> StepDef.parse(StepFixtures.tweak().replace("\"region\":{", "\"region\":null,\"x\":{")));
            thrown(StepError.class, () -> StepDef.parse(StepFixtures.fix().replace("\"region\":null", "\"region\":" + StepFixtures.region("token", "a", "b", "c"))));
            thrown(StepError.class, () -> StepDef.parse(StepFixtures.fix().replace("\"symptom\":\"Bossy leaves the last tile bare.\"", "\"symptom\":null")));
        });

        kit.test("step spec: 3 cases, one check, the step's id and features; a comparing spec needs a recording one", () -> {
            StepSpec spec = StepSpec.recording(StepDef.parse(StepFixtures.write()));
            equal("t1-1-write", spec.id(), "id");
            equal(3, spec.caseCount(), "cases");
            equal(3, spec.minCases(), "minimum");
            equal(List.of("matches-goal"), List.of(spec.checks().get(0).id()), "the check");
            equal("Wrong result", spec.checks().get(0).category(), "category");
            equal(java.util.Set.of(), spec.featuresUnlocked(), "features");
            equal(1, spec.structureRules().size(), "a method step declares the method the cases call");
            equal(0, StepSpec.recording(StepDef.parse(StepFixtures.tweak())).structureRules().size(), "a run step declares nothing");
            equal(0, spec.recorded(), "nothing recorded yet");
            check(spec.def() != null, "def");
            StepSpec comparing = StepSpec.comparing(spec);
            thrown(IllegalArgumentException.class, () -> StepSpec.comparing(comparing));
        });

        kit.test("step spec: a harness run on the reference records one fingerprint per distinct case, then the player's run compares", () -> {
            StepSpec recording = StepSpec.recording(StepDef.parse(StepFixtures.write()));
            Harness.Result recorded = HarnessRuns.run(recording, Wrapper.NONE, StepFixtures.WRITE_REFERENCE, HarnessRuns.SEED);
            equal(true, recorded.verdict().passed(), "a recording always passes");
            check(recording.recorded() >= 1 && recording.recorded() <= 3, "recorded " + recording.recorded());
            Harness.Result same = HarnessRuns.run(StepSpec.comparing(recording), Wrapper.NONE, StepFixtures.WRITE_REFERENCE, HarnessRuns.SEED);
            equal(true, same.verdict().passed(), "the reference matches itself");
            Harness.Result other = HarnessRuns.run(StepSpec.comparing(recording), Wrapper.NONE, DrillCommandTests.write("        return n * 3;\n"),
                    HarnessRuns.SEED);
            equal(false, other.verdict().passed(), "another answer");
            thrown(farmbots.harness.SpecError.class, () -> HarnessRuns.run(StepSpec.comparing(StepSpec.recording(StepDef.parse(StepFixtures.write()))), Wrapper.NONE,
                    StepFixtures.WRITE_REFERENCE, HarnessRuns.SEED));
        });

        kit.test("case specs: every argument kind, the plot's crops, moisture and readings, the tick limit and a pinned case come out as written", () -> {
            StepSpec spec = spec(ALL_KINDS);
            Case zero = make(spec, 5, 0);
            check(zero.label().startsWith("m(3, "), "label: " + zero.label());
            equal("m", zero.call().name(), "method");
            equal(5, zero.call().args().size(), "five arguments");
            equal(99, zero.tickLimit(), "tick limit");
            check(zero.plot().width() >= 3 && zero.plot().width() <= 5 && zero.plot().height() == 2, "plot size");
            equal(Crop.WHEAT, zero.plot().cropAt(0, 0), "density 1 plants every tile");
            check(zero.plot().plantedAt(0, 0) < 0, "ripe crops were planted in the past");
            check(zero.plot().moistureAt(1, 1) >= 10 && zero.plot().moistureAt(1, 1) <= 20, "moisture range");
            equal(3, zero.plot().moistureReadings().length, "readings");
            check(zero.call().args().get(3).intArray().length >= 2 && zero.call().args().get(3).intArray().length <= 4, "int[] length");
            equal(2, zero.call().args().get(4).intGrid().length, "int[][] rows");
            Case pinned = make(spec, 5, 1);
            equal(4, pinned.plot().width(), "pinned width");
            equal(1, pinned.plot().height(), "pinned height");
            check(pinned.label().startsWith("m(7, true, \"q\", {1, 2}, {{3}})"), "pinned label: " + pinned.label());
            equal(3, make(spec, 5, 2).call().args().get(0).intValue(), "an unpinned case draws");
            for (long seed = 0; seed < 20; seed++) {
                Case drawn = make(spec, seed, 2);
                check(drawn.plot().width() >= 3 && drawn.plot().width() <= 5, "width range at seed " + seed);
                check(List.of("a", "b").contains(drawn.call().args().get(2).stringValue()), "pool");
            }
            equal(make(spec, 11, 2).label(), make(spec, 11, 2).label(), "a seed gives the same case");
            boolean differs = false;
            for (long seed = 0; seed < 20; seed++) {
                differs |= !make(spec, seed, 2).label().equals(make(spec, seed + 100, 2).label());
            }
            check(differs, "another seed gives another case");
        });

        kit.test("case specs: case 0 and the visible index are the same fixed case whatever the run's seed; run steps are labelled by field size", () -> {
            StepSpec spec = StepSpec.recording(StepDef.parse(StepFixtures.tweak()));
            Case fixed = make(spec, 1, 0);
            equal(fixed.label(), make(spec, 999, 0).label(), "case 0 ignores the run seed");
            equal(fixed.label(), Harness.visibleCase(spec).label(), "the visible case is case 0");
            check(fixed.label().matches("the \\d by \\d field"), "label: " + fixed.label());
            check(fixed.call().isRun(), "a run step calls Strategy.run");
            equal(600, fixed.tickLimit(), "the default tick limit");
            equal(4, Harness.visibleIndex(spec) + 1, "the visible index is one past the cases");
        });

        kit.test("case specs: a recipe the generator cannot read is a StepError, never a wrong case", () -> {
            String run = "\"call\":{\"run\":true}";
            thrown(StepError.class, () -> make(spec("{" + run + ",\"plot\":{\"width\":[1],\"height\":1}}"), 1, 0));
            thrown(StepError.class, () -> make(spec("{" + run + ",\"plot\":{\"width\":2.5,\"height\":1}}"), 1, 0));
            thrown(StepError.class, () -> make(spec("{" + run + ",\"plot\":{\"width\":2,\"height\":1,\"crops\":{\"density\":1,\"kinds\":[\"TURNIP\"],\"ripe\":0}}}"), 1, 0));
            thrown(StepError.class, () -> make(spec("{" + run + ",\"plot\":{\"width\":2,\"height\":1,\"crops\":{\"density\":1,\"kinds\":[\"NONE\"],\"ripe\":0}}}"), 1, 0));
            thrown(StepError.class, () -> make(spec("{" + run + ",\"plot\":{\"width\":2,\"height\":1,\"crops\":{\"density\":\"all\",\"kinds\":[\"WHEAT\"],\"ripe\":0}}}"), 1, 0));
            thrown(StepError.class, () -> spec("{\"call\":{\"method\":\"m\",\"params\":[\"double\"],\"returns\":\"int\",\"args\":[{\"kind\":\"double\"}]},"
                    + "\"plot\":{\"width\":1,\"height\":1}}").makeCase(CaseRng.forCase(1, "x", 0), 0));
            thrown(StepError.class, () -> spec("{\"call\":{\"method\":\"m\",\"params\":[\"int\"],\"returns\":\"int\",\"args\":[]},\"plot\":{\"width\":1,\"height\":1}}"));
            thrown(StepError.class, () -> spec("{\"plot\":{\"width\":1,\"height\":1}}"));
            thrown(StepError.class, () -> spec("{" + run + "}"));
            thrown(StepError.class, () -> spec("{" + run + ",\"plot\":{\"width\":1,\"height\":1},\"tickLimit\":\"many\"}"));
            thrown(StepError.class, () -> make(spec("{\"call\":{\"method\":\"m\",\"params\":[\"double\"],\"returns\":\"int\",\"args\":[{\"kind\":\"double\"}]},"
                    + "\"plot\":{\"width\":1,\"height\":1},\"pinned\":{\"0\":{}}}"), 1, 0));
            thrown(StepError.class, () -> make(spec("{\"call\":{\"method\":\"m\",\"params\":[\"double\"],\"returns\":\"int\",\"args\":[{\"kind\":\"double\"}]},"
                    + "\"plot\":{\"width\":1,\"height\":1},\"pinned\":{\"1\":{\"args\":[1.5]}}}"), 1, 1));
        });

        kit.test("case specs: pinned literals of every kind, and a pinned plot with its own crops", () -> {
            String cases = "{\"call\":{\"method\":\"m\",\"params\":[\"int\",\"boolean\",\"String\",\"int[]\",\"int[][]\"],\"returns\":\"void\",\"args\":["
                    + "{\"kind\":\"int\",\"min\":0,\"max\":1},{\"kind\":\"boolean\"},{\"kind\":\"String\",\"pool\":[\"a\"]},{\"kind\":\"int[]\",\"length\":1,\"min\":0,\"max\":1},"
                    + "{\"kind\":\"int[][]\",\"rows\":1,\"cols\":1,\"min\":0,\"max\":1}]},\"plot\":{\"width\":3,\"height\":1},"
                    + "\"pinned\":{\"2\":{\"plot\":{\"width\":2,\"height\":2,\"crops\":{\"density\":1,\"kinds\":[\"CORN\"],\"ripe\":0},\"moisture\":50},"
                    + "\"args\":[-4,false,\"x\",[9],[[8,7],[6]]]}}}";
            Case pinned = make(spec(cases), 3, 2);
            equal(-4, pinned.call().args().get(0).intValue(), "int");
            equal(false, pinned.call().args().get(1).booleanValue(), "boolean");
            equal("x", pinned.call().args().get(2).stringValue(), "String");
            equal(9, pinned.call().args().get(3).intArray()[0], "int[]");
            equal(7, pinned.call().args().get(4).intGrid()[0][1], "int[][]");
            equal(Crop.CORN, pinned.plot().cropAt(1, 1), "the pinned plot's crops");
            equal(50, pinned.plot().moistureAt(0, 0), "a whole-number moisture");
            equal(0, pinned.plot().plantedAt(0, 0), "an unripe crop is planted now");
        });

        kit.test("splice: one token is a name, a number or a sign; code lines skip blanks and comments; files are the scaffold's by name", () -> {
            for (String token : List.of("WHEAT", " wheat ", "_x", "$y", "12", "-3", "4.5", "9L", "2.5d", "==", "!=", "<=", ">=", "&&", "||", "+", "-", "*", "/", "%", "<", ">", "!",
                    "=>", "=<", "=", "|", "&", "^", "--", "+=", "- 1", "-  2.5", "- 3L")) {
                check(Splice.isSingleToken(token), token + " is one token");
            }
            for (String text : List.of("", " ", "a b", "1 2", "a.b", "f()", "x;", "a+", "- a", "1 -", "// c", "/*", "+//", "=;", "\"s\"", "3.", "1e5")) {
                check(!Splice.isSingleToken(text), "'" + text + "' is not one token");
            }
            equal(2, Splice.codeLines("a\n// b\n\n/* c */\n* d\n x\n"), "code lines");
            equal(0, Splice.codeLines(""), "an empty edit has none");
            equal(2, Splice.codeLines("while (open) {\n    next();\n}\n"), "a } on its own line is style, not code");
            equal(3, Splice.codeLines("if (a)\n{\n    b();\n}\nelse {\n}\n"), "nor is a {");
            StepDef def = StepDef.parse(StepFixtures.tweak());
            check(Splice.sameFiles(def, List.of(new SourceFile("Strategy.java", ""))), "the scaffold's names");
            check(!Splice.sameFiles(def, List.of(new SourceFile("Other.java", ""))), "another name");
            check(!Splice.sameFiles(def, List.of(new SourceFile("Strategy.java", ""), new SourceFile("B.java", ""))), "another count");
        });

        kit.test("splice: the check places a refusal in the player's own line numbers; a write edit must end its line", () -> {
            StepDef tweak = StepDef.parse(StepFixtures.tweak());
            check(Splice.check(tweak, List.of(new SourceFile("Strategy.java", StepFixtures.TWEAK_SCAFFOLD))).isEmpty(), "the scaffold itself is allowed");
            Diagnostic swapped = Splice.check(tweak, List.of(new SourceFile("Strategy.java", StepFixtures.TWEAK_SCAFFOLD.replace("moveEast", "moveWest")))).get();
            equal("step-locked-part", swapped.code(), "code");
            equal(2, swapped.line(), "line");
            Diagnostic two = Splice.check(tweak, List.of(new SourceFile("Strategy.java", DrillCommandTests.tweak("WHEAT x")))).get();
            equal("step-one-token", two.code(), "code");
            equal(3, two.line(), "line");
            StepDef write = StepDef.parse(StepFixtures.write());
            Diagnostic open = Splice.check(write, List.of(new SourceFile("Strategy.java", StepFixtures.WRITE_PREFIX + "        return n * 2;" + StepFixtures.WRITE_SUFFIX))).get();
            equal("step-locked-part", open.code(), "an edit that runs into the closing line");
            Diagnostic tooLong = Splice.check(write, List.of(new SourceFile("Strategy.java", DrillCommandTests.write("        a();\n        b();\n        c();\n        d();\n")))).get();
            equal("step-too-long", tooLong.code(), "code");
            check(Splice.check(write, List.of(new SourceFile("Strategy.java", DrillCommandTests.write("")))).isEmpty(), "an empty edit is for the compiler, not for the splice");
            StepDef one = StepDef.parse(StepFixtures.write().replace("\"maxLines\":3", "\"maxLines\":1"));
            check(Splice.check(one, List.of(new SourceFile("Strategy.java", DrillCommandTests.write("        a();\n        b();\n")))).get().message().contains("1 line."),
                    "the cap is named in the singular");
            check(Splice.check(StepDef.parse(StepFixtures.fix()), List.of(new SourceFile("Strategy.java", "anything"))).isEmpty(), "a fix is free");
            Diagnostic shortFile = Splice.check(write, List.of(new SourceFile("Strategy.java", "public"))).get();
            equal("step-locked-part", shortFile.code(), "a file shorter than its locked parts");
        });

        kit.test("splice: an edit on line 1 has an empty prefix: refusals are placed on line 1 and the cap is the step's own", () -> {
            String suffix = "drone.plant(Crop.PUMPKIN);\n";
            String given = "// Write a loop here.\n";
            String top = StepFixtures.json("T3.1/write", "write", "strategy-body", StepFixtures.RUN_CASES, StepFixtures.COMPARE_DEFAULT, "2", null, given + suffix,
                    StepFixtures.region("lines", "", given, suffix), "drone.moveEast();\n" + suffix);
            StepDef def = StepDef.parse(top);
            equal("", def.region().prefix(), "no prefix");
            check(Splice.check(def, List.of(new SourceFile("Strategy.java", given + suffix))).isEmpty(), "the scaffold is allowed");
            check(Splice.check(def, List.of(new SourceFile("Strategy.java", suffix))).isEmpty(), "an empty edit is allowed");
            check(Splice.check(def, List.of(new SourceFile("Strategy.java", "drone.moveEast();\ndrone.moveEast();\n" + suffix))).isEmpty(), "two code lines fit a cap of 2");
            Diagnostic three = Splice.check(def, List.of(new SourceFile("Strategy.java", "a();\nb();\nc();\n" + suffix))).get();
            equal("step-too-long", three.code(), "code");
            equal(1, three.line(), "the refusal starts on line 1");
            equal("That is more than 2 lines. One short block is enough here.", three.message(), "the step's own cap in the words");
            Diagnostic changed = Splice.check(def, List.of(new SourceFile("Strategy.java", "drone.moveEast();\ndrone.plant(Crop.CORN);\n"))).get();
            equal("step-locked-part", changed.code(), "the locked line after the edit");
            equal(2, changed.line(), "line 2 was changed");
            Diagnostic open = Splice.check(def, List.of(new SourceFile("Strategy.java", "drone.moveEast(); " + suffix))).get();
            equal("step-locked-part", open.code(), "an edit that does not end its line runs into the locked one");
        });

        kit.test("fingerprint: crops and the drone are compared and worded as the goal's field, the position and ticks only when asked", () -> {
            Plot plot = Plot.of(4, 2);
            Print wheat = drone(plot, "drone.plant(Crop.WHEAT);\n");
            Print corn = drone(plot, "drone.plant(Crop.CORN);\n");
            Print bare = drone(plot, "// nothing\n");
            equal(Optional.empty(), diff(wheat, wheat), "the same program");
            equal("your code left corn at (0, 0); the goal has wheat there", diff(wheat, corn).get(), "another crop");
            equal("your code left (0, 0) empty; the goal has wheat there", diff(wheat, bare).get(), "nothing planted");
            equal("your code left wheat at (0, 0); the goal leaves it empty", diff(bare, wheat).get(), "something extra");
            Print east = drone(plot, "drone.moveEast();\n");
            equal(Optional.empty(), diff(bare, east), "the position is not compared by default");
            equal("your drone ended at (1, 0); the goal ends at (0, 0)", diff(bare, east, StepDef.Ops.EQUAL, true, false).get(), "position");
            Print wandering = drone(plot, "drone.moveEast();\ndrone.moveWest();\n");
            equal(Optional.empty(), diff(bare, wandering, StepDef.Ops.EQUAL, true, false), "the same place");
            equal("your code took 2 ticks; the goal takes 0", diff(bare, wandering, StepDef.Ops.EQUAL, false, true).get(), "ticks");
            equal("your code took 1 tick; the goal takes 0", diff(bare, east, StepDef.Ops.EQUAL, false, true).get(), "one tick");
        });

        kit.test("fingerprint: moisture, the returned value and the arrays a method was given are compared; a signature tells cases apart", () -> {
            Print dry = drone(Plot.of(2, 1).withMoisture(0, 0, 5), "// nothing\n");
            Print wet = drone(Plot.of(2, 1).withMoisture(0, 0, 9), "// nothing\n");
            equal("the moisture at (0, 0) ended as 9; the goal has 5", diff(dry, wet).get(), "moisture");
            check(!dry.signature().equals(wet.signature()), "another moisture is another case");
            equal(dry.signature(), drone(Plot.of(2, 1).withMoisture(0, 0, 5), "drone.moveEast();\n").signature(), "the program is not part of the signature");

            StructureRules.Rule pick = StructureRules.requiresMethod("pick", List.of("int"), "int", StructureRules.Caller.HARNESS);
            String keep = "public class Strategy {\n    public int pick(int n) {\n        return n;\n    }\n}\n";
            Print four = print(Plot.of(1, 1), Call.method("pick", Call.of(4)), pick, Wrapper.NONE, keep, "int");
            Print five = print(Plot.of(1, 1), Call.method("pick", Call.of(4)), pick, Wrapper.NONE, keep.replace("return n;", "return n + 1;"), "int");
            equal("your method returned 5; the right answer is 4", diff(four, five).get(), "int");
            check(!four.signature().equals(print(Plot.of(1, 1), Call.method("pick", Call.of(5)), pick, Wrapper.NONE, keep, "int").signature()), "arguments are in the signature");

            StructureRules.Rule words = StructureRules.requiresMethod("pick", List.of("int"), "String", StructureRules.Caller.HARNESS);
            String text = "public class Strategy {\n    public String pick(int n) {\n        return \"a\";\n    }\n}\n";
            Print a = print(Plot.of(1, 1), Call.method("pick", Call.of(4)), words, Wrapper.NONE, text, "String");
            Print b = print(Plot.of(1, 1), Call.method("pick", Call.of(4)), words, Wrapper.NONE, text.replace("\"a\"", "\"b\""), "String");
            equal("your method returned \"b\"; the right answer is \"a\"", diff(a, b).get(), "String");

            StructureRules.Rule list = StructureRules.requiresMethod("pick", List.of("int"), "int[]", StructureRules.Caller.HARNESS);
            String ints = "public class Strategy {\n    public int[] pick(int n) {\n        return new int[] {n};\n    }\n}\n";
            Print one = print(Plot.of(1, 1), Call.method("pick", Call.of(4)), list, Wrapper.NONE, ints, "int[]");
            Print two = print(Plot.of(1, 1), Call.method("pick", Call.of(4)), list, Wrapper.NONE, ints.replace("{n}", "{n, n}"), "int[]");
            equal("your method returned {4, 4}; the right answer is {4}", diff(one, two).get(), "int[]");
            equal(Optional.empty(), diff(one, one), "equal arrays");

            StructureRules.Rule clamp = StructureRules.requiresMethod("clamp", List.of("int[]"), "void", StructureRules.Caller.HARNESS);
            String edit = "public class Strategy {\n    public void clamp(int[] a) {\n        a[0] = 0;\n    }\n}\n";
            Call call = Call.method("clamp", Call.of(new int[] {1, 5, 9}));
            Print zero = print(Plot.of(1, 1), call, clamp, Wrapper.NONE, edit, "void");
            Print nine = print(Plot.of(1, 1), call, clamp, Wrapper.NONE, edit.replace("a[0] = 0;", "a[0] = 9;"), "void");
            equal("the array you were given ended as [9, 5, 9]; the goal is [0, 5, 9]", diff(zero, nine).get(), "int[] argument");
        });

        kit.test("fingerprint: with several array arguments the message names the argument; String[] and int[][] are compared too", () -> {
            StructureRules.Rule two = StructureRules.requiresMethod("m", List.of("String[]", "int[][]"), "void", StructureRules.Caller.HARNESS);
            Call call = Call.method("m", Call.of(new String[] {"a"}), Call.of(new int[][] {{1}}));
            String source = "public class Strategy {\n    public void m(String[] s, int[][] g) {\n        %s\n    }\n}\n";
            Print none = print(Plot.of(1, 1), call, two, Wrapper.NONE, source.formatted("s[0] = s[0];"), "void");
            Print words = print(Plot.of(1, 1), call, two, Wrapper.NONE, source.formatted("s[0] = \"z\";"), "void");
            Print grid = print(Plot.of(1, 1), call, two, Wrapper.NONE, source.formatted("g[0][0] = 9;"), "void");
            equal("argument 1 ended as [\"z\"]; the goal is [\"a\"]", diff(none, words).get(), "String[]");
            equal("argument 2 ended as [[9]]; the goal is [[1]]", diff(none, grid).get(), "int[][]");
        });

        kit.test("fingerprint: shelf, ledger and counted operations; equal, atMost and ignore judge the counts as the step says", () -> {
            Plot shelf = Plot.of(4, 2).withShelf(3, 1, 2);
            Print sorted = print(shelf, Call.run(), null, Wrapper.STRATEGY_BODY, FixtureSpecs.SORT_REFERENCE, "void");
            Print untouched = print(shelf, Call.run(), null, Wrapper.STRATEGY_BODY, "// nothing\n", "void");
            equal("your shelf ended as [3, 1, 2]; the goal is [1, 2, 3]", diff(sorted, untouched).get(), "shelf");
            Print extra = print(shelf, Call.run(), null, Wrapper.STRATEGY_BODY, FixtureSpecs.SORT_REFERENCE + "shelf.compare(0, 1);\n", "void");
            String more = diff(sorted, extra).get();
            check(more.matches("your code made \\d+ compares; the goal makes \\d+"), "equal: " + more);
            check(diff(sorted, extra, StepDef.Ops.AT_MOST, false, false).get().matches("your code made \\d+ compares; the goal allows at most \\d+"), "atMost");
            equal(Optional.empty(), diff(sorted, extra, StepDef.Ops.IGNORE, false, false), "ignore");
            equal(Optional.empty(), diff(extra, sorted, StepDef.Ops.AT_MOST, false, false), "fewer is within at most");
            check(diff(extra, sorted).isPresent(), "fewer is not equal");
            Print swapped = print(shelf, Call.run(), null, Wrapper.STRATEGY_BODY, FixtureSpecs.SORT_REFERENCE + "shelf.swap(0, 1);\nshelf.swap(0, 1);\n", "void");
            check(diff(sorted, swapped).get().matches("your code made \\d+ swaps; the goal makes \\d+"), "swaps");

            Plot ledger = Plot.of(4, 2).withLedger(1, 2, 3);
            Print probed = print(ledger, Call.run(), null, Wrapper.STRATEGY_BODY, "farm.ledger().probe(0);\n", "void");
            Print idle = print(ledger, Call.run(), null, Wrapper.STRATEGY_BODY, "// nothing\n", "void");
            equal("your code made 1 probe; the goal makes 0", diff(idle, probed).get(), "probes, in the singular");
            equal("your code made 0 probes; the goal makes 1", diff(probed, idle).get(), "probes");
            check(!probed.signature().equals(print(Plot.of(4, 2).withLedger(1, 2, 4), Call.run(), null, Wrapper.STRATEGY_BODY, "// nothing\n", "void").signature()),
                    "the ledger is in the signature");
            check(!sorted.signature().equals(print(Plot.of(4, 2).withShelf(3, 1, 3), Call.run(), null, Wrapper.STRATEGY_BODY, "// nothing\n", "void").signature()),
                    "the shelf is in the signature");
        });
    }
}
