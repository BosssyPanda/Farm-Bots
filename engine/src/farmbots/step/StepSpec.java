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
import java.util.function.Supplier;

/**
 * One lesson step as an {@link ObjectiveSpec} (docs/design/u2-step-runs.md section 3.1): 3 mini-cases and one check,
 * {@link #CHECK_ID}. Case 0 and the visible slot (index 3, one past the hidden cases) both draw from
 * {@code CaseRng.forCase(Harness.VISIBLE_SEED, id, 0)}, so the replay the player watches is the first case judged and
 * never changes between runs; cases 1 and 2 draw from the run seed. The step runs the harness twice with the same seed:
 * a {@link #recording} spec stores the author's reference program's {@link Fingerprint} per case and passes, then a
 * {@link #comparing} spec judges the player's program against what was stored. A Tweak or Write that differs fails with
 * the counterexample (the first difference, in words); a Fix fails with the step's authored symptom, whole, while the player's program still does what the given program does on that case, and with the counterexample otherwise.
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
    /** A Fix's given program, as fingerprints per case, made on first use; null when nobody can run it (the symptom then stands). */
    private final Supplier<Map<String, Fingerprint>> given;

    private StepSpec(StepDef def, Map<String, Fingerprint> goals, boolean recording, Supplier<Map<String, Fingerprint>> given) {
        this.def = Objects.requireNonNull(def, "def");
        this.specs = new CaseSpecs(def.cases());
        this.goals = goals;
        this.recording = recording;
        this.given = given;
    }

    /** A spec that records the reference program's fingerprints and passes every case. */
    public static StepSpec recording(StepDef def) {
        return new StepSpec(def, new HashMap<>(), true, null);
    }

    /** A spec that judges the player's program against what {@code recorded} stored; recorded must have run first. */
    public static StepSpec comparing(StepSpec recorded) {
        if (!recorded.recording) {
            throw new IllegalArgumentException("only a recording spec holds fingerprints to compare with");
        }
        return new StepSpec(recorded.def, recorded.goals, false, null);
    }

    /**
     * As {@link #comparing(StepSpec)}, for a Fix step that tells a wrong repair from an untouched bug: given makes the given
     * program's fingerprints per case (a recording spec's {@link #fingerprints()} after it ran the scaffold). It is called only
     * when the player's program differs from the reference; the symptom is shown only for a program that still does what the
     * given one does.
     */
    public static StepSpec comparing(StepSpec recorded, Supplier<Map<String, Fingerprint>> given) {
        if (!recorded.recording) {
            throw new IllegalArgumentException("only a recording spec holds fingerprints to compare with");
        }
        return new StepSpec(recorded.def, recorded.goals, false, Objects.requireNonNull(given, "given"));
    }

    /** What a recording spec stored, by case signature: the program that ran on it, as fingerprints (a copy). */
    public Map<String, Fingerprint> fingerprints() {
        return new HashMap<>(goals);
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
        } else if (def.kind() == StepDef.Kind.FIX && stillGiven(key, mine)) {
            result.failWhole(def.symptom());
        } else {
            result.fail(difference.get());
        }
    }

    /**
     * Whether the player's program still does what the given one does on this case (the same result, field, arguments,
     * counted operations, and position or ticks where the step compares them), so the authored symptom is true for it. Without a
     * given program to run the symptom stands; a given that did not finish the case (it crashed or ran too long) is not matched
     * by a program that did.
     */
    private boolean stillGiven(String key, Fingerprint mine) {
        if (given == null) {
            return true;
        }
        Fingerprint start = given.get().get(key);
        StepDef.Ops same = def.ops() == StepDef.Ops.IGNORE ? StepDef.Ops.IGNORE : StepDef.Ops.EQUAL;
        return start != null && Fingerprint.diff(start, mine, same, def.comparePosition(), def.compareTicks()).isEmpty();
    }
}
