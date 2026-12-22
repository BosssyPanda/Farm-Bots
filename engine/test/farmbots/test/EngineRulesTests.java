package farmbots.test;

import static farmbots.test.TestKit.check;
import static farmbots.test.TestKit.equal;

import farmbots.core.Rehearsal;
import java.lang.module.ModuleDescriptor;
import java.lang.module.ModuleReader;
import java.lang.module.ResolvedModule;
import java.lang.reflect.Field;
import java.lang.reflect.Method;
import java.lang.reflect.Modifier;
import java.util.ArrayList;
import java.util.Collections;
import java.util.HashMap;
import java.util.IdentityHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.StringJoiner;
import java.util.TreeSet;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.concurrent.atomic.AtomicReference;

/** Engine-wide rules: the module exports only farmbots.api; no farmbots class holds mutable static state. */
final class EngineRulesTests {
    private EngineRulesTests() {
    }

    static List<String> engineClassNames() throws Exception {
        ResolvedModule engine = ModuleLayer.boot().configuration().findModule("farmbots").orElseThrow();
        List<String> names = new ArrayList<>();
        try (ModuleReader reader = engine.reference().open()) {
            reader.list().forEach(resource -> {
                if (resource.endsWith(".class") && !resource.equals("module-info.class")) {
                    names.add(resource.substring(0, resource.length() - ".class".length()).replace('/', '.'));
                }
            });
        }
        return names;
    }

    /**
     * Static final fields the check cannot prove immutable but that are, each with its one-line reason.
     * Everything else must be primitive, String, a boxed primitive, an immutable JDK collection
     * (List.of, Set.of, Map.of) of such values, or an engine object whose fields are all final and so.
     */
    static final Map<String, String> ALLOWED = Map.of(
            "farmbots.cli.RunRequest.RUN_ID", "java.util.regex.Pattern: immutable and safe for concurrent use (its Javadoc)",
            "farmbots.cli.RunRequest.OBJECTIVE_ID", "java.util.regex.Pattern: immutable and safe for concurrent use (its Javadoc)",
            "farmbots.cli.RunRequest.FILE_NAME", "java.util.regex.Pattern: immutable and safe for concurrent use (its Javadoc)",
            "farmbots.cli.RunRequest.STEP_RUN_ID", "java.util.regex.Pattern: immutable and safe for concurrent use (its Javadoc)",
            "farmbots.step.Splice.SINGLE_TOKEN", "java.util.regex.Pattern: immutable and safe for concurrent use (its Javadoc)",
            "farmbots.verify.PlayerCompiler.CRASH_CAUSE", "java.util.regex.Pattern: immutable and safe for concurrent use (its Javadoc)",
            "farmbots.core.VirtualFolder.PLAIN_NAME", "java.util.regex.Pattern: immutable and safe for concurrent use (its Javadoc)");

    private static final Set<Class<?>> IMMUTABLE_JDK_TYPES = Set.of(String.class, Integer.class, Long.class, Short.class, Byte.class,
            Character.class, Boolean.class, Double.class, Float.class);

    /** A test sample with a non-final field. */
    static final class Counter {
        private int count;

        int next() {
            return ++count;
        }
    }

    /** A test sample whose mutability depends on what it holds. */
    record Box(Object content) {
    }

    static Set<Object> identitySet() {
        return Collections.newSetFromMap(new IdentityHashMap<>());
    }

    /** Every non-synthetic static field declared by a class of the farmbots module. */
    static List<Field> engineStaticFields() throws Exception {
        ClassLoader loader = ModuleLayer.boot().findModule("farmbots").orElseThrow().getClassLoader();
        List<String> names = engineClassNames();
        check(names.size() > 20, "classes found: " + names.size());
        List<Field> fields = new ArrayList<>();
        for (String name : names) {
            for (Field field : Class.forName(name, false, loader).getDeclaredFields()) {
                if (!field.isSynthetic() && Modifier.isStatic(field.getModifiers())) {
                    fields.add(field);
                }
            }
        }
        return fields;
    }

    /** Why a static field is mutable state, or null when it is final and its value deeply immutable. */
    static String staticFieldProblem(Field field) throws IllegalAccessException {
        if (!Modifier.isFinal(field.getModifiers())) {
            return "not final";
        }
        if (field.getType().isPrimitive()) {
            return null;
        }
        field.setAccessible(true);
        return mutability(field.get(null), identitySet());
    }

    /**
     * Why value is not provably immutable, or null when it is: String and boxed primitives; immutable JDK
     * collections whose elements are immutable; and objects of engine or test classes (records, enums,
     * lambdas included) whose instance fields are all final and immutable. Anything else (arrays, JDK
     * collections and maps, StringBuilder, atomics, Pattern) counts as mutable.
     */
    static String mutability(Object value, Set<Object> seen) throws IllegalAccessException {
        if (value == null || !seen.add(value)) {
            return null;
        }
        Class<?> type = value.getClass();
        if (type.isArray()) {
            return "an array";
        }
        if (IMMUTABLE_JDK_TYPES.contains(type)) {
            return null;
        }
        if (type.getName().startsWith("java.util.ImmutableCollections$")) {
            List<Object> elements = new ArrayList<>();
            if (value instanceof Map) {
                elements.addAll(((Map<?, ?>) value).keySet());
                elements.addAll(((Map<?, ?>) value).values());
            } else {
                elements.addAll((java.util.Collection<?>) value);
            }
            for (Object element : elements) {
                String why = mutability(element, seen);
                if (why != null) {
                    return "an immutable collection holding " + why;
                }
            }
            return null;
        }
        if (!inspectable(type)) {
            return "a " + type.getName();
        }
        for (Class<?> c = type; c != null && inspectable(c); c = c.getSuperclass()) {
            for (Field field : c.getDeclaredFields()) {
                if (Modifier.isStatic(field.getModifiers())) {
                    continue;
                }
                if (!Modifier.isFinal(field.getModifiers())) {
                    return "a " + type.getName() + " whose field " + field.getName() + " is not final";
                }
                field.setAccessible(true);
                String why = mutability(field.get(value), seen);
                if (why != null) {
                    return "a " + type.getName() + " whose field " + field.getName() + " holds " + why;
                }
            }
        }
        return null;
    }

    /** Engine classes and test classes: their fields can be read; JDK classes' cannot and count as opaque. */
    private static boolean inspectable(Class<?> type) {
        String module = type.getModule().getName();
        return module == null || module.equals("farmbots");
    }

    static void register(TestKit kit) {
        kit.test("engine rules: the farmbots module exports only farmbots.api, to every module", () -> {
            Module engine = ModuleLayer.boot().findModule("farmbots").orElseThrow();
            Set<ModuleDescriptor.Exports> exports = engine.getDescriptor().exports();
            equal(1, exports.size(), "exports: " + exports);
            ModuleDescriptor.Exports only = exports.iterator().next();
            equal("farmbots.api", only.source(), "exported package");
            check(!only.isQualified(), "unqualified");
        });

        kit.test("engine rules: every static field in every farmbots package (api, core, verify, cli, harness) is final and deeply immutable, or allowlisted", () -> {
            Set<String> packages = new TreeSet<>();
            for (String name : engineClassNames()) {
                packages.add(name.substring(0, name.lastIndexOf('.')));
            }
            check(packages.containsAll(List.of("farmbots.api", "farmbots.core", "farmbots.verify", "farmbots.cli", "farmbots.harness")),
                    "the check reads every package: " + packages);
            List<String> violations = new ArrayList<>();
            for (Field field : engineStaticFields()) {
                String name = field.getDeclaringClass().getName() + "." + field.getName();
                String why = staticFieldProblem(field);
                if (why != null && !ALLOWED.containsKey(name)) {
                    violations.add(name + ": " + why);
                }
            }
            equal(List.of(), violations, "mutable static state");
        });

        kit.test("engine rules: every allowlist entry names a static engine field the check would otherwise flag", () -> {
            Map<String, Field> fields = new HashMap<>();
            for (Field field : engineStaticFields()) {
                fields.put(field.getDeclaringClass().getName() + "." + field.getName(), field);
            }
            for (Map.Entry<String, String> entry : ALLOWED.entrySet()) {
                Field field = fields.get(entry.getKey());
                check(field != null, "allowlisted field exists: " + entry.getKey());
                check(staticFieldProblem(field) != null, "allowlisted field still needs the allowlist: " + entry.getKey());
                check(!entry.getValue().isBlank(), "reason given: " + entry.getKey());
            }
        });

        kit.test("engine rules: the immutability check flags arrays, collections, maps, StringBuilder, atomics and mutable classes", () -> {
            List<Object> mutable = List.of(new int[1], new ArrayList<String>(), new HashMap<String, String>(), new StringBuilder(),
                    new AtomicInteger(), new AtomicReference<String>(), new Counter(), List.of(new int[1]), Map.of("k", new StringBuilder()),
                    Collections.unmodifiableList(new ArrayList<String>()), new Box(new StringBuilder()));
            for (Object value : mutable) {
                check(mutability(value, identitySet()) != null, "flags " + value.getClass().getName());
            }
            List<Object> immutable = List.of("text", 42, 4.2, true, 'c', List.of("a", "b"), Set.of(1), Map.of("k", 1), new Box("fixed"),
                    (Runnable) () -> { }, farmbots.api.Crop.WHEAT);
            for (Object value : immutable) {
                equal(null, mutability(value, identitySet()), "accepts " + value.getClass().getName());
            }
        });

        kit.test("engine rules: the rehearsal calls every method of every API type the engine implements, before any player code", () -> {
            ClassLoader loader = ModuleLayer.boot().findModule("farmbots").orElseThrow().getClassLoader();
            Set<String> implemented = new TreeSet<>();
            Set<String> expected = new TreeSet<>();
            for (String name : engineClassNames()) {
                for (Class<?> api : Class.forName(name, false, loader).getInterfaces()) {
                    if (!api.getPackageName().equals(API_PACKAGE)) {
                        continue;
                    }
                    implemented.add(api.getSimpleName());
                    expected.add(api.getSimpleName() + ".toString()");
                    for (Method method : api.getMethods()) {
                        if (!Modifier.isStatic(method.getModifiers())) {
                            expected.add(signature(method));
                        }
                    }
                }
            }
            check(implemented.containsAll(List.of("Drone", "Farm", "Tile")), "API types the engine implements: " + implemented);
            check(expected.contains("Drone.watch(String, double)"), "every overload counts: " + expected);
            equal(expected, new TreeSet<>(Rehearsal.run()), "API methods the rehearsal called");
        });
    }

    private static final String API_PACKAGE = "farmbots.api";

    /** Drone.watch(String, double), the way the rehearsal names what it called. */
    private static String signature(Method method) {
        StringJoiner params = new StringJoiner(", ", "(", ")");
        for (Class<?> param : method.getParameterTypes()) {
            params.add(param.getSimpleName());
        }
        return method.getDeclaringClass().getSimpleName() + "." + method.getName() + params;
    }
}
