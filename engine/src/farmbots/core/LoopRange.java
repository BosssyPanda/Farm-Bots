package farmbots.core;

import java.util.Objects;

/**
 * One loop statement of the player's program, for runtime evidence (rule R3; M1 step 5a): the binary name
 * of the class and the name of the method whose code holds it ("&lt;init&gt;" for a constructor or an
 * instance initializer, "&lt;clinit&gt;" for static initialization), its first and last compiled line
 * (javac's lines, which are the editor's: the engine's prefix sits on line 1), and its depth among the
 * loops of that method (1: inside no other loop). A stack frame of that class and method whose line lies in
 * the range runs inside the loop; a statement that shares a line with the loop counts as inside it.
 */
public record LoopRange(String className, String method, int first, int last, int depth) {
    public LoopRange {
        Objects.requireNonNull(className, "className");
        Objects.requireNonNull(method, "method");
        if (first < 1 || last < first) {
            throw new IllegalArgumentException("a loop's lines run from 1 up, got " + first + " to " + last);
        }
        if (depth < 1) {
            throw new IllegalArgumentException("a loop's depth starts at 1, got " + depth);
        }
    }

    /** Whether a frame of this class and method, at this line, runs inside the loop. */
    public boolean holds(String frameClass, String frameMethod, int line) {
        return line >= first && line <= last && method.equals(frameMethod) && className.equals(frameClass);
    }
}
