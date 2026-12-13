package farmbots.verify;

import farmbots.core.LoopRange;
import java.util.Collections;
import java.util.List;
import java.util.Objects;
import java.util.Set;
import java.util.SortedSet;
import java.util.TreeSet;

/**
 * The structure facts of a program that passed a summarizing Gate (M1 step 4), for the hidden harness's
 * checks (CaseState.structure()): the methods the player declared, those reachable from the roots, the
 * reachable ones that lie on a cycle of calls (recursive, D7), whether reachable code holds a loop inside a
 * loop, and every loop of the program with its lines and depth (M1 step 5a), which the harness's StackProbe
 * uses to tell how many loops deep each sampled engine call ran. Methods are named "Type.method"; overloads
 * share one name. The facts are static, as in StructureRules: a branch that never runs still counts, so
 * runtime evidence (CaseState.deepest, CaseState.sampledCallsInLoops, the operation counts) is what proves
 * a concept was used.
 */
public record StructureSummary(SortedSet<String> declared, SortedSet<String> reachable, SortedSet<String> recursive, boolean nestedLoop,
        List<LoopRange> loops) {
    public StructureSummary {
        declared = sorted(declared);
        reachable = sorted(reachable);
        recursive = sorted(recursive);
        loops = List.copyOf(Objects.requireNonNull(loops, "loops"));
    }

    /** Facts without loop ranges (a program with no loops, or a test that needs none). */
    public StructureSummary(SortedSet<String> declared, SortedSet<String> reachable, SortedSet<String> recursive, boolean nestedLoop) {
        this(declared, reachable, recursive, nestedLoop, List.of());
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
