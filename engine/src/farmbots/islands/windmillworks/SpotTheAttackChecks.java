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
 * spot-the-attack (Windmill Works, IB A2.4.2 network vulnerabilities): the player's Strategy declares three
 * boolean methods that each take a String: {@code injection} (the input has a single quote, a semicolon or
 * two dashes in a row), {@code script} (the input has {@code <script} in any mix of capital and small
 * letters) and {@code weakPassword} (fewer than 8 characters, or no digit). The harness calls each method
 * itself (wrapper none): case i calls METHODS.get(i % 3), eight cases each, and each check judges only its
 * own method's cases.
 *
 * <p>Rounds (case index / 3), the same on every seed. injection: "bossy", "' OR '1'='1", "x; DROP TABLE crops",
 * "admin--", "well-known" (one dash), "", "--x" and "'x" (a mark as the first character). script: "&lt;script&gt;alert(1)&lt;/script&gt;", "&lt;SCRIPT&gt;", "&lt;ScRiPt src=x&gt;", "script" (no bracket),
 * "&lt; script" (a space), "a &lt; b", "x&lt;script" and "ab&lt;ScRiPt" (the tag at the very end). weakPassword: "", seven characters with a digit,
 * eight letters, eight characters with one digit, fourteen characters with digits, "carrots9" and "carrots0" (the digits 9 and 0), then one random round. The random rounds of
 * injection and script are gone: every round is pinned.
 */
public final class SpotTheAttackChecks implements ObjectiveChecks {
    private static final String INJECTION = "injection";
    private static final String SCRIPT = "script";
    private static final String WEAK_PASSWORD = "weakPassword";
    /** Case i calls METHODS.get(i % 3). */
    private static final List<String> METHODS = List.of(INJECTION, SCRIPT, WEAK_PASSWORD);
    private static final String TAG = "<script";
    private static final String CLEAN = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789   ";
    private static final String LETTERS = "abcdefghijklmnopqrstuvwxyz";
    private static final String DIGITS = "0123456789";
    private static final List<String> INJECTION_MARKS = List.of("'", ";", "--");
    private static final int MOST_INJECTION_CLEAN = 19;
    private static final int MOST_SCRIPT_CLEAN = 16;
    private static final int SHORTEST_PASSWORD = 4;
    private static final int LONGEST_PASSWORD = 14;
    private static final int MIN_LENGTH = 8;
    private static final List<String> INJECTION_PINNED = List.of("bossy", "' OR '1'='1", "; DROP TABLE crops", "admin--", "well-known", "", "--x", "'x");
    private static final List<String> SCRIPT_PINNED = List.of("<script>alert(1)</script>", "<SCRIPT>", "<ScRiPt src=x>", "script", "< script>", "a < b", "x<script", "ab<ScRiPt");
    private static final List<String> PASSWORD_PINNED = List.of("", "pass123", "mushroom", "carrots7", "tractor2024xyz", "carrots9", "carrots0");

    @Override
    public Case makeCase(CaseRng rng, int index) {
        String method = METHODS.get(index % METHODS.size());
        int round = index / METHODS.size();
        String text;
        String what;
        if (method.equals(INJECTION)) {
            text = round < INJECTION_PINNED.size() ? INJECTION_PINNED.get(round) : injectionText(rng);
            what = "the input ";
        } else if (method.equals(SCRIPT)) {
            text = round < SCRIPT_PINNED.size() ? SCRIPT_PINNED.get(round) : scriptText(rng);
            what = "the input ";
        } else {
            text = round < PASSWORD_PINNED.size() ? PASSWORD_PINNED.get(round) : passwordText(rng);
            what = "the password ";
        }
        return new Case(what + "\"" + text + "\"", Plot.of(1, 1), Call.method(method, Call.of(text)));
    }

    /** Letters, digits and spaces, 0 to most characters long. */
    private static String clean(CaseRng rng, int most) {
        int length = rng.nextInt(most + 1);
        StringBuilder out = new StringBuilder();
        for (int i = 0; i < length; i++) {
            out.append(CLEAN.charAt(rng.nextInt(CLEAN.length())));
        }
        return out.toString();
    }

    private static String insertAt(String text, String piece, int at) {
        return text.substring(0, at) + piece + text.substring(at);
    }

    /** Clean text; half of the time one mark (quote, semicolon or two dashes) is dropped in at a random place. */
    private static String injectionText(CaseRng rng) {
        String text = clean(rng, MOST_INJECTION_CLEAN);
        if (rng.nextBoolean()) {
            String mark = INJECTION_MARKS.get(rng.nextInt(INJECTION_MARKS.size()));
            return insertAt(text, mark, rng.nextInt(text.length() + 1));
        }
        return text;
    }

    /** Clean text; half of the time "&lt;script" in a random mix of letter case is dropped in. */
    private static String scriptText(CaseRng rng) {
        String text = clean(rng, MOST_SCRIPT_CLEAN);
        if (rng.nextBoolean()) {
            StringBuilder tag = new StringBuilder();
            for (int i = 0; i < TAG.length(); i++) {
                char c = TAG.charAt(i);
                tag.append(rng.nextBoolean() ? Character.toUpperCase(c) : c);
            }
            return insertAt(text, tag.toString(), rng.nextInt(text.length() + 1));
        }
        return text;
    }

    /** 4 to 14 letters; with chance 2 in 3 one position holds a digit. */
    private static String passwordText(CaseRng rng) {
        int length = rng.nextInt(SHORTEST_PASSWORD, LONGEST_PASSWORD + 1);
        StringBuilder out = new StringBuilder();
        for (int i = 0; i < length; i++) {
            out.append(LETTERS.charAt(rng.nextInt(LETTERS.length())));
        }
        if (rng.nextInt(3) < 2) {
            out.setCharAt(rng.nextInt(length), DIGITS.charAt(rng.nextInt(DIGITS.length())));
        }
        return out.toString();
    }

    /** The marks of an injection that the input holds, in plain words (empty when none). */
    private static String injectionMarks(String input) {
        StringBuilder found = new StringBuilder();
        if (input.indexOf('\'') >= 0) {
            found.append("a single quote");
        }
        if (input.indexOf(';') >= 0) {
            if (found.length() > 0) {
                found.append(" and ");
            }
            found.append("a semicolon");
        }
        if (input.indexOf("--") >= 0) {
            if (found.length() > 0) {
                found.append(" and ");
            }
            found.append("two dashes in a row");
        }
        return found.toString();
    }

    private static boolean hasScript(String input) {
        for (int i = 0; i + TAG.length() <= input.length(); i++) {
            if (input.regionMatches(true, i, TAG, 0, TAG.length())) {
                return true;
            }
        }
        return false;
    }

    private static boolean hasDigit(String text) {
        for (int i = 0; i < text.length(); i++) {
            char c = text.charAt(i);
            if (c >= '0' && c <= '9') {
                return true;
            }
        }
        return false;
    }

    /** run.call.expected: whether the input carries an injection mark or a script tag, or whether the password is weak, as the checks judge. */
    @Override
    public Object expected(Case kase) {
        String text = kase.call().args().get(0).stringValue();
        String method = kase.call().name();
        if (method.equals(INJECTION)) {
            return !injectionMarks(text).isEmpty();
        }
        if (method.equals(SCRIPT)) {
            return hasScript(text);
        }
        if (method.equals(WEAK_PASSWORD)) {
            return text.length() < MIN_LENGTH || !hasDigit(text);
        }
        return null;
    }

    /** Shows the example of the task: the input "admin--" has 2 dashes in a row, so it is an injection. */
    @Override
    public Case makeVisibleCase(CaseRng rng, int index) {
        String text = "admin--";
        return new Case("the input \"" + text + "\"", Plot.of(1, 1), Call.method(INJECTION, Call.of(text)));
    }

    @Override
    public List<Check> checks() {
        return List.of(new Check("injection-right", "Wrong injection answer", SpotTheAttackChecks::injectionRight),
                new Check("script-right", "Wrong script answer", SpotTheAttackChecks::scriptRight),
                new Check("password-right", "Wrong password answer", SpotTheAttackChecks::passwordRight));
    }

    /** Whether the case called method; a case that called another method passes this check, which does not judge it. */
    private static boolean judges(CaseState state, String method, CheckResult result) {
        if (state.call().name().equals(method)) {
            return true;
        }
        result.pass();
        return false;
    }

    private static void injectionRight(CaseState state, CheckResult result) {
        if (!judges(state, INJECTION, result)) {
            return;
        }
        String input = state.call().args().get(0).stringValue();
        String marks = injectionMarks(input);
        boolean want = !marks.isEmpty();
        boolean got = state.returnedBoolean();
        if (got == want) {
            result.pass();
            return;
        }
        result.fail("your injection method returned " + got + "; the right answer is " + want + ": "
                + (want ? "the input has " + marks : "the input has no single quote, no semicolon and no two dashes in a row"));
    }

    private static void scriptRight(CaseState state, CheckResult result) {
        if (!judges(state, SCRIPT, result)) {
            return;
        }
        String input = state.call().args().get(0).stringValue();
        boolean want = hasScript(input);
        boolean got = state.returnedBoolean();
        if (got == want) {
            result.pass();
            return;
        }
        result.fail("your script method returned " + got + "; the right answer is " + want + ": "
                + (want ? "the input has <script, ignoring capital and small letters"
                : "the input does not have the seven characters <script side by side in any mix of capital and small letters"));
    }

    private static void passwordRight(CaseState state, CheckResult result) {
        if (!judges(state, WEAK_PASSWORD, result)) {
            return;
        }
        String password = state.call().args().get(0).stringValue();
        boolean tooShort = password.length() < MIN_LENGTH;
        boolean digit = hasDigit(password);
        boolean want = tooShort || !digit;
        boolean got = state.returnedBoolean();
        if (got == want) {
            result.pass();
            return;
        }
        String why;
        if (tooShort) {
            why = "it has " + password.length() + " characters, fewer than " + MIN_LENGTH;
        } else if (!digit) {
            why = "it has " + password.length() + " characters but no digit";
        } else {
            why = "it has " + password.length() + " characters, at least " + MIN_LENGTH + ", and it has a digit";
        }
        result.fail("your weakPassword method returned " + got + "; the right answer is " + want + ": " + why);
    }
}
