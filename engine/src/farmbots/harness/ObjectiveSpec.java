package farmbots.harness;

import farmbots.api.Crop;
import farmbots.core.Limits;
import farmbots.verify.StructureRules;
import java.util.List;
import java.util.Set;

/**
 * What the hidden harness needs to test an objective or a drill (AGENTS.md §5.3, M1 step 4). Step 5
 * generates the real ones from content; the step 4 tests use a two-objective fixture.
 *
 * <p>Case i is makeCase(CaseRng.forCase(seed, id(), i), i): each case draws from its own stream, so a case
 * never depends on the ones before it. The harness generates and checks every case before any player code
 * runs, and refuses a spec it cannot run with {@link SpecError}.
 */
public interface ObjectiveSpec {
    /** The objective's id, as requests name it (Limits.OBJECTIVE_ID_PATTERN); it also seeds each case's stream. */
    String id();

    /** How many hidden cases decide the verdict: Limits.MIN_CASES (rule R2) to Limits.MAX_CASES. */
    int caseCount();

    /**
     * The fewest cases the harness accepts for this spec: rule R2's Limits.MIN_CASES for an objective, Limits.STEP_CASES
     * for a lesson step's 3 mini-cases.
     */
    default int minCases() {
        return Limits.MIN_CASES;
    }

    /** Case index, drawn only from rng. */
    Case makeCase(CaseRng rng, int index);

    /**
     * The visible case (Harness.visibleCase), drawn only from rng: by default made like any case. An objective whose
     * typical cases include ones where a correct program does nothing overrides it, so the field the island replays
     * shows Bossy acting (founder ruling 2026-12-13, "A field where Bossy acts"); its hidden cases keep every edge.
     */
    default Case makeVisibleCase(CaseRng rng, int index) {
        return makeCase(rng, index);
    }

    /** The checks, in the order the verdict lists them (after the harness's own "completes"); at least one. */
    List<Check> checks();

    /** The Gate's structure rules; a HARNESS requiresMethod rule declares a method the cases may call. */
    List<StructureRules.Rule> structureRules();

    /** The feature ids the player may use here (FeatureSet). */
    Set<String> featuresUnlocked();

    /**
     * Player methods to count as reachable besides the ones the harness calls, such as a compareTo the JDK
     * calls back while sorting (lead decision: JDK callbacks are not roots unless an objective says so).
     */
    default List<StructureRules.Root> roots() {
        return List.of();
    }

    /**
     * Whether an Exception the called method throws is an answer the checks judge (CaseState.thrown())
     * rather than a failed case. An Error never is.
     */
    default boolean judgesThrows() {
        return false;
    }

    /**
     * The API methods whose calls the checks count through CaseState.sampledCalls and sampledCallsInLoops, named
     * as StackProbe names them ("Drone.plant"; farmbots.core.ApiMethod lists them). The harness samples every call
     * of these, however many calls a case makes (fix round 1 item 8), so their counts are exact; a check that
     * counts another method's calls fails with IllegalStateException, and a name the API lacks is a SpecError.
     */
    default Set<String> sampledApis() {
        return Set.of();
    }

    /**
     * The field the checks demand at the end of this case, row by row (index y * width + x), or null when the checks
     * name no single right field (see ObjectiveChecks.expectedField). Only the visible case is ever asked, to name the
     * tiles a failed run got wrong.
     */
    default Crop[] expectedField(Case kase) {
        return null;
    }

    /** The one right return value of the case's call, or null when there is none (see ObjectiveChecks.expected). */
    default Object expected(Case kase) {
        return null;
    }
}
