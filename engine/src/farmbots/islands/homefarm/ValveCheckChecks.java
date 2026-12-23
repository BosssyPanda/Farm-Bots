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
 * valve-check (Home Farm, IB B2.1.1 variables and types: % and /): the irrigation valve runs in cycles of 5
 * ticks, and the player fills in three methods with one return expression each: {@code int remainder(int tick)},
 * the ticks into the current cycle (tick % 5), {@code int cycles(int tick)}, the full cycles so far (tick / 5),
 * and {@code boolean isEven(int tick)} (tick % 2 == 0). The harness calls each method itself (three HARNESS
 * requiresMethod rules; wrapper none, user ruling 2026-12-12): case i calls remainder, cycles or isEven as i % 3
 * is 0, 1 or 2, and each check judges only its own method's cases. v1 graded the watched results for tick 17.
 *
 * <p>Ticks run from 0 to 999. On every seed: tick 0 for remainder and isEven (cases 0 and 2; 0 is even), the
 * largest tick, 999, for all three (cases 3, 1 and 5), tick 4 for cycles (case 4: no cycle is full yet), a
 * multiple of 5 for remainder and cycles (cases 6 and 7: a zero remainder, where rounding a cycle up or down
 * miscounts) and an even tick from 2 up for isEven (case 8). The rest are random.
 */
public final class ValveCheckChecks implements ObjectiveChecks {
    private static final String REMAINDER = "remainder";
    private static final String CYCLES = "cycles";
    private static final String EVEN = "isEven";
    private static final List<String> METHODS = List.of(REMAINDER, CYCLES, EVEN);
    private static final int CYCLE = 5;
    private static final int MAX_TICK = 999;
    /** The ticks of cases 0 to 5: 0, the largest tick for each method, and 4 for cycles. */
    private static final List<Integer> PINNED_TICKS = List.of(0, MAX_TICK, 0, MAX_TICK, CYCLE - 1, MAX_TICK);
    private static final int REMAINDER_ZERO_CASE = 6;
    private static final int CYCLES_EXACT_CASE = 7;
    private static final int EVEN_CASE = 8;

    @Override
    public Case makeCase(CaseRng rng, int index) {
        String method = METHODS.get(index % METHODS.size());
        int tick;
        if (index < PINNED_TICKS.size()) {
            tick = PINNED_TICKS.get(index);
        } else if (index == REMAINDER_ZERO_CASE || index == CYCLES_EXACT_CASE) {
            tick = CYCLE * rng.nextInt(1, MAX_TICK / CYCLE + 1);
        } else if (index == EVEN_CASE) {
            tick = 2 * rng.nextInt(1, MAX_TICK / 2 + 1);
        } else {
            tick = rng.nextInt(MAX_TICK + 1);
        }
        return new Case(method + "(" + tick + ")", Plot.of(1, 1), Call.method(method, Call.of(tick)));
    }

    /** run.call.expected: remainder is tick % 5, cycles tick / 5, isEven tick % 2 == 0, as the checks judge. */
    @Override
    public Object expected(Case kase) {
        int tick = kase.call().args().get(0).intValue();
        String method = kase.call().name();
        if (method.equals(REMAINDER)) {
            return tick % CYCLE;
        }
        if (method.equals(CYCLES)) {
            return tick / CYCLE;
        }
        if (method.equals(EVEN)) {
            return tick % 2 == 0;
        }
        return null;
    }

    /**
     * The case the board shows: the task's own example, remainder(17), 3 full cycles of 5 and 2 ticks more.
     */
    @Override
    public Case makeVisibleCase(CaseRng rng, int index) {
        return new Case(REMAINDER + "(17)", Plot.of(1, 1), Call.method(REMAINDER, Call.of(17)));
    }

    @Override
    public List<Check> checks() {
        return List.of(new Check("remainder-right", "Wrong remainder", ValveCheckChecks::remainderRight),
                new Check("cycles-right", "Wrong cycles", ValveCheckChecks::cyclesRight),
                new Check("even-right", "Wrong even test", ValveCheckChecks::evenRight));
    }

    /** "tick 17 is 3 full cycles of 5 ticks and 2 ticks more (3 * 5 + 2)". */
    private static String explain(int tick) {
        int cycles = tick / CYCLE;
        int left = tick % CYCLE;
        return "tick " + tick + " is " + Values.count(cycles, "full cycle", "full cycles") + " of " + CYCLE + " ticks and " + Values.count(left, "tick", "ticks")
                + " more (" + cycles + " * " + CYCLE + " + " + left + ")";
    }

    /** remainder returns tick % 5; the other methods' cases pass here. */
    private static void remainderRight(CaseState state, CheckResult result) {
        if (!state.call().name().equals(REMAINDER)) {
            result.pass();
            return;
        }
        int tick = state.call().args().get(0).intValue();
        int expected = tick % CYCLE;
        int answer = state.returnedInt();
        if (answer != expected) {
            result.fail("your method returned " + answer + "; the right answer is " + expected + ": " + explain(tick));
            return;
        }
        result.pass();
    }

    /** cycles returns tick / 5; the other methods' cases pass here. */
    private static void cyclesRight(CaseState state, CheckResult result) {
        if (!state.call().name().equals(CYCLES)) {
            result.pass();
            return;
        }
        int tick = state.call().args().get(0).intValue();
        int expected = tick / CYCLE;
        int answer = state.returnedInt();
        if (answer != expected) {
            result.fail("your method returned " + answer + "; the right answer is " + expected + ": " + explain(tick));
            return;
        }
        result.pass();
    }

    /** isEven returns tick % 2 == 0; the other methods' cases pass here. */
    private static void evenRight(CaseState state, CheckResult result) {
        if (!state.call().name().equals(EVEN)) {
            result.pass();
            return;
        }
        int tick = state.call().args().get(0).intValue();
        boolean expected = tick % 2 == 0;
        boolean answer = state.returnedBoolean();
        if (answer != expected) {
            result.fail("your method returned " + answer + "; the right answer is " + expected + ": " + tick + " % 2 is " + tick % 2 + ", so " + tick + " is "
                    + (expected ? "even" : "odd"));
            return;
        }
        result.pass();
    }
}
