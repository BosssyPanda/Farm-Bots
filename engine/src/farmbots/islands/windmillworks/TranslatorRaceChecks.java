package farmbots.islands.windmillworks;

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
 * translator-race (Windmill Works, IB A1.4.1 compilers and interpreters, HL): a program of lines lines, counted from
 * 0, with an error on line errorLine (-1 for none). {@code int linesRun(int lines, int errorLine, boolean compiler)}
 * is how many lines run before the program stops (a compiler finds the error first, so 0; an interpreter runs the
 * lines before the error). {@code int compiledTime(int lines, int runs)} is 3 units a line once plus 1 a line on
 * each run, and {@code int interpretedTime(int lines, int runs)} is 4 units a line on every run. The harness calls
 * each method itself (wrapper none): case i calls METHODS.get(i % 3) and each check judges only its own method's
 * cases.
 *
 * <p>Rounds (case index / 3), the same shape on every seed. linesRun: a compiler with an error, an interpreter with an
 * error, no error, an error on line 0, then random. The times: 1 run (the compiler and the interpreter take the same
 * time), 8 runs, then random.
 */
public final class TranslatorRaceChecks implements ObjectiveChecks {
    private static final String LINES = "linesRun";
    private static final String COMPILED = "compiledTime";
    private static final String INTERPRETED = "interpretedTime";
    /** Case i calls METHODS.get(i % 3). */
    private static final List<String> METHODS = List.of(LINES, COMPILED, INTERPRETED);
    private static final int NO_ERROR = -1;

    @Override
    public Case makeCase(CaseRng rng, int index) {
        String method = METHODS.get(index % METHODS.size());
        int round = index / METHODS.size();
        int lines = rng.nextInt(3, 13);
        if (!method.equals(LINES)) {
            int runs = round == 0 ? 1 : (round == 1 ? 8 : rng.nextInt(2, 9));
            return new Case("a program with " + lines + " lines that runs " + Values.count(runs, "time", "times"), Plot.of(1, 1), Call.method(method, Call.of(lines), Call.of(runs)));
        }
        int errorLine = rng.nextInt(1, lines);
        boolean compiler = rng.nextBoolean();
        if (round == 0) {
            compiler = true;
        } else if (round == 1) {
            compiler = false;
        } else if (round == 2) {
            errorLine = NO_ERROR;
        } else if (round == 3) {
            errorLine = 0;
        } else if (rng.nextInt(4) == 0) {
            errorLine = NO_ERROR;
        }
        String label = "a program with " + lines + " lines, " + (errorLine == NO_ERROR ? "no error" : "an error on line " + errorLine) + " and " + (compiler ? "a compiler" : "an interpreter");
        return new Case(label, Plot.of(1, 1), Call.method(LINES, Call.of(lines), Call.of(errorLine), Call.of(compiler)));
    }

    private static int linesOf(int lines, int errorLine, boolean compiler) {
        if (errorLine == NO_ERROR) {
            return lines;
        }
        return compiler ? 0 : errorLine;
    }

    private static int compiledOf(int lines, int runs) {
        return 3 * lines + runs * lines;
    }

    private static int interpretedOf(int lines, int runs) {
        return 4 * lines * runs;
    }

    /** run.call.expected: the right number of lines or units, as the checks compute it. */
    @Override
    public Object expected(Case kase) {
        String method = kase.call().name();
        List<Call.Arg> args = kase.call().args();
        if (method.equals(LINES)) {
            return linesOf(args.get(0).intValue(), args.get(1).intValue(), args.get(2).booleanValue());
        }
        if (method.equals(COMPILED)) {
            return compiledOf(args.get(0).intValue(), args.get(1).intValue());
        }
        if (method.equals(INTERPRETED)) {
            return interpretedOf(args.get(0).intValue(), args.get(1).intValue());
        }
        return null;
    }

    /** Shows the example of the task: an interpreter runs 3 lines of a 6 line program before the error on line 3 stops it. */
    @Override
    public Case makeVisibleCase(CaseRng rng, int index) {
        int lines = 6;
        int errorLine = 3;
        String label = "a program with " + lines + " lines, an error on line " + errorLine + " and an interpreter";
        return new Case(label, Plot.of(1, 1), Call.method(LINES, Call.of(lines), Call.of(errorLine), Call.of(false)));
    }

    @Override
    public List<Check> checks() {
        return List.of(new Check("lines-right", "Wrong lines run", (state, result) -> judge(state, result, LINES)),
                new Check("compiled-right", "Wrong compiled time", (state, result) -> judge(state, result, COMPILED)),
                new Check("interpreted-right", "Wrong interpreted time", (state, result) -> judge(state, result, INTERPRETED)));
    }

    private static void judge(CaseState state, CheckResult result, String method) {
        if (!state.call().name().equals(method)) {
            result.pass();
            return;
        }
        List<Call.Arg> args = state.call().args();
        int want;
        String working;
        if (method.equals(LINES)) {
            boolean compiler = args.get(2).booleanValue();
            want = linesOf(args.get(0).intValue(), args.get(1).intValue(), compiler);
            working = args.get(1).intValue() == NO_ERROR ? "with no error every line runs"
                    : compiler ? "a compiler finds the error before it runs anything, so 0 lines run"
                    : "an interpreter runs the lines before the error and stops at it";
        } else if (method.equals(COMPILED)) {
            want = compiledOf(args.get(0).intValue(), args.get(1).intValue());
            working = "a compiler translates each line once for 3 units, then every run costs 1 unit for each line";
        } else {
            want = interpretedOf(args.get(0).intValue(), args.get(1).intValue());
            working = "an interpreter pays 4 units for each line on every run";
        }
        int got = state.returnedInt();
        if (got == want) {
            result.pass();
            return;
        }
        result.fail("your " + method + " method returned " + got + "; the right answer is " + want + ": " + working);
    }
}
