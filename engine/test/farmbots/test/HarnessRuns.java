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
        return COMPILER.compile(wrapper, files(source), Harness.gate(spec, FeatureSet.of(Map.of(), spec.featuresUnlocked())));
    }

    static List<SourceFile> files(String source) {
        return List.of(new SourceFile(Wrapper.STRATEGY_FILE, source));
    }

    static Harness harness(ObjectiveSpec spec, Wrapper wrapper, String source, long seed, long caseDeadlineMillis) {
        PlayerCompiler.Compilation compilation = compile(spec, wrapper, source);
        Gates.passes(compilation);
        return new Harness(spec, compilation, new OutputCap(Limits.MAX_STDOUT_BYTES), Clock.SYSTEM, seed, Hashes.codeHash(wrapper, files(source)),
                caseDeadlineMillis);
    }

    /** The program's verdict on seed, after the rehearsal (as a command runs it). */
    static Harness.Result run(ObjectiveSpec spec, Wrapper wrapper, String source, long seed) {
        Harness harness = harness(spec, wrapper, source, seed, Limits.CASE_DEADLINE_MILLIS);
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
