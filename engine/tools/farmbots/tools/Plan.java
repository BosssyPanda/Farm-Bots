package farmbots.tools;

import farmbots.cli.MiniJson;
import farmbots.verify.SourceFile;
import farmbots.verify.Wrapper;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Objects;

/**
 * What content:lint or content:verify asks the content tool to check (scripts/content/tool.mjs writes it from
 * the loaded content): how many seeds each kind of program runs, and each objective's programs with what each
 * must do.
 *
 * <pre>
 * {"pass": "first", "seeds": 50, "otherSeeds": 50, "jvmSeeds": 3,
 *  "objectives": [{"id": "first-sprout", "wrapper": "strategy-body",
 *    "programs": [{"name": "fakes/two-tiles", "role": "fake", "expect": "targets-planted",
 *                  "files": [{"name": "Strategy.java", "content": "..."}]}]}]}
 * </pre>
 *
 * The solution runs seeds seeds (rule R4); the starter, variants and fakes run the first otherSeeds of them;
 * the first jvmSeeds of them also run in a second JVM, whose verdicts must match byte for byte. The pass says
 * which content rules apply (scripts/content/lib.mjs CONTENT_PASS; user ruling 2026-12-08): the deep pass adds
 * the coverage rule, under which every check must be some starter's or fake's expected failure.
 */
public record Plan(Pass pass, int seeds, int otherSeeds, int jvmSeeds, List<Objective> objectives, List<Step> steps) {
    static final int MAX_SEEDS = 1000;

    public Plan {
        Objects.requireNonNull(pass, "pass");
        if (seeds < 1 || seeds > MAX_SEEDS) {
            throw new IllegalArgumentException("seeds must be 1 to " + MAX_SEEDS + ", not " + seeds);
        }
        if (otherSeeds < 1 || otherSeeds > seeds || jvmSeeds < 0 || jvmSeeds > otherSeeds) {
            throw new IllegalArgumentException("the plan needs 1 <= otherSeeds <= seeds and 0 <= jvmSeeds <= otherSeeds, not otherSeeds "
                    + otherSeeds + " and jvmSeeds " + jvmSeeds);
        }
        objectives = List.copyOf(objectives);
        steps = List.copyOf(steps);
    }

    /** A plan with no lesson steps. */
    public Plan(Pass pass, int seeds, int otherSeeds, int jvmSeeds, List<Objective> objectives) {
        this(pass, seeds, otherSeeds, jvmSeeds, objectives, List.of());
    }

    /** The content passes: the first full pass, and the deeper pass with the anti-shortcut rules (user ruling 2026-12-08). */
    public enum Pass {
        FIRST, DEEP;

        public static Pass parse(String text) {
            for (Pass pass : values()) {
                if (pass.name().toLowerCase(Locale.ROOT).equals(text)) {
                    return pass;
                }
            }
            throw new IllegalArgumentException("pass must be first or deep, not " + text);
        }
    }

    /** The kinds of program an objective folder holds (AGENTS.md §5.1). */
    public enum Role {
        SOLUTION, STARTER, VARIANT, FAKE;

        public static Role parse(String text) {
            for (Role role : values()) {
                if (role.name().toLowerCase(Locale.ROOT).equals(text)) {
                    return role;
                }
            }
            throw new IllegalArgumentException("role must be solution, starter, variant or fake, not " + text);
        }
    }

    /**
     * What a program must do: pass on every seed; fail the named check on every seed; or be refused by the Gate
     * with the named finding code ("gate:requires-nested-loop").
     */
    public record Expect(String check, String gateCode) {
        static final String PASS = "pass";
        static final String GATE_PREFIX = "gate:";

        public Expect {
            if (check != null && gateCode != null) {
                throw new IllegalArgumentException("a program fails a check or the Gate, not both");
            }
        }

        public static Expect parse(String text) {
            Objects.requireNonNull(text, "expect");
            if (text.equals(PASS)) {
                return new Expect(null, null);
            }
            if (text.startsWith(GATE_PREFIX)) {
                String code = text.substring(GATE_PREFIX.length());
                if (code.isEmpty()) {
                    throw new IllegalArgumentException("expect gate: needs a finding code");
                }
                return new Expect(null, code);
            }
            if (text.isEmpty()) {
                throw new IllegalArgumentException("expect must be pass, a check id or gate:<code>");
            }
            return new Expect(text, null);
        }

        public boolean passes() {
            return check == null && gateCode == null;
        }

        @Override
        public String toString() {
            return passes() ? PASS : gateCode != null ? GATE_PREFIX + gateCode : check;
        }
    }

    /** One program: its folder relative to the objective's (such as fakes/two-tiles), its role, what it must do, its files. */
    public record Program(String name, Role role, Expect expect, List<SourceFile> files) {
        public Program {
            Objects.requireNonNull(name, "name");
            Objects.requireNonNull(role, "role");
            Objects.requireNonNull(expect, "expect");
            files = List.copyOf(files);
            if (files.isEmpty()) {
                throw new IllegalArgumentException(name + " has no files");
            }
            if ((role == Role.SOLUTION || role == Role.VARIANT) != expect.passes()) {
                throw new IllegalArgumentException(name + ": a solution or variant must pass, and a starter or fake must fail");
            }
        }
    }

    /** The kinds of program a step folder holds besides its reference (which the engine's StepIndex carries): what the player first sees, other right answers, wrong ones. */
    public enum StepRole {
        GIVEN, VARIANT, FAKE;

        public static StepRole parse(String text) {
            for (StepRole role : values()) {
                if (role.name().toLowerCase(Locale.ROOT).equals(text)) {
                    return role;
                }
            }
            throw new IllegalArgumentException("a step program's role must be given, variant or fake, not " + text);
        }

        /** Whether the program must pass: a variant does; the given program and a fake must not. */
        public boolean mustPass() {
            return this == VARIANT;
        }
    }

    /** One step program: its name (given, variants/x, fakes/y), role and files (the whole program as the player would submit it). */
    public record StepProgram(String name, StepRole role, List<SourceFile> files, String fails) {
        /** How a fake may be meant to fail (step.json's fakes[].fails): by end state, or refused before the program runs. */
        public static final List<String> FAILS = List.of("matches-goal", "compile", "too-long", "gate");

        public StepProgram {
            Objects.requireNonNull(name, "name");
            Objects.requireNonNull(role, "role");
            files = List.copyOf(files);
            if (files.isEmpty()) {
                throw new IllegalArgumentException(name + " has no files");
            }
            if (fails != null && (role != StepRole.FAKE || !FAILS.contains(fails))) {
                throw new IllegalArgumentException(name + ": fails is for a fake and is one of " + String.join(", ", FAILS) + ", not " + fails);
            }
        }

        /** A program whose failure may be any: the given program, a variant, or a fake with no stated way to fail. */
        public StepProgram(String name, StepRole role, List<SourceFile> files) {
            this(name, role, files, null);
        }
    }

    /** A lesson step to check: its id (the engine's StepIndex holds the rest, reference included) and its programs. */
    public record Step(String id, List<StepProgram> programs) {
        public Step {
            Objects.requireNonNull(id, "id");
            programs = List.copyOf(programs);
        }
    }

    public record Objective(String id, Wrapper wrapper, List<Program> programs) {
        public Objective {
            Objects.requireNonNull(id, "id");
            Objects.requireNonNull(wrapper, "wrapper");
            programs = List.copyOf(programs);
            long solutions = programs.stream().filter(program -> program.role() == Role.SOLUTION).count();
            if (solutions != 1) {
                throw new IllegalArgumentException(id + " needs exactly one solution, not " + solutions);
            }
        }

        public Program solution() {
            for (Program program : programs) {
                if (program.role() == Role.SOLUTION) {
                    return program;
                }
            }
            throw new IllegalStateException(id + " has no solution");
        }
    }

    /** Reads a plan; IllegalArgumentException names the first problem. */
    public static Plan parse(String json) throws MiniJson.ParseException {
        Map<?, ?> plan = object(MiniJson.parse(json), "the plan");
        // No default: a plan without its pass is refused, so no run gets the first pass's rules silently.
        Pass pass = Pass.parse(string(plan, "pass"));
        List<Objective> objectives = new ArrayList<>();
        for (Object item : list(plan.get("objectives"), "objectives")) {
            Map<?, ?> objective = object(item, "an objective");
            String id = string(objective, "id");
            Wrapper wrapper = Wrapper.fromWire(string(objective, "wrapper"))
                    .orElseThrow(() -> new IllegalArgumentException(id + ": wrapper must be strategy-body or none"));
            List<Program> programs = new ArrayList<>();
            for (Object entry : list(objective.get("programs"), id + ": programs")) {
                Map<?, ?> program = object(entry, id + ": a program");
                List<SourceFile> files = new ArrayList<>();
                for (Object file : list(program.get("files"), id + ": files")) {
                    Map<?, ?> source = object(file, id + ": a file");
                    files.add(new SourceFile(string(source, "name"), string(source, "content")));
                }
                programs.add(new Program(string(program, "name"), Role.parse(string(program, "role")), Expect.parse(string(program, "expect")), files));
            }
            objectives.add(new Objective(id, wrapper, programs));
        }
        List<Step> steps = new ArrayList<>();
        if (plan.containsKey("steps")) {
            for (Object item : list(plan.get("steps"), "steps")) {
                Map<?, ?> step = object(item, "a step");
                String id = string(step, "id");
                List<StepProgram> programs = new ArrayList<>();
                for (Object entry : list(step.get("programs"), id + ": programs")) {
                    Map<?, ?> program = object(entry, id + ": a program");
                    List<SourceFile> files = new ArrayList<>();
                    for (Object file : list(program.get("files"), id + ": files")) {
                        Map<?, ?> source = object(file, id + ": a file");
                        files.add(new SourceFile(string(source, "name"), string(source, "content")));
                    }
                    Object fails = program.get("fails");
                    if (fails != null && !(fails instanceof String)) {
                        throw new IllegalArgumentException(id + ": fails must be a string");
                    }
                    programs.add(new StepProgram(string(program, "name"), StepRole.parse(string(program, "role")), files, (String) fails));
                }
                steps.add(new Step(id, programs));
            }
        }
        return new Plan(pass, count(plan, "seeds"), count(plan, "otherSeeds"), count(plan, "jvmSeeds"), objectives, steps);
    }

    // The readers below are shared with KeyPlan.

    static Map<?, ?> object(Object value, String what) {
        if (value instanceof Map<?, ?> map) {
            return map;
        }
        throw new IllegalArgumentException(what + " must be a JSON object");
    }

    static List<?> list(Object value, String what) {
        if (value instanceof List<?> items) {
            return items;
        }
        throw new IllegalArgumentException(what + " must be a list");
    }

    static String string(Map<?, ?> fields, String key) {
        if (fields.get(key) instanceof String text) {
            return text;
        }
        throw new IllegalArgumentException(key + " must be a string");
    }

    static int count(Map<?, ?> fields, String key) {
        if (fields.get(key) instanceof Long number && number >= 0 && number <= Integer.MAX_VALUE) {
            return number.intValue();
        }
        throw new IllegalArgumentException(key + " must be a whole number");
    }
}
