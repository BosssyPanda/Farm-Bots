package farmbots.cli;

import farmbots.core.Clock;
import farmbots.core.Diagnostic;
import farmbots.core.Envelope;
import farmbots.core.EnvelopeSink;
import farmbots.core.Halter;
import farmbots.core.Limits;
import farmbots.harness.Harness;
import farmbots.harness.Hashes;
import farmbots.harness.ObjectiveSpec;
import farmbots.harness.SpecError;
import farmbots.verify.FeatureSet;
import farmbots.verify.PlayerCompiler;
import java.io.PrintStream;
import java.util.List;
import java.util.Map;

/**
 * {@code Main drill <request.json>}, the M1 step 4 stub (AGENTS.md §5.2 drill budget 3 s / 6 s, §5.3,
 * §5.5): looks the request's objectiveId up in the registry of objective specs, compiles the files
 * through that objective's Gate (Harness.gate: its structure rules and roots, its unlocked features), runs
 * its hidden cases (Harness) and writes one envelope with the verdict and no run part: a drill shows a
 * verdict, not a replay, so player output stays in the cap. Everything else is as in run mode
 * (EngineCommand): the pins, the watchdog, the rehearsal and marker line, infra_error.
 *
 * <p>The seed comes from the run id (Hashes.seedFor): the runner gets fresh cases with each new run id,
 * and the same run id gives the same verdict bytes. At the deadline the harness stops the running case at
 * its next engine call and the run is time_limit with the cases done so far; at the deadline plus the
 * grace the watchdog writes the harness's partial verdict itself and halts (D10). An objective missing
 * from the registry is a request error; an objective the harness cannot run (SpecError) is an engine
 * error. Main passes the generated content registry (Content.registry() and Content.features(), M1 step 5).
 */
public final class DrillCommand extends EngineCommand {
    static final String MODE = "drill";

    private final Map<String, ObjectiveSpec> registry;
    private final Map<String, FeatureSet.Unlock> features;
    /** Set by the watchdog at the deadline; a harness built after it starts expired. */
    private volatile boolean expired;
    private volatile Harness harness;

    /** As RunCommand's constructor; registry maps each objective id the engine can drill to its spec; no feature registry. */
    public DrillCommand(Clock clock, JvmStart jvmStart, EnvelopeSink sink, PrintStream errors, Halter halter, long deadlineMillis,
            long graceMillis, Map<String, ObjectiveSpec> registry) {
        this(clock, jvmStart, sink, errors, halter, deadlineMillis, graceMillis, registry, Map.of());
    }

    /**
     * As above, with the feature registry (Content.features()): a locked feature's Gate message names the
     * objective and island that unlock it.
     */
    public DrillCommand(Clock clock, JvmStart jvmStart, EnvelopeSink sink, PrintStream errors, Halter halter, long deadlineMillis,
            long graceMillis, Map<String, ObjectiveSpec> registry, Map<String, FeatureSet.Unlock> features) {
        super(MODE, clock, jvmStart, sink, errors, halter, deadlineMillis, graceMillis);
        this.registry = Map.copyOf(registry);
        this.features = Map.copyOf(features);
    }

    @Override
    Envelope run(RunRequest parsed) {
        ObjectiveSpec spec = registry.get(parsed.objectiveId());
        if (spec == null) {
            return infra(REQUEST_CODE, "the request names an objective this engine has no drill for");
        }
        PlayerCompiler.Compilation compilation = compile(parsed, Harness.gate(spec, FeatureSet.of(features, spec.featuresUnlocked())));
        if (!compilation.ok()) {
            // gate_error or compile_error, with its diagnostics; no cases run.
            return finished(compilation.status(), compilation.diagnostics(), null, null);
        }
        Harness created;
        try {
            created = new Harness(spec, compilation, output(), clock(), Hashes.seedFor(parsed.runId()),
                    Hashes.codeHash(parsed.wrapper(), parsed.files()), Limits.CASE_DEADLINE_MILLIS);
        } catch (SpecError e) {
            return infra(ENGINE_CODE, "the objective cannot be run: " + e.getMessage());
        }
        harness = created;
        if (expired) {
            // The deadline passed while the program compiled: no case starts.
            created.expire();
        }
        Harness.Result result;
        try {
            result = captured(created::run);
        } catch (SpecError e) {
            return infra(ENGINE_CODE, "the objective cannot judge the program: " + e.getMessage());
        }
        return finished(result.status(), result.diagnostics(), null, result.verdict() == null ? null : result.verdict().toJson());
    }

    @Override
    void expire() {
        expired = true;
        Harness running = harness;
        if (running != null) {
            running.expire();
        }
    }

    /** The harness's partial verdict (D10); before the harness exists, no verdict. */
    @Override
    Envelope timeLimit() {
        Harness running = harness;
        if (running == null) {
            return timedOut(List.of(Diagnostic.engine("time-limit", NOT_STARTED)), null, null);
        }
        return timedOut(List.of(), null, running.timeLimitVerdict().toJson());
    }
}
