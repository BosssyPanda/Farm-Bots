package farmbots.core;

/**
 * One envelope diagnostic, in editor coordinates: 1-based line and column of the text the player
 * typed, a tab counting as one column. Line and column 0 mean "no position" (engine and request
 * problems). feature and unlockedBy are set only by feature-gate errors (M1 step 3) and are left out
 * of the JSON when null. The message is cut to {@link Limits#MAX_MESSAGE_CHARS}.
 */
public record Diagnostic(String code, String file, int line, int col, int endLine, int endCol, String message, String feature,
        String unlockedBy) {

    public Diagnostic {
        message = JsonOut.cut(message == null ? "" : message, Limits.MAX_MESSAGE_CHARS);
    }

    /** A diagnostic about the run itself rather than a place in the player's code. */
    public static Diagnostic engine(String code, String message) {
        return new Diagnostic(code, null, 0, 0, 0, 0, message, null, null);
    }

    /** The diagnostic's JSON object. */
    public String json() {
        StringBuilder out = new StringBuilder(96);
        out.append("{\"code\":");
        JsonOut.string(out, code).append(",\"file\":");
        JsonOut.string(out, file).append(",\"line\":").append(line)
                .append(",\"col\":").append(col)
                .append(",\"endLine\":").append(endLine)
                .append(",\"endCol\":").append(endCol)
                .append(",\"message\":");
        JsonOut.string(out, message);
        if (feature != null) {
            JsonOut.string(out.append(",\"feature\":"), feature);
        }
        if (unlockedBy != null) {
            JsonOut.string(out.append(",\"unlockedBy\":"), unlockedBy);
        }
        return out.append('}').toString();
    }
}
