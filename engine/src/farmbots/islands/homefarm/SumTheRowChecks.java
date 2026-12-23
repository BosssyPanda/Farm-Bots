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
import java.util.Set;

/**
 * sum-the-row (Home Farm, IB B2.3.3 loops): add up the moisture readings of row 0 (0 to 9 a tile, read through
 * the drone: Plot data, not an array, which Market Town teaches), then plant on the row's last tile: wheat when
 * the total is {@link #WET_ENOUGH} or more, carrot when it is less. The total is graded through that one crop
 * (engine state); v1's watched total and count of readings above 5 are gone.
 *
 * <p>Rows run from 3 to 12 tiles, on fields 1 to 3 rows tall. Case 0 is the smallest field, 3 by 1, whose
 * readings never reach 30; case 1 the largest, 12 by 3, whose row 0 adds up to 30 to 60; case 2 adds up to
 * exactly 30 with readings of 1 or more at both ends, so
 * leaving out the first or the last tile, or testing "more than 30", plants carrot; case 3 adds up to 29. So on
 * every seed a program that ignores the readings, or always plants one crop, fails. The other cases add up to
 * 18 to 42 as the row allows. Rows below row 0 hold random readings too, so reading the wrong row fails.
 *
 * <p>Runtime evidence: at least half the reads (drone.scan or farm.tileAt, every call sampled) ran inside a loop.
 */
public final class SumTheRowChecks implements ObjectiveChecks {
    /** Wheat when row 0's readings add up to this or more; carrot below it. */
    private static final int WET_ENOUGH = 30;
    private static final int ROW = 0;
    private static final int MIN_WIDTH = 3;
    private static final int MAX_WIDTH = 12;
    private static final int MIN_HEIGHT = 1;
    private static final int MAX_HEIGHT = 3;
    private static final int MAX_READING = 9;
    /** The other cases' totals run from WET_ENOUGH - SPREAD to WET_ENOUGH + SPREAD, as far as the row allows. */
    private static final int SPREAD = 12;
    /** The two threshold cases need room for 30 with a reading at each end: 6 tiles hold up to 54. */
    private static final int MIN_THRESHOLD_WIDTH = 6;
    private static final int SMALLEST_CASE = 0;
    private static final int LARGEST_CASE = 1;
    private static final int EXACTLY_ENOUGH_CASE = 2;
    private static final int JUST_UNDER_CASE = 3;
    private static final String SCAN = "Drone.scan";
    private static final String TILE_AT = "Farm.tileAt";
    private static final String HOW = "; read each tile of row 0 inside a for loop that walks along the row";

    @Override
    public Case makeCase(CaseRng rng, int index) {
        int width;
        int[] readings;
        if (index == SMALLEST_CASE) {
            width = MIN_WIDTH;
            readings = randomReadings(width, rng);
        } else if (index == LARGEST_CASE) {
            width = MAX_WIDTH;
            readings = spread(new int[width], rng.nextInt(WET_ENOUGH, 2 * WET_ENOUGH + 1), rng);
        } else if (index == EXACTLY_ENOUGH_CASE) {
            width = rng.nextInt(MIN_THRESHOLD_WIDTH, MAX_WIDTH + 1);
            int[] ends = new int[width];
            ends[0] = 1;
            ends[width - 1] = 1;
            readings = spread(ends, WET_ENOUGH - 2, rng);
        } else if (index == JUST_UNDER_CASE) {
            width = rng.nextInt(MIN_THRESHOLD_WIDTH, MAX_WIDTH + 1);
            readings = spread(new int[width], WET_ENOUGH - 1, rng);
        } else {
            width = rng.nextInt(MIN_WIDTH, MAX_WIDTH + 1);
            int most = Math.min(width * MAX_READING, WET_ENOUGH + SPREAD);
            int least = Math.min(WET_ENOUGH - SPREAD, most);
            readings = spread(new int[width], rng.nextInt(least, most + 1), rng);
        }
        int height = index == SMALLEST_CASE ? MIN_HEIGHT : index == LARGEST_CASE ? MAX_HEIGHT : rng.nextInt(MIN_HEIGHT, MAX_HEIGHT + 1);
        Plot plot = Plot.of(width, height);
        for (int x = 0; x < width; x++) {
            plot = plot.withMoisture(x, ROW, readings[x]);
        }
        for (int y = ROW + 1; y < height; y++) {
            for (int x = 0; x < width; x++) {
                plot = plot.withMoisture(x, y, rng.nextInt(MAX_READING + 1));
            }
        }
        return new Case("the " + width + " by " + height + " field whose row 0 reads " + Values.list(readings), plot, Call.run());
    }

    /** Each reading drawn from 0 to MAX_READING. */
    private static int[] randomReadings(int width, CaseRng rng) {
        int[] readings = new int[width];
        for (int x = 0; x < width; x++) {
            readings[x] = rng.nextInt(MAX_READING + 1);
        }
        return readings;
    }

    /** start's readings plus amount more, one at a time on random tiles that are below MAX_READING. */
    private static int[] spread(int[] start, int amount, CaseRng rng) {
        int[] readings = start.clone();
        int room = 0;
        for (int reading : readings) {
            room += MAX_READING - reading;
        }
        if (amount < 0 || amount > room) {
            throw new IllegalArgumentException("cannot spread " + amount + " over " + readings.length + " tiles with room for " + room);
        }
        int left = amount;
        while (left > 0) {
            int x = rng.nextInt(readings.length);
            if (readings[x] < MAX_READING) {
                readings[x]++;
                left--;
            }
        }
        return readings;
    }

    /**
     * The field the island replays: row 0 reads 6, 8, 5, 9, 7 (35, 30 or more), so wheat goes on the row's last tile (4, 0).
     */
    @Override
    public Case makeVisibleCase(CaseRng rng, int index) {
        int[] readings = {6, 8, 5, 9, 7};
        Plot plot = Plot.of(5, 2);
        for (int x = 0; x < readings.length; x++) {
            plot = plot.withMoisture(x, ROW, readings[x]).withMoisture(x, ROW + 1, x + 1);
        }
        return new Case("the 5 by 2 field whose row 0 reads " + Values.list(readings), plot, Call.run());
    }

    @Override
    public List<Check> checks() {
        return List.of(new Check("right-crop", "Wrong crop", SumTheRowChecks::rightCrop),
                new Check("nothing-else-planted", "Extra planting", SumTheRowChecks::nothingElsePlanted),
                new Check("read-in-a-loop", "No loop", SumTheRowChecks::readInALoop));
    }

    /** read-in-a-loop counts the reads, so every scan and tileAt call is sampled. */
    @Override
    public Set<String> sampledApis() {
        return Set.of(SCAN, TILE_AT);
    }

    /** Row 0's readings added up, from the starting plot. */
    private static int total(CaseState state) {
        int total = 0;
        for (int x = 0; x < state.width(); x++) {
            total += state.plot().moistureAt(x, ROW);
        }
        return total;
    }

    /** The row's last tile holds wheat when the total is WET_ENOUGH or more, carrot when it is less. */
    private static void rightCrop(CaseState state, CheckResult result) {
        int last = state.width() - 1;
        String tile = Values.tile(last, ROW);
        int total = total(state);
        boolean wet = total >= WET_ENOUGH;
        Crop wanted = wet ? Crop.WHEAT : Crop.CARROT;
        String why = "the readings add up to " + total + (wet ? ", which is " + WET_ENOUGH + " or more" : ", which is less than " + WET_ENOUGH);
        Crop crop = state.cropAt(last, ROW);
        if (crop == Crop.NONE) {
            result.fail("your code left " + tile + " empty; " + why + ", so plant Crop." + wanted.name() + " on " + tile + ", the last tile of row 0");
            return;
        }
        if (crop != wanted) {
            result.fail("your code planted " + Values.crop(crop) + " on " + tile + ", but " + why + ": plant Crop." + wanted.name() + " there");
            return;
        }
        result.pass();
    }

    /** Every tile but the row's last one stays empty. */
    private static void nothingElsePlanted(CaseState state, CheckResult result) {
        int last = state.width() - 1;
        for (int y = 0; y < state.height(); y++) {
            for (int x = 0; x < state.width(); x++) {
                if ((x != last || y != ROW) && state.cropAt(x, y) != Crop.NONE) {
                    result.fail("your code also planted " + Values.tile(x, y) + "; plant only on " + Values.tile(last, ROW) + ", the last tile of row 0");
                    return;
                }
            }
        }
        result.pass();
    }

    /** Runtime evidence: the reads ran in a loop, at least as many inside one as outside, and at least one did. */
    private static void readInALoop(CaseState state, CheckResult result) {
        int all = state.sampledCalls(SCAN) + state.sampledCalls(TILE_AT);
        int inLoops = state.sampledCallsInLoops(SCAN, 1) + state.sampledCallsInLoops(TILE_AT, 1);
        if (inLoops > 0 && inLoops >= all - inLoops) {
            result.pass();
            return;
        }
        if (all == 0) {
            result.fail("your code never read a tile's moisture" + HOW);
            return;
        }
        result.fail("your code read a tile " + Values.count(all, "time", "times") + ", but " + (inLoops == 0 ? "none" : "only " + inLoops)
                + " of those reads ran inside a loop" + HOW);
    }

    /** The row's last tile holds wheat when the readings add up to WET_ENOUGH or more, carrot when less; every other tile empty. */
    @Override
    public Crop[] expectedField(Case kase) {
        Crop[] field = ObjectiveChecks.emptyField(kase);
        int width = kase.plot().width();
        int total = 0;
        for (int x = 0; x < width; x++) {
            total += kase.plot().moistureAt(x, ROW);
        }
        field[ROW * width + width - 1] = total >= WET_ENOUGH ? Crop.WHEAT : Crop.CARROT;
        return field;
    }
}
