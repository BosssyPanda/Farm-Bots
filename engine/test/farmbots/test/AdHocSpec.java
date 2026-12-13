package farmbots.test;

import farmbots.core.Plot;
import farmbots.harness.Call;
import farmbots.harness.Case;
import farmbots.harness.CaseRng;
import farmbots.harness.Check;
import farmbots.harness.ObjectiveSpec;
import farmbots.verify.StructureRules;
import java.util.List;
import java.util.Set;
import java.util.function.BiFunction;

/** A test objective put together from parts: every part has a default, and each with... returns a changed copy. */
final class AdHocSpec implements ObjectiveSpec {
    private final String id;
    private final int caseCount;
    private final BiFunction<CaseRng, Integer, Case> cases;
    private final List<Check> checks;
    private final List<StructureRules.Rule> rules;
    private final List<StructureRules.Root> roots;
    private final boolean judgesThrows;
    private final Set<String> sampledApis;

    private AdHocSpec(String id, int caseCount, BiFunction<CaseRng, Integer, Case> cases, List<Check> checks, List<StructureRules.Rule> rules,
            List<StructureRules.Root> roots, boolean judgesThrows, Set<String> sampledApis) {
        this.id = id;
        this.caseCount = caseCount;
        this.cases = cases;
        this.checks = checks;
        this.rules = rules;
        this.roots = roots;
        this.judgesThrows = judgesThrows;
        this.sampledApis = sampledApis;
    }

    /** Ten cases calling Strategy.run on a 4x2 plot labelled "case i", with the given checks. */
    static AdHocSpec of(Check... checks) {
        return new AdHocSpec("ad-hoc", 10, (rng, index) -> new Case("case " + index, Plot.of(4, 2), Call.run()), List.of(checks), List.of(),
                List.of(), false, Set.of());
    }

    AdHocSpec withCases(int count, BiFunction<CaseRng, Integer, Case> factory) {
        return new AdHocSpec(id, count, factory, checks, rules, roots, judgesThrows, sampledApis);
    }

    AdHocSpec withChecks(List<Check> replaced) {
        return new AdHocSpec(id, caseCount, cases, replaced, rules, roots, judgesThrows, sampledApis);
    }

    AdHocSpec withRules(StructureRules.Rule... replaced) {
        return new AdHocSpec(id, caseCount, cases, checks, List.of(replaced), roots, judgesThrows, sampledApis);
    }

    AdHocSpec withRoots(StructureRules.Root... replaced) {
        return new AdHocSpec(id, caseCount, cases, checks, rules, List.of(replaced), judgesThrows, sampledApis);
    }

    AdHocSpec judgingThrows() {
        return new AdHocSpec(id, caseCount, cases, checks, rules, roots, true, sampledApis);
    }

    /** The API methods whose calls the checks read (ObjectiveSpec.sampledApis). */
    AdHocSpec withSampledApis(Set<String> replaced) {
        return new AdHocSpec(id, caseCount, cases, checks, rules, roots, judgesThrows, Set.copyOf(replaced));
    }

    @Override
    public String id() {
        return id;
    }

    @Override
    public int caseCount() {
        return caseCount;
    }

    @Override
    public Case makeCase(CaseRng rng, int index) {
        return cases.apply(rng, index);
    }

    @Override
    public List<Check> checks() {
        return checks;
    }

    @Override
    public List<StructureRules.Rule> structureRules() {
        return rules;
    }

    @Override
    public Set<String> featuresUnlocked() {
        return Set.of();
    }

    @Override
    public List<StructureRules.Root> roots() {
        return roots;
    }

    @Override
    public boolean judgesThrows() {
        return judgesThrows;
    }

    @Override
    public Set<String> sampledApis() {
        return sampledApis;
    }
}
