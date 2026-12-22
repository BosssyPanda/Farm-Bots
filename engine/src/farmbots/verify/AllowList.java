package farmbots.verify;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;
import java.util.Set;
import java.util.TreeSet;
import javax.lang.model.SourceVersion;

/**
 * The JDK types and members player code may use (blueprint "Gate (step 3)"), as data: a symbol passes the
 * Gate's allowlist phase only if its type has a rule here and the rule allows the member, or the player
 * declared it, or it belongs to farmbots.api. Everything else is not-allowed, so the list never has to
 * enumerate what is dangerous. A rule may name a feature id (such as java.arraylist): the Gate's feature
 * phase then requires that feature to be unlocked. A member may carry a feature of its own, such as
 * Arrays.asList, which builds a List (step 3 review outcome B1).
 */
public final class AllowList {
    /** The member name of a constructor, as javac names it. */
    public static final String CONSTRUCTOR = "<init>";

    /**
     * One type's rule. feature gates the type and all its members; memberFeatures gates single members
     * (by name, every overload), and a member's own feature replaces the type's.
     */
    public record TypeRule(String type, boolean nameable, boolean allMembers, Set<String> members, String feature,
            Map<String, String> memberFeatures, Map<String, Set<String>> overloads) {
        public TypeRule {
            Objects.requireNonNull(type, "type");
            if (!SourceVersion.isName(type)) {
                throw new IllegalArgumentException("not a qualified type name: " + type);
            }
            members = Set.copyOf(members);
            memberFeatures = Map.copyOf(memberFeatures);
            overloads = Map.copyOf(overloads);
            for (String member : overloads.keySet()) {
                if (allMembers == members.contains(member)) {
                    throw new IllegalArgumentException("overloads on " + type + "." + member + ", which the rule does not allow");
                }
            }
            for (String member : memberFeatures.keySet()) {
                if (allMembers == members.contains(member)) {
                    throw new IllegalArgumentException("a feature on " + type + "." + member + ", which the rule does not allow");
                }
            }
        }

        /** The type may be named and every member used, except those listed. */
        public static TypeRule allExcept(String type, String... excluded) {
            return new TypeRule(type, true, true, Set.of(excluded), null, Map.of(), Map.of());
        }

        /** The type may be named; only the listed members may be used. */
        public static TypeRule only(String type, String... allowed) {
            return new TypeRule(type, true, false, Set.of(allowed), null, Map.of(), Map.of());
        }

        /** The same members, but the type itself may not be named (an intermediate class such as AbstractList). */
        public TypeRule memberOnly() {
            return new TypeRule(type, false, allMembers, members, feature, memberFeatures, overloads);
        }

        /** The same rule behind a feature gate. */
        public TypeRule withFeature(String featureId) {
            return new TypeRule(type, nameable, allMembers, members, Objects.requireNonNull(featureId, "featureId"), memberFeatures, overloads);
        }

        /** The same rule with these allowed members behind a feature gate of their own. */
        public TypeRule withMemberFeature(String featureId, String... gated) {
            Objects.requireNonNull(featureId, "featureId");
            Map<String, String> all = new LinkedHashMap<>(memberFeatures);
            for (String member : gated) {
                all.put(member, featureId);
            }
            return new TypeRule(type, nameable, allMembers, members, feature, all, overloads);
        }

        /**
         * The same rule, with this member limited to these argument lists: each is the erased parameter types joined by
         * commas ("java.lang.String,boolean"; "" for none). Another overload of the member is denied (Scanner.next(Pattern),
         * new File(String, String)).
         */
        public TypeRule withOverloads(String member, String... signatures) {
            Map<String, Set<String>> all = new LinkedHashMap<>(overloads);
            all.put(member, Set.of(signatures));
            return new TypeRule(type, nameable, allMembers, members, feature, memberFeatures, all);
        }

        /** Whether this argument list (erased parameter types joined by commas) may be used with the member: true when the rule limits none. */
        public boolean allowsSignature(String member, String signature) {
            Set<String> limited = overloads.get(member);
            return limited == null || limited.contains(signature);
        }

        /** The argument lists the rule limits the member to, or empty when it limits none. */
        public Set<String> signaturesOf(String member) {
            return overloads.getOrDefault(member, Set.of());
        }

        /** Whether the member (a field, method or CONSTRUCTOR) may be used. */
        public boolean allows(String member) {
            return allMembers != members.contains(member);
        }

        /** The feature a use of the member needs (null: the type itself): the member's own, else the type's; null when neither is gated. */
        public String featureOf(String member) {
            String own = member == null ? null : memberFeatures.get(member);
            return own != null ? own : feature;
        }
    }

    /** Feature ids of the java.util collections (AGENTS.md 5.3; the registry that unlocks them comes from content:gen). */
    static final String ARRAYLIST = "java.arraylist";
    static final String HASHMAP = "java.hashmap";
    static final String HASHSET = "java.hashset";
    /** The Archive Tower's files (docs/content/files.md): File, FileReader, BufferedReader, FileWriter, BufferedWriter, Scanner, IOException. */
    static final String FILES = "java.files";
    private static final String JAVA_UTIL = "java.util.";

    /**
     * The M1 allowlist (blueprint "Gate (step 3)"). Denied on purpose: Object.getClass, hashCode
     * everywhere (A8), wait/notify, System members but out and err (D8: no clocks), PrintStream members but
     * print/println/printf/format, Math.random, streams and spliterators, members taking lambdas
     * (forEach, removeIf, compute, merge), system-property readers (Integer.getInteger and kin) and every
     * type not listed (Class, Thread, Runtime, Random, Scanner, java.io, java.nio, reflection, ...).
     * Intermediate classes that declare members of allowed types (AbstractStringBuilder, AbstractList,
     * ...) may be used through those types but not named. Arrays.asList and the Collections members that
     * take or return a List need java.arraylist (step 3 review outcome B1).
     */
    public static final AllowList STANDARD = of(standardRules());

    private final List<TypeRule> rules;
    private final Map<String, TypeRule> byType;

    private static List<TypeRule> standardRules() {
        List<TypeRule> rules = new ArrayList<>(List.of(
                TypeRule.only("java.lang.Object", CONSTRUCTOR, "equals", "toString"),
                TypeRule.allExcept("java.lang.String", "hashCode", "chars", "codePoints", "lines", "transform", "describeConstable",
                        "resolveConstantDesc", "CASE_INSENSITIVE_ORDER"),
                TypeRule.allExcept("java.lang.StringBuilder", "chars", "codePoints"),
                TypeRule.allExcept("java.lang.AbstractStringBuilder", "chars", "codePoints").memberOnly(),
                TypeRule.allExcept("java.lang.CharSequence", "chars", "codePoints"),
                TypeRule.allExcept("java.lang.Comparable"),
                TypeRule.only("java.lang.Iterable", "iterator"),
                TypeRule.allExcept("java.lang.Math", "random"),
                TypeRule.allExcept("java.lang.Number"),
                TypeRule.allExcept("java.lang.Integer", "hashCode", "TYPE", "describeConstable", "resolveConstantDesc", "getInteger"),
                TypeRule.allExcept("java.lang.Long", "hashCode", "TYPE", "describeConstable", "resolveConstantDesc", "getLong"),
                TypeRule.allExcept("java.lang.Double", "hashCode", "TYPE", "describeConstable", "resolveConstantDesc"),
                TypeRule.allExcept("java.lang.Boolean", "hashCode", "TYPE", "describeConstable", "getBoolean"),
                TypeRule.allExcept("java.lang.Character", "hashCode", "TYPE", "describeConstable"),
                TypeRule.only("java.lang.Override"),
                TypeRule.only("java.lang.Enum", "name", "ordinal", "toString", "equals", "compareTo").memberOnly(),
                TypeRule.only("java.lang.System", "out", "err"),
                TypeRule.only("java.io.PrintStream", "print", "println", "printf", "format").memberOnly(),
                TypeRule.only("java.lang.Throwable", "getMessage", "toString").memberOnly(),
                TypeRule.allExcept("java.lang.NullPointerException", "fillInStackTrace"),
                TypeRule.allExcept("java.util.ArrayList", "forEach", "removeIf", "replaceAll", "spliterator", "hashCode").withFeature(ARRAYLIST),
                TypeRule.allExcept("java.util.List", "replaceAll", "spliterator", "hashCode").withFeature(ARRAYLIST),
                TypeRule.allExcept("java.util.AbstractList", "hashCode").memberOnly().withFeature(ARRAYLIST),
                TypeRule.allExcept("java.util.AbstractCollection").memberOnly(),
                TypeRule.allExcept("java.util.Collection", "stream", "parallelStream", "removeIf", "spliterator", "hashCode").memberOnly(),
                TypeRule.allExcept("java.util.HashMap", "compute", "computeIfAbsent", "computeIfPresent", "merge", "forEach", "replaceAll")
                        .withFeature(HASHMAP),
                TypeRule.allExcept("java.util.Map", "compute", "computeIfAbsent", "computeIfPresent", "merge", "forEach", "replaceAll", "hashCode")
                        .withFeature(HASHMAP),
                TypeRule.allExcept("java.util.AbstractMap", "hashCode").memberOnly().withFeature(HASHMAP),
                TypeRule.allExcept("java.util.Map.Entry", "comparingByKey", "comparingByValue", "hashCode").withFeature(HASHMAP),
                TypeRule.allExcept("java.util.HashSet", "spliterator").withFeature(HASHSET),
                TypeRule.allExcept("java.util.Set", "spliterator", "hashCode").withFeature(HASHSET),
                TypeRule.allExcept("java.util.AbstractSet", "hashCode").memberOnly().withFeature(HASHSET),
                TypeRule.only("java.util.Iterator", "hasNext", "next", "remove"),
                TypeRule.only("java.util.Arrays", "toString", "deepToString", "fill", "copyOf", "copyOfRange", "equals", "deepEquals", "sort",
                        "binarySearch", "asList").withMemberFeature(ARRAYLIST, "asList"),
                TypeRule.only("java.util.Collections", "sort", "reverse", "max", "min", "swap", "frequency", "binarySearch", "fill", "nCopies")
                        .withMemberFeature(ARRAYLIST, "sort", "reverse", "swap", "binarySearch", "fill", "nCopies"),
                TypeRule.allExcept("java.util.Objects", "hash", "hashCode")));
        rules.addAll(fileRules());
        // Exception, RuntimeException and the common unchecked exceptions: thrown, caught and constructed.
        for (String exception : List.of("java.lang.Exception", "java.lang.RuntimeException", "java.lang.ArithmeticException",
                "java.lang.ArrayIndexOutOfBoundsException", "java.lang.ArrayStoreException", "java.lang.ClassCastException",
                "java.lang.IllegalArgumentException", "java.lang.IllegalStateException", "java.lang.IndexOutOfBoundsException",
                "java.lang.NegativeArraySizeException", "java.lang.NumberFormatException", "java.lang.StringIndexOutOfBoundsException",
                "java.lang.UnsupportedOperationException", "java.util.NoSuchElementException")) {
            rules.add(TypeRule.allExcept(exception));
        }
        return rules;
    }

    /**
     * The file types of Archive Tower (docs/content/files.md), all behind the feature java.files: only the members and
     * argument lists the lesson teaches, since a real java.io type would reach a real file. Each type here has a shim in
     * farmbots.files that the compiled class is pointed at (ClassRemapper); FileAllowTests checks that each listed
     * member and argument list exists on the shim. Members javac finds in a superclass (FileReader.read is
     * InputStreamReader's) are listed on that superclass, which player code cannot name.
     */
    private static List<TypeRule> fileRules() {
        String none = "";
        return List.of(
                TypeRule.only("java.io.File", CONSTRUCTOR, "exists", "isFile", "getName", "length", "toString").withFeature(FILES)
                        .withOverloads(CONSTRUCTOR, "java.lang.String").withOverloads("exists", none).withOverloads("isFile", none)
                        .withOverloads("getName", none).withOverloads("length", none).withOverloads("toString", none),
                TypeRule.only("java.io.FileReader", CONSTRUCTOR).withFeature(FILES).withOverloads(CONSTRUCTOR, "java.lang.String", "java.io.File"),
                TypeRule.only("java.io.InputStreamReader", "read", "ready", "close").memberOnly().withFeature(FILES).withOverloads("read", none)
                        .withOverloads("ready", none).withOverloads("close", none),
                TypeRule.only("java.io.Reader", "read", "ready", "close").memberOnly().withFeature(FILES).withOverloads("read", none)
                        .withOverloads("ready", none).withOverloads("close", none),
                TypeRule.only("java.io.BufferedReader", CONSTRUCTOR, "readLine", "read", "ready", "close").withFeature(FILES)
                        .withOverloads(CONSTRUCTOR, "java.io.Reader").withOverloads("readLine", none).withOverloads("read", none)
                        .withOverloads("ready", none).withOverloads("close", none),
                TypeRule.only("java.io.FileWriter", CONSTRUCTOR).withFeature(FILES)
                        .withOverloads(CONSTRUCTOR, "java.lang.String", "java.lang.String,boolean", "java.io.File", "java.io.File,boolean"),
                TypeRule.only("java.io.OutputStreamWriter", "write", "flush", "close").memberOnly().withFeature(FILES)
                        .withOverloads("write", "int").withOverloads("flush", none).withOverloads("close", none),
                TypeRule.only("java.io.Writer", "write", "append", "flush", "close").memberOnly().withFeature(FILES)
                        .withOverloads("write", "java.lang.String", "int").withOverloads("append", "java.lang.CharSequence")
                        .withOverloads("flush", none).withOverloads("close", none),
                TypeRule.only("java.io.BufferedWriter", CONSTRUCTOR, "write", "newLine", "flush", "close").withFeature(FILES)
                        .withOverloads(CONSTRUCTOR, "java.io.Writer").withOverloads("write", "java.lang.String", "int")
                        .withOverloads("newLine", none).withOverloads("flush", none).withOverloads("close", none),
                TypeRule.allExcept("java.io.IOException").withFeature(FILES),
                TypeRule.allExcept("java.io.FileNotFoundException").withFeature(FILES),
                TypeRule.only("java.util.Scanner", CONSTRUCTOR, "hasNext", "next", "hasNextLine", "nextLine", "hasNextInt", "nextInt", "hasNextDouble",
                        "nextDouble", "close").withFeature(FILES).withOverloads(CONSTRUCTOR, "java.io.File", "java.lang.String")
                        .withOverloads("hasNext", none).withOverloads("next", none).withOverloads("hasNextLine", none).withOverloads("nextLine", none)
                        .withOverloads("hasNextInt", none).withOverloads("nextInt", none).withOverloads("hasNextDouble", none)
                        .withOverloads("nextDouble", none).withOverloads("close", none),
                TypeRule.allExcept("java.util.InputMismatchException").withFeature(FILES));
    }

    private AllowList(List<TypeRule> rules) {
        Map<String, TypeRule> byType = new LinkedHashMap<>();
        for (TypeRule rule : rules) {
            if (byType.put(rule.type(), rule) != null) {
                throw new IllegalArgumentException("the allowlist names " + rule.type() + " twice");
            }
        }
        this.rules = List.copyOf(rules);
        this.byType = Map.copyOf(byType);
    }

    /** An allowlist of exactly these rules; a type may appear once. */
    public static AllowList of(List<TypeRule> rules) {
        return new AllowList(rules);
    }

    /** This allowlist plus more rules, for types it does not name yet. */
    public AllowList with(TypeRule... more) {
        List<TypeRule> all = new ArrayList<>(rules);
        all.addAll(List.of(more));
        return new AllowList(all);
    }

    public Optional<TypeRule> rule(String type) {
        return Optional.ofNullable(byType.get(type));
    }

    public List<TypeRule> rules() {
        return rules;
    }

    /** The feature ids the rules name, for types and for members. */
    public Set<String> features() {
        Set<String> features = new TreeSet<>();
        for (TypeRule rule : rules) {
            if (rule.feature() != null) {
                features.add(rule.feature());
            }
            features.addAll(rule.memberFeatures().values());
        }
        return Set.copyOf(features);
    }

    /**
     * The java.util types a strategy body imports on line 1 (user ruling 2026-12-07): every top-level
     * java.util type a rule lets player code name, behind a feature gate or not, in rule order. Derived
     * from the rules, never a hand-kept list (golden rule 5). Nested types such as Map.Entry are reached
     * through their outer type, and member-only types cannot be named at all.
     */
    public List<String> javaUtilImports() {
        List<String> imports = new ArrayList<>();
        for (TypeRule rule : rules) {
            String type = rule.type();
            if (rule.nameable() && type.startsWith(JAVA_UTIL) && type.indexOf('.', JAVA_UTIL.length()) < 0) {
                imports.add(type);
            }
        }
        return List.copyOf(imports);
    }
}
