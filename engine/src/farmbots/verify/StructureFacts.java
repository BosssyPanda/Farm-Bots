package farmbots.verify;

import com.sun.source.tree.BlockTree;
import com.sun.source.tree.ClassTree;
import com.sun.source.tree.IdentifierTree;
import com.sun.source.tree.LineMap;
import com.sun.source.tree.MemberSelectTree;
import com.sun.source.tree.MethodInvocationTree;
import com.sun.source.tree.MethodTree;
import com.sun.source.tree.NewClassTree;
import com.sun.source.tree.Tree;
import com.sun.source.tree.VariableTree;
import com.sun.source.util.TreePath;
import com.sun.source.util.TreePathScanner;
import farmbots.core.LoopRange;
import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.Deque;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.SortedSet;
import java.util.TreeSet;
import javax.lang.model.element.Element;
import javax.lang.model.element.ElementKind;
import javax.lang.model.element.ExecutableElement;
import javax.lang.model.element.Modifier;
import javax.lang.model.element.TypeElement;
import javax.lang.model.type.DeclaredType;
import javax.lang.model.type.TypeKind;
import javax.lang.model.type.TypeMirror;
import javax.lang.model.util.ElementFilter;

/**
 * What the structure rules read from the player's program: the methods it declares (with their trees),
 * a call graph between methods, constructors and initializers, which of them hold a loop inside a loop,
 * and which are reachable from the roots (step 3 review outcome B4); also every loop's lines and depth,
 * for the harness's runtime loop evidence (M1 step 5a). Graph nodes are methods and
 * constructors (javac's elements) and Init nodes for a type's field initializers and initializer blocks.
 *
 * <p>Reachable: each root method; the root type's static initialization, and its constructors (with the
 * instance initialization they run) when the root is an instance method; then whatever a reachable node
 * calls, the player's overrides of what it calls, and the static initialization of every player type
 * whose field, method or constructor it uses (a type initializes its superclass first). The analysis is
 * static: a branch that never runs ({@code if (false) ...}) still counts, and code the JDK calls back
 * (toString while printing, compareTo while sorting) counts only where player code calls it itself.
 */
final class StructureFacts {
    private static final String INSTANCE_INIT = "<init>";
    private static final String STATIC_INIT = "<clinit>";

    /** A type's instance or static initialization code (field initializers and initializer blocks). */
    record Init(TypeElement type, boolean isStatic) {
    }

    /** A method the player declared, with the file and tree that declare it. */
    record Declared(ExecutableElement method, Program.Unit unit, MethodTree tree) {
    }

    private final Map<Object, Set<Object>> calls = new LinkedHashMap<>();
    private final Map<Object, Set<Object>> overrides = new LinkedHashMap<>();
    private final Map<Object, Set<Object>> initializers = new LinkedHashMap<>();
    /** For reachability only: a node that uses a player type's members starts that type's static initialization. */
    private final Map<Object, Set<Object>> staticInits = new LinkedHashMap<>();
    private final List<Declared> declared = new ArrayList<>();
    private final Set<Object> nestedLoops = new HashSet<>();
    /** Every loop of the program, in source order per file (M1 step 5a: runtime loop evidence). */
    private final List<LoopRange> loops = new ArrayList<>();
    private final Set<Object> reachable = new HashSet<>();

    private StructureFacts() {
    }

    static StructureFacts of(Program program, List<StructureRules.Root> roots) {
        StructureFacts facts = new StructureFacts();
        for (Program.Unit unit : program.units()) {
            facts.new Scanner(program, unit).scan(new TreePath(unit.tree()), null);
        }
        facts.link(program);
        facts.reach(program, roots);
        return facts;
    }

    private static boolean isLoop(Tree tree) {
        switch (tree.getKind()) {
            case FOR_LOOP:
            case ENHANCED_FOR_LOOP:
            case WHILE_LOOP:
            case DO_WHILE_LOOP:
                return true;
            default:
                return false;
        }
    }

    /**
     * Every constructor runs its type's instance initialization; a type's static initialization runs its
     * superclass's first; a call may dispatch to any player override.
     */
    private void link(Program program) {
        List<ExecutableElement> playerMethods = new ArrayList<>();
        for (TypeElement type : program.playerTypes()) {
            for (ExecutableElement constructor : ElementFilter.constructorsIn(type.getEnclosedElements())) {
                edge(initializers, constructor, new Init(type, false));
            }
            playerMethods.addAll(ElementFilter.methodsIn(type.getEnclosedElements()));
            TypeMirror superclass = type.getSuperclass();
            if (superclass.getKind() == TypeKind.DECLARED && program.playerTypes().contains(((DeclaredType) superclass).asElement())) {
                edge(staticInits, new Init(type, true), new Init((TypeElement) ((DeclaredType) superclass).asElement(), true));
            }
        }
        Set<Object> targets = new LinkedHashSet<>(playerMethods);
        for (Set<Object> callees : calls.values()) {
            targets.addAll(callees);
        }
        for (ExecutableElement overrider : playerMethods) {
            if (overrider.getModifiers().contains(Modifier.STATIC)) {
                continue;
            }
            TypeElement owner = (TypeElement) overrider.getEnclosingElement();
            for (Object target : targets) {
                if (target instanceof ExecutableElement && target != overrider
                        && program.elements().overrides(overrider, (ExecutableElement) target, owner)) {
                    edge(overrides, target, overrider);
                }
            }
        }
    }

    /** Marks every node reachable from the roots (see the class comment). */
    private void reach(Program program, List<StructureRules.Root> roots) {
        Deque<Object> pending = new ArrayDeque<>();
        for (StructureRules.Root root : roots) {
            for (TypeElement type : program.playerTypes()) {
                if (!type.getSimpleName().contentEquals(root.type())) {
                    continue;
                }
                for (ExecutableElement method : ElementFilter.methodsIn(type.getEnclosedElements())) {
                    if (method.getSimpleName().contentEquals(root.method()) && StructureRules.parametersMatch(program, method, root.params())) {
                        pending.add(method);
                        pending.add(new Init(type, true));
                        if (!method.getModifiers().contains(Modifier.STATIC)) {
                            pending.addAll(ElementFilter.constructorsIn(type.getEnclosedElements()));
                        }
                    }
                }
            }
        }
        while (!pending.isEmpty()) {
            Object node = pending.pop();
            if (reachable.add(node)) {
                pending.addAll(successors(node));
                pending.addAll(staticInits.getOrDefault(node, Set.of()));
            }
        }
    }

    private static void edge(Map<Object, Set<Object>> edges, Object from, Object to) {
        edges.computeIfAbsent(from, key -> new LinkedHashSet<>()).add(to);
    }

    List<Declared> declared() {
        return declared;
    }

    /** Whether the roots reach the method: it runs as a root, or code that runs calls it (directly or through what it overrides). */
    boolean isReachable(ExecutableElement method) {
        return reachable.contains(method);
    }

    /** Whether a reachable method, constructor or initializer holds a loop inside another of its loops. */
    boolean hasReachableNestedLoop() {
        for (Object node : nestedLoops) {
            if (reachable.contains(node)) {
                return true;
            }
        }
        return false;
    }

    /** Whether the method lies on a cycle of calls, overrides and initializations (D7). */
    boolean isRecursive(ExecutableElement method) {
        Deque<Object> pending = new ArrayDeque<>(successors(method));
        Set<Object> seen = new HashSet<>();
        while (!pending.isEmpty()) {
            Object node = pending.pop();
            if (node == method) {
                return true;
            }
            if (seen.add(node)) {
                pending.addAll(successors(node));
            }
        }
        return false;
    }

    /**
     * Whether the method, or a player method reachable from it through calls, overrides and initializations
     * (itself included), lies on a cycle of calls (D7): a wrapper around a recursive helper counts.
     */
    boolean reachesRecursion(ExecutableElement method) {
        Deque<Object> pending = new ArrayDeque<>();
        Set<Object> seen = new HashSet<>();
        pending.add(method);
        while (!pending.isEmpty()) {
            Object node = pending.pop();
            if (!seen.add(node)) {
                continue;
            }
            if (node instanceof ExecutableElement candidate && candidate.getKind() == ElementKind.METHOD && isDeclared(candidate)
                    && isRecursive(candidate)) {
                return true;
            }
            pending.addAll(successors(node));
        }
        return false;
    }

    private boolean isDeclared(ExecutableElement method) {
        for (Declared entry : declared) {
            if (entry.method() == method) {
                return true;
            }
        }
        return false;
    }

    /**
     * The facts the harness's checks may read (StructureSummary): every declared method, the reachable
     * ones, the reachable recursive ones (named "Type.method"), and whether reachable code holds a nested loop.
     */
    StructureSummary summary() {
        SortedSet<String> names = new TreeSet<>();
        SortedSet<String> reached = new TreeSet<>();
        SortedSet<String> recursive = new TreeSet<>();
        for (Declared entry : declared) {
            ExecutableElement method = entry.method();
            if (method.getKind() != ElementKind.METHOD) {
                continue;
            }
            String name = method.getEnclosingElement().getSimpleName() + "." + method.getSimpleName();
            names.add(name);
            if (isReachable(method)) {
                reached.add(name);
                if (isRecursive(method)) {
                    recursive.add(name);
                }
            }
        }
        return new StructureSummary(names, reached, recursive, hasReachableNestedLoop(), loops);
    }

    /**
     * The name a stack frame gives the code of a graph node: a method's own name, "&lt;init&gt;" for a
     * constructor or instance initialization, "&lt;clinit&gt;" for static initialization.
     */
    private static String frameMethod(Object node) {
        if (node instanceof Init) {
            return ((Init) node).isStatic() ? STATIC_INIT : INSTANCE_INIT;
        }
        return ((ExecutableElement) node).getSimpleName().toString();
    }

    /** The binary name of the class a node's code is compiled into, as a stack frame names it. */
    private static String frameClass(Program program, Object node) {
        TypeElement type = node instanceof Init ? ((Init) node).type() : (TypeElement) ((ExecutableElement) node).getEnclosingElement();
        return program.elements().getBinaryName(type).toString();
    }

    private Set<Object> successors(Object node) {
        Set<Object> next = new LinkedHashSet<>(calls.getOrDefault(node, Set.of()));
        next.addAll(overrides.getOrDefault(node, Set.of()));
        next.addAll(initializers.getOrDefault(node, Set.of()));
        return next;
    }

    /** Records calls, type uses and nested loops per method, constructor or initializer. */
    private final class Scanner extends TreePathScanner<Void, Void> {
        private final Program program;
        private final Program.Unit unit;
        private Object current;
        private int loopDepth;

        Scanner(Program program, Program.Unit unit) {
            this.program = program;
            this.unit = unit;
        }

        private Void inside(Object node, Tree body) {
            Object savedNode = current;
            int savedDepth = loopDepth;
            current = node;
            loopDepth = 0;
            try {
                return scan(new TreePath(getCurrentPath(), body), null);
            } finally {
                current = savedNode;
                loopDepth = savedDepth;
            }
        }

        private TypeElement enclosingType() {
            return (TypeElement) program.trees().getElement(getCurrentPath().getParentPath());
        }

        @Override
        public Void visitMethod(MethodTree node, Void unused) {
            Element method = program.trees().getElement(getCurrentPath());
            if (!(method instanceof ExecutableElement) || node.getBody() == null) {
                return null;
            }
            declared.add(new Declared((ExecutableElement) method, unit, node));
            return inside(method, node.getBody());
        }

        @Override
        public Void visitBlock(BlockTree node, Void unused) {
            if (getCurrentPath().getParentPath().getLeaf() instanceof ClassTree && current == null) {
                Object init = new Init(enclosingType(), node.isStatic());
                current = init;
                try {
                    return super.visitBlock(node, unused);
                } finally {
                    current = null;
                }
            }
            return super.visitBlock(node, unused);
        }

        @Override
        public Void visitVariable(VariableTree node, Void unused) {
            if (getCurrentPath().getParentPath().getLeaf() instanceof ClassTree && node.getInitializer() != null && current == null) {
                Element field = program.trees().getElement(getCurrentPath());
                boolean isStatic = field != null && field.getModifiers().contains(Modifier.STATIC);
                return inside(new Init(enclosingType(), isStatic), node.getInitializer());
            }
            return super.visitVariable(node, unused);
        }

        @Override
        public Void visitMethodInvocation(MethodInvocationTree node, Void unused) {
            call(program.trees().getElement(getCurrentPath()));
            return super.visitMethodInvocation(node, unused);
        }

        @Override
        public Void visitNewClass(NewClassTree node, Void unused) {
            Element constructor = program.trees().getElement(getCurrentPath());
            call(constructor);
            uses(constructor);
            return super.visitNewClass(node, unused);
        }

        @Override
        public Void visitIdentifier(IdentifierTree node, Void unused) {
            uses(program.trees().getElement(getCurrentPath()));
            return super.visitIdentifier(node, unused);
        }

        @Override
        public Void visitMemberSelect(MemberSelectTree node, Void unused) {
            uses(program.trees().getElement(getCurrentPath()));
            return super.visitMemberSelect(node, unused);
        }

        private void call(Element callee) {
            if (current != null && callee instanceof ExecutableElement) {
                edge(calls, current, callee);
            }
        }

        /**
         * Records a loop of the current method, constructor or initializer: its first and last compiled lines
         * (javac's, which are the editor's), its class and frame method name, and its depth in that code.
         */
        private void record(Tree loop) {
            long start = program.start(unit, loop);
            long end = program.end(unit, loop);
            if (start < 0 || end <= start) {
                return;
            }
            LineMap lines = unit.tree().getLineMap();
            int first = (int) lines.getLineNumber(start);
            int last = (int) lines.getLineNumber(end - 1);
            loops.add(new LoopRange(frameClass(program, current), frameMethod(current), first, last, loopDepth));
        }

        /** Using a player type's field, method or constructor starts that type's static initialization. */
        private void uses(Element element) {
            if (current == null || element == null) {
                return;
            }
            ElementKind kind = element.getKind();
            boolean member = kind == ElementKind.FIELD || kind == ElementKind.ENUM_CONSTANT || kind == ElementKind.METHOD
                    || kind == ElementKind.CONSTRUCTOR;
            Element owner = element.getEnclosingElement();
            if (member && owner instanceof TypeElement && program.playerTypes().contains(owner)) {
                edge(staticInits, current, new Init((TypeElement) owner, true));
            }
        }

        /**
         * Every loop kind in one place: the depth counts loops per method, a loop at depth 2 marks its method,
         * and each loop's lines are recorded for the harness's runtime loop evidence.
         */
        @Override
        public Void scan(Tree tree, Void unused) {
            if (tree == null || !isLoop(tree)) {
                return super.scan(tree, unused);
            }
            loopDepth++;
            if (loopDepth >= 2 && current != null) {
                nestedLoops.add(current);
            }
            if (current != null) {
                record(tree);
            }
            try {
                return super.scan(tree, unused);
            } finally {
                loopDepth--;
            }
        }
    }
}
