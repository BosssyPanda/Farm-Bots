package farmbots.verify;

import com.sun.source.tree.AssignmentTree;
import com.sun.source.tree.BlockTree;
import com.sun.source.tree.CatchTree;
import com.sun.source.tree.ClassTree;
import com.sun.source.tree.CompilationUnitTree;
import com.sun.source.tree.CompoundAssignmentTree;
import com.sun.source.tree.DoWhileLoopTree;
import com.sun.source.tree.EnhancedForLoopTree;
import com.sun.source.tree.ExpressionStatementTree;
import com.sun.source.tree.ExpressionTree;
import com.sun.source.tree.ForLoopTree;
import com.sun.source.tree.IdentifierTree;
import com.sun.source.tree.IfTree;
import com.sun.source.tree.LambdaExpressionTree;
import com.sun.source.tree.MemberSelectTree;
import com.sun.source.tree.MethodInvocationTree;
import com.sun.source.tree.MethodTree;
import com.sun.source.tree.NewClassTree;
import com.sun.source.tree.ParenthesizedTree;
import com.sun.source.tree.ReturnTree;
import com.sun.source.tree.StatementTree;
import com.sun.source.tree.Tree;
import com.sun.source.tree.UnaryTree;
import com.sun.source.tree.VariableTree;
import com.sun.source.tree.WhileLoopTree;
import com.sun.source.util.SourcePositions;
import com.sun.source.util.TreePath;
import com.sun.source.util.TreePathScanner;
import com.sun.source.util.Trees;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import javax.lang.model.element.Element;
import javax.lang.model.element.ElementKind;
import javax.lang.model.element.ExecutableElement;
import javax.lang.model.element.TypeElement;
import javax.lang.model.type.TypeKind;
import javax.lang.model.type.TypeMirror;

/**
 * The step debugger's probes (AGENTS.md 5.4): reads the analyzed trees of one player file and writes the file again with
 * calls to the generated class {@link #PROBE} put in, all on the lines they belong to (a probe never adds a line break, so
 * every line number stays the player's own, and it never changes a value, a tick or an order of evaluation). The edits are
 * insertions at character offsets of the player's text; the tracer (core/TraceRecorder) turns what the probes say into steps.
 * Locals of an unknown value (declared without one) are left out of a probe, so definite assignment is never disturbed;
 * lambdas, local and anonymous classes are not traced.
 */
final class Instrumenter {
    static final String PROBE = "FbProbe";
    /** What a probe needs to run: the source of the class, compiled together with the player's files. */
    static final String PROBE_SOURCE = String.join("\n",
            "public final class FbProbe {",
            "    public static final Object[] NO = new Object[0];",
            "    private FbProbe() { }",
            "    @SuppressWarnings(\"unchecked\")",
            "    private static void send(Object... a) {",
            "        Object s = System.getProperties().get(\"farmbots.trace\");",
            "        if (s != null) { ((java.util.function.Consumer<Object[]>) s).accept(a); }",
            "    }",
            "    public static void enter(String m) { send(\"enter\", m); }",
            "    public static void exit() { send(\"exit\"); }",
            "    public static void set(int f, int l, String m, String n, Object[] v) { send(\"set\", f, l, m, n, v); }",
            "    public static void call(int f, int l, String m, String n, Object[] v) { send(\"call\", f, l, m, n, v); }",
            "    public static void each(int f, int l, String m, String n, Object[] v, String q, boolean a) { send(\"each\", f, l, m, n, v, q, a); }",
            "    public static void retv(int f, int l, String m, String n, Object[] v) { send(\"ret\", f, l, m, n, v); }",
            "    public static boolean test(int f, int l, String m, String n, Object[] v, String q, boolean a) { send(\"test\", f, l, m, n, v, q, a); return a; }",
            "    public static int init(int f, int l, String m, String n, int x) { send(\"init\", f, l, m, n, x); return x; }",
            "    public static long init(int f, int l, String m, String n, long x) { send(\"init\", f, l, m, n, x); return x; }",
            "    public static double init(int f, int l, String m, String n, double x) { send(\"init\", f, l, m, n, x); return x; }",
            "    public static boolean init(int f, int l, String m, String n, boolean x) { send(\"init\", f, l, m, n, x); return x; }",
            "    public static char init(int f, int l, String m, String n, char x) { send(\"init\", f, l, m, n, x); return x; }",
            "    public static <T> T init(int f, int l, String m, String n, T x) { send(\"init\", f, l, m, n, x); return x; }",
            "    public static int assign(int f, int l, String m, String n, int x) { send(\"assign\", f, l, m, n, x); return x; }",
            "    public static long assign(int f, int l, String m, String n, long x) { send(\"assign\", f, l, m, n, x); return x; }",
            "    public static double assign(int f, int l, String m, String n, double x) { send(\"assign\", f, l, m, n, x); return x; }",
            "    public static boolean assign(int f, int l, String m, String n, boolean x) { send(\"assign\", f, l, m, n, x); return x; }",
            "    public static char assign(int f, int l, String m, String n, char x) { send(\"assign\", f, l, m, n, x); return x; }",
            "    public static <T> T assign(int f, int l, String m, String n, T x) { send(\"assign\", f, l, m, n, x); return x; }",
            "    public static int ret(int f, int l, String m, String n, Object[] v, int x) { send(\"ret\", f, l, m, n, v, x); return x; }",
            "    public static long ret(int f, int l, String m, String n, Object[] v, long x) { send(\"ret\", f, l, m, n, v, x); return x; }",
            "    public static float ret(int f, int l, String m, String n, Object[] v, float x) { send(\"ret\", f, l, m, n, v, x); return x; }",
            "    public static double ret(int f, int l, String m, String n, Object[] v, double x) { send(\"ret\", f, l, m, n, v, x); return x; }",
            "    public static boolean ret(int f, int l, String m, String n, Object[] v, boolean x) { send(\"ret\", f, l, m, n, v, x); return x; }",
            "    public static char ret(int f, int l, String m, String n, Object[] v, char x) { send(\"ret\", f, l, m, n, v, x); return x; }",
            "    public static short ret(int f, int l, String m, String n, Object[] v, short x) { send(\"ret\", f, l, m, n, v, x); return x; }",
            "    public static byte ret(int f, int l, String m, String n, Object[] v, byte x) { send(\"ret\", f, l, m, n, v, x); return x; }",
            "    public static <T> T ret(int f, int l, String m, String n, Object[] v, T x) { send(\"ret\", f, l, m, n, v, x); return x; }",
            "    public static int r(String q, int x) { send(\"r\", q, x); return x; }",
            "    public static long r(String q, long x) { send(\"r\", q, x); return x; }",
            "    public static float r(String q, float x) { send(\"r\", q, x); return x; }",
            "    public static double r(String q, double x) { send(\"r\", q, x); return x; }",
            "    public static boolean r(String q, boolean x) { send(\"r\", q, x); return x; }",
            "    public static char r(String q, char x) { send(\"r\", q, x); return x; }",
            "    public static <T> T r(String q, T x) { send(\"r\", q, x); return x; }",
            "}",
            "");

    /** One insertion: at offset, a close (before starts at the same place) or a start; rank orders those of one kind; span orders nested ones. */
    private record Edit(int offset, int group, int rank, int span, int seq, String text) {
    }

    private final Trees trees;
    private final SourcePositions positions;
    private final CompilationUnitTree unit;
    private final String text;
    private final int prefix;
    private final int file;
    private final SourceMap lines;
    private final List<Edit> edits = new ArrayList<>();
    private final List<List<String>> scopes = new ArrayList<>();
    private final Set<Tree> noWrap = new HashSet<>();
    private String method = "run";
    private boolean inMethod;
    private boolean strategyBody;

    private Instrumenter(Trees trees, CompilationUnitTree unit, String playerText, int prefix, int file) {
        this.trees = trees;
        this.positions = trees.getSourcePositions();
        this.unit = unit;
        this.text = playerText;
        this.prefix = prefix;
        this.file = file;
        this.lines = new SourceMap(playerText, 0);
    }

    /** The player's text with the probes put in; the unit is the parsed and analyzed file whose text starts at offset prefix of the compiled text. */
    static String instrument(Trees trees, CompilationUnitTree unit, String playerText, int prefix, int file, boolean strategyBody) {
        Instrumenter i = new Instrumenter(trees, unit, playerText, prefix, file);
        i.strategyBody = strategyBody;
        new Scanner(i).scan(new TreePath(unit), null);
        return i.apply();
    }

    private String apply() {
        edits.sort(Comparator.comparingInt(Edit::offset).thenComparingInt(Edit::group).thenComparingInt(Edit::rank)
                .thenComparingInt(e -> e.group() == 1 ? -e.span() : e.span()).thenComparingInt(Edit::seq));
        StringBuilder out = new StringBuilder(text.length() + edits.size() * 40);
        int at = 0;
        for (Edit edit : edits) {
            int offset = Math.max(0, Math.min(edit.offset(), text.length()));
            if (offset > at) {
                out.append(text, at, offset);
                at = offset;
            }
            out.append(edit.text());
        }
        out.append(text, at, text.length());
        return out.toString();
    }

    private int start(Tree tree) {
        return (int) positions.getStartPosition(unit, tree) - prefix;
    }

    private int end(Tree tree) {
        return (int) positions.getEndPosition(unit, tree) - prefix;
    }

    private boolean inText(Tree tree) {
        long s = positions.getStartPosition(unit, tree);
        long e = positions.getEndPosition(unit, tree);
        return s >= prefix && e >= s && e - prefix <= text.length();
    }

    private int lineOf(int offset) {
        return lines.position(Math.max(0, offset)).line();
    }

    private void insert(int offset, int group, int rank, int span, String what) {
        edits.add(new Edit(offset, group, rank, span, edits.size(), what));
    }

    private static String quote(String s) {
        StringBuilder out = new StringBuilder("\"");
        for (char c : s.toCharArray()) {
            if (c == '"' || c == '\\') {
                out.append('\\').append(c);
            } else if (c < 0x20) {
                out.append(' ');
            } else {
                out.append(c);
            }
        }
        return out.append('"').toString();
    }

    private String source(Tree tree) {
        int s = start(tree);
        int e = end(tree);
        if (s < 0 || e > text.length() || e < s) {
            return "";
        }
        return text.substring(s, e).replaceAll("\\s+", " ").trim();
    }

    /**
     * "f, l, m, names, new Object[]{values}": the variables in scope that have a value (plus extra names that are surely set),
     * as "a,b|a,b,c": the readable ones, a bar, and every name in scope, so the tracer knows what a finished block took with it.
     */
    private String scopeArgs(int offset, List<String> extra) {
        Set<String> readable = new java.util.LinkedHashSet<>();
        Set<String> all = new java.util.LinkedHashSet<>();
        for (List<String> scope : scopes) {
            for (String name : scope) {
                if (name.startsWith("?")) {
                    all.add(name.substring(1));
                } else {
                    readable.add(name);
                    all.add(name);
                }
            }
        }
        readable.addAll(extra);
        all.addAll(extra);
        String values = readable.isEmpty() ? "FbProbe.NO" : "new Object[]{" + String.join(", ", readable) + "}";
        return file + ", " + lineOf(offset) + ", " + quote(method) + ", " + quote(String.join(",", readable) + "|" + String.join(",", all)) + ", " + values;
    }

    private boolean isApiHidden(Tree variable) {
        TreePath path = trees.getPath(unit, variable);
        Element element = path == null ? null : trees.getElement(path);
        if (element == null) {
            return false;
        }
        String type = element.asType().toString();
        return type.startsWith("farmbots.api.") && !type.equals("farmbots.api.Crop") && !type.equals("farmbots.api.Direction");
    }

    private void declare(VariableTree variable, boolean assigned) {
        if (scopes.isEmpty() || isApiHidden(variable)) {
            return;
        }
        // a name declared without a value is only known by name ("?x"): it is never read by a probe, so definite assignment is safe
        scopes.get(scopes.size() - 1).add(assigned ? variable.getName().toString() : "?" + variable.getName());
    }

    // ------------------------------------------------------------------ the scan

    private static final class Scanner extends TreePathScanner<Void, Void> {
        private final Instrumenter in;

        Scanner(Instrumenter in) {
            this.in = in;
        }

        @Override
        public Void visitClass(ClassTree node, Void unused) {
            if (in.inMethod) {
                return null; // a local class is not traced
            }
            return super.visitClass(node, unused);
        }

        @Override
        public Void visitLambdaExpression(LambdaExpressionTree node, Void unused) {
            return null;
        }

        @Override
        public Void visitNewClass(NewClassTree node, Void unused) {
            for (ExpressionTree argument : node.getArguments()) {
                scan(argument, unused);
            }
            return null; // an anonymous class body is not traced
        }

        @Override
        public Void visitMethod(MethodTree node, Void unused) {
            BlockTree body = node.getBody();
            if (body != null && !in.inText(node) && in.strategyBody && node.getName().contentEquals("run")) {
                // the engine's own run(Drone, Farm) wrapper holds the player's text: its statements are traced, its enter and exit are in the wrapper
                in.method = "run";
                in.inMethod = true;
                in.block(body, this);
                in.inMethod = false;
                return null;
            }
            if (body == null || !in.inText(node)) {
                return null;
            }
            boolean constructor = node.getReturnType() == null;
            String saved = in.method;
            in.method = constructor ? node.getName().toString().replace("<init>", "new") : node.getName().toString();
            in.inMethod = true;
            in.scopes.add(new ArrayList<>());
            for (VariableTree parameter : node.getParameters()) {
                in.declare(parameter, true);
            }
            if (!constructor) {
                in.insert(in.start(body) + 1, 1, 0, 1, "FbProbe.enter(" + quote(in.method) + "); try {");
                in.insert(in.end(body) - 1, 0, 3, 1, "} finally { FbProbe.exit(); }");
            }
            in.block(body, this);
            in.scopes.remove(in.scopes.size() - 1);
            in.inMethod = false;
            in.method = saved;
            return null;
        }

        @Override
        public Void visitMethodInvocation(MethodInvocationTree node, Void unused) {
            in.wrapAnswer(node, getCurrentPath());
            return super.visitMethodInvocation(node, unused);
        }
    }

    /** A block: its statements in order, each with its own probes; locals join the scope after their statement. */
    private void block(BlockTree block, Scanner scanner) {
        scopes.add(new ArrayList<>());
        for (StatementTree statement : block.getStatements()) {
            statement(statement, scanner, true);
        }
        scopes.remove(scopes.size() - 1);
    }

    /** A statement that stands alone (a branch or a loop body): a block, or one statement that may need braces for its probes. */
    private void body(StatementTree statement, Scanner scanner) {
        if (statement == null) {
            return;
        }
        if (statement instanceof BlockTree b) {
            block(b, scanner);
        } else {
            scopes.add(new ArrayList<>());
            statement(statement, scanner, false);
            scopes.remove(scopes.size() - 1);
        }
    }

    private void statement(StatementTree s, Scanner scanner, boolean inBlock) {
        if (!inText(s)) {
            return;
        }
        int from = start(s);
        int to = end(s);
        if (s instanceof VariableTree v) {
            if (v.getInitializer() != null) {
                scanExpression(v.getInitializer(), scanner);
                boolean calls = hasPlayerCall(v.getInitializer());
                if (calls) {
                    before(s, from, to, inBlock, "call", scopeArgs(from, List.of()));
                }
                declare(v, true);
                after(s, from, to, inBlock || calls, "set", scopeArgs(from, List.of()));
            }
        } else if (s instanceof ExpressionStatementTree e) {
            ExpressionTree x = e.getExpression();
            scanExpression(x, scanner);
            List<String> assigned = new ArrayList<>();
            if (x instanceof AssignmentTree a) {
                simpleName(a.getVariable(), assigned);
            } else if (x instanceof CompoundAssignmentTree a) {
                simpleName(a.getVariable(), assigned);
            } else if (x instanceof UnaryTree u && isStep(u)) {
                simpleName(u.getExpression(), assigned);
            }
            boolean sets = x instanceof AssignmentTree || x instanceof CompoundAssignmentTree || x instanceof UnaryTree u2 && isStep(u2);
            if (sets) {
                boolean calls = hasPlayerCall(x);
                if (calls) {
                    before(s, from, to, inBlock, "call", scopeArgs(from, List.of()));
                }
                after(s, from, to, inBlock || calls, "set", scopeArgs(from, assigned));
            } else if (x instanceof MethodInvocationTree call && playerMethod(call)) {
                before(s, from, to, inBlock, "call", scopeArgs(from, List.of()));
            } else {
                boolean calls = hasPlayerCall(x);
                if (calls) {
                    before(s, from, to, inBlock, "call", scopeArgs(from, List.of()));
                }
                after(s, from, to, inBlock || calls, "call", scopeArgs(from, List.of()));
            }
        } else if (s instanceof ReturnTree r) {
            if (r.getExpression() != null) {
                scanExpression(r.getExpression(), scanner);
                if (hasPlayerCall(r.getExpression())) {
                    before(s, from, to, inBlock, "call", scopeArgs(from, List.of()));
                }
                int a = start(r.getExpression());
                int b = end(r.getExpression());
                insert(a, 1, 2, b - a, "FbProbe.ret(" + scopeArgs(from, List.of()) + ", ");
                insert(b, 0, 0, b - a, ")");
            } else {
                if (!inBlock) {
                    insert(from, 1, 0, to - from, "{ ");
                }
                insert(from, 1, 1, to - from, "FbProbe.retv(" + scopeArgs(from, List.of()) + "); ");
                if (!inBlock) {
                    insert(to, 0, 2, to - from, " }");
                }
            }
        } else if (s instanceof IfTree i) {
            test(i.getCondition(), scanner, scopeArgs(from, List.of()), from);
            body(i.getThenStatement(), scanner);
            StatementTree other = i.getElseStatement();
            if (other instanceof IfTree) {
                statement(other, scanner, false);
            } else {
                body(other, scanner);
            }
        } else if (s instanceof WhileLoopTree w) {
            test(w.getCondition(), scanner, scopeArgs(from, List.of()), from);
            body(w.getStatement(), scanner);
        } else if (s instanceof DoWhileLoopTree d) {
            body(d.getStatement(), scanner);
            test(d.getCondition(), scanner, scopeArgs(start(d.getCondition()), List.of()), start(d.getCondition()));
        } else if (s instanceof ForLoopTree f) {
            scopes.add(new ArrayList<>());
            for (StatementTree init : f.getInitializer()) {
                if (init instanceof VariableTree v && v.getInitializer() != null) {
                    ExpressionTree e = v.getInitializer();
                    scanExpression(e, scanner);
                    int a = start(e);
                    int b = end(e);
                    insert(a, 1, 2, b - a, "FbProbe.init(" + file + ", " + lineOf(from) + ", " + quote(method) + ", " + quote(v.getName().toString()) + ", ");
                    insert(b, 0, 0, b - a, ")");
                    declare(v, true);
                } else if (init instanceof ExpressionStatementTree es && es.getExpression() instanceof AssignmentTree as
                        && as.getVariable() instanceof IdentifierTree id) {
                    ExpressionTree e = as.getExpression();
                    scanExpression(e, scanner);
                    int a = start(e);
                    int b = end(e);
                    insert(a, 1, 2, b - a, "FbProbe.assign(" + file + ", " + lineOf(from) + ", " + quote(method) + ", " + quote(id.getName().toString()) + ", ");
                    insert(b, 0, 0, b - a, ")");
                }
            }
            if (f.getCondition() != null) {
                test(f.getCondition(), scanner, scopeArgs(from, List.of()), from);
            }
            for (ExpressionStatementTree update : f.getUpdate()) {
                scanExpression(update.getExpression(), scanner);
            }
            body(f.getStatement(), scanner);
            scopes.remove(scopes.size() - 1);
        } else if (s instanceof EnhancedForLoopTree each) {
            scanExpression(each.getExpression(), scanner);
            scopes.add(new ArrayList<>());
            declare(each.getVariable(), true);
            StatementTree inner = each.getStatement();
            String q = "next item of " + source(each.getExpression());
            if (inner instanceof BlockTree b) {
                insert(start(b) + 1, 1, 0, 1, "FbProbe.each(" + scopeArgs(from, List.of()) + ", " + quote(q) + ", true); ");
                block(b, scanner);
            } else {
                insert(start(inner), 1, 0, end(inner) - start(inner), "{ FbProbe.each(" + scopeArgs(from, List.of()) + ", " + quote(q) + ", true); ");
                insert(end(inner), 0, 2, end(inner) - start(inner), " }");
                body(inner, scanner);
            }
            scopes.remove(scopes.size() - 1);
        } else if (s instanceof BlockTree b) {
            block(b, scanner);
        } else if (s instanceof com.sun.source.tree.TryTree t) {
            for (Tree resource : t.getResources()) {
                scanExpression(resource, scanner);
            }
            block(t.getBlock(), scanner);
            for (CatchTree c : t.getCatches()) {
                scopes.add(new ArrayList<>());
                declare(c.getParameter(), true);
                block(c.getBlock(), scanner);
                scopes.remove(scopes.size() - 1);
            }
            if (t.getFinallyBlock() != null) {
                block(t.getFinallyBlock(), scanner);
            }
        } else if (s instanceof com.sun.source.tree.SwitchTree sw) {
            scanExpression(sw.getExpression(), scanner);
            for (com.sun.source.tree.CaseTree c : sw.getCases()) {
                scopes.add(new ArrayList<>());
                if (c.getStatements() != null) {
                    for (StatementTree inner : c.getStatements()) {
                        statement(inner, scanner, true);
                    }
                }
                scopes.remove(scopes.size() - 1);
            }
        } else if (s instanceof com.sun.source.tree.LabeledStatementTree l) {
            statement(l.getStatement(), scanner, false);
        } else if (s instanceof com.sun.source.tree.ThrowTree t) {
            scanExpression(t.getExpression(), scanner);
        } else if (s instanceof com.sun.source.tree.SynchronizedTree y) {
            block(y.getBlock(), scanner);
        }
    }

    private void scanExpression(Tree expression, Scanner scanner) {
        if (expression == null) {
            return;
        }
        TreePath path = trees.getPath(unit, expression);
        if (path != null) {
            scanner.scan(path, null);
        }
    }

    private static boolean isStep(UnaryTree u) {
        Tree.Kind k = u.getKind();
        return k == Tree.Kind.POSTFIX_INCREMENT || k == Tree.Kind.POSTFIX_DECREMENT || k == Tree.Kind.PREFIX_INCREMENT || k == Tree.Kind.PREFIX_DECREMENT;
    }

    private static void simpleName(ExpressionTree target, List<String> into) {
        ExpressionTree t = target;
        while (t instanceof com.sun.source.tree.ArrayAccessTree a) {
            t = a.getExpression();
        }
        if (t instanceof IdentifierTree id) {
            into.add(id.getName().toString());
        }
    }

    /** Whether the expression calls a method the player declared (lambdas are not looked into). */
    private boolean hasPlayerCall(Tree expression) {
        boolean[] found = {false};
        new com.sun.source.util.TreeScanner<Void, Void>() {
            @Override
            public Void visitMethodInvocation(MethodInvocationTree node, Void unused) {
                if (!found[0] && playerMethod(node)) {
                    found[0] = true;
                }
                return super.visitMethodInvocation(node, unused);
            }

            @Override
            public Void visitLambdaExpression(LambdaExpressionTree node, Void unused) {
                return null;
            }
        }.scan(expression, null);
        return found[0];
    }

    /** Whether the call goes to a method the player declared (it has a tree in the compiled files). */
    private boolean playerMethod(MethodInvocationTree call) {
        TreePath path = trees.getPath(unit, call);
        if (path == null) {
            return false;
        }
        Element element = trees.getElement(path);
        return element instanceof ExecutableElement && trees.getTree(element) != null;
    }

    private void before(StatementTree s, int from, int to, boolean inBlock, String kind, String args) {
        if (!inBlock) {
            insert(from, 1, 0, to - from, "{ ");
            insert(to, 0, 2, to - from, " }");
        }
        insert(from, 1, 1, to - from, "FbProbe." + kind + "(" + args + "); ");
    }

    private void after(StatementTree s, int from, int to, boolean inBlock, String kind, String args) {
        if (!inBlock) {
            insert(from, 1, 0, to - from, "{ ");
            insert(to, 0, 2, to - from, " }");
        }
        insert(to, 0, 1, to - from, " FbProbe." + kind + "(" + args + ");");
    }

    /** A question: if, while, do and for conditions become FbProbe.test(..., "x < 5", condition), which gives the answer back. */
    private void test(ExpressionTree condition, Scanner scanner, String args, int offset) {
        scanExpression(condition, scanner);
        int a = start(condition);
        int b = end(condition);
        if (a < 0 || b > text.length()) {
            return;
        }
        ExpressionTree inner = condition;
        while (inner instanceof ParenthesizedTree p) {
            inner = p.getExpression();
        }
        if (inner instanceof com.sun.source.tree.LiteralTree) {
            return; // while (true): wrapping it would make the code after the loop reachable and could break "missing return"
        }
        int ia = start(inner);
        int ib = end(inner);
        insert(ia, 1, 2, ib - ia, "FbProbe.test(" + scopeArgs(ia, List.of()) + ", " + quote(source(inner)) + ", ");
        insert(ib, 0, 0, ib - ia, ")");
    }

    /** A call the farm answers with a number, a word or a crop: FbProbe.r("drone.scan().moisture()", call) gives the answer back and says it. */
    private void wrapAnswer(MethodInvocationTree call, TreePath path) {
        if (!inMethod || !inText(call) || noWrap.contains(call)) {
            return;
        }
        Tree parent = path.getParentPath().getLeaf();
        if (parent instanceof ExpressionStatementTree) {
            return;
        }
        ExpressionTree select = call.getMethodSelect();
        if (select instanceof MemberSelectTree m && m.getExpression() instanceof MethodInvocationTree receiver) {
            noWrap.add(receiver);
        }
        Element element = trees.getElement(path);
        if (!(element instanceof ExecutableElement method)) {
            return;
        }
        Element owner = method.getEnclosingElement();
        if (!(owner instanceof TypeElement type) || !type.getQualifiedName().toString().startsWith("farmbots.api.")) {
            return;
        }
        TypeMirror returned = method.getReturnType();
        TypeKind kind = returned.getKind();
        boolean primitive = kind.isPrimitive() && kind != TypeKind.BYTE && kind != TypeKind.SHORT;
        boolean named = kind == TypeKind.DECLARED && (returned.toString().equals("java.lang.String") || returned.toString().equals("farmbots.api.Crop")
                || ((javax.lang.model.type.DeclaredType) returned).asElement().getKind() == ElementKind.ENUM);
        if (!primitive && !named) {
            return;
        }
        int a = start(call);
        int b = end(call);
        insert(a, 1, 2, b - a, "FbProbe.r(" + quote(source(call)) + ", ");
        insert(b, 0, 0, b - a, ")");
    }
}
