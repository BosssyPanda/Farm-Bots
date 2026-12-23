package farmbots.test;

import static farmbots.test.TestKit.check;
import static farmbots.test.TestKit.equal;
import static farmbots.test.TestKit.thrown;

import farmbots.content.Content;
import farmbots.content.ContentObjective;
import farmbots.core.Status;
import farmbots.harness.Case;
import farmbots.harness.CaseRng;
import farmbots.harness.Check;
import farmbots.harness.Harness;
import farmbots.harness.ObjectiveChecks;
import farmbots.harness.ObjectiveSpec;
import farmbots.verify.PlayerCompiler;
import farmbots.verify.SourceFile;
import farmbots.verify.StructureRules;
import farmbots.verify.Wrapper;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.List;
import java.util.Set;
import java.util.stream.Stream;

/**
 * The generated content registry as the engine uses it (M1 step 5a): ContentIndex (content:gen's Java half)
 * agrees with farmbots.api.Crop, lists the ported objectives in curriculum order, and each objective pairs
 * its spec.json data with its island's Checks class; drill mode and run mode's Gate read it through Content.
 * The real content lives under the farmbots.content.root system property (scripts/engine-test.mjs sets it).
 */
final class ContentTests {
    private ContentTests() {
    }

    /** The content root (the repo's content/ folder). */
    static Path contentRoot() {
        String root = System.getProperty("farmbots.content.root");
        if (root == null) {
            throw new IllegalStateException("farmbots.content.root is not set; scripts/engine-test.mjs sets it");
        }
        return Path.of(root);
    }

    /** Every .java file of an objective's program folder (such as solution/), in file-name order: a driver Strategy.java and the player's own classes. */
    static List<SourceFile> program(ContentObjective objective, String folder) {
        Path directory = contentRoot().resolve("islands").resolve(objective.island()).resolve("objectives").resolve(objective.id()).resolve(folder);
        return programFiles(directory);
    }

    /** Every .java file directly in the directory, sorted by file name; at least one is required. */
    static List<SourceFile> programFiles(Path directory) {
        List<SourceFile> files = new ArrayList<>();
        try (Stream<Path> listing = Files.list(directory)) {
            for (Path file : listing.filter(path -> path.getFileName().toString().endsWith(".java")).sorted().toList()) {
                files.add(new SourceFile(file.getFileName().toString(), Files.readString(file, StandardCharsets.UTF_8)));
            }
        } catch (IOException e) {
            throw new IllegalStateException("cannot read " + directory, e);
        }
        if (files.isEmpty()) {
            throw new IllegalStateException("no .java file in " + directory);
        }
        return List.copyOf(files);
    }

    /** The text of the program's only file (Strategy.java), for the single-file strategy-body objectives. */
    static String single(List<SourceFile> files) {
        if (files.size() != 1) {
            throw new IllegalStateException("expected one file, found " + files.stream().map(SourceFile::name).toList());
        }
        return files.get(0).content();
    }

    static ContentObjective objective(String id) {
        for (ContentObjective objective : Content.objectives()) {
            if (objective.id().equals(id)) {
                return objective;
            }
        }
        throw new IllegalStateException("no objective " + id + " in ContentIndex");
    }

    static void register(TestKit kit) {
        kit.test("content: ContentIndex's crops are farmbots.api.Crop's, names and grow ticks in order (content:gen read Crop.java)", () -> {
            equal(List.of(), Content.problems(), "problems between the generated index and the engine");
        });

        kit.test("content: the registry holds the exemplars in curriculum order, with their islands and spec data", () -> {
            List<String> ids = new ArrayList<>();
            for (ContentObjective objective : Content.objectives()) {
                ids.add(objective.island() + "/" + objective.id());
            }
            check(ids.containsAll(List.of("home-farm/first-sprout", "home-farm/sweep-the-field", "home-farm/harvest-til-done")), "ids: " + ids);
            check(ids.indexOf("home-farm/first-sprout") < ids.indexOf("home-farm/sweep-the-field"), "first-sprout comes first: " + ids);
            ContentObjective sweep = objective("sweep-the-field");
            equal(20, sweep.caseCount(), "caseCount from spec.json");
            equal(List.of(StructureRules.requiresNestedLoop()), sweep.structureRules(), "structure rules from spec.json");
            equal(Set.of(), sweep.featuresUnlocked(), "Home Farm unlocks no Java feature");
            equal(false, sweep.judgesThrows(), "judgesThrows");
            equal(List.of(), sweep.roots(), "roots");
            equal(List.of("completes", "every-tile-planted", "nested-loops-used"), checkIds(sweep), "checks from SweepTheFieldChecks");
            // Fix round 1 item 8: each checks class declares the API methods whose calls its checks count, so every call is sampled.
            equal(Set.of("Drone.plant"), sweep.sampledApis(), "sweep-the-field counts its plants");
            equal(Set.of("Drone.harvest"), objective("harvest-til-done").sampledApis(), "harvest-til-done counts its harvests");
            equal(Set.of(), objective("first-sprout").sampledApis(), "first-sprout counts no calls");
            equal(Content.objectives().size(), Content.registry().size(), "one registry entry per objective");
        });

        kit.test("content: each exemplar's reference passes its hidden cases, and its starter fails", () -> {
            for (String id : List.of("first-sprout", "harvest-til-done", "sweep-the-field")) {
                ContentObjective objective = objective(id);
                Harness.Result reference = HarnessRuns.body(objective, single(program(objective, "solution")));
                equal(Status.OK, reference.status(), id + " reference status");
                check(reference.verdict().passed(), id + " reference passes: " + reference.verdict().toJson());
            }
            ContentObjective sprout = objective("first-sprout");
            check(!HarnessRuns.body(sprout, single(program(sprout, "starter"))).verdict().passed(), "first-sprout's starter fails");
            ContentObjective sweep = objective("sweep-the-field");
            PlayerCompiler.Compilation starter = HarnessRuns.compile(sweep, Wrapper.STRATEGY_BODY, single(program(sweep, "starter")));
            equal(Status.GATE_ERROR, starter.status(), "sweep-the-field's starter fails the nested-loop rule");
            equal("requires-nested-loop", starter.diagnostics().get(0).code(), "its finding");
        });

        kit.test("content: program loads every .java file of a folder in file-name order, and the harness runs the several files", () -> {
            ContentObjective factorial = objective("recursive-factorial");
            List<SourceFile> shipped = program(factorial, "solution");
            equal(List.of("Strategy.java"), shipped.stream().map(SourceFile::name).toList(), "a single-file objective loads its one file");
            Path folder = Files.createTempDirectory("farmbots-multi-file-");
            try {
                Files.writeString(folder.resolve("Strategy.java"), "public class Strategy {\n    public int factorial(int n) {\n"
                        + "        return Helper.factorial(n);\n    }\n}\n", StandardCharsets.UTF_8);
                Files.writeString(folder.resolve("Helper.java"), "public class Helper {\n    public static int factorial(int n) {\n        if (n == 0) {\n"
                        + "            return 1;\n        }\n        return n * factorial(n - 1);\n    }\n}\n", StandardCharsets.UTF_8);
                Files.writeString(folder.resolve("notes.txt"), "not Java", StandardCharsets.UTF_8);
                List<SourceFile> files = programFiles(folder);
                equal(List.of("Helper.java", "Strategy.java"), files.stream().map(SourceFile::name).toList(), "both files, by file name, nothing else");
                Harness.Result result = HarnessRuns.run(factorial, Wrapper.NONE, files, HarnessRuns.SEED);
                equal(Status.OK, result.status(), "two-file status");
                check(result.verdict().passed(), "the split reference passes: " + result.verdict().toJson());
                Harness.Result reference = HarnessRuns.run(factorial, Wrapper.NONE, shipped, HarnessRuns.SEED);
                check(reference.verdict().passed(), "the shipped single-file reference still passes: " + reference.verdict().toJson());
            } finally {
                try (Stream<Path> leftovers = Files.list(folder)) {
                    for (Path file : leftovers.toList()) {
                        Files.deleteIfExists(file);
                    }
                }
                Files.deleteIfExists(folder);
            }
        });

        kit.test("content: every objective shows its own hand-picked visible case, but for the 10 whose drawn one is as clear", () -> {
            // The visible case is what a beginner sees after Run: small numbers to check in the head, a case the start code gets wrong and
            // never an edge case (2026-12-24; content:verify holds the start code to it). These show their case caseCount, drawn from the
            // visible seed; every other objective picks one in makeVisibleCase.
            List<String> drawn = new ArrayList<>();
            for (ObjectiveSpec spec : Content.registry().values()) {
                int index = spec.caseCount();
                equal(index, Harness.visibleIndex(spec), spec.id() + ": the visible index");
                String visible = Harness.visibleCase(spec).label();
                equal(spec.makeVisibleCase(CaseRng.forCase(Harness.VISIBLE_SEED, spec.id(), index), index).label(), visible,
                        spec.id() + ": the visible case is makeVisibleCase " + index + " of the visible seed");
                if (spec.makeCase(CaseRng.forCase(Harness.VISIBLE_SEED, spec.id(), index), index).label().equals(visible)) {
                    drawn.add(spec.id());
                }
            }
            drawn.sort(null);
            equal(List.of("cloud-stack", "database-matcher", "first-sprout", "packet-path", "recursive-factorial", "split-the-network", "the-long-rows",
                    "topology-pick", "warehouse-load", "wire-it-up"), drawn, "the objectives that show their case caseCount");
            // Both sort objectives pin a one-stall shelf at case 0; the visible shelf always has stalls to sort.
            for (String id : List.of("tidy-the-stalls", "pick-the-best")) {
                int stalls = Harness.visibleCase(objective(id)).plot().shelf().length;
                check(stalls >= 2, id + ": the visible shelf holds " + stalls + " stalls");
            }
        });

        kit.test("content: an objective declares a HARNESS requiresMethod rule exactly when its cases call a method, which content:gen's kind reads", () -> {
            for (ObjectiveSpec spec : Content.registry().values()) {
                boolean declared = spec.structureRules().stream().anyMatch(rule -> rule.caller() == StructureRules.Caller.HARNESS);
                // Cases 0 to caseCount - 1 of the visible seed are hidden cases; case caseCount is the visible case.
                for (int index = 0; index <= spec.caseCount(); index++) {
                    Case kase = spec.makeCase(CaseRng.forCase(Harness.VISIBLE_SEED, spec.id(), index), index);
                    equal(!kase.call().isRun(), declared,
                            spec.id() + " case " + index + ": a HARNESS rule (kind \"method\" in challenges.generated.json) exactly when the case calls a method");
                }
            }
        });

        kit.test("content: a method challenge's visible case calls the first method its HARNESS rules declare, which content:gen's visibleCall names", () -> {
            for (ObjectiveSpec spec : Content.registry().values()) {
                StructureRules.Rule first = spec.structureRules().stream().filter(rule -> rule.caller() == StructureRules.Caller.HARNESS).findFirst().orElse(null);
                if (first == null) {
                    continue;
                }
                // The results board names this method before any run (lib/content/challenges.generated.json, visibleCall).
                equal(first.target(), Harness.visibleCase(spec).call().name(),
                        spec.id() + ": the visible case calls the first HARNESS requiresMethod method; list the one it calls first in spec.json");
            }
        });

        kit.test("content: sweep-the-field pins its extremes on every seed: case 0 is the 3 by 2 field, case 1 the 8 by 6", () -> {
            // Fix round 1 item 5 (finding 11): with every size random, a run could miss the largest field, where a fake that
            // plants its first rows from nested loops and the rest from one flat loop shows most.
            ContentObjective sweep = objective("sweep-the-field");
            for (long seed : new long[] {1L, 987_654_321L}) {
                equal("the 3 by 2 field", sweep.makeCase(CaseRng.forCase(seed, sweep.id(), 0), 0).label(), "case 0 on seed " + seed);
                equal("the 8 by 6 field", sweep.makeCase(CaseRng.forCase(seed, sweep.id(), 1), 1).label(), "case 1 on seed " + seed);
            }
        });

        kit.test("content: a ContentObjective hands over its spec data and its checks class's cases and checks", () -> {
            Check only = new Check("only", "Only", (state, result) -> result.pass());
            ObjectiveChecks checks = new ObjectiveChecks() {
                @Override
                public Case makeCase(CaseRng rng, int index) {
                    return new Case("case " + index, farmbots.core.Plot.of(1, 1), farmbots.harness.Call.run());
                }

                @Override
                public List<Check> checks() {
                    return List.of(only);
                }

                @Override
                public Set<String> sampledApis() {
                    return Set.of("Farm.tileAt");
                }
            };
            ContentObjective objective = new ContentObjective("tiny", "home-farm", 12, Set.of("java.arraylist"), List.of(), List.of(), true, checks);
            equal("tiny", objective.id(), "id");
            equal("home-farm", objective.island(), "island");
            equal(12, objective.caseCount(), "caseCount");
            equal(Set.of("java.arraylist"), objective.featuresUnlocked(), "features");
            equal(true, objective.judgesThrows(), "judgesThrows");
            equal(List.of(only), objective.checks(), "checks");
            equal(Set.of("Farm.tileAt"), objective.sampledApis(), "sampled API methods");
            equal("case 3", objective.makeCase(CaseRng.forCase(1, "tiny", 3), 3).label(), "cases");
            thrown(NullPointerException.class, () -> new ContentObjective("tiny", "home-farm", 12, Set.of(), List.of(), List.of(), false, null));
            thrown(IllegalStateException.class, () -> Content.registry(List.of(objective, objective)));
        });

        kit.test("content: run mode's Gate for an objective uses its unlocked features; an unknown objective unlocks nothing", () -> {
            String usesList = "ArrayList<Integer> seen = new ArrayList<Integer>();\nseen.add(drone.x());\n";
            for (String id : List.of("first-sprout", "no-such-objective")) {
                PlayerCompiler.Compilation compiled = Gates.body(Content.runGate(id), usesList);
                equal(Status.GATE_ERROR, compiled.status(), id + ": ArrayList is locked on Home Farm and for unknown objectives");
            }
            check(Content.catalogHash().matches("[0-9a-f]{64}"), "catalogHash is a SHA-256: " + Content.catalogHash());
        });
    }

    static List<String> checkIds(ObjectiveSpec spec) {
        List<String> ids = new ArrayList<>(List.of(Harness.COMPLETES));
        for (Check check : spec.checks()) {
            ids.add(check.id());
        }
        return ids;
    }
}
