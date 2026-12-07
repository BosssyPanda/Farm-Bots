package farmbots.verify;

import farmbots.core.Diagnostic;
import farmbots.core.Limits;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashSet;
import java.util.List;
import java.util.Objects;
import java.util.Optional;
import java.util.Set;
import javax.lang.model.element.Element;
import javax.lang.model.element.TypeElement;

/**
 * The Gate (AGENTS.md 5.3, blueprint "Gate (step 3)"): checks the player's symbol-resolved javac trees
 * after analyze() and before code generation, in four phases, stopping at the first that finds
 * something: language rules (LanguageRules), the symbol allowlist (FeatureDetector over AllowList),
 * feature gates (FeatureSet) and structure rules (StructureRules). Findings become diagnostics in editor
 * coordinates, sorted by file (request order) and position, at most Limits.MAX_DIAGNOSTICS.
 */
public final class Gate {
    private final AllowList allowList;
    private final FeatureSet features;
    private final List<StructureRules.Rule> rules;
    private final List<StructureRules.Root> roots;

    /** A Gate whose structure facts count the code reachable from Strategy.run(Drone, Farm) (StructureRules.RUN). */
    public Gate(AllowList allowList, FeatureSet features, List<StructureRules.Rule> rules) {
        this(allowList, features, rules, List.of(StructureRules.RUN));
    }

    /**
     * roots: the player methods the engine calls, from which the structure facts count reachable code
     * (step 4 adds the methods its harness calls). Every feature id the registry or the unlocked set names
     * must be one the allowlist gates: a misspelt id would otherwise lock or unlock nothing, silently.
     */
    public Gate(AllowList allowList, FeatureSet features, List<StructureRules.Rule> rules, List<StructureRules.Root> roots) {
        this.allowList = Objects.requireNonNull(allowList, "allowList");
        this.features = Objects.requireNonNull(features, "features");
        this.rules = List.copyOf(rules);
        this.roots = List.copyOf(roots);
        Set<String> gated = allowList.features();
        for (String id : features.registered()) {
            if (!gated.contains(id)) {
                throw new IllegalArgumentException("the feature registry names " + id + ", a feature the allowlist does not gate");
            }
        }
        for (String id : features.unlocked()) {
            if (!gated.contains(id)) {
                throw new IllegalArgumentException("the unlocked features name " + id + ", a feature the allowlist does not gate");
            }
        }
    }

    /** The java.util types a strategy body imports on line 1 (PlayerCompiler.bodyPrefix). */
    List<String> autoImports() {
        return allowList.javaUtilImports();
    }

    /** The program's denials; empty when it passes. */
    List<Diagnostic> check(Program program) {
        List<Finding> findings = LanguageRules.check(program);
        if (findings.isEmpty()) {
            FeatureDetector.Result symbols = FeatureDetector.scan(program, allowList);
            findings = symbols.denied();
            if (findings.isEmpty()) {
                findings = locked(symbols.uses());
            }
            if (findings.isEmpty()) {
                findings = StructureRules.check(program, rules, roots, symbols.uses());
            }
        }
        return diagnostics(findings);
    }

    /**
     * Uses of feature-gated Java whose feature the player has not unlocked: one finding per position and
     * feature (List.size() on Arrays.asList(...) starts where asList does, behind the same feature).
     */
    private List<Finding> locked(List<FeatureDetector.Use> uses) {
        List<Finding> findings = new ArrayList<>();
        Set<String> reported = new HashSet<>();
        for (FeatureDetector.Use use : uses) {
            String feature = use.feature();
            if (feature == null || features.isUnlocked(feature) || !reported.add(use.unit().index() + ":" + use.start() + ":" + feature)) {
                continue;
            }
            String name = displayName(use.type()) + (use.memberFeature() ? "." + use.member() : "");
            Optional<FeatureSet.Unlock> unlock = features.unlock(feature);
            String message = unlock.isPresent()
                    ? name + " unlocks at " + unlock.get().island() + " (objective " + unlock.get().objectiveId() + ")."
                    : name + " is locked: feature " + feature + " is not unlocked yet.";
            findings.add(new Finding(use.unit(), use.start(), use.end(), "feature-locked", message, feature,
                    unlock.map(FeatureSet.Unlock::objectiveId).orElse(null)));
        }
        return findings;
    }

    /** ArrayList, Map.Entry: the type's name without its package. */
    private static String displayName(TypeElement type) {
        StringBuilder name = new StringBuilder(type.getSimpleName());
        for (Element outer = type.getEnclosingElement(); outer instanceof TypeElement; outer = outer.getEnclosingElement()) {
            name.insert(0, outer.getSimpleName() + ".");
        }
        return name.toString();
    }

    private static List<Diagnostic> diagnostics(List<Finding> findings) {
        List<Finding> sorted = new ArrayList<>(findings);
        // A stable sort: findings at the same offset keep the order the phases produced them in.
        sorted.sort(Comparator.comparingInt((Finding finding) -> finding.unit().index()).thenComparingLong(Finding::start));
        List<Diagnostic> diagnostics = new ArrayList<>();
        for (Finding finding : sorted.subList(0, Math.min(sorted.size(), Limits.MAX_DIAGNOSTICS))) {
            SourceMap.Position start = finding.unit().map().position(finding.start());
            SourceMap.Position end = finding.unit().map().position(Math.max(finding.start(), finding.end()));
            diagnostics.add(new Diagnostic(finding.code(), finding.unit().fileName(), start.line(), start.col(), end.line(), end.col(),
                    finding.message(), finding.feature(), finding.unlockedBy()));
        }
        return diagnostics;
    }
}
