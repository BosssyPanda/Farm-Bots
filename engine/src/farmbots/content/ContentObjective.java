package farmbots.content;

import farmbots.api.Crop;
import farmbots.harness.Case;
import farmbots.harness.CaseRng;
import farmbots.harness.Check;
import farmbots.harness.ObjectiveChecks;
import farmbots.harness.ObjectiveSpec;
import farmbots.verify.StructureRules;
import java.util.List;
import java.util.Objects;
import java.util.Set;

/**
 * One objective as the generated ContentIndex builds it (M1 step 5): the data from its spec.json (id,
 * island, case count, unlocked features, structure rules, roots, whether it judges throws) and the code
 * from its island's Checks class (cases, checks and the API methods they count). Immutable; the harness
 * validates it (SpecError).
 */
public final class ContentObjective implements ObjectiveSpec {
    private final String id;
    private final String island;
    private final int caseCount;
    private final Set<String> featuresUnlocked;
    private final List<StructureRules.Rule> structureRules;
    private final List<StructureRules.Root> roots;
    private final boolean judgesThrows;
    private final ObjectiveChecks checks;

    public ContentObjective(String id, String island, int caseCount, Set<String> featuresUnlocked, List<StructureRules.Rule> structureRules,
            List<StructureRules.Root> roots, boolean judgesThrows, ObjectiveChecks checks) {
        this.id = Objects.requireNonNull(id, "id");
        this.island = Objects.requireNonNull(island, "island");
        this.caseCount = caseCount;
        this.featuresUnlocked = Set.copyOf(featuresUnlocked);
        this.structureRules = List.copyOf(structureRules);
        this.roots = List.copyOf(roots);
        this.judgesThrows = judgesThrows;
        this.checks = Objects.requireNonNull(checks, "checks");
    }

    @Override
    public String id() {
        return id;
    }

    /** The island folder the objective lives in, such as home-farm. */
    public String island() {
        return island;
    }

    @Override
    public int caseCount() {
        return caseCount;
    }

    @Override
    public Case makeCase(CaseRng rng, int index) {
        return checks.makeCase(rng, index);
    }

    @Override
    public Case makeVisibleCase(CaseRng rng, int index) {
        return checks.makeVisibleCase(rng, index);
    }

    @Override
    public List<Check> checks() {
        return checks.checks();
    }

    @Override
    public Crop[] expectedField(Case kase) {
        return checks.expectedField(kase);
    }

    @Override
    public Object expected(Case kase) {
        return checks.expected(kase);
    }

    @Override
    public List<StructureRules.Rule> structureRules() {
        return structureRules;
    }

    @Override
    public Set<String> featuresUnlocked() {
        return featuresUnlocked;
    }

    @Override
    public List<StructureRules.Root> roots() {
        return roots;
    }

    @Override
    public boolean judgesThrows() {
        return judgesThrows;
    }

    /** From the checks class, beside the checks that count those calls. */
    @Override
    public Set<String> sampledApis() {
        return checks.sampledApis();
    }
}
