package farmbots.content;

import farmbots.api.Crop;
import farmbots.harness.ObjectiveSpec;
import farmbots.verify.AllowList;
import farmbots.verify.FeatureSet;
import farmbots.verify.Gate;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;

/**
 * The engine's view of the generated content registry (M1 step 5; golden rule 5): the objectives drill
 * mode can run, the feature registry the Gate names unlocking objectives from, and run mode's Gate for an
 * objective (deferred item (c): a run uses its objective's unlocked features). Everything comes from
 * ContentIndex, which content:gen writes from content/islands/ before every engine build.
 */
public final class Content {
    private Content() {
    }

    /** Every objective in curriculum order. */
    public static List<ContentObjective> objectives() {
        return ContentIndex.objectives();
    }

    /** Each objective by id, for DrillCommand. */
    public static Map<String, ObjectiveSpec> registry() {
        return registry(objectives());
    }

    /** The objectives by id; refuses two with one id. */
    public static Map<String, ObjectiveSpec> registry(List<ContentObjective> objectives) {
        Map<String, ObjectiveSpec> byId = new LinkedHashMap<>();
        for (ContentObjective objective : objectives) {
            if (byId.put(objective.id(), objective) != null) {
                throw new IllegalStateException("the content registry lists the objective " + objective.id() + " twice");
            }
        }
        return Map.copyOf(byId);
    }

    /** Each feature id an objective unlocks, with that objective's id and title and its island's name. */
    public static Map<String, FeatureSet.Unlock> features() {
        return ContentIndex.features();
    }

    /**
     * Run mode's Gate for the request's objective: the standard allowlist, the feature registry and that
     * objective's unlocked features, with no structure rules. An objective the registry does not know
     * unlocks nothing (fail closed).
     */
    public static Gate runGate(String objectiveId) {
        Objects.requireNonNull(objectiveId, "objectiveId");
        Set<String> unlocked = Set.of();
        for (ContentObjective objective : objectives()) {
            if (objective.id().equals(objectiveId)) {
                unlocked = objective.featuresUnlocked();
            }
        }
        return new Gate(AllowList.STANDARD, FeatureSet.of(features(), unlocked), List.of());
    }

    /** The SHA-256 (hex) of lib/content/catalog.generated.json from the content:gen run that wrote ContentIndex. */
    public static String catalogHash() {
        return ContentIndex.CATALOG_HASH;
    }

    /**
     * Problems between the generated index and the engine, one line each; empty when they agree. content:gen
     * reads the crops' grow ticks from Crop.java's source, so a parser slip would show here.
     */
    public static List<String> problems() {
        List<String> problems = new ArrayList<>();
        List<String> names = ContentIndex.cropNames();
        List<Integer> ticks = ContentIndex.cropGrowTicks();
        Crop[] crops = Crop.values();
        if (names.size() != crops.length || ticks.size() != crops.length) {
            problems.add("ContentIndex lists " + names.size() + " crops; farmbots.api.Crop has " + crops.length);
            return problems;
        }
        for (int i = 0; i < crops.length; i++) {
            if (!crops[i].name().equals(names.get(i)) || crops[i].growTicks() != ticks.get(i)) {
                problems.add("ContentIndex has " + names.get(i) + " " + ticks.get(i) + " where Crop has " + crops[i].name() + " " + crops[i].growTicks());
            }
        }
        return problems;
    }
}
