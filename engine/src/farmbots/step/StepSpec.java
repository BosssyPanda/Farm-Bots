package farmbots.step;

import farmbots.api.Crop;
import farmbots.core.Limits;
import farmbots.harness.Case;
import farmbots.harness.CaseRng;
import farmbots.harness.CaseState;
import farmbots.harness.Check;
import farmbots.harness.CheckResult;
import farmbots.harness.Harness;
import farmbots.harness.ObjectiveSpec;
import farmbots.verify.StructureRules;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;

/**
 * One lesson step as an {@link ObjectiveSpec} (docs/design/u2-step-runs.md section 3.1): 3 mini-cases and one check,
 * {@link #CHECK_ID}. Case 0 and the visible slot (index 3, one past the hidden cases) both draw from
 * {@code CaseRng.forCase(Harness.VISIBLE_SEED, id, 0)}, so the replay the player watches is the first case judged and
 * never changes between runs; cases 1 and 2 draw from the run seed. The step runs the harness twice with the same seed:
 * a {@link #recording} spec stores the author's reference program's {@link Fingerprint} per case and passes, then a
 * {@link #comparing} spec judges the player's program against what was stored. A Tweak or Write that differs fails with
 * the counterexample (the first difference, in words); a Fix fails with the step's authored symptom, whole.
 */
public final class StepSpec implements ObjectiveSpec {
    /** The id of the step's one check, in the verdict after "completes". */
    public static final String CHECK_ID = "matches-goal";
    /** The category its message starts with (rule R5). */
    public static final String CATEGORY = "Wrong result";

    private final StepDef def;
    private final CaseSpecs specs;
    private final Map<String, Fingerprint> goals;
    private final boolean recording;

    private StepSpec(StepDef def, Map<String, Fingerprint> goals, boolean recording) {
        this.def = Objects.requireNonNull(def, "def");
        this.specs = new CaseSpecs(def.cases());
        this.goals = goals;
        this.recording = recording;
    }

    /** A spec that records the reference program's fingerprints and passes every case. */
    public static StepSpec recording(StepDef def) {
        return new StepSpec(def, new HashMap<>(), true);
    }

    /** A spec that judges the player's program against what {@code recorded} stored; recorded must have run first. */
    public static StepSpec comparing(StepSpec recorded) {
        if (!recorded.recording) {
            throw new IllegalArgumentException("only a recording spec holds fingerprints to compare with");
        }
        return new StepSpec(recorded.def, recorded.goals, false);
    }

    /** How many distinct cases the recording holds (tests). */
    public int recorded() {
        return goals.size();
    }

    public StepDef def() {
        return def;
    }

    @Override
    public String id() {
        return def.harnessId();
    }

    @Override
    public int caseCount() {
        return Limits.STEP_CASES;
    }

    @Override
    public int minCases() {
        return Limits.STEP_CASES;
    }

    /** Index 0 and the visible index come from the fixed visible stream; 1 and 2 from the run's. */
    @Override
    public Case makeCase(CaseRng rng, int index) {
        if (index == 0 || index == Harness.visibleIndex(this)) {
            return specs.make(CaseRng.forCase(Harness.VISIBLE_SEED, id(), 0), 0);
        }
        return specs.make(rng, index);
    }

    /**
     * The goal's crops on the case's field, from what the reference run stored, to name the tiles a failed visible run
     * got wrong; null before the reference has run (a recording spec), or when the stored field is not this size.
     */
    @Override
    public Crop[] expectedField(Case kase) {
        if (recording) {
            return null;
        }
        Fingerprint goal = goals.get(Fingerprint.signature(kase.plot(), kase.call()));
        return goal == null ? null : goal.crops();
    }

    @Override
    public List<Check> checks() {
        return List.of(new Check(CHECK_ID, CATEGORY, this::judge));
    }

    @Override
    public List<StructureRules.Rule> structureRules() {
        return specs.structureRules();
    }

    @Override
    public Set<String> featuresUnlocked() {
        return def.features();
    }

    private void judge(CaseState state, CheckResult result) {
        Fingerprint mine = Fingerprint.of(state, specs.returns());
        String key = Fingerprint.signature(state);
        if (recording) {
            goals.put(key, mine);
            result.pass();
            return;
        }
        Fingerprint goal = goals.get(key);
        if (goal == null) {
            throw new StepError("the reference run recorded no fingerprint for " + state.label());
        }
        java.util.Optional<String> difference = Fingerprint.diff(goal, mine, def.ops(), def.comparePosition(), def.compareTicks());
        if (difference.isEmpty()) {
            result.pass();
        } else if (def.kind() == StepDef.Kind.FIX) {
            result.failWhole(def.symptom());
        } else {
            result.fail(difference.get());
        }
    }
}
