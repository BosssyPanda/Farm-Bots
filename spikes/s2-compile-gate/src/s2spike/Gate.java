package s2spike;

import com.sun.source.tree.CatchTree;
import com.sun.source.tree.CompilationUnitTree;
import com.sun.source.tree.IdentifierTree;
import com.sun.source.tree.MemberReferenceTree;
import com.sun.source.tree.MemberSelectTree;
import com.sun.source.tree.MethodTree;
import com.sun.source.tree.NewClassTree;
import com.sun.source.tree.Tree;
import com.sun.source.tree.UnionTypeTree;
import com.sun.source.util.SourcePositions;
import com.sun.source.util.TreePath;
import com.sun.source.util.TreePathScanner;
import com.sun.source.util.Trees;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import javax.lang.model.element.Element;
import javax.lang.model.element.Modifier;
import javax.lang.model.element.PackageElement;
import javax.lang.model.element.TypeElement;
import javax.tools.Diagnostic;

/**
 * The security Gate. It runs over javac's trees after {@code analyze()}, when every name has been
 * resolved to the element it denotes, so it judges symbols rather than text: unicode escapes,
 * imports, fully qualified names, method references, inferred {@code var} types and shadowing all
 * resolve exactly as the compiler resolves them.
 */
final class Gate {

    /** Why a construct is denied; the id is the stable code that travels with the diagnostic. */
    enum Rule {
        SYSTEM_CONTROL("system-control"),
        RUNTIME("runtime"),
        THREADS("threads"),
        PROCESSES("processes"),
        CLASS_LOADING("class-loading"),
        REFLECTION("reflection"),
        FILE_IO("file-io"),
        NETWORK("network"),
        CATCH_THROWABLE("catch-throwable"),
        NATIVE_METHOD("native-method");

        private final String id;

        Rule(String id) {
            this.id = id;
        }

        String id() {
            return id;
        }
    }

    /** A denied construct; {@code offset} is a character offset into the compiled source text. */
    record Violation(Rule rule, long offset, String subject) {
        String message() {
            return subject + " is not allowed (" + rule.id() + ")";
        }
    }

    private record MemberRule(Rule rule, Set<String> members) {
    }

    private static final Map<String, Rule> DENIED_TYPES = Map.of(
            "java.lang.Runtime", Rule.RUNTIME,
            "java.lang.Thread", Rule.THREADS,
            "java.lang.ThreadGroup", Rule.THREADS,
            "java.lang.ProcessBuilder", Rule.PROCESSES,
            "java.lang.ClassLoader", Rule.CLASS_LOADING,
            "java.io.RandomAccessFile", Rule.FILE_IO);

    /** Each package is denied together with its subpackages. */
    private static final Map<String, Rule> DENIED_PACKAGES = Map.of(
            "java.lang.reflect", Rule.REFLECTION,
            "java.lang.invoke", Rule.REFLECTION,
            "java.nio.file", Rule.FILE_IO,
            "java.net", Rule.NETWORK);

    private static final Map<String, MemberRule> DENIED_MEMBERS = Map.of(
            "java.lang.System", new MemberRule(Rule.SYSTEM_CONTROL, Set.of(
                    "exit", "getenv", "getProperty", "setProperty", "setOut", "setErr", "setIn", "load", "loadLibrary")),
            "java.lang.Class", new MemberRule(Rule.CLASS_LOADING, Set.of("forName")));

    /** java.io types whose simple name starts with File: File, FileReader, FileOutputStream, ... */
    private static final String FILE_TYPES_PACKAGE = "java.io";
    private static final String FILE_TYPES_PREFIX = "File";

    /** Catching these would also catch the engine's own stop signal, which is an Error. */
    private static final Set<String> UNCATCHABLE = Set.of("java.lang.Throwable", "java.lang.Error");

    private final Trees trees;

    Gate(Trees trees) {
        this.trees = trees;
    }

    /** Every denied construct in the unit, in tree order. The unit must have compiled without errors. */
    List<Violation> inspect(CompilationUnitTree unit) {
        Scanner scanner = new Scanner(unit);
        scanner.scan(unit, null);
        return List.copyOf(scanner.violations);
    }

    /** The rule that denies a reference to {@code element}, or empty when the reference is allowed. */
    private static Optional<Rule> ruleFor(Element element) {
        if (element == null) {
            return Optional.empty();
        }
        Optional<Rule> memberRule = memberRule(element);
        return memberRule.isPresent() ? memberRule : enclosingRule(element);
    }

    private static Optional<Rule> memberRule(Element member) {
        if (!(member.getEnclosingElement() instanceof TypeElement owner)) {
            return Optional.empty();
        }
        MemberRule rule = DENIED_MEMBERS.get(owner.getQualifiedName().toString());
        boolean denied = rule != null && rule.members().contains(member.getSimpleName().toString());
        return denied ? Optional.of(rule.rule()) : Optional.empty();
    }

    /** Checks the element and everything enclosing it, innermost first, up to and including its package. */
    private static Optional<Rule> enclosingRule(Element element) {
        for (Element current = element; current != null; current = current.getEnclosingElement()) {
            if (current instanceof PackageElement pkg) {
                return packageRule(pkg.getQualifiedName().toString());
            }
            if (current instanceof TypeElement type) {
                Optional<Rule> rule = typeRule(type);
                if (rule.isPresent()) {
                    return rule;
                }
            }
        }
        return Optional.empty();
    }

    private static Optional<Rule> typeRule(TypeElement type) {
        Rule rule = DENIED_TYPES.get(type.getQualifiedName().toString());
        if (rule != null) {
            return Optional.of(rule);
        }
        boolean fileType = type.getEnclosingElement() instanceof PackageElement pkg
                && pkg.getQualifiedName().contentEquals(FILE_TYPES_PACKAGE)
                && type.getSimpleName().toString().startsWith(FILE_TYPES_PREFIX);
        return fileType ? Optional.of(Rule.FILE_IO) : Optional.empty();
    }

    private static Optional<Rule> packageRule(String packageName) {
        for (Map.Entry<String, Rule> denied : DENIED_PACKAGES.entrySet()) {
            String root = denied.getKey();
            boolean inside = packageName.startsWith(root)
                    && (packageName.length() == root.length() || packageName.charAt(root.length()) == '.');
            if (inside) {
                return Optional.of(denied.getValue());
            }
        }
        return Optional.empty();
    }

    private static String describe(Element element) {
        return switch (element.getKind()) {
            case PACKAGE -> ((PackageElement) element).getQualifiedName().toString();
            case CONSTRUCTOR -> "new " + element.getEnclosingElement().getSimpleName();
            case METHOD, FIELD, ENUM_CONSTANT -> element.getEnclosingElement().getSimpleName() + "." + element.getSimpleName();
            default -> element instanceof TypeElement type ? type.getQualifiedName().toString() : element.getSimpleName().toString();
        };
    }

    private final class Scanner extends TreePathScanner<Void, Void> {
        private final CompilationUnitTree unit;
        private final SourcePositions positions = trees.getSourcePositions();
        private final List<Violation> violations = new ArrayList<>();

        Scanner(CompilationUnitTree unit) {
            this.unit = unit;
        }

        @Override
        public Void visitIdentifier(IdentifierTree node, Void unused) {
            deniedReference();
            return null;
        }

        // A denied reference is reported once: its qualifier and arguments are not scanned further,
        // so `java.lang.reflect.Method` is one violation rather than one per name segment.
        @Override
        public Void visitMemberSelect(MemberSelectTree node, Void unused) {
            return deniedReference() ? null : super.visitMemberSelect(node, unused);
        }

        @Override
        public Void visitMemberReference(MemberReferenceTree node, Void unused) {
            return deniedReference() ? null : super.visitMemberReference(node, unused);
        }

        @Override
        public Void visitNewClass(NewClassTree node, Void unused) {
            return deniedReference() ? null : super.visitNewClass(node, unused);
        }

        @Override
        public Void visitCatch(CatchTree node, Void unused) {
            TreePath parameter = new TreePath(getCurrentPath(), node.getParameter());
            TreePath caughtType = new TreePath(parameter, node.getParameter().getType());
            if (caughtType.getLeaf() instanceof UnionTypeTree union) {
                for (Tree alternative : union.getTypeAlternatives()) {
                    checkCaught(new TreePath(caughtType, alternative));
                }
            } else {
                checkCaught(caughtType);
            }
            return super.visitCatch(node, unused);
        }

        @Override
        public Void visitMethod(MethodTree node, Void unused) {
            if (node.getModifiers().getFlags().contains(Modifier.NATIVE)) {
                report(Rule.NATIVE_METHOD, getCurrentPath(), "native method " + node.getName());
            }
            return super.visitMethod(node, unused);
        }

        /** Reports the current tree when the symbol it resolves to is denied. */
        private boolean deniedReference() {
            Element element = trees.getElement(getCurrentPath());
            Optional<Rule> rule = ruleFor(element);
            if (rule.isPresent()) {
                report(rule.get(), getCurrentPath(), describe(element));
            }
            return rule.isPresent();
        }

        private void checkCaught(TreePath typePath) {
            if (trees.getElement(typePath) instanceof TypeElement caught
                    && UNCATCHABLE.contains(caught.getQualifiedName().toString())) {
                report(Rule.CATCH_THROWABLE, typePath, "catch (" + caught.getSimpleName() + ")");
            }
        }

        private void report(Rule rule, TreePath path, String subject) {
            violations.add(new Violation(rule, startOf(path), subject));
        }

        /**
         * Start offset of the tree, or of its nearest enclosing tree that has one: trees javac
         * synthesizes during attribution, such as the inferred type of a {@code var}, have no position.
         */
        private long startOf(TreePath path) {
            for (TreePath current = path; current != null; current = current.getParentPath()) {
                long start = positions.getStartPosition(unit, current.getLeaf());
                if (start != Diagnostic.NOPOS) {
                    return start;
                }
            }
            return Diagnostic.NOPOS;
        }
    }
}
