package farmbots.tools;

import farmbots.cli.MiniJson;
import farmbots.verify.SourceFile;
import farmbots.verify.Wrapper;
import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;

/**
 * The browser steps a keys run makes answer keys for (U3 and U4, engine half; docs/content/steps.md "Answer keys"),
 * read from the plan file's "browserSteps" list, which content:verify writes into its plan (the lint, verify and
 * verdicts modes ignore it). Each step gives its harness id, wrapper, unlocked features, call, tick limit and one
 * literal field, and the programs to run on that field once each: a Watch's or a Predict's program, or a Fill's
 * program with each form filled in.
 * <pre>
 * {"browserSteps": [{"id": "B2.3.1/watch", "harnessId": "b2-3-1-watch", "wrapper": "strategy-body",
 *   "features": ["java.for"], "call": {"run": true}, "tickLimit": 600,
 *   "field": {"width": 5, "height": 1, "crops": [{"x": 0, "y": 0, "crop": "WHEAT", "ripe": true}],
 *             "moisture": [{"x": 0, "y": 0, "value": 40}], "moistureReadings": [10, 20]},
 *   "programs": [{"name": "program", "files": [{"name": "Strategy.java", "content": "..."}]}]}]}
 * </pre>
 */
record KeyPlan(List<Step> steps) {
    KeyPlan {
        steps = List.copyOf(steps);
    }

    /** One program to run: a name for its record ("program", "canonical", "blank-2-form-3") and its files. */
    record Program(String name, List<SourceFile> files) {
        Program {
            Objects.requireNonNull(name, "name");
            files = List.copyOf(files);
        }
    }

    /** A browser step; call and field stay as the plan gives them, and KeyMaker reads them. */
    /** traced: the step's program also runs with the step debugger's probes in it, for the lines a Watch lights between 2 actions. */
    record Step(String id, String harnessId, Wrapper wrapper, Set<String> features, Map<?, ?> call, int tickLimit, Map<?, ?> field,
            List<Program> programs, boolean traced) {
        Step {
            Objects.requireNonNull(id, "id");
            features = Set.copyOf(features);
            programs = List.copyOf(programs);
        }
    }

    /** Reads a plan's browser steps (none when it has no "browserSteps"); IllegalArgumentException names the first problem. */
    static KeyPlan parse(String json) throws MiniJson.ParseException {
        Map<?, ?> plan = Plan.object(MiniJson.parse(json), "the plan");
        List<Step> steps = new ArrayList<>();
        if (!plan.containsKey("browserSteps")) {
            return new KeyPlan(steps);
        }
        for (Object item : Plan.list(plan.get("browserSteps"), "browserSteps")) {
            Map<?, ?> step = Plan.object(item, "a browser step");
            String id = Plan.string(step, "id");
            Wrapper wrapper = Wrapper.fromWire(Plan.string(step, "wrapper"))
                    .orElseThrow(() -> new IllegalArgumentException(id + ": wrapper must be strategy-body or none"));
            Set<String> features = new LinkedHashSet<>();
            for (Object feature : Plan.list(step.get("features"), id + ": features")) {
                if (!(feature instanceof String name)) {
                    throw new IllegalArgumentException(id + ": features must be strings");
                }
                features.add(name);
            }
            List<Program> programs = new ArrayList<>();
            for (Object entry : Plan.list(step.get("programs"), id + ": programs")) {
                Map<?, ?> program = Plan.object(entry, id + ": a program");
                List<SourceFile> files = new ArrayList<>();
                for (Object file : Plan.list(program.get("files"), id + ": files")) {
                    Map<?, ?> source = Plan.object(file, id + ": a file");
                    files.add(new SourceFile(Plan.string(source, "name"), Plan.string(source, "content")));
                }
                programs.add(new Program(Plan.string(program, "name"), files));
            }
            steps.add(new Step(id, Plan.string(step, "harnessId"), wrapper, features, Plan.object(step.get("call"), id + ": call"),
                    Plan.count(step, "tickLimit"), Plan.object(step.get("field"), id + ": field"), programs, Boolean.TRUE.equals(step.get("trace"))));
        }
        return new KeyPlan(steps);
    }
}
