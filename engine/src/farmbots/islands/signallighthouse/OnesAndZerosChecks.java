package farmbots.islands.signallighthouse;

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
 * ones-and-zeros (Signal Lighthouse, IB A1.2.1 binary and hexadecimal): the player's Strategy declares
 * {@code String toBinary(int)}, {@code int fromBinary(String)}, {@code String toHex(int)} and
 * {@code int fromHex(String)}, and the harness calls them itself (wrapper none). Case i calls
 * METHODS.get(i % 4) in the order toBinary, fromBinary, toHex, fromHex; round = i / 4 (6 rounds each).
 * Each check judges only its own method's cases.
 *
 * <p>Pinned rounds, the same shape on every seed: round 0 is zero (0 and "0"); round 1 the largest value
 * (255 and "11111111", 65535 and "FFFF"); round 2 a power of two (toBinary 2 to the power 1..7, fromBinary
 * that power written to 8 digits, toHex 16 to the power 1..3, fromHex a single hex digit with a leading
 * zero such as "0A"); round 3 a value with letters in its hex digits (toHex and fromHex: both digits A to F;
 * toBinary and fromBinary: an odd number above 128). Rounds 4 and 5 are random over the full range; texts
 * for fromBinary and fromHex are written from a drawn number and sometimes padded with leading zeros.
 * The starter returns "" for toBinary, so it fails to-binary-right at round 0, where the answer is "0".
 */
public final class OnesAndZerosChecks implements ObjectiveChecks {
    private static final String TO_BINARY = "toBinary";
    private static final String FROM_BINARY = "fromBinary";
    private static final String TO_HEX = "toHex";
    private static final String FROM_HEX = "fromHex";
    /** Case i calls METHODS.get(i % 4). */
    private static final List<String> METHODS = List.of(TO_BINARY, FROM_BINARY, TO_HEX, FROM_HEX);
    private static final String DIGITS = "0123456789ABCDEF";
    private static final int BINARY = 2;
    private static final int HEX = 16;
    private static final int BYTE_VALUES = 256;
    private static final int WORD_VALUES = 65536;
    private static final int MOST_BITS = 8;
    private static final int MOST_HEX_DIGITS = 4;
    private static final int ZERO_ROUND = 0;
    private static final int LARGEST_ROUND = 1;
    private static final int POWER_ROUND = 2;
    private static final int LETTERS_ROUND = 3;

    @Override
    public Case makeCase(CaseRng rng, int index) {
        String method = METHODS.get(index % METHODS.size());
        int round = index / METHODS.size();
        if (method.equals(TO_BINARY)) {
            int number = binaryNumber(rng, round);
            return new Case("the number " + number, Plot.of(1, 1), Call.method(TO_BINARY, Call.of(number)));
        }
        if (method.equals(FROM_BINARY)) {
            String bits = binaryText(rng, round);
            return new Case("the bits " + quoted(bits), Plot.of(1, 1), Call.method(FROM_BINARY, Call.of(bits)));
        }
        if (method.equals(TO_HEX)) {
            int number = hexNumber(rng, round);
            return new Case("the number " + number, Plot.of(1, 1), Call.method(TO_HEX, Call.of(number)));
        }
        String hex = hexText(rng, round);
        return new Case("the hex text " + quoted(hex), Plot.of(1, 1), Call.method(FROM_HEX, Call.of(hex)));
    }

    /** A number 0 to 255 for toBinary. */
    private static int binaryNumber(CaseRng rng, int round) {
        switch (round) {
            case ZERO_ROUND:
                return 0;
            case LARGEST_ROUND:
                return BYTE_VALUES - 1;
            case POWER_ROUND:
                return 1 << rng.nextInt(1, MOST_BITS);
            case LETTERS_ROUND:
                return 129 + 2 * rng.nextInt(64);
            default:
                return rng.nextInt(BYTE_VALUES);
        }
    }

    /** A binary text of 1 to 8 digits for fromBinary. */
    private static String binaryText(CaseRng rng, int round) {
        switch (round) {
            case ZERO_ROUND:
                return "0";
            case LARGEST_ROUND:
                return "11111111";
            case POWER_ROUND:
                return pad(write(1 << rng.nextInt(1, MOST_BITS), BINARY), MOST_BITS);
            case LETTERS_ROUND:
                return pad(write(129 + 2 * rng.nextInt(64), BINARY), MOST_BITS);
            default:
                return sometimesPadded(rng, write(rng.nextInt(BYTE_VALUES), BINARY), MOST_BITS);
        }
    }

    /** A number 0 to 65535 for toHex. */
    private static int hexNumber(CaseRng rng, int round) {
        switch (round) {
            case ZERO_ROUND:
                return 0;
            case LARGEST_ROUND:
                return WORD_VALUES - 1;
            case POWER_ROUND:
                return 1 << (4 * rng.nextInt(1, 4));
            case LETTERS_ROUND:
                return HEX * rng.nextInt(10, HEX) + rng.nextInt(10, HEX);
            default:
                return rng.nextInt(WORD_VALUES);
        }
    }

    /** A hex text of 1 to 4 characters for fromHex. */
    private static String hexText(CaseRng rng, int round) {
        switch (round) {
            case ZERO_ROUND:
                return "0";
            case LARGEST_ROUND:
                return "FFFF";
            case POWER_ROUND:
                return "0" + DIGITS.charAt(rng.nextInt(1, HEX));
            case LETTERS_ROUND:
                return write(HEX * rng.nextInt(10, HEX) + rng.nextInt(10, HEX), HEX);
            default:
                return sometimesPadded(rng, write(rng.nextInt(WORD_VALUES), HEX), MOST_HEX_DIGITS);
        }
    }

    /** The text, or half the time the text with leading zeros up to a random length of at most most. */
    private static String sometimesPadded(CaseRng rng, String text, int most) {
        if (rng.nextBoolean()) {
            return pad(text, rng.nextInt(text.length(), most + 1));
        }
        return text;
    }

    private static String pad(String text, int length) {
        StringBuilder out = new StringBuilder(text);
        while (out.length() < length) {
            out.insert(0, '0');
        }
        return out.toString();
    }

    private static String quoted(String text) {
        return "\"" + text + "\"";
    }

    /** The reference: number written in base, capital letters, no leading zeros, "0" for 0. */
    private static String write(int number, int base) {
        if (number == 0) {
            return "0";
        }
        StringBuilder out = new StringBuilder();
        int rest = number;
        while (rest > 0) {
            out.insert(0, DIGITS.charAt(rest % base));
            rest = rest / base;
        }
        return out.toString();
    }

    /** The reference: the number a text of valid digits holds in base. */
    private static int read(String text, int base) {
        int total = 0;
        for (int i = 0; i < text.length(); i++) {
            total = total * base + DIGITS.indexOf(text.charAt(i));
        }
        return total;
    }

    /** 10 is 8 + 2: the place values of the 1 bits of number (0 to 255). */
    private static String binaryWorking(int number) {
        if (number == 0) {
            return "0 is written with the single digit 0";
        }
        StringBuilder out = new StringBuilder().append(number).append(" is ");
        int rest = number;
        boolean first = true;
        for (int place = 128; place >= 1; place = place / 2) {
            if (rest >= place) {
                if (!first) {
                    out.append(" + ");
                }
                out.append(place);
                rest = rest - place;
                first = false;
            }
        }
        return out.append(", so write 1 for each place used and 0 for the others, with no leading zeros").toString();
    }

    /** 171 has the hex digit values 10, 11 (10 is A, 11 is B): the digits of number, left to right. */
    private static String hexWorking(int number) {
        String digits = write(number, HEX);
        StringBuilder values = new StringBuilder();
        for (int i = 0; i < digits.length(); i++) {
            if (i > 0) {
                values.append(", ");
            }
            values.append(DIGITS.indexOf(digits.charAt(i)));
        }
        return number + " has the hex digit values " + values + " (10 is A, 11 is B, 12 is C, 13 is D, 14 is E, 15 is F)";
    }

    /** run.call.expected: the number written in binary or hex (capitals, no leading zeros), or the number the text holds, as the checks judge. */
    @Override
    public Object expected(Case kase) {
        String method = kase.call().name();
        if (method.equals(TO_BINARY)) {
            return write(kase.call().args().get(0).intValue(), BINARY);
        }
        if (method.equals(FROM_BINARY)) {
            return read(kase.call().args().get(0).stringValue(), BINARY);
        }
        if (method.equals(TO_HEX)) {
            return write(kase.call().args().get(0).intValue(), HEX);
        }
        if (method.equals(FROM_HEX)) {
            return read(kase.call().args().get(0).stringValue(), HEX);
        }
        return null;
    }

    /** The shown test is the example of the task text: the number 10 in binary. */
    @Override
    public Case makeVisibleCase(CaseRng rng, int index) {
        int number = 10;
        return new Case("the number " + number, Plot.of(1, 1), Call.method(TO_BINARY, Call.of(number)));
    }

    @Override
    public List<Check> checks() {
        return List.of(new Check("to-binary-right", "Wrong binary", OnesAndZerosChecks::toBinaryRight),
                new Check("from-binary-right", "Wrong number", OnesAndZerosChecks::fromBinaryRight),
                new Check("to-hex-right", "Wrong hex", OnesAndZerosChecks::toHexRight),
                new Check("from-hex-right", "Wrong number", OnesAndZerosChecks::fromHexRight));
    }

    /** Whether the case called method; a case that called another method passes this check, which does not judge it. */
    private static boolean judges(CaseState state, String method, CheckResult result) {
        if (state.call().name().equals(method)) {
            return true;
        }
        result.pass();
        return false;
    }

    /** toBinary returns the number in binary, with no leading zeros. */
    private static void toBinaryRight(CaseState state, CheckResult result) {
        if (!judges(state, TO_BINARY, result)) {
            return;
        }
        int number = state.call().args().get(0).intValue();
        String want = write(number, BINARY);
        String got = state.returnedString();
        if (got == null) {
            result.fail("your toBinary method returned null; the right answer is " + quoted(want) + ": " + binaryWorking(number));
            return;
        }
        if (got.equals(want)) {
            result.pass();
            return;
        }
        result.fail("your toBinary method returned " + quoted(got) + "; the right answer is " + quoted(want) + ": " + binaryWorking(number));
    }

    /** fromBinary returns the number the bits hold. */
    private static void fromBinaryRight(CaseState state, CheckResult result) {
        if (!judges(state, FROM_BINARY, result)) {
            return;
        }
        String bits = state.call().args().get(0).stringValue();
        int want = read(bits, BINARY);
        int got = state.returnedInt();
        if (got == want) {
            result.pass();
            return;
        }
        result.fail("your fromBinary method returned " + got + "; the right answer is " + want + ": " + quoted(bits)
                + " adds the place values 1, 2, 4, 8 and so on, from the right, for each 1");
    }

    /** toHex returns the number in hex, capital letters, no leading zeros. */
    private static void toHexRight(CaseState state, CheckResult result) {
        if (!judges(state, TO_HEX, result)) {
            return;
        }
        int number = state.call().args().get(0).intValue();
        String want = write(number, HEX);
        String got = state.returnedString();
        if (got == null) {
            result.fail("your toHex method returned null; the right answer is " + quoted(want) + ": " + hexWorking(number));
            return;
        }
        if (got.equals(want)) {
            result.pass();
            return;
        }
        result.fail("your toHex method returned " + quoted(got) + "; the right answer is " + quoted(want) + ": " + hexWorking(number));
    }

    /** fromHex returns the number the hex text holds. */
    private static void fromHexRight(CaseState state, CheckResult result) {
        if (!judges(state, FROM_HEX, result)) {
            return;
        }
        String hex = state.call().args().get(0).stringValue();
        int want = read(hex, HEX);
        int got = state.returnedInt();
        if (got == want) {
            result.pass();
            return;
        }
        result.fail("your fromHex method returned " + got + "; the right answer is " + want + ": " + quoted(hex)
                + " has hex digit values " + hexDigitValues(hex) + ", and each digit is worth 16 times the digit to its right");
    }

    /** The values of the digits of a hex text, such as [0, 10] for "0A". */
    private static String hexDigitValues(String hex) {
        int[] values = new int[hex.length()];
        for (int i = 0; i < hex.length(); i++) {
            values[i] = DIGITS.indexOf(hex.charAt(i));
        }
        return Values.list(values);
    }
}
