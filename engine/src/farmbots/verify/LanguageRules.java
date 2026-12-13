package farmbots.verify;

import com.sun.source.tree.AnnotationTree;
import com.sun.source.tree.AssertTree;
import com.sun.source.tree.CaseTree;
import com.sun.source.tree.CatchTree;
import com.sun.source.tree.ClassTree;
import com.sun.source.tree.CompilationUnitTree;
import com.sun.source.tree.ImportTree;
import com.sun.source.tree.InstanceOfTree;
import com.sun.source.tree.LambdaExpressionTree;
import com.sun.source.tree.LiteralTree;
import com.sun.source.tree.MemberReferenceTree;
import com.sun.source.tree.MemberSelectTree;
import com.sun.source.tree.MethodTree;
import com.sun.source.tree.NewClassTree;
import com.sun.source.tree.SwitchExpressionTree;
import com.sun.source.tree.SwitchTree;
import com.sun.source.tree.SynchronizedTree;
import com.sun.source.tree.Tree;
import com.sun.source.tree.TryTree;
import com.sun.source.tree.UnionTypeTree;
import com.sun.source.tree.VariableTree;
import com.sun.source.util.TreePath;
import com.sun.source.util.TreePathScanner;
import farmbots.core.Limits;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import javax.lang.model.element.Element;
import javax.lang.model.element.Modifier;
import javax.lang.model.element.TypeElement;
import javax.lang.model.type.TypeMirror;
import javax.tools.Diagnostic;

/**
 * The Gate's first phase: Java that IB-style player code never uses (STYLE.md section 1, blueprint
 * "Gate (step 3)", D5), each denial naming the feature. Runs on javac's attributed trees, so it sees the
 * program as javac read it (unicode escapes decoded), never the raw text. Messages for a strategy body
 * never ask the player to create a file: the player edits only the body of run (step 3 review outcome
 * B3). try ... finally nests at most Limits.MAX_FINALLY_DEPTH deep (outcome A3): javac copies a finally
 * block into each way out of its try, so deep nesting multiplies code generation time; the Gate runs
 * before code generation, so the deepest legal program stays cheap.
 */
final class LanguageRules extends TreePathScanner<Void, Void> {
    private static final String OVERRIDE = "java.lang.Override";
    private static final String EXCEPTION = "java.lang.Exception";
    private static final String API_ON_DEMAND = Program.API_PACKAGE;
    private static final String ON_DEMAND = "*";
    private static final String FINALIZE = "finalize";
    private static final String HASH_CODE = "hashCode";
    private static final String RUN = "run(Drone drone, Farm farm)";
    private static final String TEXT_BLOCK_DELIMITER = "\"\"\"";
    private static final int HEX_DIGITS = 4;
    private static final int HEX = 16;

    private final Program program;
    private final Program.Unit unit;
    private final TypeMirror exception;
    private final List<Finding> findings;
    private final Set<Tree> extraTypes = new HashSet<>();
    private int finallyDepth;

    private LanguageRules(Program program, Program.Unit unit, List<Finding> findings) {
        this.program = program;
        this.unit = unit;
        this.exception = program.elements().getTypeElement(EXCEPTION).asType();
        this.findings = findings;
    }

    static List<Finding> check(Program program) {
        List<Finding> findings = new ArrayList<>();
        for (Program.Unit unit : program.units()) {
            new LanguageRules(program, unit, findings).scan(new TreePath(unit.tree()), null);
        }
        return findings;
    }

    private void add(Tree tree, String code, String message) {
        long start = program.start(unit, tree);
        long end = program.end(unit, tree);
        long from = start == Diagnostic.NOPOS ? 0 : start;
        findings.add(Finding.of(unit, from, Math.max(from, end), code, message));
    }

    @Override
    public Void visitCompilationUnit(CompilationUnitTree node, Void unused) {
        for (ImportTree imported : node.getImports()) {
            if (imported.isStatic()) {
                add(imported, "import", "Static imports are not part of IB-style Java. Name the class instead, as in Math.max(a, b).");
            } else if (onDemand(imported) && !apiOnDemand(imported)) {
                add(imported, "import", "Import one class per line, as in import java.util.ArrayList; (only farmbots.api.* may use *).");
            }
        }
        // strategy-body: the first type is the engine's wrapper; any other is the body escaping it. Full
        // files: one top-level type each (STYLE.md section 1).
        boolean first = true;
        for (Tree type : node.getTypeDecls()) {
            if (type instanceof ClassTree) {
                if (!first) {
                    extraTypes.add(type);
                }
                first = false;
            }
        }
        return super.visitCompilationUnit(node, unused);
    }

    private static boolean onDemand(ImportTree imported) {
        Tree name = imported.getQualifiedIdentifier();
        return name instanceof MemberSelectTree && ((MemberSelectTree) name).getIdentifier().contentEquals(ON_DEMAND);
    }

    private static boolean apiOnDemand(ImportTree imported) {
        return ((MemberSelectTree) imported.getQualifiedIdentifier()).getExpression().toString().equals(API_ON_DEMAND);
    }

    @Override
    public Void visitClass(ClassTree node, Void unused) {
        Tree parent = getCurrentPath().getParentPath().getLeaf();
        if (!(parent instanceof NewClassTree)) {
            classRule(node, parent);
        }
        return super.visitClass(node, unused);
    }

    /** At most one finding per type declaration: record, annotation type, sealed, nested or local, extra. */
    private void classRule(ClassTree node, Tree parent) {
        if (node.getKind() == Tree.Kind.RECORD) {
            add(node, "record", "Records are not part of IB-style Java. Write a class with private fields, a constructor and getters.");
        } else if (node.getKind() == Tree.Kind.ANNOTATION_TYPE) {
            add(node, "annotation", "Annotation types are not part of IB-style Java. Remove it.");
        } else if (sealed(node)) {
            add(node, "sealed", "Sealed types (sealed, non-sealed, permits) are not part of IB-style Java. Remove those words.");
        } else if (parent instanceof ClassTree) {
            add(node, "nested-class", body() ? bodyCannotDeclare(node)
                    : "Nested classes are not part of IB-style Java. Put " + node.getSimpleName() + " in its own file.");
        } else if (!(parent instanceof CompilationUnitTree)) {
            add(node, "local-class", body() ? bodyCannotDeclare(node)
                    : "Classes inside a method are not part of IB-style Java. Put " + node.getSimpleName() + " in its own file.");
        } else if (extraTypes.contains(node)) {
            add(node, "extra-type", program.wrapper() == Wrapper.STRATEGY_BODY
                    ? "This code is the body of run(Drone drone, Farm farm) only; it cannot declare " + node.getSimpleName() + "."
                    : "One top-level type per file: put " + node.getSimpleName() + " in its own file, " + node.getSimpleName() + ".java.");
        }
    }

    private boolean body() {
        return program.wrapper() == Wrapper.STRATEGY_BODY;
    }

    /** A strategy body's player edits only the body of run, so the message names it and never asks for a file. */
    private static String bodyCannotDeclare(ClassTree node) {
        return RUN + " cannot declare " + node.getSimpleName() + ": classes are not part of a strategy body. Use variables and methods instead.";
    }

    private static boolean sealed(ClassTree node) {
        Set<Modifier> flags = node.getModifiers().getFlags();
        return flags.contains(Modifier.SEALED) || flags.contains(Modifier.NON_SEALED) || !node.getPermitsClause().isEmpty();
    }

    @Override
    public Void visitNewClass(NewClassTree node, Void unused) {
        if (node.getClassBody() != null) {
            add(node, "anonymous-class", body() ? "Anonymous classes are not part of IB-style Java. Write that code as statements or a method instead."
                    : "Anonymous classes are not part of IB-style Java. Write a named class in its own file.");
        }
        return super.visitNewClass(node, unused);
    }

    @Override
    public Void visitMethod(MethodTree node, Void unused) {
        Set<Modifier> flags = node.getModifiers().getFlags();
        if (flags.contains(Modifier.NATIVE)) {
            add(node, "native", "native methods are not allowed in player code.");
        }
        if (flags.contains(Modifier.SYNCHRONIZED)) {
            add(node, "synchronized", "synchronized is not part of IB-style Java: player programs run on one thread.");
        }
        if (node.getName().contentEquals(FINALIZE)) {
            add(node, "finalize", "A method named finalize is not allowed in player code; pick another name.");
        }
        if (node.getName().contentEquals(HASH_CODE)) {
            // A8: Object.hashCode is an identity hash, different on every run; a player declaration (in an
            // interface too) would make it callable through the player's own type.
            add(node, "hash-code", "A method named hashCode is not allowed in player code; pick another name.");
        }
        return super.visitMethod(node, unused);
    }

    /** Counts try statements with a finally block that enclose this one; the first past the limit is denied, the deeper ones not again. */
    @Override
    public Void visitTry(TryTree node, Void unused) {
        if (node.getFinallyBlock() == null) {
            return super.visitTry(node, unused);
        }
        finallyDepth++;
        try {
            if (finallyDepth == Limits.MAX_FINALLY_DEPTH + 1) {
                add(node, "nested-finally", "try ... finally may nest at most " + Limits.MAX_FINALLY_DEPTH
                        + " deep. Move the inner try ... finally into a method of its own.");
            }
            return super.visitTry(node, unused);
        } finally {
            finallyDepth--;
        }
    }

    @Override
    public Void visitVariable(VariableTree node, Void unused) {
        // javac gives the type of a var declaration no source position: the player wrote no type.
        boolean lambdaParameter = getCurrentPath().getParentPath().getLeaf() instanceof LambdaExpressionTree;
        if (!lambdaParameter && (node.getType() == null || program.start(unit, node.getType()) == Diagnostic.NOPOS)) {
            add(node, "var", "var is not part of IB-style Java. Write the type, as in int count = 0;");
        }
        return super.visitVariable(node, unused);
    }

    @Override
    public Void visitLambdaExpression(LambdaExpressionTree node, Void unused) {
        add(node, "lambda", "Lambdas (->) are not part of IB-style Java. Write a loop or a method instead.");
        return super.visitLambdaExpression(node, unused);
    }

    @Override
    public Void visitMemberReference(MemberReferenceTree node, Void unused) {
        add(node, "method-reference", "Method references (::) are not part of IB-style Java. Call the method directly.");
        return super.visitMemberReference(node, unused);
    }

    @Override
    public Void visitSwitchExpression(SwitchExpressionTree node, Void unused) {
        add(node, "switch-expression", "Switch expressions are not part of IB-style Java. Use a switch statement or if/else.");
        return super.visitSwitchExpression(node, unused);
    }

    @Override
    public Void visitSwitch(SwitchTree node, Void unused) {
        for (CaseTree branch : node.getCases()) {
            if (branch.getCaseKind() == CaseTree.CaseKind.RULE) {
                add(branch, "switch-arrow", "Arrow labels (case ... ->) are not part of IB-style Java. Write case ...: and end the case with break;");
                break;
            }
        }
        return super.visitSwitch(node, unused);
    }

    @Override
    public Void visitLiteral(LiteralTree node, Void unused) {
        if (node.getKind() == Tree.Kind.STRING_LITERAL && decodeUnicodeEscapes(program.source(unit, node)).startsWith(TEXT_BLOCK_DELIMITER)) {
            add(node, "text-block", "Text blocks (\"\"\") are not part of IB-style Java. Join ordinary strings with +.");
        }
        return super.visitLiteral(node, unused);
    }

    /** The text with Java's unicode escapes decoded (JLS 3.3), as javac reads it. */
    static String decodeUnicodeEscapes(String text) {
        StringBuilder out = new StringBuilder(text.length());
        int i = 0;
        while (i < text.length()) {
            char c = text.charAt(i);
            int u = i + 1;
            if (c == '\\' && !precededByOddBackslashes(text, i) && u < text.length() && text.charAt(u) == 'u') {
                while (u < text.length() && text.charAt(u) == 'u') {
                    u++;
                }
                if (u + HEX_DIGITS <= text.length()) {
                    try {
                        out.append((char) Integer.parseInt(text.substring(u, u + HEX_DIGITS), HEX));
                        i = u + HEX_DIGITS;
                        continue;
                    } catch (NumberFormatException e) {
                        // Not an escape javac would accept; keep the text as it is.
                    }
                }
            }
            out.append(c);
            i++;
        }
        return out.toString();
    }

    private static boolean precededByOddBackslashes(String text, int index) {
        int count = 0;
        for (int i = index - 1; i >= 0 && text.charAt(i) == '\\'; i--) {
            count++;
        }
        return count % 2 == 1;
    }

    @Override
    public Void visitInstanceOf(InstanceOfTree node, Void unused) {
        if (node.getPattern() != null) {
            add(node, "instanceof-pattern", "Pattern matching (instanceof Type name) is not part of IB-style Java. Test with instanceof, then cast.");
        }
        return super.visitInstanceOf(node, unused);
    }

    @Override
    public Void visitAssert(AssertTree node, Void unused) {
        add(node, "assert", "assert is not part of IB-style Java. Use an if statement instead.");
        return super.visitAssert(node, unused);
    }

    @Override
    public Void visitSynchronized(SynchronizedTree node, Void unused) {
        add(node, "synchronized", "synchronized is not part of IB-style Java: player programs run on one thread.");
        return super.visitSynchronized(node, unused);
    }

    @Override
    public Void visitAnnotation(AnnotationTree node, Void unused) {
        Element type = program.trees().getElement(new TreePath(getCurrentPath(), node.getAnnotationType()));
        if (!(type instanceof TypeElement) || !((TypeElement) type).getQualifiedName().contentEquals(OVERRIDE)) {
            add(node, "annotation", "Annotations other than @Override are not part of IB-style Java. Remove it.");
        }
        return super.visitAnnotation(node, unused);
    }

    @Override
    public Void visitCatch(CatchTree node, Void unused) {
        TreePath parameter = new TreePath(getCurrentPath(), node.getParameter());
        TreePath type = new TreePath(parameter, node.getParameter().getType());
        List<TreePath> alternatives = new ArrayList<>();
        if (type.getLeaf() instanceof UnionTypeTree) {
            for (Tree alternative : ((UnionTypeTree) type.getLeaf()).getTypeAlternatives()) {
                alternatives.add(new TreePath(type, alternative));
            }
        } else {
            alternatives.add(type);
        }
        for (TreePath alternative : alternatives) {
            Element caught = program.trees().getElement(alternative);
            if (!(caught instanceof TypeElement) || !program.types().isSubtype(program.types().erasure(caught.asType()), exception)) {
                String name = caught == null ? alternative.getLeaf().toString() : caught.getSimpleName().toString();
                add(alternative.getLeaf(), "catch-throwable", "Catching " + name + " is not allowed: catch Exception or one of its subclasses.");
            }
        }
        return super.visitCatch(node, unused);
    }
}
