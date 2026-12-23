package farmbots.islands.homefarm;

import farmbots.core.Plot;
import farmbots.harness.Call;
import farmbots.harness.Case;
import farmbots.harness.CaseRng;
import farmbots.harness.CaseState;
import farmbots.harness.Check;
import farmbots.harness.CheckResult;
import farmbots.harness.ObjectiveChecks;
import farmbots.harness.Values;
import java.util.List;

/**
 * test-the-packer (Home Farm, IB B1.1.1 write a problem specification): the briefing gives the spec of a packing
 * press (pack size 2 to 9; crops 0 to 10 times the size; the output is crops / size, the full packs). The player
 * does not write the packer: {@code String tests(int size)} returns a test plan, 1 to 8 tests separated by single
 * spaces, each written {@code crops:packs}. Each hidden case is one buggy packer and one size, and the harness
 * calls the one method {@code tests} with the size (wrapper none). Two checks: {@code plan-valid} (the text is
 * well formed, in range and right by the spec) and {@code bug-caught} (some usable test gets a different answer
 * from this case's buggy packer).
 *
 * <p>Case i uses buggy packer kind {@code i % 7}: 0 counts a part-full pack as full, 1 needs one crop more than
 * a full pack, 2 never makes more than one pack, 3 makes a pack out of nothing, 4 counts a pack one crop early,
 * 5 always packs in sixes (never with size 6), 6 loses a pack on big loads. Case 7 uses size 2 and case 8 size 9;
 * every other size is random from 2 to 9. The case's plot carries the kind as its one price (the method gets
 * no farm, so the player cannot read it), and bug-caught reads it back from there.
 * The starter's one test, 0:0, catches only kind 3, so it fails bug-caught on case 0. Only the first 8 tests that
 * are well formed, in range and right by the spec count toward bug-caught.
 */
public final class TestThePackerChecks implements ObjectiveChecks {
    private static final String TESTS = "tests";
    private static final int KINDS = 7;
    private static final int SIX_KIND = 5;
    private static final int MIN_SIZE = 2;
    private static final int MAX_SIZE = 9;
    private static final int SIZE_TWO_CASE = 7;
    private static final int SIZE_NINE_CASE = 8;
    private static final int MOST_TESTS = 8;
    private static final int MOST_DIGITS = 4;
    private static final int CROPS_PER_SIZE = 10;
    private static final int BIG_LOAD_PACKS = 5;
    private static final int SHOWN_TEXT = 60;
    private static final int SHOWN_TOKEN = 20;
    private static final List<Integer> NOT_SIX = List.of(2, 3, 4, 5, 7, 8, 9);
    private static final List<String> PHRASES = List.of(
        "counts a part-full pack as full",
        "needs one crop more than a full pack",
        "never makes more than one pack",
        "makes a pack out of nothing",
        "counts a pack one crop early",
        "always packs in sixes",
        "loses a pack on big loads"
    );

    @Override
    public Case makeCase(CaseRng rng, int index) {
        int kind = index % KINDS;
        int size;
        if (index == SIZE_TWO_CASE) {
            size = MIN_SIZE;
        } else if (index == SIZE_NINE_CASE) {
            size = MAX_SIZE;
        } else if (kind == SIX_KIND) {
            size = NOT_SIX.get(rng.nextInt(NOT_SIX.size()));
        } else {
            size = rng.nextInt(MIN_SIZE, MAX_SIZE + 1);
        }
        return new Case("pack size " + size + " and hidden buggy packer " + (index + 1), Plot.of(1, 1).withPrices(kind),
                Call.method(TESTS, Call.of(size)));
    }

    /** The answer of buggy packer {@code kind} for c crops in packs of s. */
    private static int buggy(int kind, int c, int s) {
        switch (kind) {
            case 0:
                return (c + s - 1) / s;
            case 1:
                return c == 0 ? 0 : (c - 1) / s;
            case 2:
                return Math.min(1, c / s);
            case 3:
                return c == 0 ? 1 : c / s;
            case 4:
                return (c + 1) / s;
            case SIX_KIND:
                return c / 6;
            default:
                return c >= BIG_LOAD_PACKS * s ? c / s - 1 : c / s;
        }
    }

    private static boolean allDigits(String text) {
        for (int i = 0; i < text.length(); i++) {
            char c = text.charAt(i);
            if (c < '0' || c > '9') {
                return false;
            }
        }
        return true;
    }

    private static boolean isNumber(String text) {
        return text.length() >= 1 && text.length() <= MOST_DIGITS && allDigits(text);
    }

    /** The crops and packs of a token written digits:digits, or null when it is not written that way. */
    private static int[] parseTest(String token) {
        int colon = token.indexOf(':');
        if (colon < 1 || colon != token.lastIndexOf(':')) {
            return null;
        }
        String left = token.substring(0, colon);
        String right = token.substring(colon + 1);
        if (!isNumber(left) || !isNumber(right)) {
            return null;
        }
        return new int[] {Integer.parseInt(left), Integer.parseInt(right)};
    }

    private static String shorten(String text, int most) {
        if (text.length() <= most) {
            return text;
        }
        return text.substring(0, most) + "...";
    }

    private static String quoted(String text) {
        return "\"" + text + "\"";
    }

    /** What is wrong with the plan, in words, or null when the plan is valid. */
    private static String problem(int size, String text) {
        if (text == null) {
            return "your tests method returned null; return the tests as one text such as \"0:0 3:0\"";
        }
        if (text.isEmpty()) {
            return "your tests method returned \"\"; a plan needs at least one test, written crops:packs";
        }
        String shown = "your tests method returned " + quoted(shorten(text, SHOWN_TEXT)) + "; ";
        String[] tokens = text.split(" ", -1);
        for (int i = 0; i < tokens.length; i++) {
            if (tokens[i].isEmpty()) {
                return shown + "test " + (i + 1) + " is empty: separate the tests with exactly one space, and no space at either end";
            }
        }
        if (tokens.length > MOST_TESTS) {
            return shown + "it holds " + tokens.length + " tests and the most allowed is " + MOST_TESTS;
        }
        int limit = CROPS_PER_SIZE * size;
        for (int i = 0; i < tokens.length; i++) {
            String token = shorten(tokens[i], SHOWN_TOKEN);
            int[] test = parseTest(tokens[i]);
            if (test == null) {
                return shown + "test " + (i + 1) + ", " + quoted(token) + ", is not written as crops:packs";
            }
            if (test[0] > limit) {
                return shown + "test " + (i + 1) + ", " + quoted(token) + ", is out of range: crops go from 0 to " + limit
                        + " for size " + size;
            }
            int want = test[0] / size;
            if (test[1] != want) {
                return shown + "test " + (i + 1) + ", " + quoted(token) + ", is wrong by the spec: "
                        + Values.count(test[0], "crop", "crops") + " in packs of " + size + " make "
                        + Values.count(want, "full pack", "full packs");
            }
        }
        return null;
    }

    /**
     * The call the board shows: size 4 (the starter's example) against the packer that counts a part-full pack as full,
     * which the start code's one test, 0:0, does not catch.
     */
    @Override
    public Case makeVisibleCase(CaseRng rng, int index) {
        int size = 4;
        return new Case("pack size " + size + " and hidden buggy packer 1", Plot.of(1, 1).withPrices(0),
                Call.method(TESTS, Call.of(size)));
    }

    @Override
    public List<Check> checks() {
        return List.of(new Check("plan-valid", "Bad test plan", TestThePackerChecks::planValid),
                new Check("bug-caught", "Missed bug", TestThePackerChecks::bugCaught));
    }

    /** The plan is well formed, in range and right by the spec. */
    private static void planValid(CaseState state, CheckResult result) {
        int size = state.call().args().get(0).intValue();
        String detail = problem(size, state.returnedString());
        if (detail == null) {
            result.pass();
            return;
        }
        result.fail(detail);
    }

    /** Some usable test of the plan gets a different answer from this case's buggy packer. */
    private static void bugCaught(CaseState state, CheckResult result) {
        int kind = state.plot().prices()[0];
        int size = state.call().args().get(0).intValue();
        String text = state.returnedString();
        if (text != null) {
            String[] tokens = text.split(" ", -1);
            int count = Math.min(tokens.length, MOST_TESTS);
            for (int i = 0; i < count; i++) {
                int[] test = parseTest(tokens[i]);
                if (test == null || test[0] > CROPS_PER_SIZE * size || test[1] != test[0] / size) {
                    continue;
                }
                if (buggy(kind, test[0], size) != test[1]) {
                    result.pass();
                    return;
                }
            }
        }
        for (int crops = 0; crops <= CROPS_PER_SIZE * size; crops++) {
            int got = buggy(kind, crops, size);
            int want = crops / size;
            if (got != want) {
                result.fail("none of your tests catches this packer: it " + PHRASES.get(kind) + ", so for "
                        + Values.count(crops, "crop", "crops") + " it answers " + got + " where the spec says " + want
                        + ". Add a test where it goes wrong");
                return;
            }
        }
        result.fail("none of your tests catches this packer: it " + PHRASES.get(kind) + ". Add a test where it goes wrong");
    }
}
