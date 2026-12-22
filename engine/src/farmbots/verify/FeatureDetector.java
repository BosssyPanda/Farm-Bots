package farmbots.verify;

import com.sun.source.tree.ClassTree;
import com.sun.source.tree.EnhancedForLoopTree;
import com.sun.source.tree.IdentifierTree;
import com.sun.source.tree.ImportTree;
import com.sun.source.tree.MemberSelectTree;
import com.sun.source.tree.MethodInvocationTree;
import com.sun.source.tree.MethodTree;
import com.sun.source.tree.NewClassTree;
import com.sun.source.tree.ParameterizedTypeTree;
import com.sun.source.tree.Tree;
import com.sun.source.tree.TryTree;
import com.sun.source.util.TreePath;
import com.sun.source.util.TreePathScanner;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import javax.lang.model.element.Element;
import javax.lang.model.element.ElementKind;
import javax.lang.model.element.ExecutableElement;
import javax.lang.model.element.TypeElement;
import javax.lang.model.type.DeclaredType;
import javax.lang.model.type.TypeKind;
import javax.lang.model.type.TypeMirror;
import javax.lang.model.util.ElementFilter;
import javax.lang.model.util.Elements;
import javax.tools.Diagnostic;

/**
 * The Gate's second phase: every name the player's code resolves to (types, fields, methods and
 * constructors, after javac's symbol resolution) must be declared by the player, belong to farmbots.api,
 * or be allowed by the AllowList; anything else is not-allowed, named. A denied member select is one
 * finding: its qualifier is not reported again. Allowed JDK and API symbols are recorded as uses for the
 * feature and structure phases.
 *
 * <p>Calls the code makes without naming them count too (step 3 review outcome B1): try-with-resources
 * calls close() on each resource's type, and an enhanced for over anything but an array calls iterator()
 * on the expression's type, then hasNext() and next() on what that returns. Each is checked at the
 * resource or the expression, so the allowlist and the feature gates decide. The imports a strategy
 * body's wrapper adds (PlayerCompiler.bodyPrefix) are the engine's: a type they name is checked where
 * the player's code uses it.
 */
final class FeatureDetector extends TreePathScanner<Void, Void> {
    /**
     * An allowed use of a JDK or API symbol: its type, the member (null for the type itself), the receiver's
     * static type, the feature it needs, and whether that feature is the member's own (Arrays.asList) rather
     * than its type's.
     */
    record Use(Program.Unit unit, long start, long end, TypeElement type, String member, TypeMirror receiver, String feature,
            boolean memberFeature) {
    }

    /** The denials and the allowed uses, in source order per file. */
    record Result(List<Finding> denied, List<Use> uses) {
    }

    private static final String SUPER = "super";
    private static final String CLASS_LITERAL = "class";
    private static final String ON_DEMAND = "*";
    private static final String CLOSE = "close";
    private static final String ITERATOR = "iterator";
    private static final List<String> ITERATION = List.of("hasNext", "next");
    /** The members javac gives arrays themselves. */
    private static final List<String> ARRAY_MEMBERS = List.of("length", "clone");

    private final Program program;
    private final Program.Unit unit;
    private final AllowList allowList;
    private final List<Finding> denied;
    private final List<Use> uses;

    private FeatureDetector(Program program, Program.Unit unit, AllowList allowList, List<Finding> denied, List<Use> uses) {
        this.program = program;
        this.unit = unit;
        this.allowList = allowList;
        this.denied = denied;
        this.uses = uses;
    }

    static Result scan(Program program, AllowList allowList) {
        List<Finding> denied = new ArrayList<>();
        List<Use> uses = new ArrayList<>();
        for (Program.Unit unit : program.units()) {
            new FeatureDetector(program, unit, allowList, denied, uses).scan(new TreePath(unit.tree()), null);
        }
        return new Result(denied, uses);
    }

    @Override
    public Void visitImport(ImportTree node, Void unused) {
        // Static and on-demand imports other than farmbots.api.* never get here (LanguageRules); a
        // single-type import names its type.
        Tree name = node.getQualifiedIdentifier();
        if (node.isStatic() || name instanceof MemberSelectTree && ((MemberSelectTree) name).getIdentifier().contentEquals(ON_DEMAND)) {
            return null;
        }
        if (unit.map().inPrefix(program.start(unit, node))) {
            // A strategy body's auto-import: the engine wrote it, so only the player's uses of its type count.
            return null;
        }
        return super.visitImport(node, unused);
    }

    @Override
    public Void visitTry(TryTree node, Void unused) {
        for (Tree resource : node.getResources()) {
            TypeMirror type = program.trees().getTypeMirror(new TreePath(getCurrentPath(), resource));
            ExecutableElement close = noArgumentMethod(type, CLOSE);
            if (close != null) {
                check(resource, close, type);
            }
        }
        return super.visitTry(node, unused);
    }

    @Override
    public Void visitEnhancedForLoop(EnhancedForLoopTree node, Void unused) {
        TypeMirror type = program.trees().getTypeMirror(new TreePath(getCurrentPath(), node.getExpression()));
        ExecutableElement iterator = type == null || type.getKind() == TypeKind.ARRAY ? null : noArgumentMethod(type, ITERATOR);
        if (iterator != null && check(node.getExpression(), iterator, type)) {
            TypeMirror iteratorType = iterator.getReturnType();
            for (String step : ITERATION) {
                ExecutableElement method = noArgumentMethod(iteratorType, step);
                if (method != null) {
                    check(node.getExpression(), method, iteratorType);
                }
            }
        }
        return super.visitEnhancedForLoop(node, unused);
    }

    /** The no-argument method of this name that a call on the type reaches (the most derived declaration), or null. */
    private ExecutableElement noArgumentMethod(TypeMirror type, String name) {
        TypeMirror erased = type == null ? null : program.types().erasure(type);
        if (erased == null || erased.getKind() != TypeKind.DECLARED) {
            return null;
        }
        TypeElement element = (TypeElement) ((DeclaredType) erased).asElement();
        for (ExecutableElement method : ElementFilter.methodsIn(program.elements().getAllMembers(element))) {
            if (method.getSimpleName().contentEquals(name) && method.getParameters().isEmpty()) {
                return method;
            }
        }
        return null;
    }

    @Override
    public Void visitMethod(MethodTree node, Void unused) {
        Element method = program.trees().getElement(getCurrentPath());
        if (method != null && method.getKind() == ElementKind.CONSTRUCTOR && program.elements().getOrigin(method) == Elements.Origin.MANDATED) {
            // The default constructor javac adds: only an implicit super() of the superclass the player named.
            return null;
        }
        return super.visitMethod(node, unused);
    }

    @Override
    public Void visitMethodInvocation(MethodInvocationTree node, Void unused) {
        Tree select = node.getMethodSelect();
        if (select instanceof IdentifierTree && ((IdentifierTree) select).getName().contentEquals(SUPER)
                && program.end(unit, node) == Diagnostic.NOPOS) {
            // The implicit super() javac inserts into a constructor: no source, and the superclass is checked where it is named.
            return null;
        }
        return super.visitMethodInvocation(node, unused);
    }

    @Override
    public Void visitNewClass(NewClassTree node, Void unused) {
        if (node.getClassBody() == null && program.end(unit, node) == Diagnostic.NOPOS) {
            // An enum constant without arguments: javac's own creation of the player's enum value.
            return null;
        }
        Element constructor = program.trees().getElement(getCurrentPath());
        check(node, constructor, program.trees().getTypeMirror(getCurrentPath()));
        // The class name itself is covered by the constructor check; its type arguments, the arguments and
        // any body are checked even when the constructor is denied.
        scan(node.getEnclosingExpression(), unused);
        scan(node.getTypeArguments(), unused);
        if (node.getIdentifier() instanceof ParameterizedTypeTree) {
            // Scanned through the path-keeping scan(Tree): scan(TreePath, ...) resets the current path to null when it
            // returns, which crashed the scans of the constructor arguments below.
            scan(node.getIdentifier(), unused);
        }
        scan(node.getArguments(), unused);
        return scan(node.getClassBody(), unused);
    }

    @Override
    public Void visitParameterizedType(ParameterizedTypeTree node, Void unused) {
        if (getCurrentPath().getParentPath().getLeaf() instanceof NewClassTree creation && creation.getIdentifier() == node) {
            // The class being created: its constructor check covers the name, so only the type arguments are scanned.
            return scan(node.getTypeArguments(), unused);
        }
        return super.visitParameterizedType(node, unused);
    }

    @Override
    public Void visitMemberSelect(MemberSelectTree node, Void unused) {
        if (node.getIdentifier().contentEquals(CLASS_LITERAL)) {
            deny(node, program.source(unit, node.getExpression()) + ".class is not allowed in player code: class literals lead to reflection.");
            return null;
        }
        TypeMirror qualifier = program.trees().getTypeMirror(new TreePath(getCurrentPath(), node.getExpression()));
        if (qualifier != null && qualifier.getKind() == TypeKind.ARRAY && ARRAY_MEMBERS.contains(node.getIdentifier().toString())) {
            // An array's own members; the Object methods arrays inherit (getClass, hashCode, ...) are checked below.
            return scan(node.getExpression(), unused);
        }
        Element element = program.trees().getElement(getCurrentPath());
        if (element != null && element.getKind() == ElementKind.PACKAGE) {
            return null;
        }
        return check(node, element, qualifier) ? scan(node.getExpression(), unused) : null;
    }

    @Override
    public Void visitIdentifier(IdentifierTree node, Void unused) {
        Element element = program.trees().getElement(getCurrentPath());
        if (element == null || element.getKind() != ElementKind.PACKAGE) {
            check(node, element, enclosingType());
        }
        return null;
    }

    /** The type of the class the current tree sits in: an unqualified member's receiver. */
    private TypeMirror enclosingType() {
        for (TreePath path = getCurrentPath(); path != null; path = path.getParentPath()) {
            if (path.getLeaf() instanceof ClassTree) {
                Element type = program.trees().getElement(path);
                return type == null ? null : type.asType();
            }
        }
        return null;
    }

    /** Records an allowed use, or a not-allowed finding; returns whether the symbol is allowed. */
    private boolean check(Tree tree, Element element, TypeMirror receiver) {
        if (element == null) {
            deny(tree, program.source(unit, tree) + " is not allowed in player code: the Gate cannot tell what it refers to.");
            return false;
        }
        if (program.declaredByPlayer(element)) {
            return true;
        }
        TypeElement type;
        String member;
        if (element instanceof TypeElement) {
            type = (TypeElement) element;
            member = null;
        } else if (element.getEnclosingElement() instanceof TypeElement) {
            type = (TypeElement) element.getEnclosingElement();
            member = element.getKind() == ElementKind.CONSTRUCTOR ? AllowList.CONSTRUCTOR : element.getSimpleName().toString();
        } else {
            deny(tree, element + " is not allowed in player code.");
            return false;
        }
        if (program.isApi(type)) {
            uses.add(use(tree, type, member, receiver, null, false));
            return true;
        }
        Optional<AllowList.TypeRule> rule = allowList.rule(type.getQualifiedName().toString());
        if (rule.isEmpty() || !allows(rule.get(), member)) {
            deny(tree, name(type, member) + " is not allowed in player code: it is outside the Java this game teaches.");
            return false;
        }
        if (member != null && element instanceof ExecutableElement executable && !rule.get().allowsSignature(member, signature(executable))) {
            deny(tree, name(type, member) + "(" + signature(executable).replace("java.lang.", "").replace("java.io.", "").replace(",", ", ")
                    + ") is not allowed in player code. The forms this game teaches: " + forms(type, member, rule.get()) + ".");
            return false;
        }
        boolean memberFeature = member != null && rule.get().memberFeatures().containsKey(member);
        uses.add(use(tree, type, member, receiver, rule.get().featureOf(member), memberFeature));
        return true;
    }

    /** The erased parameter types of a method or constructor, joined by commas: "java.lang.String,boolean". */
    private String signature(ExecutableElement executable) {
        List<String> types = new ArrayList<>();
        for (javax.lang.model.element.VariableElement parameter : executable.getParameters()) {
            types.add(program.types().erasure(parameter.asType()).toString());
        }
        return String.join(",", types);
    }

    /** "(String), (String, boolean)": the argument lists the rule leaves open for the member, in a fixed order. */
    private static String forms(TypeElement type, String member, AllowList.TypeRule rule) {
        List<String> shown = new ArrayList<>();
        for (String signature : new java.util.TreeSet<>(rule.signaturesOf(member))) {
            shown.add("(" + signature.replace("java.lang.", "").replace("java.io.", "").replace(",", ", ") + ")");
        }
        return String.join(" or ", shown);
    }

    private static boolean allows(AllowList.TypeRule rule, String member) {
        if (member == null || member.equals(AllowList.CONSTRUCTOR)) {
            return rule.nameable() && (member == null || rule.allows(member));
        }
        return rule.allows(member);
    }

    /** java.lang.System.exit, new java.util.Random, java.lang.Thread. */
    static String name(TypeElement type, String member) {
        if (member == null) {
            return type.getQualifiedName().toString();
        }
        return member.equals(AllowList.CONSTRUCTOR) ? "new " + type.getQualifiedName() : type.getQualifiedName() + "." + member;
    }

    private Use use(Tree tree, TypeElement type, String member, TypeMirror receiver, String feature, boolean memberFeature) {
        long start = program.start(unit, tree);
        long end = program.end(unit, tree);
        return new Use(unit, start, Math.max(start, end), type, member, receiver, feature, memberFeature);
    }

    private void deny(Tree tree, String message) {
        long start = program.start(unit, tree);
        long end = program.end(unit, tree);
        long from = start == Diagnostic.NOPOS ? 0 : start;
        denied.add(Finding.of(unit, from, Math.max(from, end), "not-allowed", message));
    }
}
