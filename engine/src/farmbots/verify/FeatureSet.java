package farmbots.verify;

import java.util.Map;
import java.util.Objects;
import java.util.Optional;
import java.util.Set;

/**
 * Which feature-gated Java the player may use (blueprint A1). The registry maps each feature id (such
 * as java.arraylist) to the objective and island that unlock it; it is never hand-kept: step 5's
 * content:gen generates it (ContentIndex.java), and tests pass fixture maps. A feature is usable only
 * when it is in the unlocked set; the registry only names the unlocking objective in the Gate's message,
 * so a feature missing from the registry is still locked (fail closed).
 */
public final class FeatureSet {
    /**
     * Where a feature unlocks: the objective's id (the diagnostic's unlockedBy), its title (what the Gate's
     * message names, STYLE.md §6) and its island's name.
     */
    public record Unlock(String objectiveId, String objectiveTitle, String island) {
        public Unlock {
            Objects.requireNonNull(objectiveId, "objectiveId");
            Objects.requireNonNull(objectiveTitle, "objectiveTitle");
            Objects.requireNonNull(island, "island");
        }
    }

    private final Map<String, Unlock> registry;
    private final Set<String> unlocked;

    private FeatureSet(Map<String, Unlock> registry, Set<String> unlocked) {
        this.registry = registry;
        this.unlocked = unlocked;
    }

    /** Copies both arguments; null keys, values or elements are refused. */
    public static FeatureSet of(Map<String, Unlock> registry, Set<String> unlocked) {
        return new FeatureSet(Map.copyOf(Objects.requireNonNull(registry, "registry")), Set.copyOf(Objects.requireNonNull(unlocked, "unlocked")));
    }

    public boolean isUnlocked(String featureId) {
        return unlocked.contains(featureId);
    }

    /** The feature ids the registry names (an immutable copy). */
    public Set<String> registered() {
        return registry.keySet();
    }

    /** The unlocked feature ids (an immutable copy). */
    public Set<String> unlocked() {
        return unlocked;
    }

    /** The objective and island that unlock the feature, if the registry knows it. */
    public Optional<Unlock> unlock(String featureId) {
        return Optional.ofNullable(registry.get(featureId));
    }
}
