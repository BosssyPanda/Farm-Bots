package farmbots.verify;

/**
 * One Gate finding before it becomes a Diagnostic: the file and compiled offsets (end exclusive; offset 0
 * is the first file's start, which maps to 1:1), the rule's code and message, and for feature-locked
 * findings the feature and its unlocking objective.
 */
record Finding(Program.Unit unit, long start, long end, String code, String message, String feature, String unlockedBy) {
    static Finding of(Program.Unit unit, long start, long end, String code, String message) {
        return new Finding(unit, start, end, code, message, null, null);
    }

    /** A finding about the program as a whole (something missing): the start of the first file. */
    static Finding atStart(Program program, String code, String message) {
        return of(program.units().get(0), 0, 0, code, message);
    }
}
