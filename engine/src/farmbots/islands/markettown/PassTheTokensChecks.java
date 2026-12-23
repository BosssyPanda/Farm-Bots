package farmbots.islands.markettown;

import farmbots.core.Plot;
import farmbots.harness.Call;
import farmbots.harness.Case;
import farmbots.harness.CaseRng;
import farmbots.harness.CaseState;
import farmbots.harness.Check;
import farmbots.harness.CheckResult;
import farmbots.harness.ObjectiveChecks;
import farmbots.harness.Values;
import java.util.Arrays;
import java.util.List;

/**
 * pass-the-tokens (Market Town, IB B2.2.2 arrays, shifting values in place): the player's Strategy declares
 * void passTokens(int[] tokens), and the harness calls it itself (wrapper none) with each case's row of tokens.
 * v1 read the row through farm.signal(), which no longer exists; the row is now the method's argument, and the
 * harness reads the same array back after the call (CaseState.argumentIntArray). Every token moves one place
 * right and the last wraps around to index 0: [1, 2, 3, 4, 5] becomes [5, 1, 2, 3, 4].
 *
 * <p>Cases, the same on every seed: case 0 is one tile (nothing moves) and case 1 twelve (the extremes); case 2
 * is two tiles, which swap; the others hold 3 to 12 tiles. The token counts in a row are all different, from
 * 1 to 99, so every token that lands in the wrong place shows: copying left to right, which repeats the first
 * token down the row, always fails.
 */
public final class PassTheTokensChecks implements ObjectiveChecks {
    private static final String PASS_TOKENS = "passTokens";
    private static final int MOST_TILES = 12;
    private static final int ONE_TILE_CASE = 0;
    private static final int MOST_TILES_CASE = 1;
    private static final int TWO_TILES_CASE = 2;
    private static final int MOST_TOKENS = 99;

    @Override
    public Case makeCase(CaseRng rng, int index) {
        int length = index == ONE_TILE_CASE ? 1 : index == MOST_TILES_CASE ? MOST_TILES : index == TWO_TILES_CASE ? 2 : rng.nextInt(3, MOST_TILES + 1);
        int[] counts = new int[MOST_TOKENS];
        for (int i = 0; i < counts.length; i++) {
            counts[i] = i + 1;
        }
        int[] tokens = new int[length];
        System.arraycopy(rng.shuffle(counts), 0, tokens, 0, length);
        return new Case("the tokens " + Values.list(tokens), Plot.of(length, 1), Call.method(PASS_TOKENS, Call.of(tokens)));
    }

    /** The shown row: tokens 1 to 5, which the right code turns into 5, 1, 2, 3, 4. */
    @Override
    public Case makeVisibleCase(CaseRng rng, int index) {
        int[] tokens = {1, 2, 3, 4, 5};
        return new Case("the tokens " + Values.list(tokens), Plot.of(tokens.length, 1), Call.method(PASS_TOKENS, Call.of(tokens)));
    }

    @Override
    public List<Check> checks() {
        return List.of(new Check("last-token-wrapped", "Last token lost", PassTheTokensChecks::lastTokenWrapped),
                new Check("tokens-shifted", "Tokens not passed", PassTheTokensChecks::tokensShifted));
    }

    /** The row as the harness passed it in, before the call. */
    private static int[] before(CaseState state) {
        return state.call().args().get(0).intArray();
    }

    /** Index 0 now holds what the last tile held. */
    private static void lastTokenWrapped(CaseState state, CheckResult result) {
        int[] before = before(state);
        int[] after = state.argumentIntArray(0);
        int last = before[before.length - 1];
        if (after[0] == last) {
            result.pass();
            return;
        }
        if (Arrays.equals(after, before)) {
            result.fail("after your passTokens method ran, nothing in the array had changed; write into tokens itself, not into a new array");
            return;
        }
        // case 0 is 1 tile: it has no place on its right
        if (before.length > 1 && after[0] == before[1] && Arrays.equals(after, 0, before.length - 1, before, 1, before.length)) {
            result.fail("after your passTokens method ran, every token stands 1 place further left; they should go 1 place right");
            return;
        }
        result.fail("after your passTokens method ran, index 0 holds " + after[0] + ", but the last token, " + last
                + ", should wrap around to index 0; save the last token in a variable before you move the others");
    }

    /** Every other index i now holds what index i - 1 held. */
    private static void tokensShifted(CaseState state, CheckResult result) {
        int[] before = before(state);
        int[] after = state.argumentIntArray(0);
        for (int i = 1; i < before.length; i++) {
            if (after[i] != before[i - 1]) {
                result.fail("after your passTokens method ran, index " + i + " holds " + after[i] + " instead of " + before[i - 1]
                        + ", the token from index " + (i - 1) + "; move each token one place right, starting from the end of the array");
                return;
            }
        }
        result.pass();
    }
}
