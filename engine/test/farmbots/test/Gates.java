package farmbots.test;

import static farmbots.test.TestKit.check;
import static farmbots.test.TestKit.equal;

import farmbots.core.Diagnostic;
import farmbots.core.Status;
import farmbots.verify.AllowList;
import farmbots.verify.FeatureSet;
import farmbots.verify.Gate;
import farmbots.verify.PlayerCompiler;
import farmbots.verify.SourceFile;
import farmbots.verify.StructureRules;
import farmbots.verify.Wrapper;
import java.util.List;
import java.util.Map;
import java.util.Set;

/** Compiles player code through a Gate for the verify tests, and reads the result. */
final class Gates {
    /** No registry and nothing unlocked: what run mode wires until step 5. */
    static final FeatureSet NOTHING_UNLOCKED = FeatureSet.of(Map.of(), Set.of());
    /** The run-mode Gate: the standard allowlist, nothing unlocked, no structure rules. */
    static final Gate STANDARD = new Gate(AllowList.STANDARD, NOTHING_UNLOCKED, List.of());
    private static final PlayerCompiler COMPILER = new PlayerCompiler();

    private Gates() {
    }

    static Gate unlocking(Map<String, FeatureSet.Unlock> registry, Set<String> unlocked) {
        return new Gate(AllowList.STANDARD, FeatureSet.of(registry, unlocked), List.of());
    }

    static Gate withRules(StructureRules.Rule... rules) {
        return new Gate(AllowList.STANDARD, NOTHING_UNLOCKED, List.of(rules));
    }

    static PlayerCompiler.Compilation body(String body) {
        return body(STANDARD, body);
    }

    static PlayerCompiler.Compilation body(Gate gate, String body) {
        return COMPILER.compile(Wrapper.STRATEGY_BODY, List.of(new SourceFile(Wrapper.STRATEGY_FILE, body)), gate);
    }

    static PlayerCompiler.Compilation files(SourceFile... files) {
        return files(STANDARD, files);
    }

    static PlayerCompiler.Compilation files(Gate gate, SourceFile... files) {
        return COMPILER.compile(Wrapper.NONE, List.of(files), gate);
    }

    /** Strategy.java with the given members besides run(Drone, Farm), whose body is runBody. */
    static SourceFile strategy(String runBody, String members) {
        return new SourceFile(Wrapper.STRATEGY_FILE, "public class Strategy {\n    public void run(Drone drone, Farm farm) {\n" + runBody
                + "    }\n" + members + "}\n");
    }

    /** The compilation must be a gate_error; returns its first (primary) diagnostic. */
    static Diagnostic denied(PlayerCompiler.Compilation compilation) {
        equal(Status.GATE_ERROR, compilation.status(), "status (diagnostics " + compilation.diagnostics() + ")");
        check(!compilation.diagnostics().isEmpty(), "a gate_error has diagnostics");
        check(compilation.classes().isEmpty(), "a gate_error has no classes");
        return compilation.diagnostics().get(0);
    }

    /**
     * The compilation's first diagnostic must be the rule at line:col of Strategy.java; line and col 0 mean a refusal about the
     * whole program (something missing), which has no place and so no file.
     */
    static Diagnostic denied(PlayerCompiler.Compilation compilation, String rule, int line, int col) {
        Diagnostic first = denied(compilation);
        equal(rule, first.code(), "rule (" + first + ")");
        equal(line + ":" + col, first.line() + ":" + first.col(), "position (" + first + ")");
        if (line == 0) {
            check(first.file() == null && first.endLine() == 0 && first.endCol() == 0, "a refusal without a place has no file and no end (" + first + ")");
        }
        return first;
    }

    /** The compilation must pass javac and the Gate. */
    static void passes(PlayerCompiler.Compilation compilation) {
        equal(Status.OK, compilation.status(), "status (diagnostics " + compilation.diagnostics() + ")");
        check(compilation.ok() && compilation.diagnostics().isEmpty(), "ok without diagnostics");
    }
}
