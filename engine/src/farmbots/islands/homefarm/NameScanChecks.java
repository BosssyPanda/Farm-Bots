package farmbots.islands.homefarm;

import farmbots.core.Plot;
import farmbots.harness.Call;
import farmbots.harness.Case;
import farmbots.harness.CaseRng;
import farmbots.harness.CaseState;
import farmbots.harness.Check;
import farmbots.harness.CheckResult;
import farmbots.harness.ObjectiveChecks;
import java.util.ArrayList;
import java.util.List;

/**
 * name-scan, "Scan the Names" (Home Farm, IB B2.1.2 substrings): the player writes {@code int countLetter(String
 * name, String letter)}, how many times a one-letter String appears in a crop's name, all in capitals. The
 * harness calls it with each case's name and letter (a HARNESS requiresMethod rule; wrapper none) and grades the
 * count it returns. v1 counted the names in farm.crops() (an array, which Market Town teaches) that contain an R
 * and their total length, both through watch(); a single name per case keeps the scan and drops the array.
 *
 * <p>Names run from 3 letters to 11. On every seed: case 0 is a 3-letter name and case 1 "CAULIFLOWER", each
 * with one of its own letters; case 2 asks for the name's first letter and case 3 for its last (a loop that
 * starts at 1, or stops one index early, miscounts them); case 4 asks for a letter the name holds twice or more
 * (a "contains" test answers 1); case 5 for a letter the name lacks. The rest are random: 2 in 3 ask for one of
 * the name's letters.
 */
public final class NameScanChecks implements ObjectiveChecks {
    private static final String METHOD = "countLetter";
    private static final String ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
    private static final String LONGEST = "CAULIFLOWER";
    private static final int SHORTEST_LENGTH = 3;
    private static final List<String> NAMES = List.of("PEA", "RYE", "OAT", "YAM", "BEAN", "CORN", "RICE", "BEET", "KALE", "LEEK", "OKRA",
            "WHEAT", "ONION", "MELON", "CHARD", "CARROT", "POTATO", "TOMATO", "PEPPER", "RADISH", "TURNIP", "BARLEY", "SQUASH", "GARLIC",
            "CELERY", "PUMPKIN", "CABBAGE", "SPINACH", "LETTUCE", "PARSNIP", "BROCCOLI", "CUCUMBER", "ZUCCHINI", "WATERMELON", LONGEST);
    private static final int SHORTEST_CASE = 0;
    private static final int LONGEST_CASE = 1;
    private static final int FIRST_LETTER_CASE = 2;
    private static final int LAST_LETTER_CASE = 3;
    private static final int REPEATED_CASE = 4;
    private static final int ABSENT_CASE = 5;
    /** Random cases ask for one of the name's own letters PRESENT_IN times out of PRESENT_OF. */
    private static final int PRESENT_IN = 2;
    private static final int PRESENT_OF = 3;

    @Override
    public Case makeCase(CaseRng rng, int index) {
        String name;
        String letter;
        if (index == SHORTEST_CASE) {
            name = pick(shortest(), rng);
            letter = letterOf(name, rng);
        } else if (index == LONGEST_CASE) {
            name = LONGEST;
            letter = letterOf(name, rng);
        } else if (index == FIRST_LETTER_CASE) {
            name = pick(NAMES, rng);
            letter = name.substring(0, 1);
        } else if (index == LAST_LETTER_CASE) {
            name = pick(NAMES, rng);
            letter = name.substring(name.length() - 1);
        } else if (index == REPEATED_CASE) {
            String[] pair = repeated(rng);
            name = pair[0];
            letter = pair[1];
        } else if (index == ABSENT_CASE) {
            name = pick(NAMES, rng);
            letter = absentFrom(name, rng);
        } else {
            name = pick(NAMES, rng);
            letter = rng.nextInt(PRESENT_OF) < PRESENT_IN ? letterOf(name, rng) : absentFrom(name, rng);
        }
        return new Case(METHOD + "(" + quoted(name) + ", " + quoted(letter) + ")", Plot.of(1, 1),
                Call.method(METHOD, Call.of(name), Call.of(letter)));
    }

    private static String pick(List<String> names, CaseRng rng) {
        return names.get(rng.nextInt(names.size()));
    }

    /** The names with the fewest letters. */
    private static List<String> shortest() {
        List<String> names = new ArrayList<>();
        for (String name : NAMES) {
            if (name.length() == SHORTEST_LENGTH) {
                names.add(name);
            }
        }
        return names;
    }

    /** The letter at a random index of the name. */
    private static String letterOf(String name, CaseRng rng) {
        int at = rng.nextInt(name.length());
        return name.substring(at, at + 1);
    }

    /** A random capital letter the name does not hold. */
    private static String absentFrom(String name, CaseRng rng) {
        List<String> absent = new ArrayList<>();
        for (int i = 0; i < ALPHABET.length(); i++) {
            String letter = ALPHABET.substring(i, i + 1);
            if (!name.contains(letter)) {
                absent.add(letter);
            }
        }
        return pick(absent, rng);
    }

    /** A random name and one of its letters that it holds twice or more: {name, letter}. */
    private static String[] repeated(CaseRng rng) {
        List<String[]> pairs = new ArrayList<>();
        for (String name : NAMES) {
            for (int i = 0; i < name.length(); i++) {
                String letter = name.substring(i, i + 1);
                if (name.indexOf(letter) == i && count(name, letter) > 1) {
                    pairs.add(new String[] {name, letter});
                }
            }
        }
        return pairs.get(rng.nextInt(pairs.size()));
    }

    private static int count(String name, String letter) {
        return indexes(name, letter).size();
    }

    /** The indexes where the letter appears in the name, in order. */
    private static List<Integer> indexes(String name, String letter) {
        List<Integer> found = new ArrayList<>();
        for (int i = 0; i < name.length(); i++) {
            if (name.substring(i, i + 1).equals(letter)) {
                found.add(i);
            }
        }
        return found;
    }

    private static String quoted(String text) {
        return "\"" + text + "\"";
    }

    /** "index 2", "indexes 2 and 3", "indexes 0, 3 and 5". */
    private static String places(List<Integer> found) {
        if (found.size() == 1) {
            return "index " + found.get(0);
        }
        StringBuilder out = new StringBuilder("indexes ");
        for (int i = 0; i < found.size(); i++) {
            if (i > 0) {
                out.append(i == found.size() - 1 ? " and " : ", ");
            }
            out.append(found.get(i));
        }
        return out.toString();
    }

    /** run.call.expected: how many times the letter appears in the name, as countRight counts. */
    @Override
    public Object expected(Case kase) {
        return indexes(kase.call().args().get(0).stringValue(), kase.call().args().get(1).stringValue()).size();
    }

    /**
     * The call the board shows: countLetter("CARROT", "R"), the task's own example (R appears twice).
     */
    @Override
    public Case makeVisibleCase(CaseRng rng, int index) {
        String name = "CARROT";
        String letter = "R";
        return new Case(METHOD + "(" + quoted(name) + ", " + quoted(letter) + ")", Plot.of(1, 1),
                Call.method(METHOD, Call.of(name), Call.of(letter)));
    }

    @Override
    public List<Check> checks() {
        return List.of(new Check("count-right", "Wrong count", NameScanChecks::countRight));
    }

    /** countLetter returns how many times the letter appears in the name. */
    private static void countRight(CaseState state, CheckResult result) {
        String name = state.call().args().get(0).stringValue();
        String letter = state.call().args().get(1).stringValue();
        List<Integer> found = indexes(name, letter);
        int answer = state.returnedInt();
        if (answer != found.size()) {
            String why = found.isEmpty() ? quoted(letter) + " is not in " + quoted(name)
                    : quoted(letter) + " is at " + places(found) + " of " + quoted(name);
            result.fail("your method returned " + answer + "; the right answer is " + found.size() + ": " + why);
            return;
        }
        result.pass();
    }
}
