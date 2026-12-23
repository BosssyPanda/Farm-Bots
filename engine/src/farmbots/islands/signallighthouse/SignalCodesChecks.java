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
 * signal-codes (Signal Lighthouse, IB A1.2.2 how binary stores text and images): the player's Strategy declares
 * {@code String encode(String word)}, {@code String decode(String bits)} and
 * {@code int imageBytes(int width, int height, int colours)}, and the harness calls them itself (wrapper none).
 * Case i calls METHODS.get(i % 3) in the order encode, decode, imageBytes; round = i / 3 (8 rounds each).
 * Each check judges only its own method's cases.
 *
 * <p>Pinned rounds, the same on every seed. encode: round 0 "A", round 1 the empty word, round 2 the digit "7",
 * round 3 a 6-letter word with a capital first and a small letter second. decode: the same four words, written
 * in bits. imageBytes: round 0 is 1 x 1 with 2 colours, round 1 8 x 8 with 2 colours, round 2 256 colours,
 * round 3 3 colours, round 4 16 colours, round 5 3 x 3 with 2 colours (9 bits round up to 2 bytes). The other
 * rounds are random: words of 0 to 6 characters from A-Z, a-z and 0-9; sizes 1 to 64; colours 2 to 256.
 * The starter returns "" from encode, so it fails encode-right at round 0.
 */
public final class SignalCodesChecks implements ObjectiveChecks {
    private static final String ENCODE = "encode";
    private static final String DECODE = "decode";
    private static final String IMAGE_BYTES = "imageBytes";
    /** Case i calls METHODS.get(i % 3). */
    private static final List<String> METHODS = List.of(ENCODE, DECODE, IMAGE_BYTES);
    private static final String CAPITALS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
    private static final String SMALLS = "abcdefghijklmnopqrstuvwxyz";
    private static final String DIGITS = "0123456789";
    private static final String ALPHABET = CAPITALS + SMALLS + DIGITS;
    private static final int MOST_LETTERS = 6;
    private static final int MOST_SIDE = 64;
    private static final int MOST_COLOURS = 256;
    private static final int FIRST_ROUND = 0;
    private static final int EMPTY_ROUND = 1;
    private static final int DIGIT_ROUND = 2;
    private static final int MIXED_ROUND = 3;
    private static final int ONE_PIXEL_ROUND = 0;
    private static final int EIGHT_BY_EIGHT_ROUND = 1;
    private static final int FULL_COLOUR_ROUND = 2;
    private static final int THREE_COLOURS_ROUND = 3;
    private static final int SIXTEEN_COLOURS_ROUND = 4;
    private static final int ROUND_UP_ROUND = 5;

    @Override
    public Case makeCase(CaseRng rng, int index) {
        String method = METHODS.get(index % METHODS.size());
        int round = index / METHODS.size();
        if (method.equals(ENCODE)) {
            String word = word(rng, round);
            return new Case("the word " + quoted(word), Plot.of(1, 1), Call.method(ENCODE, Call.of(word)));
        }
        if (method.equals(DECODE)) {
            String bits = encodeReference(word(rng, round));
            return new Case("the bits " + quoted(bits), Plot.of(1, 1), Call.method(DECODE, Call.of(bits)));
        }
        int[] size = pictureSize(rng, round);
        return new Case("a picture " + size[0] + " wide and " + size[1] + " high with " + size[2] + " colours", Plot.of(1, 1),
                Call.method(IMAGE_BYTES, Call.of(size[0]), Call.of(size[1]), Call.of(size[2])));
    }

    private static String word(CaseRng rng, int round) {
        switch (round) {
            case FIRST_ROUND:
                return "A";
            case EMPTY_ROUND:
                return "";
            case DIGIT_ROUND:
                return "7";
            case MIXED_ROUND: {
                StringBuilder out = new StringBuilder();
                out.append(CAPITALS.charAt(rng.nextInt(CAPITALS.length())));
                out.append(SMALLS.charAt(rng.nextInt(SMALLS.length())));
                for (int i = 2; i < MOST_LETTERS; i++) {
                    out.append(ALPHABET.charAt(rng.nextInt(CAPITALS.length() + SMALLS.length())));
                }
                return out.toString();
            }
            default: {
                int length = rng.nextInt(MOST_LETTERS + 1);
                StringBuilder out = new StringBuilder();
                for (int i = 0; i < length; i++) {
                    out.append(ALPHABET.charAt(rng.nextInt(ALPHABET.length())));
                }
                return out.toString();
            }
        }
    }

    /** {width, height, colours}. */
    private static int[] pictureSize(CaseRng rng, int round) {
        switch (round) {
            case ONE_PIXEL_ROUND:
                return new int[] {1, 1, 2};
            case EIGHT_BY_EIGHT_ROUND:
                return new int[] {8, 8, 2};
            case FULL_COLOUR_ROUND:
                return new int[] {rng.nextInt(1, MOST_SIDE + 1), rng.nextInt(1, MOST_SIDE + 1), MOST_COLOURS};
            case THREE_COLOURS_ROUND:
                return new int[] {rng.nextInt(1, MOST_SIDE + 1), rng.nextInt(1, MOST_SIDE + 1), 3};
            case SIXTEEN_COLOURS_ROUND:
                return new int[] {rng.nextInt(1, MOST_SIDE + 1), rng.nextInt(1, MOST_SIDE + 1), 16};
            case ROUND_UP_ROUND:
                return new int[] {3, 3, 2};
            default:
                return new int[] {rng.nextInt(1, MOST_SIDE + 1), rng.nextInt(1, MOST_SIDE + 1), rng.nextInt(2, MOST_COLOURS + 1)};
        }
    }

    private static String quoted(String text) {
        return "\"" + text + "\"";
    }

    /** The reference: each character's code as 8 binary digits, joined by single spaces. */
    private static String encodeReference(String word) {
        StringBuilder out = new StringBuilder();
        for (int i = 0; i < word.length(); i++) {
            if (i > 0) {
                out.append(' ');
            }
            int code = word.charAt(i);
            for (int place = 128; place >= 1; place = place / 2) {
                if (code >= place) {
                    out.append('1');
                    code = code - place;
                } else {
                    out.append('0');
                }
            }
        }
        return out.toString();
    }

    /** The reference: the fewest bits that can count this many colours. */
    private static int bitsPerPixel(int colours) {
        int bits = 1;
        int reach = 2;
        while (reach < colours) {
            reach = reach * 2;
            bits++;
        }
        return bits;
    }

    /** run.call.expected: the word's codes as 8-bit groups, the text the bits hold, or the image's bytes rounded up, as the checks judge. */
    @Override
    public Object expected(Case kase) {
        String method = kase.call().name();
        if (method.equals(ENCODE)) {
            return encodeReference(kase.call().args().get(0).stringValue());
        }
        if (method.equals(DECODE)) {
            return decodeReference(kase.call().args().get(0).stringValue());
        }
        if (method.equals(IMAGE_BYTES)) {
            int totalBits = kase.call().args().get(0).intValue() * kase.call().args().get(1).intValue()
                    * bitsPerPixel(kase.call().args().get(2).intValue());
            return (totalBits + 7) / 8;
        }
        return null;
    }

    /** The shown test is the example of the task text: the word "Hi" written in bits. */
    @Override
    public Case makeVisibleCase(CaseRng rng, int index) {
        String word = "Hi";
        return new Case("the word " + quoted(word), Plot.of(1, 1), Call.method(ENCODE, Call.of(word)));
    }

    @Override
    public List<Check> checks() {
        return List.of(new Check("encode-right", "Wrong bits", SignalCodesChecks::encodeRight),
                new Check("decode-right", "Wrong text", SignalCodesChecks::decodeRight),
                new Check("image-right", "Wrong image size", SignalCodesChecks::imageRight));
    }

    /** Whether the case called method; a case that called another method passes this check, which does not judge it. */
    private static boolean judges(CaseState state, String method, CheckResult result) {
        if (state.call().name().equals(method)) {
            return true;
        }
        result.pass();
        return false;
    }

    /** encode returns each character's code as 8 binary digits, joined by single spaces. */
    private static void encodeRight(CaseState state, CheckResult result) {
        if (!judges(state, ENCODE, result)) {
            return;
        }
        String word = state.call().args().get(0).stringValue();
        String want = encodeReference(word);
        String got = state.returnedString();
        String why = word.isEmpty() ? "an empty word has no characters, so the answer is empty"
                : "each character's code as 8 binary digits, with one space between codes; " + quoted(word.substring(0, 1))
                + " is code " + (int) word.charAt(0);
        if (got == null) {
            result.fail("your encode method returned null; the right answer is " + quoted(want) + ": " + why);
            return;
        }
        if (got.equals(want)) {
            result.pass();
            return;
        }
        result.fail("your encode method returned " + quoted(got) + "; the right answer is " + quoted(want) + ": " + why);
    }

    /** decode returns the text whose characters have the codes in the bits. */
    private static void decodeRight(CaseState state, CheckResult result) {
        if (!judges(state, DECODE, result)) {
            return;
        }
        String bits = state.call().args().get(0).stringValue();
        String want = decodeReference(bits);
        String got = state.returnedString();
        String why = "each group of 8 digits is one character code, so " + quoted(bits.length() < 8 ? bits : bits.substring(0, 8))
                + " is " + (bits.length() < 8 ? "nothing" : String.valueOf(codeOf(bits.substring(0, 8))));
        if (got == null) {
            result.fail("your decode method returned null; the right answer is " + quoted(want) + ": " + why);
            return;
        }
        if (got.equals(want)) {
            result.pass();
            return;
        }
        result.fail("your decode method returned " + quoted(got) + "; the right answer is " + quoted(want) + ": " + why);
    }

    /** The reference: the characters whose codes are the 8-digit groups of the bits. */
    private static String decodeReference(String bits) {
        StringBuilder out = new StringBuilder();
        for (int start = 0; start + 8 <= bits.length(); start = start + 9) {
            out.append((char) codeOf(bits.substring(start, start + 8)));
        }
        return out.toString();
    }

    private static int codeOf(String eightBits) {
        int code = 0;
        for (int i = 0; i < eightBits.length(); i++) {
            code = code * 2 + (eightBits.charAt(i) - '0');
        }
        return code;
    }

    /** imageBytes returns width x height x bits per pixel, divided by 8 and rounded up. */
    private static void imageRight(CaseState state, CheckResult result) {
        if (!judges(state, IMAGE_BYTES, result)) {
            return;
        }
        int width = state.call().args().get(0).intValue();
        int height = state.call().args().get(1).intValue();
        int colours = state.call().args().get(2).intValue();
        int bits = bitsPerPixel(colours);
        int totalBits = width * height * bits;
        int want = (totalBits + 7) / 8;
        int got = state.returnedInt();
        if (got == want) {
            result.pass();
            return;
        }
        result.fail("your imageBytes method returned " + got + "; the right answer is " + want + ": " + Values.count(colours, "colour", "colours") + " need " + Values.count(bits, "bit", "bits")
                + " a pixel, so " + width + " x " + height + " x " + bits + " = " + Values.count(totalBits, "bit", "bits") + ", and " + Values.count(totalBits, "bit", "bits")
                + " rounded up to whole bytes is " + want);
    }
}
