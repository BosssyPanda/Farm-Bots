package farmbots.verify;

import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Objects;
import java.util.Set;
import javax.lang.model.SourceVersion;
import javax.lang.model.element.Element;
import javax.lang.model.element.ElementKind;
import javax.lang.model.element.ExecutableElement;
import javax.lang.model.element.TypeElement;
import javax.lang.model.type.ArrayType;
import javax.lang.model.type.DeclaredType;
import javax.lang.model.type.TypeKind;
import javax.lang.model.type.TypeMirror;

/**
 * Objective structure rules, the Gate's last phase (AGENTS.md 5.3, blueprint "Gate (step 3)"):
 * requiresMethod (declared and called), requiresRecursion (direct, or through other player methods: D7),
 * requiresNestedLoop (a loop inside a loop of one method) and forbidsSymbol.
 *
 * <p>requiresMethod, requiresRecursion and requiresNestedLoop count only code reachable from the roots
 * (step 3 review outcome B4, see StructureFacts): the methods the engine calls (Strategy.run; step 4 adds
 * the methods its harness calls) and what they reach. A known limit, closed at run time rather than here:
 * the facts are static, so a branch that never runs still counts ({@code if (n < 0) return sumTo(n);}
 * passes requiresRecursion), and so does an inner loop that never iterates. Rule R4's fake solutions and
 * the harness's runtime counts catch those (steps 4 and 5).
 */
public final class StructureRules {
    /** What a rule checks. */
    public enum Kind {
        REQUIRES_METHOD,
        REQUIRES_RECURSION,
        REQUIRES_NESTED_LOOP,
        FORBIDS_SYMBOL
    }

    /**
     * One rule. target: the method name, or for FORBIDS_SYMBOL "pkg.Type" or "pkg.Type#member"; params and
     * returns: the required signature of REQUIRES_METHOD, or null for any.
     */
    public record Rule(Kind kind, String target, List<String> params, String returns) {
        public Rule {
            Objects.requireNonNull(kind, "kind");
            params = params == null ? null : List.copyOf(params);
        }
    }

    /**
     * A player method the engine calls: structure facts count the code reachable from these. type is a
     * player class's name, method its name, params its parameter types (as requiresMethod names them).
     */
    public record Root(String type, String method, List<String> params) {
        public Root {
            identifier(type);
            identifier(method);
            params = List.copyOf(params);
            for (String param : params) {
                typeName(param, false);
            }
        }
    }

    private static final String MEMBER_SEPARATOR = "#";
    private static final String ARRAY_SUFFIX = "[]";
    private static final List<String> PRIMITIVES = List.of("boolean", "byte", "char", "short", "int", "long", "float", "double");
    private static final String VOID = "void";

    /**
     * The entry point of every run: Strategy.run(Drone, Farm), on a Strategy the engine constructs.
     * Declared after PRIMITIVES, which its validation reads while the class initializes.
     */
    public static final Root RUN = new Root(EntryPoint.CLASS_NAME, EntryPoint.METHOD_NAME, List.of("Drone", "Farm"));

    private StructureRules() {
    }

    /** A method of this name must be declared and called from code outside its own body. */
    public static Rule requiresMethod(String name) {
        return new Rule(Kind.REQUIRES_METHOD, identifier(name), null, null);
    }

    /**
     * The same, for the overload with these parameter types and this return type: simple or qualified
     * names, primitives and [] suffixes (generic arguments are not part of the match).
     */
    public static Rule requiresMethod(String name, List<String> params, String returns) {
        Objects.requireNonNull(params, "params");
        Objects.requireNonNull(returns, "returns");
        for (String param : params) {
            typeName(param, false);
        }
        typeName(returns, true);
        return new Rule(Kind.REQUIRES_METHOD, identifier(name), params, returns);
    }

    /** A method of this name must lie on a cycle of calls between player methods (D7). */
    public static Rule requiresRecursion(String name) {
        return new Rule(Kind.REQUIRES_RECURSION, identifier(name), null, null);
    }

    /** Some method must hold a loop inside another loop. */
    public static Rule requiresNestedLoop() {
        return new Rule(Kind.REQUIRES_NESTED_LOOP, null, null, null);
    }

    /** "pkg.Type" forbids every use of the type and its members; "pkg.Type#member" forbids that member (every overload). */
    public static Rule forbidsSymbol(String symbol) {
        Objects.requireNonNull(symbol, "symbol");
        String[] parts = symbol.split(MEMBER_SEPARATOR, -1);
        boolean valid = parts.length <= 2 && SourceVersion.isName(parts[0]) && (parts.length == 1 || SourceVersion.isIdentifier(parts[1]));
        if (!valid) {
            throw new IllegalArgumentException("forbidsSymbol needs pkg.Type or pkg.Type#member: " + symbol);
        }
        return new Rule(Kind.FORBIDS_SYMBOL, symbol, null, null);
    }

    /**
     * Checks the rules in order against the program; roots are the methods the engine calls, and uses the
     * allowed JDK and API uses the allowlist phase recorded. A forbidsSymbol rule naming a type or member
     * JDK 17 does not have is a content bug and throws IllegalArgumentException instead of passing
     * silently; so does a rule kind without a check here.
     */
    static List<Finding> check(Program program, List<Rule> rules, List<Root> roots, List<FeatureDetector.Use> uses) {
        List<Finding> findings = new ArrayList<>();
        if (rules.isEmpty()) {
            return findings;
        }
        StructureFacts facts = StructureFacts.of(program, roots);
        for (Rule rule : rules) {
            switch (rule.kind()) {
                case REQUIRES_METHOD:
                    requiredMethod(program, facts, rule, findings);
                    break;
                case REQUIRES_RECURSION:
                    recursion(program, facts, rule, findings);
                    break;
                case REQUIRES_NESTED_LOOP:
                    if (!facts.hasReachableNestedLoop()) {
                        findings.add(Finding.atStart(program, "requires-nested-loop",
                                "This objective needs a loop inside another loop in the same method, in code that runs."));
                    }
                    break;
                case FORBIDS_SYMBOL:
                    forbidden(program, rule, uses, findings);
                    break;
                default:
                    throw new IllegalStateException("no check for structure rule kind " + rule.kind());
            }
        }
        return findings;
    }

    private static void requiredMethod(Program program, StructureFacts facts, Rule rule, List<Finding> findings) {
        List<StructureFacts.Declared> matching = new ArrayList<>();
        for (StructureFacts.Declared declared : facts.declared()) {
            if (declared.method().getSimpleName().contentEquals(rule.target()) && signatureMatches(program, declared.method(), rule)) {
                if (facts.isReachable(declared.method())) {
                    return;
                }
                matching.add(declared);
            }
        }
        if (matching.isEmpty()) {
            String wanted = rule.params() == null ? "a method named " + rule.target()
                    : "a method " + rule.target() + "(" + String.join(", ", rule.params()) + ") that returns " + rule.returns();
            findings.add(Finding.atStart(program, "requires-method", "This objective needs " + wanted + ". Declare it and call it from your code."));
            return;
        }
        StructureFacts.Declared first = matching.get(0);
        findings.add(at(program, first, "requires-method", rule.target() + " is declared but never called from code that runs. Call it from your code."));
    }

    private static void recursion(Program program, StructureFacts facts, Rule rule, List<Finding> findings) {
        StructureFacts.Declared first = null;
        StructureFacts.Declared unreached = null;
        for (StructureFacts.Declared declared : facts.declared()) {
            if (declared.method().getSimpleName().contentEquals(rule.target()) && declared.method().getKind() == ElementKind.METHOD) {
                boolean recursive = facts.isRecursive(declared.method());
                if (recursive && facts.isReachable(declared.method())) {
                    return;
                }
                first = first == null ? declared : first;
                unreached = unreached == null && recursive ? declared : unreached;
            }
        }
        if (first == null) {
            findings.add(Finding.atStart(program, "requires-recursion",
                    "This objective needs a recursive method named " + rule.target() + ": a method that calls itself."));
            return;
        }
        if (unreached != null) {
            findings.add(at(program, unreached, "requires-recursion",
                    rule.target() + " calls itself, but it is never called from code that runs. Call it from your code."));
            return;
        }
        findings.add(at(program, first, "requires-recursion",
                rule.target() + " must be recursive: it has to call itself, directly or through other methods."));
    }

    private static Finding at(Program program, StructureFacts.Declared declared, String code, String message) {
        long start = program.start(declared.unit(), declared.tree());
        long end = program.end(declared.unit(), declared.tree());
        return Finding.of(declared.unit(), Math.max(0, start), Math.max(Math.max(0, start), end), code, message);
    }

    private static boolean signatureMatches(Program program, ExecutableElement method, Rule rule) {
        if (rule.params() == null) {
            return true;
        }
        return typeForms(program, method.getReturnType()).contains(rule.returns()) && parametersMatch(program, method, rule.params());
    }

    /** Whether the method's parameter types are these, by simple or qualified name. */
    static boolean parametersMatch(Program program, ExecutableElement method, List<String> params) {
        if (method.getParameters().size() != params.size()) {
            return false;
        }
        for (int i = 0; i < params.size(); i++) {
            if (!typeForms(program, method.getParameters().get(i).asType()).contains(params.get(i))) {
                return false;
            }
        }
        return true;
    }

    /** The names a rule may use for a type: int, int[], Farm, farmbots.api.Farm, String[][] (erasure, no generics). */
    private static Set<String> typeForms(Program program, TypeMirror type) {
        TypeMirror erased = program.types().erasure(type);
        Set<String> forms = new HashSet<>();
        if (erased.getKind() == TypeKind.ARRAY) {
            for (String component : typeForms(program, ((ArrayType) erased).getComponentType())) {
                forms.add(component + ARRAY_SUFFIX);
            }
        } else if (erased.getKind() == TypeKind.DECLARED) {
            TypeElement element = (TypeElement) ((DeclaredType) erased).asElement();
            forms.add(element.getSimpleName().toString());
            forms.add(element.getQualifiedName().toString());
        } else {
            forms.add(erased.getKind().name().toLowerCase(Locale.ROOT));
        }
        return forms;
    }

    private static void forbidden(Program program, Rule rule, List<FeatureDetector.Use> uses, List<Finding> findings) {
        String[] parts = rule.target().split(MEMBER_SEPARATOR, -1);
        TypeElement target = program.elements().getTypeElement(parts[0]);
        if (target == null) {
            throw new IllegalArgumentException("forbidsSymbol names a type JDK 17 does not have: " + rule.target());
        }
        String member = parts.length > 1 ? parts[1] : null;
        if (member != null && !hasMember(program, target, member)) {
            throw new IllegalArgumentException("forbidsSymbol names a member " + parts[0] + " does not have: " + rule.target());
        }
        TypeMirror targetType = program.types().erasure(target.asType());
        Set<String> reported = new HashSet<>();
        for (FeatureDetector.Use use : uses) {
            boolean viaReceiver = use.member() != null && use.receiver() != null && use.receiver().getKind() == TypeKind.DECLARED
                    && program.types().isSubtype(program.types().erasure(use.receiver()), targetType);
            boolean sameType = use.type().equals(target);
            boolean matches = member == null ? sameType || viaReceiver : member.equals(use.member()) && (sameType || viaReceiver);
            if (matches && reported.add(use.unit().index() + ":" + use.start())) {
                findings.add(Finding.of(use.unit(), use.start(), use.end(), "forbidden-symbol",
                        "This objective does not allow " + rule.target().replace(MEMBER_SEPARATOR, ".") + ": write that part yourself."));
            }
        }
    }

    private static boolean hasMember(Program program, TypeElement type, String member) {
        for (Element element : program.elements().getAllMembers(type)) {
            if (element.getSimpleName().contentEquals(member)) {
                return true;
            }
        }
        return false;
    }

    private static String identifier(String name) {
        Objects.requireNonNull(name, "name");
        if (!SourceVersion.isIdentifier(name) || SourceVersion.isKeyword(name)) {
            throw new IllegalArgumentException("not a Java identifier: " + name);
        }
        return name;
    }

    private static void typeName(String type, boolean returnType) {
        String base = type;
        while (base.endsWith(ARRAY_SUFFIX)) {
            base = base.substring(0, base.length() - ARRAY_SUFFIX.length());
        }
        boolean primitive = PRIMITIVES.contains(base) || returnType && base.equals(VOID) && base.equals(type);
        if (!primitive && !SourceVersion.isName(base)) {
            throw new IllegalArgumentException("not a type name: " + type);
        }
    }
}
