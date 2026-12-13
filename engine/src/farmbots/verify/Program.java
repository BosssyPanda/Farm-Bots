package farmbots.verify;

import com.sun.source.tree.ClassTree;
import com.sun.source.tree.CompilationUnitTree;
import com.sun.source.tree.Tree;
import com.sun.source.util.JavacTask;
import com.sun.source.util.TreePath;
import com.sun.source.util.Trees;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import javax.lang.model.element.Element;
import javax.lang.model.element.ElementKind;
import javax.lang.model.element.TypeElement;
import javax.lang.model.util.Elements;
import javax.lang.model.util.Types;

/**
 * The player's program as the Gate sees it: javac's symbol-resolved trees after analyze(), one Unit per
 * player file with the file's SourceMap, and javac's Trees, Types and Elements.
 */
final class Program {
    /** The package of the player API, the only engine package player code can see. */
    static final String API_PACKAGE = "farmbots.api";

    /** One player file: its request index and name, its tree, the compiled text and its SourceMap. */
    record Unit(int index, String fileName, CompilationUnitTree tree, CharSequence text, SourceMap map) {
    }

    private final Trees trees;
    private final Types types;
    private final Elements elements;
    private final Wrapper wrapper;
    private final List<Unit> units;
    private final List<TypeElement> playerTypes;

    Program(JavacTask task, Wrapper wrapper, List<Unit> units) {
        this.trees = Trees.instance(task);
        this.types = task.getTypes();
        this.elements = task.getElements();
        this.wrapper = wrapper;
        this.units = List.copyOf(units);
        List<TypeElement> declared = new ArrayList<>();
        for (Unit unit : units) {
            for (Tree type : unit.tree().getTypeDecls()) {
                if (type instanceof ClassTree) {
                    Element element = trees.getElement(TreePath.getPath(unit.tree(), type));
                    if (element instanceof TypeElement) {
                        declared.add((TypeElement) element);
                    }
                }
            }
        }
        this.playerTypes = List.copyOf(declared);
    }

    Trees trees() {
        return trees;
    }

    Types types() {
        return types;
    }

    Elements elements() {
        return elements;
    }

    Wrapper wrapper() {
        return wrapper;
    }

    List<Unit> units() {
        return units;
    }

    /** The top-level types the player's files declare. */
    List<TypeElement> playerTypes() {
        return playerTypes;
    }

    long start(Unit unit, Tree tree) {
        return trees.getSourcePositions().getStartPosition(unit.tree(), tree);
    }

    long end(Unit unit, Tree tree) {
        return trees.getSourcePositions().getEndPosition(unit.tree(), tree);
    }

    /** The compiled text of a tree, as the player typed it (unicode escapes undecoded). */
    String source(Unit unit, Tree tree) {
        long start = start(unit, tree);
        long end = end(unit, tree);
        if (start < 0 || end < start || end > unit.text().length()) {
            return tree.toString();
        }
        return unit.text().subSequence((int) start, (int) end).toString();
    }

    /** Whether the player's own code declares the element (a local, a parameter, or a member of a player type). */
    boolean declaredByPlayer(Element element) {
        switch (element.getKind()) {
            case LOCAL_VARIABLE:
            case PARAMETER:
            case EXCEPTION_PARAMETER:
            case RESOURCE_VARIABLE:
            case BINDING_VARIABLE:
            case TYPE_PARAMETER:
                return true;
            default:
                break;
        }
        Element outermost = null;
        Set<Element> seen = new HashSet<>();
        for (Element current = element; current != null && seen.add(current); current = current.getEnclosingElement()) {
            if (current.getKind() == ElementKind.PACKAGE || current.getKind() == ElementKind.MODULE) {
                break;
            }
            if (current instanceof TypeElement) {
                outermost = current;
            }
        }
        return outermost != null && playerTypes.contains(outermost);
    }

    /** Whether the type belongs to farmbots.api. */
    boolean isApi(TypeElement type) {
        return elements.getPackageOf(type).getQualifiedName().contentEquals(API_PACKAGE);
    }
}
