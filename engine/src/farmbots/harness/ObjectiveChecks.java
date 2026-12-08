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

    /** The checks, in the order the verdict lists them; at least one. */
    List<Check> checks();

    /** The API methods whose calls the checks count (see ObjectiveSpec.sampledApis): code beside the checks that read them. */
    default Set<String> sampledApis() {
        return Set.of();
    }
}
