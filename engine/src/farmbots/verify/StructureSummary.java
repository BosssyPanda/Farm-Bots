package farmbots.verify;

import java.util.Collections;
import java.util.Objects;
import java.util.Set;
import java.util.SortedSet;
import java.util.TreeSet;

/**
 * The structure facts of a program that passed a summarizing Gate (M1 step 4), for the hidden harness's
 * checks (CaseState.structure()): the methods the player declared, those reachable from the roots, the
 * reachable ones that lie on a cycle of calls (recursive, D7), and whether reachable code holds a loop
 * inside a loop. Methods are named "Type.method"; overloads share one name. The facts are static, as in
 * StructureRules: a branch that never runs still counts, so runtime evidence (CaseState.deepest, the
 * operation counts) is what proves a concept was used.
 */
public record StructureSummary(SortedSet<String> declared, SortedSet<String> reachable, SortedSet<String> recursive, boolean nestedLoop) {
    public StructureSummary {
        declared = sorted(declared);
        reachable = sorted(reachable);
        recursive = sorted(recursive);
    }

    /** Whether a reachable method of this name ("search" or "Strategy.search") is recursive. */
    public boolean isRecursive(String method) {
        Objects.requireNonNull(method, "method");
        for (String name : recursive) {
            if (name.equals(method) || name.endsWith("." + method)) {
                return true;
            }
        }
        return false;
    }

    private static SortedSet<String> sorted(Set<String> names) {
        return Collections.unmodifiableSortedSet(new TreeSet<>(Objects.requireNonNull(names, "names")));
    }
}
