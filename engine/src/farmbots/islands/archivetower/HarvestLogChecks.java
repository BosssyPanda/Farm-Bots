package farmbots.islands.archivetower;

import farmbots.core.Plot;
import farmbots.harness.Call;
import farmbots.harness.Case;
import farmbots.harness.CaseRng;
import farmbots.harness.CaseState;
import farmbots.harness.Check;
import farmbots.harness.CheckResult;
import farmbots.harness.ObjectiveChecks;
import farmbots.harness.Values;
import java.util.ArrayList;
import java.util.List;

/**
 * harvest-log (Archive Tower, IB B2.5.1 text files): the player's Strategy declares {@code int logHarvest(String
 * fileName)}. The Archive folder holds the day's harvest file, one line per harvest (a whole number: the crates that
 * harvest filled); the method adds up the numbers, adds one line "Total: N" to the end of log.txt (which may already hold the
 * earlier days' lines, so it must append) and returns N. When the harvest file is not in the folder it returns -1 and
 * writes nothing. The harness calls the method itself (one HARNESS requiresMethod rule; wrapper none). Case i is day i.
 *
 * <p>Pinned days, the same on every seed: day 0 has an empty harvest file (total 0, and "Total: 0" is still logged); day 1
 * names a file that is not there and log.txt is empty; day 2 names a missing file while log.txt holds earlier lines
 * (those must stay); day 3 has one harvest and no log.txt yet (the log is made); day 4 has 3 harvests and a log of 3
 * earlier lines (appending keeps all of them; starting the file again loses them). The other days: 1 to 6 harvests of 1
 * to 40 crates each, a log of 0 to 3 earlier lines, and one day in 7 names a missing file. The harvest file's last line has no
 * line break on about one day in 3, so a loop that waits for a trailing line break fails.
 */
public final class HarvestLogChecks implements ObjectiveChecks {
    private static final String METHOD = "logHarvest";
    private static final String LOG = "log.txt";
    private static final String TOTAL = "Total: ";
    private static final int MISSING = -1;
    private static final List<String> FILE_NAMES = List.of("harvest.txt", "monday.txt", "tuesday.txt", "friday.txt");
    private static final int MOST_HARVESTS = 6;
    private static final int MOST_PER_HARVEST = 40;
    private static final int MOST_OLD_LINES = 3;
    private static final int EMPTY_DAY = 0;
    private static final int MISSING_DAY = 1;
    private static final int MISSING_WITH_LOG_DAY = 2;
    private static final int NO_LOG_DAY = 3;
    private static final int OLD_LOG_DAY = 4;
    private static final int ONE_MISSING_IN = 7;
    private static final int ONE_WITHOUT_BREAK_IN = 3;
    private static final int PAST_TOTAL_LOW = 10;
    private static final int PAST_TOTAL_HIGH = 120;

    @Override
    public Case makeCase(CaseRng rng, int index) {
        String name = FILE_NAMES.get(rng.nextInt(FILE_NAMES.size()));
        boolean missing = index == MISSING_DAY || index == MISSING_WITH_LOG_DAY || index > OLD_LOG_DAY && rng.nextInt(ONE_MISSING_IN) == 0;
        int harvests = index == EMPTY_DAY ? 0 : index == NO_LOG_DAY ? 1 : index == OLD_LOG_DAY ? 3 : rng.nextInt(1, MOST_HARVESTS + 1);
        int oldLines = index == MISSING_DAY || index == EMPTY_DAY || index == NO_LOG_DAY ? 0 : index == MISSING_WITH_LOG_DAY ? 2
                : index == OLD_LOG_DAY ? MOST_OLD_LINES : rng.nextInt(MOST_OLD_LINES + 1);
        boolean withoutBreak = index > OLD_LOG_DAY && rng.nextInt(ONE_WITHOUT_BREAK_IN) == 0;
        StringBuilder harvest = new StringBuilder();
        List<String> shown = new ArrayList<>();
        for (int i = 0; i < harvests; i++) {
            String line = Integer.toString(rng.nextInt(1, MOST_PER_HARVEST + 1));
            shown.add(line);
            harvest.append(line);
            if (i < harvests - 1 || !withoutBreak) {
                harvest.append('\n');
            }
        }
        StringBuilder log = new StringBuilder();
        for (int i = 0; i < oldLines; i++) {
            log.append(TOTAL).append(rng.nextInt(PAST_TOTAL_LOW, PAST_TOTAL_HIGH + 1)).append('\n');
        }
        Plot plot = Plot.of(1, 1);
        if (!missing) {
            plot = plot.withFile(name, harvest.toString());
        }
        if (oldLines > 0) {
            plot = plot.withFile(LOG, log.toString());
        }
        String label = missing ? "the file " + name + ", which is not in the folder, and a log of " + Values.count(oldLines, "earlier line", "earlier lines")
                : "the file " + name + " with " + (harvests == 0 ? "no harvests" : Values.count(harvests, "harvest", "harvests") + " (" + String.join(", ", shown) + ")")
                        + " and " + (oldLines == 0 ? "no log yet" : "a log of " + Values.count(oldLines, "earlier line", "earlier lines"));
        return new Case(label, plot, Call.method(METHOD, Call.of(name)));
    }

    /** The total the method must return for the case, from the files the case started with: -1 when the named file is missing. */
    private static int expectedTotal(Plot plot, String name) {
        String text = plot.files().get(name);
        if (text == null) {
            return MISSING;
        }
        int total = 0;
        for (String line : lines(text)) {
            total += Integer.parseInt(line.trim());
        }
        return total;
    }

    /** The lines of a text, without their line breaks; a text with no characters has none. */
    private static List<String> lines(String text) {
        List<String> lines = new ArrayList<>();
        if (text == null || text.isEmpty()) {
            return lines;
        }
        String body = text.endsWith("\n") ? text.substring(0, text.length() - 1) : text;
        for (String line : body.split("\n", -1)) {
            lines.add(line.endsWith("\r") ? line.substring(0, line.length() - 1) : line);
        }
        return lines;
    }

    @Override
    public Object expected(Case kase) {
        return expectedTotal(kase.plot(), kase.call().args().get(0).stringValue());
    }

    /** The shown test: monday.txt holds 3 harvests (12, 8, 5) and log.txt already holds 2 lines, so the player sees a total of 25 appended, not rewritten. */
    @Override
    public Case makeVisibleCase(CaseRng rng, int index) {
        String name = "monday.txt";
        Plot plot = Plot.of(1, 1).withFile(name, "12\n8\n5\n").withFile(LOG, "Total: 40\nTotal: 31\n");
        String label = "the file " + name + " with " + Values.count(3, "harvest", "harvests") + " (12, 8, 5) and a log of "
                + Values.count(2, "earlier line", "earlier lines");
        return new Case(label, plot, Call.method(METHOD, Call.of(name)));
    }

    @Override
    public List<Check> checks() {
        return List.of(new Check("total-right", "Wrong total", HarvestLogChecks::totalRight),
                new Check("log-right", "Wrong log", HarvestLogChecks::logRight));
    }

    /** logHarvest returns the sum of the counts, or -1 when the file is missing. */
    private static void totalRight(CaseState state, CheckResult result) {
        int want = expectedTotal(state.plot(), state.call().args().get(0).stringValue());
        int got = state.returnedInt();
        if (got == want) {
            result.pass();
            return;
        }
        if (want == MISSING) {
            result.fail("your logHarvest method returned " + got + "; when the file is not in the folder it must return -1. Catch the exception that opening a missing file throws.");
            return;
        }
        result.fail("your logHarvest method returned " + got + "; the right answer is " + want + ", the numbers of all the harvests added up");
    }

    /** log.txt ends as it started plus one new line "Total: N" that ends with a line break; a missing file leaves log.txt as it was. */
    private static void logRight(CaseState state, CheckResult result) {
        String name = state.call().args().get(0).stringValue();
        int total = expectedTotal(state.plot(), name);
        List<String> before = lines(state.plot().files().get(LOG));
        List<String> after = lines(state.file(LOG));
        if (total == MISSING) {
            if (after.equals(before)) {
                result.pass();
            } else {
                result.fail(LOG + " now holds " + shown(after) + "; when the file is missing nothing may be written, so it stays " + shown(before));
            }
            return;
        }
        List<String> want = new ArrayList<>(before);
        want.add(TOTAL + total);
        if (after.equals(want)) {
            if (!state.file(LOG).endsWith("\n")) {
                result.fail("the line " + TOTAL + total + " in " + LOG + " has no line break at its end, so the next line would join it. Write \"\\n\" after the total");
                return;
            }
            result.pass();
            return;
        }
        if (state.file(LOG) == null) {
            result.fail("there is no " + LOG + " in the folder; write the line " + TOTAL + total + " to it");
        } else if (after.equals(before)) {
            result.fail(LOG + " did not get the line " + TOTAL + total + ". A FileWriter keeps its text until it is closed, so call close() when the line is written");
        } else if (after.size() == 1 && !before.isEmpty() && after.get(0).equals(TOTAL + total)) {
            result.fail(LOG + " lost its " + Values.count(before.size(), "earlier line", "earlier lines") + ". Open the FileWriter with true as the second value, so it adds to the end instead of starting the file again");
        } else {
            result.fail(LOG + " now holds " + shown(after) + "; the right log is " + shown(want) + ": the earlier lines stay, and one line " + TOTAL + total + " goes at the end");
        }
    }

    /** ["a", "b"] shown as "a", "b" in words; an empty log as "no lines". */
    private static String shown(List<String> lines) {
        if (lines.isEmpty()) {
            return "no lines";
        }
        return Values.strings(lines.toArray(new String[0]));
    }
}
