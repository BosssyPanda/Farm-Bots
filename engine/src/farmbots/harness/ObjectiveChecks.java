package farmbots.harness;

import java.util.List;
import java.util.Set;

/**
 * An objective's code half (M1 step 5; AGENTS.md §5.1): how it makes each hidden case and how it judges
 * one. Each island's {@code <Id>Checks} class implements it, in engine/src/farmbots/islands/&lt;island&gt;/;
 * content:gen pairs it with the objective's spec.json (id, case count, features, structure rules, roots)
 * in the generated ContentIndex, which makes the ObjectiveSpec the harness runs. Implementations hold no
 * mutable state: the harness may ask for checks() more than once.
 */
public interface ObjectiveChecks {
    /** Case index, drawn only from rng (see ObjectiveSpec.makeCase). */
    Case makeCase(CaseRng rng, int index);

    /** The visible case, the field the island replays (see ObjectiveSpec.makeVisibleCase); by default made like any case. */
    default Case makeVisibleCase(CaseRng rng, int index) {
        return makeCase(rng, index);
    }

    /** The checks, in the order the verdict lists them; at least one. */
    List<Check> checks();

    /** The API methods whose calls the checks count (see ObjectiveSpec.sampledApis): code beside the checks that read them. */
    default Set<String> sampledApis() {
        return Set.of();
    }

    /**
     * The one right return value of the case's call, for the run reply's visible call (run.call.expected; founder
     * ruling 2026-12-13, the results board): boxed as the method's declared return type says (Integer for int,
     * Long, Boolean, Double, String). Null when the checks name no single right value: Strategy.run, a void method,
     * an array (until the board's design says how one shows), or an answer that many values satisfy. Computed by
     * the same code the checks judge with, so the two cannot disagree; runs no player code.
     */
    default Object expected(Case kase) {
        return null;
    }
}
