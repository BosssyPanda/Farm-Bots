package farmbots.tools;

import farmbots.cli.MiniJson;
import farmbots.content.Content;
import farmbots.content.StepIndex;
import farmbots.harness.ObjectiveSpec;
import farmbots.verify.AllowList;
import farmbots.verify.FeatureSet;
import java.io.FileDescriptor;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.PrintStream;
import java.lang.reflect.Field;
import java.lang.reflect.Method;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.SortedSet;
import java.util.TimeZone;
import java.util.TreeSet;
import java.util.function.Consumer;
import java.util.function.Function;

/**
 * The engine half of content:lint and content:verify (M1 step 5a; AGENTS.md §5.3 rules R1-R5, §5.8; STYLE.md).
 * It runs against farmbots.jar with the test-style --add-exports that scripts/content/tool.mjs passes, and it
 * is never part of the jar, so production cannot run it.
 *
 * <p>{@code ContentTool <lint|verify|verdicts> <plan.json>} (see {@link Plan} and {@link ToolReport}):
 * <ul>
 *   <li>lint compiles every program through its objective's Gate and runs nothing: a starter's or fake's
 *       expected check must exist; every check but completes must be the expected failure of the starter or a
 *       fake (fix round 1); the solution and variants pass the Gate (IB-style Java only); a starter or
 *       fake passes it too unless it expects gate:code, which the Gate must then give; a Gate or compiler crash
 *       is a problem, so a forbidsSymbol naming a type or member JDK 17 lacks fails here (deferred item (a));
 *       and no allowlisted member open under the objective's unlocked features may return a type whose feature
 *       is still locked there (deferred item (b), {@link #lateReturnTypes}).</li>
 *   <li>verify compiles as lint does, then runs the hidden cases: the solution passes every seed, twice, with
 *       byte-identical verdicts (R4; determinism), and each seed's cases take at most 1 s (S4-Q5; fix round 1
 *       gates the slowest seed and reports the median); the starter and every fake fail their named check on
 *       every seed they run (R1); variants pass. The first jvmSeeds seeds' verdicts are printed for the
 *       second-JVM comparison.</li>
 *   <li>verdicts runs every compiled program on the first jvmSeeds seeds only and prints their verdicts: the
 *       second JVM of content:verify, started with another host locale and time zone.</li>
 * </ul>
 * Exit 0 when the tool ran to its end (problems are data, in the output); 2 for bad usage, a bad plan or an
 * engine failure (one stderr line); 3 when a program was still running past the tool's deadline.
 */
public final class ContentTool {
    public static final String LINT = "lint";
    public static final String VERIFY = "verify";
    public static final String VERDICTS = "verdicts";
    /** Runs each browser step's programs once on its field for the answer keys (KeyMaker); not one of the check modes. */
    public static final String KEYS = "keys";
    static final List<String> MODES = List.of(LINT, VERIFY, VERDICTS);
    static final int EXIT_RAN = 0;
    static final int EXIT_FAILED = 2;
    static final int EXIT_HUNG = 3;
    private static final String UTC = "UTC";

    private ContentTool() {
    }

    public static void main(String[] args) {
        PrintStream out = new PrintStream(new FileOutputStream(FileDescriptor.out), true, StandardCharsets.UTF_8);
        PrintStream err = new PrintStream(new FileOutputStream(FileDescriptor.err), true, StandardCharsets.UTF_8);
        System.exit(run(args, out, err));
    }

    /** Reads the plan file, checks it against the generated content registry and prints the report's lines to out. */
    public static int run(String[] args, PrintStream out, PrintStream err) {
        if (args.length != 2 || !(MODES.contains(args[0]) || args[0].equals(KEYS))) {
            err.println("content tool: usage: ContentTool <lint|verify|verdicts|keys> <plan.json>");
            return EXIT_FAILED;
        }
        if (args[0].equals(KEYS)) {
            return keys(args[1], out, err);
        }
        Plan plan;
        try {
            plan = Plan.parse(Files.readString(Path.of(args[1]), StandardCharsets.UTF_8));
        } catch (IOException | MiniJson.ParseException | IllegalArgumentException e) {
            // IllegalArgumentException covers InvalidPathException and every problem Plan.parse names.
            err.println("content tool: cannot read the plan " + args[1] + ": " + e);
            return EXIT_FAILED;
        }
        try {
            check(args[0], plan, Content.registry(), Content.features(), out::println);
        } catch (RuntimeException e) {
            err.println("content tool: the check failed: " + e);
            return EXIT_FAILED;
        }
        return EXIT_RAN;
    }

    /** The keys mode: the plan's browser steps, each program run once on its field, one browser-run record per program. */
    private static int keys(String planFile, PrintStream out, PrintStream err) {
        KeyPlan plan;
        try {
            plan = KeyPlan.parse(Files.readString(Path.of(planFile), StandardCharsets.UTF_8));
        } catch (IOException | MiniJson.ParseException | IllegalArgumentException e) {
            err.println("content tool: cannot read the plan " + planFile + ": " + e);
            return EXIT_FAILED;
        }
        try {
            keys(plan, Content.features(), out::println);
        } catch (RuntimeException e) {
            err.println("content tool: the keys run failed: " + e);
            return EXIT_FAILED;
        }
        return EXIT_RAN;
    }

    /** Runs the browser steps of a plan's JSON against a feature registry; the lines go nowhere. */
    public static ToolReport keys(String planJson, Map<String, FeatureSet.Unlock> features) {
        KeyPlan plan;
        try {
            plan = KeyPlan.parse(planJson);
        } catch (MiniJson.ParseException e) {
            throw new IllegalArgumentException("the plan is not JSON: " + e.getMessage(), e);
        }
        return keys(plan, features, line -> {
        });
    }

    /** Runs a keys plan against a feature registry; every record also goes to sink as its JSON line. */
    static ToolReport keys(KeyPlan plan, Map<String, FeatureSet.Unlock> features, Consumer<String> sink) {
        Locale.setDefault(Locale.ROOT);
        TimeZone.setDefault(TimeZone.getTimeZone(UTC));
        ToolReport report = new ToolReport(sink);
        new KeyMaker(plan, features, report).run();
        return report;
    }

    /** Checks the plan in the given mode against a registry of specs and a feature registry; the lines go nowhere. */
    public static ToolReport check(String mode, Plan plan, Map<String, ObjectiveSpec> registry, Map<String, FeatureSet.Unlock> features) {
        return check(mode, plan, registry, features, line -> {
        });
    }

    /** As above for a plan with lesson steps: steps maps a step id to the engine's JSON for it (StepIndex::json in production). */
    public static ToolReport checkWithSteps(String mode, Plan plan, Map<String, ObjectiveSpec> registry, Map<String, FeatureSet.Unlock> features,
            Function<String, String> steps) {
        return checkAll(mode, plan, registry, features, steps, line -> {
        });
    }

    static ToolReport check(String mode, Plan plan, Map<String, ObjectiveSpec> registry, Map<String, FeatureSet.Unlock> features, Consumer<String> sink) {
        return checkAll(mode, plan, registry, features, StepIndex::json, sink);
    }

    static ToolReport checkAll(String mode, Plan plan, Map<String, ObjectiveSpec> registry, Map<String, FeatureSet.Unlock> features,
            Function<String, String> steps, Consumer<String> sink) {
        if (!MODES.contains(mode)) {
            throw new IllegalArgumentException("mode must be lint, verify or verdicts, not " + mode);
        }
        // As every engine command does before javac or player code runs: nothing may follow the host's locale or zone.
        Locale.setDefault(Locale.ROOT);
        TimeZone.setDefault(TimeZone.getTimeZone(UTC));
        ToolReport report = new ToolReport(sink);
        new ContentChecker(mode, plan, registry, features, steps, report).run();
        return report;
    }

    /**
     * Deferred item (b): every allowlisted member that player code may use under the unlocked features (its own
     * feature, else its type's, is unlocked or absent) but whose return or field type has a rule behind a feature
     * that is still locked, as "java.util.Map.keySet() returns java.util.Set, which needs java.hashset (unlocked by
     * &lt;objective&gt; on &lt;island&gt;)". Sorted; empty when the allowlist and the unlock order agree.
     */
    public static List<String> lateReturnTypes(AllowList allowList, Set<String> unlocked, Map<String, FeatureSet.Unlock> registry) {
        SortedSet<String> found = new TreeSet<>();
        for (AllowList.TypeRule rule : allowList.rules()) {
            Class<?> type = load(rule.type());
            if (type == null) {
                found.add("the allowlist names " + rule.type() + ", which this JDK does not have");
                continue;
            }
            for (Method method : type.getMethods()) {
                if (!method.isSynthetic() && !method.isBridge()) {
                    late(found, allowList, rule, method.getName(), method.getName() + "()", method.getReturnType(), unlocked, registry);
                }
            }
            for (Field field : type.getFields()) {
                late(found, allowList, rule, field.getName(), field.getName(), field.getType(), unlocked, registry);
            }
        }
        return List.copyOf(found);
    }

    private static void late(SortedSet<String> found, AllowList allowList, AllowList.TypeRule rule, String member, String shown, Class<?> returned,
            Set<String> unlocked, Map<String, FeatureSet.Unlock> registry) {
        String needed = rule.featureOf(member);
        if (!rule.allows(member) || needed != null && !unlocked.contains(needed)) {
            // Player code cannot use the member here, so what it returns does not matter.
            return;
        }
        Class<?> base = returned;
        while (base.isArray()) {
            base = base.getComponentType();
        }
        if (base.isPrimitive()) {
            return;
        }
        Optional<AllowList.TypeRule> target = allowList.rule(base.getCanonicalName());
        if (target.isEmpty() || target.get().feature() == null || unlocked.contains(target.get().feature())) {
            return;
        }
        String feature = target.get().feature();
        FeatureSet.Unlock unlock = registry.get(feature);
        String where = unlock == null ? ", which no objective unlocks" : " (unlocked by " + unlock.objectiveId() + " on " + unlock.island() + ")";
        found.add(rule.type() + "." + shown + " returns " + base.getCanonicalName() + ", which needs " + feature + where);
    }

    /** The class of a canonical name ("java.util.Map.Entry" is java.util.Map$Entry), without initializing it; null when missing. */
    private static Class<?> load(String canonical) {
        String name = canonical;
        while (true) {
            try {
                return Class.forName(name, false, ContentTool.class.getClassLoader());
            } catch (ClassNotFoundException e) {
                int dot = name.lastIndexOf('.');
                if (dot < 0) {
                    return null;
                }
                name = name.substring(0, dot) + "$" + name.substring(dot + 1);
            }
        }
    }
}
