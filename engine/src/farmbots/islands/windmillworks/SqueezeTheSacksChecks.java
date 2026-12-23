package farmbots.islands.windmillworks;

import farmbots.core.Plot;
import farmbots.harness.Call;
import farmbots.harness.Case;
import farmbots.harness.CaseRng;
import farmbots.harness.CaseState;
import farmbots.harness.Check;
import farmbots.harness.CheckResult;
import farmbots.harness.ObjectiveChecks;
import java.util.List;

/**
 * squeeze-the-sacks (Windmill Works, IB A1.1.8 compression, run-length encoding): the player's Strategy declares
 * {@code String compress(String row)} and {@code String expand(String packed)}. A row is 0 to 24 capital letters
 * from W, C, P and B, one per sack. compress turns each run of the same letter into the run's length then the
 * letter ("WWWWCCP" gives "4W2C1P"); expand reverses it. The harness calls each method itself (wrapper none):
 * case i calls compress when i is even and expand when i is odd, 12 cases each. An expand case passes the
 * reference compression of the same kind of row.
 *
 * <p>Rounds (case index / 2), the same shape on every seed, for both methods: round 0 the empty row; round 1 a
 * single sack; round 2 one run of 12; round 3 three to five sacks with no two neighbours alike (the packed text
 * is longer than the row); round 4 a long run (8 to 12) at the end of the row; round 5 a run of exactly 10 with
 * other runs around it; the other rounds are random (2 to 6 runs of 1 to 12, capped at 24 sacks in all). Neighbouring
 * runs never share a letter, so the packed text has exactly one reading.
 */
public final class SqueezeTheSacksChecks implements ObjectiveChecks {
    private static final String COMPRESS = "compress";
    private static final String EXPAND = "expand";
    /** Case i calls METHODS.get(i % 2). */
    private static final List<String> METHODS = List.of(COMPRESS, EXPAND);
    private static final String LETTERS = "WCPB";
    private static final int MOST_SACKS = 24;
    private static final int MOST_RUN = 12;
    private static final int EMPTY_ROUND = 0;
    private static final int ONE_SACK_ROUND = 1;
    private static final int LONG_RUN_ROUND = 2;
    private static final int NO_REPEATS_ROUND = 3;
    private static final int RUN_AT_END_ROUND = 4;
    private static final int RUN_OF_TEN_ROUND = 5;
    private static final int RUN_OF_TEN = 10;

    @Override
    public Case makeCase(CaseRng rng, int index) {
        String method = METHODS.get(index % METHODS.size());
        String row = row(rng, index / METHODS.size());
        if (method.equals(COMPRESS)) {
            return new Case("the row " + quoted(row), Plot.of(1, 1), Call.method(COMPRESS, Call.of(row)));
        }
        String packed = pack(row);
        return new Case("the packed text " + quoted(packed), Plot.of(1, 1), Call.method(EXPAND, Call.of(packed)));
    }

    private static String row(CaseRng rng, int round) {
        StringBuilder out = new StringBuilder();
        switch (round) {
            case EMPTY_ROUND:
                return "";
            case ONE_SACK_ROUND:
                addRun(out, rng, 1);
                return out.toString();
            case LONG_RUN_ROUND:
                addRun(out, rng, MOST_RUN);
                return out.toString();
            case NO_REPEATS_ROUND: {
                int sacks = rng.nextInt(3, 6);
                for (int i = 0; i < sacks; i++) {
                    addRun(out, rng, 1);
                }
                return out.toString();
            }
            case RUN_AT_END_ROUND: {
                int lead = rng.nextInt(1, 3);
                for (int i = 0; i < lead; i++) {
                    addRun(out, rng, rng.nextInt(1, 4));
                }
                addRun(out, rng, rng.nextInt(8, MOST_RUN + 1));
                return out.toString();
            }
            case RUN_OF_TEN_ROUND: {
                int before = rng.nextInt(0, 3);
                for (int i = 0; i < before; i++) {
                    addRun(out, rng, rng.nextInt(1, 4));
                }
                addRun(out, rng, RUN_OF_TEN);
                int after = rng.nextInt(0, 2);
                for (int i = 0; i < after; i++) {
                    addRun(out, rng, rng.nextInt(1, 4));
                }
                return out.toString();
            }
            default: {
                int runs = rng.nextInt(2, 7);
                for (int i = 0; i < runs; i++) {
                    int room = MOST_SACKS - out.length();
                    int length = Math.min(rng.nextInt(1, MOST_RUN + 1), room);
                    if (length > 0) {
                        addRun(out, rng, length);
                    }
                }
                return out.toString();
            }
        }
    }

    /** Appends a run of length sacks of a letter that differs from the last letter already in out. */
    private static void addRun(StringBuilder out, CaseRng rng, int length) {
        char last = out.length() == 0 ? ' ' : out.charAt(out.length() - 1);
        char letter = LETTERS.charAt(rng.nextInt(LETTERS.length()));
        while (letter == last) {
            letter = LETTERS.charAt(rng.nextInt(LETTERS.length()));
        }
        for (int i = 0; i < length; i++) {
            out.append(letter);
        }
    }

    private static String quoted(String text) {
        return "\"" + text + "\"";
    }

    /** Run-length encoding: each run of the same letter becomes its length then the letter. */
    private static String pack(String row) {
        StringBuilder out = new StringBuilder();
        int start = 0;
        while (start < row.length()) {
            int end = start;
            while (end < row.length() && row.charAt(end) == row.charAt(start)) {
                end++;
            }
            out.append(end - start);
            out.append(row.charAt(start));
            start = end;
        }
        return out.toString();
    }

    /** The reverse of pack: digits build the length, then a letter is written that many times. */
    private static String unpack(String packed) {
        StringBuilder out = new StringBuilder();
        int count = 0;
        for (int i = 0; i < packed.length(); i++) {
            char c = packed.charAt(i);
            if (c >= '0' && c <= '9') {
                count = count * 10 + (c - '0');
            } else {
                for (int k = 0; k < count; k++) {
                    out.append(c);
                }
                count = 0;
            }
        }
        return out.toString();
    }

    /** run.call.expected: the row packed into runs, or the packed text expanded, as the checks judge. */
    @Override
    public Object expected(Case kase) {
        if (kase.call().name().equals(COMPRESS)) {
            return pack(kase.call().args().get(0).stringValue());
        }
        if (kase.call().name().equals(EXPAND)) {
            return unpack(kase.call().args().get(0).stringValue());
        }
        return null;
    }

    /** Shows the packing example of the task: a row of 4 W, 2 C and 1 P packs to "4W2C1P". */
    @Override
    public Case makeVisibleCase(CaseRng rng, int index) {
        String row = "WWWWCCP";
        return new Case("the row " + quoted(row), Plot.of(1, 1), Call.method(COMPRESS, Call.of(row)));
    }

    @Override
    public List<Check> checks() {
        return List.of(new Check("compress-right", "Wrong packed text", SqueezeTheSacksChecks::compressRight),
                new Check("expand-right", "Wrong row", SqueezeTheSacksChecks::expandRight));
    }

    /** compress returns the run-length encoding of the row; an expand case passes here. */
    private static void compressRight(CaseState state, CheckResult result) {
        if (!state.call().name().equals(COMPRESS)) {
            result.pass();
            return;
        }
        String row = state.call().args().get(0).stringValue();
        String want = pack(row);
        String got = state.returnedString();
        if (got == null) {
            result.fail("your compress method returned null; the right answer is " + quoted(want)
                    + ": return a text, and the empty text \"\" for an empty row");
            return;
        }
        if (got.equals(want)) {
            result.pass();
            return;
        }
        result.fail("your compress method returned " + quoted(got) + "; the right answer is " + quoted(want)
                + ": each run of the same letter becomes the run's length, then the letter");
    }

    /** expand returns the row that the packed text stands for; a compress case passes here. */
    private static void expandRight(CaseState state, CheckResult result) {
        if (!state.call().name().equals(EXPAND)) {
            result.pass();
            return;
        }
        String packed = state.call().args().get(0).stringValue();
        String want = unpack(packed);
        String got = state.returnedString();
        if (got == null) {
            result.fail("your expand method returned null; the right answer is " + quoted(want)
                    + ": return a text, and the empty text \"\" for an empty packed text");
            return;
        }
        if (got.equals(want)) {
            result.pass();
            return;
        }
        result.fail("your expand method returned " + quoted(got) + "; the right answer is " + quoted(want)
                + ": read the digits as one number, then write the letter that many times");
    }
}
