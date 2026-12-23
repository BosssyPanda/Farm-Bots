package farmbots.tools;

import farmbots.core.Limits;
import farmbots.core.OutputCap;
import farmbots.core.Rehearsal;
import farmbots.harness.Harness;
import farmbots.harness.Verdict;
import java.io.PrintStream;
import java.nio.charset.StandardCharsets;

/**
 * Whether a program fails the test the player sees (the visible case). Its run, with the visible case judged first, words such a failure
 * as the visible case's own; a failure of the hidden cases alone says "on another hidden test".
 */
final class ShownTest {
    /** The words a verdict's message has for a hidden case once the visible case was judged ({@code Harness.lead}). */
    private static final String ON_ANOTHER = " on another hidden test.";

    private ShownTest() {
    }

    /** Runs the harness's visible case and its hidden cases with the program's output kept away. */
    static boolean fails(Harness harness) {
        Rehearsal.run();
        PrintStream out = System.out;
        PrintStream err = System.err;
        PrintStream capture = new PrintStream(new OutputCap(Limits.MAX_STDOUT_BYTES), true, StandardCharsets.UTF_8);
        try {
            System.setOut(capture);
            System.setErr(capture);
            harness.visibleSession();
            harness.runVisible();
            Harness.Result result = harness.run();
            if (result.verdict() == null) {
                return true;
            }
            for (Verdict.CheckVerdict check : result.verdict().checks()) {
                if (!check.passed() && check.message() != null && !check.message().contains(ON_ANOTHER) && !check.message().startsWith("Not checked")) {
                    return true;
                }
            }
            return false;
        } finally {
            System.setOut(out);
            System.setErr(err);
        }
    }
}
