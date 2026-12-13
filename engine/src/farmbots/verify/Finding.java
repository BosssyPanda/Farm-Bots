package farmbots.verify;

/**
 * One Gate finding before it becomes a Diagnostic: the file and compiled offsets (end exclusive; offset 0
 * is the first file's start, which maps to 1:1), the rule's code and message, and for feature-locked
 * findings the feature and its unlocking objective. A finding about the program as a whole has no place
 * ({@link #placed()} is false): its diagnostic carries no file and line and column 0.
 */
record Finding(Program.Unit unit, long start, long end, String code, String message, String feature, String unlockedBy) {
    /** The start and end of a finding without a place. */
    static final long NO_PLACE = -1;

    static Finding of(Program.Unit unit, long start, long end, String code, String message) {
        return new Finding(unit, start, end, code, message, null, null);
    }

    /**
     * A finding about the program as a whole, such as a missing method or a missing loop inside a loop: it has no
     * place, so the screen marks no line. It keeps the first unit only to sort before the placed findings.
     */
    static Finding wholeProgram(Program program, String code, String message) {
        return of(program.units().get(0), NO_PLACE, NO_PLACE, code, message);
    }

    /** False for a finding about the program as a whole. */
    boolean placed() {
        return start >= 0;
    }
}
