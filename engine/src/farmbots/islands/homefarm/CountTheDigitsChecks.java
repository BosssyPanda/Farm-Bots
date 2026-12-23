package farmbots.islands.homefarm;

import farmbots.api.Crop;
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
 * count-the-digits (Home Farm, IB B2.3.3 while loops): the reading of (0, 0) is a number from 1 to
 * Integer.MAX_VALUE (Plot data, read through the drone; v1 read farm.moisture()[0], an array, which Market Town
 * teaches). Plant one wheat for each digit of the number, in row 0 from (0, 0) east, and nothing else: the digit
 * count is graded as engine state. v1's watched digit sum is gone. Messages say "number", never "code", so
 * they never read as "your code" twice.
 *
 * <p>Fields are 10 to 12 tiles wide, so the 10 digits of the largest numbers fit. On every seed: case 0 is a
 * 1-digit number, case 1 a 10-digit number, case 2 a power of ten from 10 to 1000000000 (a test such as
 * number &gt; 10 miscounts it), case 3 a number of 2 to 9 digits that ends in 0 and case 4 one of 3 to 9 digits
 * with a 0 inside it (a loop that stops at a 0 digit miscounts both). The other cases have 1 to 10 digits.
 * There is no number 0: the lesson says numbers start at 1, so a plain while (number &gt; 0) loop is right.
 */
public final class CountTheDigitsChecks implements ObjectiveChecks {
    private static final int ROW = 0;
    private static final int MIN_WIDTH = 10;
    private static final int MAX_WIDTH = 12;
    private static final int MIN_HEIGHT = 1;
    private static final int MAX_HEIGHT = 3;
    private static final int MAX_DIGITS = 10;
    private static final int BASE = 10;
    private static final int ONE_DIGIT_CASE = 0;
    private static final int TEN_DIGIT_CASE = 1;
    private static final int POWER_OF_TEN_CASE = 2;
    private static final int TRAILING_ZERO_CASE = 3;
    private static final int INNER_ZERO_CASE = 4;
    /** The smallest 10-digit number. */
    private static final int TEN_DIGITS = 1_000_000_000;

    @Override
    public Case makeCase(CaseRng rng, int index) {
        int number;
        if (index == ONE_DIGIT_CASE) {
            number = withDigits(1, rng);
        } else if (index == TEN_DIGIT_CASE) {
            number = withDigits(MAX_DIGITS, rng);
        } else if (index == POWER_OF_TEN_CASE) {
            number = power(rng.nextInt(1, MAX_DIGITS));
        } else if (index == TRAILING_ZERO_CASE) {
            number = withDigits(rng.nextInt(2, MAX_DIGITS), rng) / BASE * BASE;
        } else if (index == INNER_ZERO_CASE) {
            number = withInnerZero(rng.nextInt(3, MAX_DIGITS), rng);
        } else {
            number = withDigits(rng.nextInt(1, MAX_DIGITS + 1), rng);
        }
        int width = rng.nextInt(MIN_WIDTH, MAX_WIDTH + 1);
        int height = rng.nextInt(MIN_HEIGHT, MAX_HEIGHT + 1);
        return new Case("the number " + number, Plot.of(width, height).withMoisture(0, ROW, number), Call.run());
    }

    /** 10 to the power exponent (0 to 9). */
    private static int power(int exponent) {
        int value = 1;
        for (int i = 0; i < exponent; i++) {
            value *= BASE;
        }
        return value;
    }

    /** A random number with exactly this many digits (1 to 10); 10-digit numbers run up to Integer.MAX_VALUE. */
    private static int withDigits(int digits, CaseRng rng) {
        if (digits == MAX_DIGITS) {
            return TEN_DIGITS + rng.nextInt(Integer.MAX_VALUE - TEN_DIGITS + 1);
        }
        int least = power(digits - 1);
        return rng.nextInt(least, least * BASE);
    }

    /** A random number with this many digits (3 to 9), a 0 among its middle digits and a last digit that is not 0. */
    private static int withInnerZero(int digits, CaseRng rng) {
        int zeroAt = rng.nextInt(1, digits - 1);
        int number = 0;
        for (int i = 0; i < digits; i++) {
            int digit;
            if (i == 0 || i == digits - 1) {
                digit = rng.nextInt(1, BASE);
            } else if (i == zeroAt) {
                digit = 0;
            } else {
                digit = rng.nextInt(BASE);
            }
            number = number * BASE + digit;
        }
        return number;
    }

    /** How many digits the number has: 1 for 1 to 9. */
    private static int digits(int number) {
        int count = 0;
        int left = number;
        while (left > 0) {
            count++;
            left /= BASE;
        }
        return count;
    }

    /**
     * The field the island replays: the number 80435 (the lesson's example), so a correct program plants 5 wheat
     * and the one-wheat start code plainly falls short.
     */
    @Override
    public Case makeVisibleCase(CaseRng rng, int index) {
        int number = 80435;
        return new Case("the number " + number, Plot.of(MIN_WIDTH, 2).withMoisture(0, ROW, number), Call.run());
    }

    @Override
    public List<Check> checks() {
        return List.of(new Check("planted-every-digit", "Missed a digit", CountTheDigitsChecks::plantedEveryDigit),
                new Check("nothing-else-planted", "Too many", CountTheDigitsChecks::nothingElsePlanted));
    }

    /** The number, read back from the starting plot. */
    private static int number(CaseState state) {
        return state.plot().moistureAt(0, ROW);
    }

    /** "the number 80435 has 5 digits, so plant wheat on (0, 0) to (4, 0)"; with 1 digit, "... on (0, 0)". */
    private static String wanted(int number, String has) {
        int digits = digits(number);
        String tiles = digits == 1 ? Values.tile(0, ROW) : Values.tile(0, ROW) + " to " + Values.tile(digits - 1, ROW);
        return "the number " + number + " has " + has + Values.count(digits, "digit", "digits") + ", so plant wheat on " + tiles;
    }

    /** Wheat grows on (0, 0) to (digits - 1, 0), one for each digit. */
    private static void plantedEveryDigit(CaseState state, CheckResult result) {
        int number = number(state);
        int digits = digits(number);
        for (int x = 0; x < digits; x++) {
            Crop crop = state.cropAt(x, ROW);
            if (crop == Crop.NONE) {
                result.fail("your code left " + Values.tile(x, ROW) + " empty; " + wanted(number, "") + ", one for each digit");
                return;
            }
            if (crop != Crop.WHEAT) {
                result.fail("your code planted " + Values.crop(crop) + " on " + Values.tile(x, ROW) + "; plant Crop.WHEAT, one for each digit");
                return;
            }
        }
        result.pass();
    }

    /** Every tile but the digits' ones stays empty, checked row by row from the top. */
    private static void nothingElsePlanted(CaseState state, CheckResult result) {
        int number = number(state);
        int digits = digits(number);
        for (int y = 0; y < state.height(); y++) {
            for (int x = 0; x < state.width(); x++) {
                boolean digitTile = y == ROW && x < digits;
                if (!digitTile && state.cropAt(x, y) != Crop.NONE) {
                    result.fail("your code also planted " + Values.tile(x, y) + "; " + wanted(number, "only ") + " and nowhere else");
                    return;
                }
            }
        }
        result.pass();
    }

    /** Wheat on (0, 0) to (digits - 1, 0), one for each digit of the number; every other tile empty. */
    @Override
    public Crop[] expectedField(Case kase) {
        Crop[] field = ObjectiveChecks.emptyField(kase);
        int digits = digits(kase.plot().moistureAt(0, ROW));
        for (int x = 0; x < digits; x++) {
            field[ROW * kase.plot().width() + x] = Crop.WHEAT;
        }
        return field;
    }
}
