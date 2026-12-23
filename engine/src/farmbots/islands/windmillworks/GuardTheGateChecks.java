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
 * guard-the-gate (Windmill Works, IB A2.4.3 network countermeasures): the player's Strategy declares
 * {@code boolean validName(String name)} (3 to 12 characters, each a letter A-Z, a-z or a digit),
 * {@code String escape(String text)} (each of the five marks &amp; &lt; &gt; quote and apostrophe replaced
 * once, by its entity) and {@code boolean strongPassword(String password)} (8 or more characters with a
 * digit, a capital and a small letter). The harness calls each method itself (wrapper none): case i calls
 * METHODS.get(i % 3), eight cases each, and each check judges only its own method's cases.
 *
 * <p>Rounds (case index / 3), the same on every seed. validName: "ab", "abc", twelve letters and digits,
 * thirteen, a name with a space, a name with an apostrophe, "azAZ09" (the first and last letter and digit of each kind), then one random round. escape: "", plain letters
 * and spaces, "&lt;b&gt;", "&amp;lt;", a text with both kinds of quote, then three random rounds with about one
 * character in four special. strongPassword: seven characters with all three kinds, eight with all three, ten
 * with no digit, ten with no capital, ten with no small letter, "ABCDEFa1", "ABCDEFz1" (the only small letter is a or z), then one random round.
 */
public final class GuardTheGateChecks implements ObjectiveChecks {
    private static final String VALID_NAME = "validName";
    private static final String ESCAPE = "escape";
    private static final String STRONG_PASSWORD = "strongPassword";
    /** Case i calls METHODS.get(i % 3). */
    private static final List<String> METHODS = List.of(VALID_NAME, ESCAPE, STRONG_PASSWORD);
    private static final String LETTERS = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ";
    private static final String DIGITS = "0123456789";
    private static final String PLAIN = LETTERS + DIGITS + " ";
    private static final String SPECIAL = "&<>\"'-_!";
    private static final String ESCAPED = "&<>\"'";
    private static final String UPPER = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
    private static final String LOWER = "abcdefghijklmnopqrstuvwxyz";
    private static final int SHORTEST_NAME = 3;
    private static final int LONGEST_NAME = 12;
    private static final int MOST_NAME = 14;
    private static final int SPECIAL_NAME_CHANCE = 8;
    private static final int MOST_ESCAPE = 16;
    private static final int SPECIAL_ESCAPE_CHANCE = 4;
    private static final int SHORTEST_PASSWORD = 4;
    private static final int LONGEST_PASSWORD = 14;
    private static final int MIN_PASSWORD = 8;
    private static final int SHOW_BOTH_LIMIT = 120;
    private static final List<String> NAME_PINNED = List.of("ab", "abc", "Crop2024Bale", "Crop2024Bale9", "red barn", "o'brien", "azAZ09");
    private static final List<String> ESCAPE_PINNED = List.of("", "green barn", "<b>", "&lt;", "say \"hi\" it's");
    private static final List<String> PASSWORD_PINNED = List.of("Ab3defg", "Ab3defgh", "Windmills!", "abcdefg123", "ABCDEFG123", "ABCDEFa1", "ABCDEFz1");

    @Override
    public Case makeCase(CaseRng rng, int index) {
        String method = METHODS.get(index % METHODS.size());
        int round = index / METHODS.size();
        String text;
        String what;
        if (method.equals(VALID_NAME)) {
            text = round < NAME_PINNED.size() ? NAME_PINNED.get(round) : nameText(rng);
            what = "the name ";
        } else if (method.equals(ESCAPE)) {
            text = round < ESCAPE_PINNED.size() ? ESCAPE_PINNED.get(round) : escapeText(rng);
            what = "the text ";
        } else {
            text = round < PASSWORD_PINNED.size() ? PASSWORD_PINNED.get(round) : passwordText(rng);
            what = "the password ";
        }
        return new Case(what + "\"" + text + "\"", Plot.of(1, 1), Call.method(method, Call.of(text)));
    }

    private static char pick(CaseRng rng, String from) {
        return from.charAt(rng.nextInt(from.length()));
    }

    /** 0 to 14 characters, each a letter or digit, except one in eight, which is any mark from SPECIAL or a space. */
    private static String nameText(CaseRng rng) {
        int length = rng.nextInt(MOST_NAME + 1);
        StringBuilder out = new StringBuilder();
        for (int i = 0; i < length; i++) {
            if (rng.nextInt(SPECIAL_NAME_CHANCE) == 0) {
                out.append(pick(rng, SPECIAL + " "));
            } else {
                out.append(pick(rng, LETTERS + DIGITS));
            }
        }
        return out.toString();
    }

    /** 0 to 16 characters, about one in four a special mark. */
    private static String escapeText(CaseRng rng) {
        int length = rng.nextInt(MOST_ESCAPE + 1);
        StringBuilder out = new StringBuilder();
        for (int i = 0; i < length; i++) {
            if (rng.nextInt(SPECIAL_ESCAPE_CHANCE) == 0) {
                out.append(pick(rng, SPECIAL));
            } else {
                out.append(pick(rng, PLAIN));
            }
        }
        return out.toString();
    }

    /** 4 to 14 characters drawn from a random non-empty choice of capitals, small letters and digits. */
    private static String passwordText(CaseRng rng) {
        int kinds = rng.nextInt(1, 8);
        StringBuilder pool = new StringBuilder();
        if ((kinds & 1) != 0) {
            pool.append(UPPER);
        }
        if ((kinds & 2) != 0) {
            pool.append(LOWER);
        }
        if ((kinds & 4) != 0) {
            pool.append(DIGITS);
        }
        int length = rng.nextInt(SHORTEST_PASSWORD, LONGEST_PASSWORD + 1);
        StringBuilder out = new StringBuilder();
        for (int i = 0; i < length; i++) {
            out.append(pick(rng, pool.toString()));
        }
        return out.toString();
    }

    private static boolean isLetterOrDigit(char c) {
        return (c >= 'a' && c <= 'z') || (c >= 'A' && c <= 'Z') || (c >= '0' && c <= '9');
    }

    /** The index of the first character that is not a letter or digit, or -1. */
    private static int firstBad(String name) {
        for (int i = 0; i < name.length(); i++) {
            if (!isLetterOrDigit(name.charAt(i))) {
                return i;
            }
        }
        return -1;
    }

    /** The reference escape: each character replaced once. */
    private static String escaped(String text) {
        StringBuilder out = new StringBuilder();
        for (int i = 0; i < text.length(); i++) {
            char c = text.charAt(i);
            switch (c) {
                case '&':
                    out.append("&amp;");
                    break;
                case '<':
                    out.append("&lt;");
                    break;
                case '>':
                    out.append("&gt;");
                    break;
                case '"':
                    out.append("&quot;");
                    break;
                case '\'':
                    out.append("&#39;");
                    break;
                default:
                    out.append(c);
                    break;
            }
        }
        return out.toString();
    }

    private static boolean has(String text, boolean upper, boolean lower, boolean digit) {
        for (int i = 0; i < text.length(); i++) {
            char c = text.charAt(i);
            if (upper && c >= 'A' && c <= 'Z') {
                return true;
            }
            if (lower && c >= 'a' && c <= 'z') {
                return true;
            }
            if (digit && c >= '0' && c <= '9') {
                return true;
            }
        }
        return false;
    }

    /** run.call.expected: whether the name is valid, the text with its five characters escaped, or whether the password is strong, as the checks judge. */
    @Override
    public Object expected(Case kase) {
        String text = kase.call().args().get(0).stringValue();
        String method = kase.call().name();
        if (method.equals(VALID_NAME)) {
            return text.length() >= SHORTEST_NAME && text.length() <= LONGEST_NAME && firstBad(text) < 0;
        }
        if (method.equals(ESCAPE)) {
            return escaped(text);
        }
        if (method.equals(STRONG_PASSWORD)) {
            return text.length() >= MIN_PASSWORD && has(text, false, false, true) && has(text, true, false, false) && has(text, false, true, false);
        }
        return null;
    }

    /** Shows the example of the task: the name "abc" has 3 letters, so it is allowed. */
    @Override
    public Case makeVisibleCase(CaseRng rng, int index) {
        String text = "abc";
        return new Case("the name \"" + text + "\"", Plot.of(1, 1), Call.method(VALID_NAME, Call.of(text)));
    }

    @Override
    public List<Check> checks() {
        return List.of(new Check("name-right", "Wrong name answer", GuardTheGateChecks::nameRight),
                new Check("escape-right", "Wrong escaped text", GuardTheGateChecks::escapeRight),
                new Check("strong-right", "Wrong password answer", GuardTheGateChecks::strongRight));
    }

    /** Whether the case called method; a case that called another method passes this check, which does not judge it. */
    private static boolean judges(CaseState state, String method, CheckResult result) {
        if (state.call().name().equals(method)) {
            return true;
        }
        result.pass();
        return false;
    }

    private static void nameRight(CaseState state, CheckResult result) {
        if (!judges(state, VALID_NAME, result)) {
            return;
        }
        String name = state.call().args().get(0).stringValue();
        int bad = firstBad(name);
        boolean lengthOk = name.length() >= SHORTEST_NAME && name.length() <= LONGEST_NAME;
        boolean want = lengthOk && bad < 0;
        boolean got = state.returnedBoolean();
        if (got == want) {
            result.pass();
            return;
        }
        String why;
        if (!lengthOk) {
            why = "it has " + name.length() + " characters, and a name needs " + SHORTEST_NAME + " to " + LONGEST_NAME;
        } else if (bad >= 0) {
            why = "the character '" + name.charAt(bad) + "' at index " + bad + " is not a letter or a digit";
        } else {
            why = "it has " + name.length() + " characters, and every one is a letter or a digit";
        }
        result.fail("your validName method returned " + got + "; the right answer is " + want + ": " + why);
    }

    private static void escapeRight(CaseState state, CheckResult result) {
        if (!judges(state, ESCAPE, result)) {
            return;
        }
        String text = state.call().args().get(0).stringValue();
        String want = escaped(text);
        String got = state.returnedString();
        if (got == null) {
            result.fail("your escape method returned null; return the escaped text, \"" + want + "\"");
            return;
        }
        if (got.equals(want)) {
            result.pass();
            return;
        }
        String rule = "replace each & < > \" ' once with &amp; &lt; &gt; &quot; &#39;";
        if (got.length() + want.length() <= SHOW_BOTH_LIMIT) {
            result.fail("your escape method returned \"" + got + "\"; the right answer is \"" + want + "\": " + rule);
            return;
        }
        int at = 0;
        while (at < got.length() && at < want.length() && got.charAt(at) == want.charAt(at)) {
            at++;
        }
        result.fail("your escape method returned " + got.length() + " characters; the right answer has " + want.length()
                + " and the first difference is at index " + at + ": " + rule);
    }

    private static void strongRight(CaseState state, CheckResult result) {
        if (!judges(state, STRONG_PASSWORD, result)) {
            return;
        }
        String password = state.call().args().get(0).stringValue();
        boolean longEnough = password.length() >= MIN_PASSWORD;
        boolean digit = has(password, false, false, true);
        boolean capital = has(password, true, false, false);
        boolean small = has(password, false, true, false);
        boolean want = longEnough && digit && capital && small;
        boolean got = state.returnedBoolean();
        if (got == want) {
            result.pass();
            return;
        }
        String why;
        if (!longEnough) {
            why = "it has " + password.length() + " characters, fewer than " + MIN_PASSWORD;
        } else if (!digit) {
            why = "it has no digit";
        } else if (!capital) {
            why = "it has no capital letter";
        } else if (!small) {
            why = "it has no small letter";
        } else {
            why = "it has " + password.length() + " characters, a digit, a capital and a small letter";
        }
        result.fail("your strongPassword method returned " + got + "; the right answer is " + want + ": " + why);
    }
}
