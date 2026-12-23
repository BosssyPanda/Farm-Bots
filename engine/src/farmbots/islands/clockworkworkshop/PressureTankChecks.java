package farmbots.islands.clockworkworkshop;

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
 * pressure-tank (Clockwork Workshop, IB B3.1.5 encapsulation): the player builds the class Tank in Tank.java
 * (private level and capacity; fill and drain that trim a bad request; getLevel, getCapacity, isFull). The
 * read-only driver Strategy.operate(int capacity, int[] kinds, int[] litres) builds {@code new Tank(capacity)}, makes
 * each move (kind 0 is fill(litres[i]), kind 1 is drain(litres[i])) and returns one entry per move (what the
 * call returned), then getLevel(), then 1 if isFull() else 0: n + 2 numbers. The harness calls operate itself
 * (one HARNESS requiresMethod rule; wrapper none), so every case calls operate. This class cannot see Tank: it
 * replays the moves with its own reference (a fill adds min(max(litres, 0), room); a drain removes
 * min(max(litres, 0), level)) and judges each returned entry in order.
 *
 * <p>Capacity is 10 to 60, there are 0 to 10 moves and litres are -5 to 30. Rounds (case index), the same on
 * every seed: round 0 is one fill bigger than the capacity (the tank ends full); round 1 fills 5 to 9 litres
 * then drains more than that (it returns only what was there, and the level is 0); round 2 is a fill of -3;
 * round 3 fills 8 then drains -2 (the drain returns 0, the level stays 8); round 4 makes no moves; the other
 * rounds are random.
 */
public final class PressureTankChecks implements ObjectiveChecks {
    private static final String RUN = "operate";
    private static final int FILL = 0;
    private static final int DRAIN = 1;
    private static final int FEWEST_CAPACITY = 10;
    private static final int MOST_CAPACITY = 60;
    private static final int MOST_MOVES = 10;
    private static final int LOWEST_LITRES = -5;
    private static final int MOST_LITRES = 30;
    private static final int BIG_FILL_ROUND = 0;
    private static final int OVER_DRAIN_ROUND = 1;
    private static final int NEGATIVE_FILL_ROUND = 2;
    private static final int NEGATIVE_DRAIN_ROUND = 3;
    private static final int NO_MOVES_ROUND = 4;

    @Override
    public Case makeCase(CaseRng rng, int index) {
        int capacity = rng.nextInt(FEWEST_CAPACITY, MOST_CAPACITY + 1);
        int[][] moves = moves(rng, index, capacity);
        int[] kinds = moves[0];
        int[] litres = moves[1];
        return new Case("a tank of capacity " + capacity + " and the moves " + moveText(kinds, litres), Plot.of(1, 1),
                Call.method(RUN, Call.of(capacity), Call.of(kinds), Call.of(litres)));
    }

    /** The kinds and the litres of case index: moves[0] is the kinds, moves[1] the litres. */
    private static int[][] moves(CaseRng rng, int index, int capacity) {
        switch (index) {
            case BIG_FILL_ROUND:
                return new int[][] {{FILL}, {capacity + rng.nextInt(1, 10)}};
            case OVER_DRAIN_ROUND: {
                int filled = rng.nextInt(5, 10);
                return new int[][] {{FILL, DRAIN}, {filled, filled + rng.nextInt(1, 10)}};
            }
            case NEGATIVE_FILL_ROUND:
                return new int[][] {{FILL}, {-3}};
            case NEGATIVE_DRAIN_ROUND:
                return new int[][] {{FILL, DRAIN}, {8, -2}};
            case NO_MOVES_ROUND:
                return new int[][] {new int[0], new int[0]};
            default: {
                int count = rng.nextInt(MOST_MOVES + 1);
                int[] kinds = new int[count];
                int[] litres = new int[count];
                for (int i = 0; i < count; i++) {
                    kinds[i] = rng.nextInt(2);
                    litres[i] = rng.nextInt(LOWEST_LITRES, MOST_LITRES + 1);
                }
                return new int[][] {kinds, litres};
            }
        }
    }

    /** The moves in words, such as "fill(25), drain(3)", or "none". */
    private static String moveText(int[] kinds, int[] litres) {
        if (kinds.length == 0) {
            return "none";
        }
        StringBuilder out = new StringBuilder();
        for (int i = 0; i < kinds.length; i++) {
            if (i > 0) {
                out.append(", ");
            }
            out.append(kinds[i] == FILL ? "fill" : "drain").append('(').append(litres[i]).append(')');
        }
        return out.toString();
    }

    /** The litres that really move: a negative request moves nothing, and the rest is cut to the room (fill) or the level (drain). */
    private static int moved(int kind, int litres, int level, int capacity) {
        int asked = Math.max(litres, 0);
        int available = kind == FILL ? capacity - level : level;
        return Math.min(asked, available);
    }

    /** The shown test: a tank of 10 filled twice (the second fill is cut to the room left), then drained, so the player sees the limits at work. */
    @Override
    public Case makeVisibleCase(CaseRng rng, int index) {
        int capacity = 10;
        int[] kinds = {FILL, FILL, DRAIN};
        int[] litres = {6, 6, 3};
        return new Case("a tank of capacity " + capacity + " and the moves " + moveText(kinds, litres), Plot.of(1, 1),
                Call.method(RUN, Call.of(capacity), Call.of(kinds), Call.of(litres)));
    }

    @Override
    public List<Check> checks() {
        return List.of(new Check("tank-right", "Wrong tank", PressureTankChecks::tankRight));
    }

    /** operate reports what each move moved, then the level and whether the tank is full. */
    private static void tankRight(CaseState state, CheckResult result) {
        int capacity = state.call().args().get(0).intValue();
        int[] kinds = state.call().args().get(1).intArray();
        int[] litres = state.call().args().get(2).intArray();
        int n = kinds.length;
        int[] got = state.returnedIntArray();
        if (got == null) {
            result.fail("your operate method returned null; it should return one number per move, then the level and 1 if the tank is full or 0 if not");
            return;
        }
        if (got.length != n + 2) {
            result.fail("your operate method returned " + Values.list(got) + ", a list of " + got.length + " numbers; the right answer has " + (n + 2)
                    + ": one per move, then the level and the full flag");
            return;
        }
        int level = 0;
        for (int i = 0; i < n; i++) {
            int want = moved(kinds[i], litres[i], level, capacity);
            if (got[i] != want) {
                String move = (kinds[i] == FILL ? "fill" : "drain") + "(" + litres[i] + ")";
                result.fail("your operate method gave a wrong answer at move " + (i + 1) + ", " + move + ": your tank returned " + got[i]
                        + " and the right answer is " + want + ", because " + reason(kinds[i], litres[i], want, level, capacity));
                return;
            }
            level = kinds[i] == FILL ? level + want : level - want;
        }
        if (got[n] != level) {
            result.fail("your operate method reported the final level as " + got[n] + "; the right answer is " + level
                    + ": the level is what the fills added minus what the drains removed, and it stays from 0 to the capacity " + capacity);
            return;
        }
        int full = level == capacity ? 1 : 0;
        if (got[n + 1] != full) {
            result.fail("your operate method reported the full flag as " + got[n + 1] + "; the right answer is " + full + ": the level is " + level
                    + " and the capacity is " + capacity + ", and the flag is 1 only when they are equal");
            return;
        }
        result.pass();
    }

    /** Why the move gave want litres. */
    private static String reason(int kind, int asked, int want, int level, int capacity) {
        if (asked < 0) {
            return "a negative amount moves nothing";
        }
        if (kind == FILL) {
            return want < asked ? "only " + want + " litres fit (the tank held " + level + " of " + capacity + ")"
                    : "all " + want + " litres fit (the tank held " + level + " of " + capacity + ")";
        }
        return want < asked ? "only " + want + " litres were in the tank" : "the tank held " + level + " litres, enough for all of it";
    }
}
