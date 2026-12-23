package farmbots.test;

import farmbots.core.Clock;
import farmbots.core.Limits;
import farmbots.core.OutputCap;
import farmbots.core.Rehearsal;
import farmbots.harness.Harness;
import farmbots.harness.Hashes;
import farmbots.harness.ObjectiveSpec;
import farmbots.verify.FeatureSet;
import farmbots.verify.PlayerCompiler;
import farmbots.verify.SourceFile;
import farmbots.verify.Wrapper;
import java.util.List;
import java.util.Map;

/** Compiles a program through an objective's Gate and runs its hidden cases, the way drill mode wires them. */
final class HarnessRuns {
    static final long SEED = 20261207L;
    private static final PlayerCompiler COMPILER = new PlayerCompiler();

    private HarnessRuns() {
    }

    static PlayerCompiler.Compilation compile(ObjectiveSpec spec, Wrapper wrapper, String source) {
        return compile(spec, wrapper, files(source));
    }

    static PlayerCompiler.Compilation compile(ObjectiveSpec spec, Wrapper wrapper, List<SourceFile> files) {
        return COMPILER.compile(wrapper, files, Harness.gate(spec, FeatureSet.of(Map.of(), spec.featuresUnlocked())));
    }

    static List<SourceFile> files(String source) {
        return List.of(new SourceFile(Wrapper.STRATEGY_FILE, source));
    }

    static Harness harness(ObjectiveSpec spec, Wrapper wrapper, String source, long seed, long caseDeadlineMillis) {
        return harness(spec, wrapper, files(source), seed, caseDeadlineMillis);
    }

    /** A harness over every file of the program (a driver Strategy.java plus the player's own classes). */
    static Harness harness(ObjectiveSpec spec, Wrapper wrapper, List<SourceFile> files, long seed, long caseDeadlineMillis) {
        return harness(spec, wrapper, files, seed, caseDeadlineMillis, Clock.SYSTEM);
    }

    static Harness harness(ObjectiveSpec spec, Wrapper wrapper, List<SourceFile> files, long seed, long caseDeadlineMillis, Clock clock) {
        PlayerCompiler.Compilation compilation = compile(spec, wrapper, files);
        Gates.passes(compilation);
        return new Harness(spec, compilation, new OutputCap(Limits.MAX_STDOUT_BYTES), clock, seed, Hashes.codeHash(wrapper, files), caseDeadlineMillis);
    }

    /** The program's verdict on seed, after the rehearsal (as a command runs it). */
    static Harness.Result run(ObjectiveSpec spec, Wrapper wrapper, String source, long seed) {
        return run(spec, wrapper, files(source), seed);
    }

    static Harness.Result run(ObjectiveSpec spec, Wrapper wrapper, List<SourceFile> files, long seed) {
        Harness harness = harness(spec, wrapper, files, seed, Limits.CASE_DEADLINE_MILLIS);
        Rehearsal.run();
        return harness.run();
    }

    static Harness.Result body(ObjectiveSpec spec, String body) {
        return run(spec, Wrapper.STRATEGY_BODY, body, SEED);
    }

    static Harness.Result file(ObjectiveSpec spec, String source) {
        return run(spec, Wrapper.NONE, source, SEED);
    }
}
