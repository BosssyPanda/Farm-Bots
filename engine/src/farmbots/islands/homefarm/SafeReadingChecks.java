package farmbots.islands.homefarm;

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
 * safe-reading (Home Farm, IB B2.1.3 exception handling): sensor readings arrive as text, some garbled. The
 * player makes two methods safe: {@code int reading(String text)}, the number the text holds or -1 when it is
 * not a whole number, and {@code int share(String crops, String baskets)}, crops / baskets, or -1 when either
 * text is not a whole number, or -2 when baskets is 0. The harness calls each method itself (two HARNESS
 * requiresMethod rules; wrapper none): case i calls reading when i is even and share when it is odd, 12 cases
 * each, and each check judges only its own method's cases. The starter parses and divides with no try block, so
 * the first garbled text ends its case with a runtime error (the harness's own completes check).
 *
 * <p>A good text is 1 to 4 digits; a garbled one holds a letter, a dot, a space or a symbol, or is empty.
 * No text holds a plus or minus sign, so Integer.parseInt and a digit-by-digit test agree on every case.
 * Rounds (case index / 2), the same on every seed. reading: round 0 is "0", round 1 a text with a letter,
 * round 2 the empty text, round 3 a decimal, round 4 a text with a space, round 5 "9999", round 6 a number
 * with leading zeros. share: round 0 divides evenly, round 1 has baskets "0", round 2 garbled crops, round 3
 * garbled baskets, round 4 garbled crops with baskets "0" (the answer is -1: the bad text comes first),
 * round 5 crops "0", round 6 a division with a remainder. The other rounds are random.
 */
public final class SafeReadingChecks implements ObjectiveChecks {
    private static final String READING = "reading";
    private static final String SHARE = "share";
    private static final int NOT_A_NUMBER = -1;
    private static final int NO_BASKETS = -2;
    private static final String LETTERS = "abcdefghijklmnopqrstuvwxyz";
    private static final String SYMBOLS = "#?!*";
    private static final int MOST_DIGITS = 4;
    private static final int MOST_CROPS = 1000;
    private static final int MOST_BASKETS = 12;
    private static final int GARBLE_KINDS = 5;
    private static final int LETTER_ROUND = 1;
    private static final int EMPTY_ROUND = 2;
    private static final int DECIMAL_ROUND = 3;
    private static final int SPACE_ROUND = 4;
    private static final int LARGEST_ROUND = 5;
    private static final int LEADING_ZERO_ROUND = 6;
    private static final int ZERO_BASKETS_ROUND = 1;
    private static final int BAD_CROPS_ROUND = 2;
    private static final int BAD_BASKETS_ROUND = 3;
    private static final int BAD_CROPS_ZERO_BASKETS_ROUND = 4;
    private static final int ZERO_CROPS_ROUND = 5;
    private static final int REMAINDER_ROUND = 6;
    private static final int RANDOM_KINDS = 10;
    private static final int RANDOM_GOOD = 5;
    private static final int RANDOM_ZERO = 7;

    @Override
    public Case makeCase(CaseRng rng, int index) {
        int round = index / 2;
        if (index % 2 == 0) {
            String text = readingText(rng, round);
            return new Case("the text " + quoted(text), Plot.of(1, 1), Call.method(READING, Call.of(text)));
        }
        String[] pair = sharePair(rng, round);
        return new Case("crops " + quoted(pair[0]) + " and baskets " + quoted(pair[1]), Plot.of(1, 1),
                Call.method(SHARE, Call.of(pair[0]), Call.of(pair[1])));
    }

    private static String readingText(CaseRng rng, int round) {
        switch (round) {
            case 0:
                return "0";
            case LETTER_ROUND:
                return withOddCharacter(rng, LETTERS);
            case EMPTY_ROUND:
                return "";
            case DECIMAL_ROUND:
                return rng.nextInt(1, 100) + "." + rng.nextInt(10);
            case SPACE_ROUND:
                return withOddCharacter(rng, " ");
            case LARGEST_ROUND:
                return "9999";
            case LEADING_ZERO_ROUND:
                return "00" + rng.nextInt(1, 100);
            default:
                return rng.nextBoolean() ? digits(rng) : garbled(rng);
        }
    }

    private static String[] sharePair(CaseRng rng, int round) {
        switch (round) {
            case 0: {
                int baskets = rng.nextInt(1, MOST_BASKETS + 1);
                return pair(baskets * rng.nextInt(1, MOST_BASKETS + 1), baskets);
            }
            case ZERO_BASKETS_ROUND:
                return pair(rng.nextInt(1, MOST_CROPS), 0);
            case BAD_CROPS_ROUND:
                return new String[] {garbled(rng), String.valueOf(rng.nextInt(1, MOST_BASKETS + 1))};
            case BAD_BASKETS_ROUND:
                return new String[] {String.valueOf(rng.nextInt(MOST_CROPS)), garbled(rng)};
            case BAD_CROPS_ZERO_BASKETS_ROUND:
                return new String[] {withOddCharacter(rng, LETTERS), "0"};
            case ZERO_CROPS_ROUND:
                return pair(0, rng.nextInt(1, MOST_BASKETS + 1));
            case REMAINDER_ROUND: {
                int baskets = rng.nextInt(2, MOST_BASKETS + 1);
                return pair(baskets * rng.nextInt(1, MOST_BASKETS + 1) + rng.nextInt(1, baskets), baskets);
            }
            default: {
                int kind = rng.nextInt(RANDOM_KINDS);
                if (kind < RANDOM_GOOD) {
                    return pair(rng.nextInt(MOST_CROPS), rng.nextInt(1, MOST_BASKETS + 1));
                }
                if (kind < RANDOM_ZERO) {
                    return pair(rng.nextInt(MOST_CROPS), 0);
                }
                return rng.nextBoolean() ? new String[] {garbled(rng), String.valueOf(rng.nextInt(MOST_BASKETS + 1))}
                        : new String[] {String.valueOf(rng.nextInt(MOST_CROPS)), garbled(rng)};
            }
        }
    }

    private static String[] pair(int crops, int baskets) {
        return new String[] {String.valueOf(crops), String.valueOf(baskets)};
    }

    /** 1 to MOST_DIGITS digits; the first may be 0. */
    private static String digits(CaseRng rng) {
        int length = rng.nextInt(1, MOST_DIGITS + 1);
        StringBuilder out = new StringBuilder();
        for (int i = 0; i < length; i++) {
            out.append(rng.nextInt(10));
        }
        return out.toString();
    }

    /** 0 to 3 digits with one character of odd dropped in at a random place: never a whole number. */
    private static String withOddCharacter(CaseRng rng, String odd) {
        int length = rng.nextInt(MOST_DIGITS);
        StringBuilder out = new StringBuilder();
        for (int i = 0; i < length; i++) {
            out.append(rng.nextInt(10));
        }
        out.insert(rng.nextInt(length + 1), odd.charAt(rng.nextInt(odd.length())));
        return out.toString();
    }

    /** A text that is not a whole number: a letter, a dot, a space or a symbol among the digits, or nothing at all. */
    private static String garbled(CaseRng rng) {
        switch (rng.nextInt(GARBLE_KINDS)) {
            case 0:
                return withOddCharacter(rng, LETTERS);
            case 1:
                return rng.nextInt(1, 100) + "." + rng.nextInt(10);
            case 2:
                return withOddCharacter(rng, " ");
            case 3:
                return withOddCharacter(rng, SYMBOLS);
            default:
                return "";
        }
    }

    private static String quoted(String text) {
        return "\"" + text + "\"";
    }

    /** The number a good text holds, or NOT_A_NUMBER: a good text is one or more digits and nothing else. */
    private static int parse(String text) {
        if (text.isEmpty()) {
            return NOT_A_NUMBER;
        }
        for (int i = 0; i < text.length(); i++) {
            char c = text.charAt(i);
            if (c < '0' || c > '9') {
                return NOT_A_NUMBER;
            }
        }
        return Integer.parseInt(text);
    }

    /**
     * run.call.expected: reading is the text's number or NOT_A_NUMBER; share is crops / baskets, NOT_A_NUMBER for a
     * garbled text and NO_BASKETS for 0 baskets, in shareRight's order.
     */
    @Override
    public Object expected(Case kase) {
        String method = kase.call().name();
        if (method.equals(READING)) {
            return parse(kase.call().args().get(0).stringValue());
        }
        if (method.equals(SHARE)) {
            int crops = parse(kase.call().args().get(0).stringValue());
            int baskets = parse(kase.call().args().get(1).stringValue());
            if (crops == NOT_A_NUMBER || baskets == NOT_A_NUMBER) {
                return NOT_A_NUMBER;
            }
            if (baskets == 0) {
                return NO_BASKETS;
            }
            return crops / baskets;
        }
        return null;
    }

    /**
     * The call the board shows: reading("4x"), the garbled text of the task's own example, where the start code crashes.
     */
    @Override
    public Case makeVisibleCase(CaseRng rng, int index) {
        String text = "4x";
        return new Case("the text " + quoted(text), Plot.of(1, 1), Call.method(READING, Call.of(text)));
    }

    @Override
    public List<Check> checks() {
        return List.of(new Check("reading-right", "Wrong reading", SafeReadingChecks::readingRight),
                new Check("share-right", "Wrong share", SafeReadingChecks::shareRight));
    }

    /** reading returns the text's number, or -1 for a garbled text; a share case passes here. */
    private static void readingRight(CaseState state, CheckResult result) {
        if (!state.call().name().equals(READING)) {
            result.pass();
            return;
        }
        String text = state.call().args().get(0).stringValue();
        int expected = parse(text);
        int answer = state.returnedInt();
        if (answer == expected) {
            result.pass();
            return;
        }
        result.fail("your reading method returned " + answer + "; the right answer is " + expected + ": " + quoted(text)
                + (expected == NOT_A_NUMBER ? " is not a whole number, so parseInt throws a NumberFormatException" : " is the whole number " + expected));
    }

    /** share returns crops / baskets, -1 when either text is garbled, or -2 when baskets is 0; a reading case passes here. */
    private static void shareRight(CaseState state, CheckResult result) {
        if (!state.call().name().equals(SHARE)) {
            result.pass();
            return;
        }
        String cropsText = state.call().args().get(0).stringValue();
        String basketsText = state.call().args().get(1).stringValue();
        int crops = parse(cropsText);
        int baskets = parse(basketsText);
        int expected;
        String why;
        if (crops == NOT_A_NUMBER) {
            expected = NOT_A_NUMBER;
            why = "crops " + quoted(cropsText) + " is not a whole number";
        } else if (baskets == NOT_A_NUMBER) {
            expected = NOT_A_NUMBER;
            why = "baskets " + quoted(basketsText) + " is not a whole number";
        } else if (baskets == 0) {
            expected = NO_BASKETS;
            why = "baskets is 0, and dividing a whole number by 0 throws an ArithmeticException";
        } else {
            expected = crops / baskets;
            why = crops + " / " + baskets + " is " + expected + " (whole-number division drops the remainder)";
        }
        int answer = state.returnedInt();
        if (answer == expected) {
            result.pass();
            return;
        }
        result.fail("your share method returned " + answer + "; the right answer is " + expected + ": " + why);
    }
}
