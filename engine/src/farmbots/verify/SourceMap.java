package farmbots.verify;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;

/**
 * Maps javac's character offsets in the compiled text (an engine prefix on line 1, then the player's
 * text, then any engine suffix) to the editor's 1-based line and column (port of spike S2). Columns
 * count characters, so a tab is one column; javac's getColumnNumber() expands tabs and is never used.
 * "\r\n", "\n" and a lone "\r" each end one line. Offsets inside the prefix clamp to 1:1, offsets past
 * the player's text to its end; javac's NOPOS maps to 0:0.
 */
public final class SourceMap {
    /** An editor position; line 0 means javac gave none. */
    public record Position(int line, int col) {
    }

    private final int prefixLength;
    private final int textLength;
    private final int[] lineStarts;

    public SourceMap(String playerText, int prefixLength) {
        this.prefixLength = prefixLength;
        this.textLength = playerText.length();
        List<Integer> starts = new ArrayList<>();
        starts.add(0);
        for (int i = 0; i < playerText.length(); i++) {
            char c = playerText.charAt(i);
            boolean crBeforeLf = c == '\r' && i + 1 < playerText.length() && playerText.charAt(i + 1) == '\n';
            if ((c == '\n' || c == '\r') && !crBeforeLf) {
                starts.add(i + 1);
            }
        }
        lineStarts = new int[starts.size()];
        for (int i = 0; i < lineStarts.length; i++) {
            lineStarts[i] = starts.get(i);
        }
    }

    /** Lines in the player's text (a final line break starts one more, empty line). */
    public int lineCount() {
        return lineStarts.length;
    }

    /**
     * The editor line for a javac line, such as a stack frame's. The engine's prefix sits on line 1 without
     * a line break, so they are equal; a line in the wrapper's closing text clamps to the last line.
     */
    public int editorLine(int javacLine) {
        return Math.max(1, Math.min(javacLine, lineStarts.length));
    }

    /** Whether the compiled offset lies in the engine's line-1 prefix, before the player's first character. */
    public boolean inPrefix(long compiledOffset) {
        return compiledOffset >= 0 && compiledOffset < prefixLength;
    }

    public Position position(long compiledOffset) {
        if (compiledOffset == javax.tools.Diagnostic.NOPOS) {
            return new Position(0, 0);
        }
        int offset = (int) Math.min(textLength, Math.max(0, compiledOffset - prefixLength));
        int found = Arrays.binarySearch(lineStarts, offset);
        int line = found >= 0 ? found : -found - 2;
        return new Position(line + 1, offset - lineStarts[line] + 1);
    }
}
