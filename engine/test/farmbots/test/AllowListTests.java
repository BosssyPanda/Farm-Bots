package farmbots.test;

import static farmbots.test.TestKit.check;
import static farmbots.test.TestKit.equal;
import static farmbots.test.TestKit.thrown;

import com.sun.source.util.JavacTask;
import farmbots.verify.AllowList;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import javax.lang.model.element.Element;
import javax.lang.model.element.TypeElement;
import javax.lang.model.util.Elements;
import javax.tools.ToolProvider;

/** AllowList: the standard data (every name real in JDK 17, the blueprint's denials) and the rule semantics. */
final class AllowListTests {
    private AllowListTests() {
    }

    /** JDK 17's own elements, through javac, to check the allowlist's names. */
    static Elements jdk() {
        JavacTask task = (JavacTask) ToolProvider.getSystemJavaCompiler().getTask(null, null, null, List.of("-proc:none"), null, List.of());
        return task.getElements();
    }

    static Set<String> memberNames(Elements elements, TypeElement type) {
        Set<String> names = new HashSet<>();
        for (Element member : elements.getAllMembers(type)) {
            names.add(member.getSimpleName().toString());
        }
        return names;
    }

    static void register(TestKit kit) {
        kit.test("allowlist: every type and member the standard allowlist names exists in JDK 17", () -> {
            Elements elements = jdk();
            List<AllowList.TypeRule> rules = AllowList.STANDARD.rules();
            check(rules.size() > 30, "rules: " + rules.size());
            for (AllowList.TypeRule rule : rules) {
                TypeElement type = elements.getTypeElement(rule.type());
                check(type != null, "a JDK 17 type: " + rule.type());
                Set<String> names = memberNames(elements, type);
                for (String member : rule.members()) {
                    check(names.contains(member), rule.type() + " has a member named " + member);
                }
            }
        });

        kit.test("allowlist: the standard data denies what the blueprint names", () -> {
            AllowList.TypeRule object = AllowList.STANDARD.rule("java.lang.Object").orElseThrow();
            for (String denied : List.of("getClass", "hashCode", "wait", "notify", "notifyAll", "finalize", "clone")) {
                check(!object.allows(denied), "Object." + denied);
            }
            check(object.allows("equals") && object.allows("toString") && object.allows(AllowList.CONSTRUCTOR), "Object.equals, toString, new");
            AllowList.TypeRule system = AllowList.STANDARD.rule("java.lang.System").orElseThrow();
            check(system.allows("out") && system.allows("err"), "System.out and System.err");
            for (String denied : List.of("exit", "getenv", "getProperty", "nanoTime", "currentTimeMillis", "in", "setOut", "arraycopy", "gc")) {
                check(!system.allows(denied), "System." + denied);
            }
            check(!AllowList.STANDARD.rule("java.lang.String").orElseThrow().allows("hashCode"), "String.hashCode (A8)");
            check(!AllowList.STANDARD.rule("java.lang.Math").orElseThrow().allows("random"), "Math.random");
            check(!AllowList.STANDARD.rule("java.lang.Throwable").orElseThrow().nameable(), "Throwable cannot be named");
            for (String absent : List.of("java.lang.Class", "java.lang.Thread", "java.lang.Runtime", "java.lang.ProcessHandle", "java.lang.ClassLoader",
                    "java.lang.StackTraceElement", "java.lang.Error", "java.util.Random", "java.io.PrintWriter", "java.io.FileInputStream")) {
                check(AllowList.STANDARD.rule(absent).isEmpty(), "no rule for " + absent);
            }
            equal(Set.of("java.arraylist", "java.hashmap", "java.hashset", "java.files"), AllowList.STANDARD.features(), "feature ids");
            equal("java.arraylist", AllowList.STANDARD.rule("java.util.ArrayList").orElseThrow().feature(), "ArrayList's feature");
            equal(null, AllowList.STANDARD.rule("java.util.Arrays").orElseThrow().feature(), "Arrays needs no feature");
        });

        kit.test("allowlist: rule semantics: allExcept, only, memberOnly and withFeature", () -> {
            AllowList.TypeRule all = AllowList.TypeRule.allExcept("java.lang.Math", "random");
            check(all.nameable() && all.allMembers() && all.allows("max") && all.allows(AllowList.CONSTRUCTOR) && !all.allows("random"), "allExcept");
            equal(null, all.feature(), "no feature");
            AllowList.TypeRule only = AllowList.TypeRule.only("java.lang.System", "out", "err");
            check(only.nameable() && !only.allMembers() && only.allows("out") && !only.allows("exit") && !only.allows(AllowList.CONSTRUCTOR), "only");
            AllowList.TypeRule hidden = only.memberOnly();
            check(!hidden.nameable() && hidden.allows("out"), "memberOnly keeps the members");
            equal("java.x", AllowList.TypeRule.allExcept("java.util.ArrayList").withFeature("java.x").feature(), "withFeature");
            thrown(NullPointerException.class, () -> AllowList.TypeRule.only(null));
            thrown(IllegalArgumentException.class, () -> AllowList.TypeRule.only("java.lang..Math"));
        });

        kit.test("allowlist: a member feature gates single members; it replaces the type's feature and must name an allowed member", () -> {
            AllowList.TypeRule arrays = AllowList.TypeRule.only("java.util.Arrays", "sort", "asList").withMemberFeature("java.x", "asList");
            equal("java.x", arrays.featureOf("asList"), "the member's own feature");
            equal(null, arrays.featureOf("sort"), "an ungated member of an ungated type");
            equal(null, arrays.featureOf(null), "the type itself");
            AllowList.TypeRule list = AllowList.TypeRule.allExcept("java.util.List", "spliterator").withFeature("java.list").withMemberFeature("java.y", "of");
            equal("java.y", list.featureOf("of"), "a member's feature replaces the type's");
            equal("java.list", list.featureOf("size"), "the other members need the type's");
            equal("java.y", list.memberOnly().featureOf("of"), "memberOnly keeps member features");
            thrown(IllegalArgumentException.class, () -> AllowList.TypeRule.only("java.util.Arrays", "sort").withMemberFeature("java.x", "asList"));
            thrown(IllegalArgumentException.class, () -> AllowList.TypeRule.allExcept("java.util.List", "of").withMemberFeature("java.y", "of"));
            thrown(NullPointerException.class, () -> arrays.withMemberFeature(null, "sort"));
            equal(Set.of("java.x", "java.list", "java.y"), AllowList.of(List.of(arrays, list)).features(), "features() names member features too");
            AllowList.TypeRule standardArrays = AllowList.STANDARD.rule("java.util.Arrays").orElseThrow();
            equal(List.of("java.arraylist", "null"), List.of(standardArrays.featureOf("asList"), String.valueOf(standardArrays.featureOf("sort"))),
                    "Arrays.asList builds a List; Arrays.sort sorts an array");
        });

        kit.test("allowlist: a strategy body auto-imports the nameable top-level java.util types, gated or not, in rule order", () -> {
            List<String> imports = AllowList.STANDARD.javaUtilImports();
            check(imports.containsAll(List.of("java.util.ArrayList", "java.util.List", "java.util.HashMap", "java.util.Map", "java.util.HashSet",
                    "java.util.Set", "java.util.Iterator", "java.util.Arrays", "java.util.Collections", "java.util.Objects")), "imports: " + imports);
            for (String excluded : List.of("java.util.AbstractList", "java.util.AbstractCollection", "java.util.Collection", "java.util.Map.Entry",
                    "java.lang.Math")) {
                check(!imports.contains(excluded), "not imported: " + excluded);
            }
            AllowList custom = AllowList.of(List.of(AllowList.TypeRule.allExcept("java.util.Set").withFeature("java.s"),
                    AllowList.TypeRule.only("java.lang.Math", "max"), AllowList.TypeRule.allExcept("java.util.AbstractSet").memberOnly(),
                    AllowList.TypeRule.allExcept("java.util.ArrayList")));
            equal(List.of("java.util.Set", "java.util.ArrayList"), custom.javaUtilImports(), "derived from the rules, in their order");
        });

        kit.test("allowlist: of() and with() refuse a type twice; with() leaves the original unchanged", () -> {
            AllowList.TypeRule math = AllowList.TypeRule.allExcept("java.lang.Math", "random");
            AllowList.TypeRule system = AllowList.TypeRule.only("java.lang.System", "out", "err");
            AllowList custom = AllowList.of(List.of(math, system));
            check(custom.rule("java.lang.Math").isPresent() && custom.rule("java.lang.Thread").isEmpty(), "lookup");
            thrown(IllegalArgumentException.class, () -> AllowList.of(List.of(math, math)));
            thrown(IllegalArgumentException.class, () -> custom.with(AllowList.TypeRule.only("java.lang.Math")));
            AllowList wider = custom.with(AllowList.TypeRule.allExcept("java.lang.StackTraceElement"));
            check(wider.rule("java.lang.StackTraceElement").isPresent(), "added");
            check(custom.rule("java.lang.StackTraceElement").isEmpty(), "the original is unchanged");
            equal(Set.of(), custom.features(), "no features");
        });
    }
}
