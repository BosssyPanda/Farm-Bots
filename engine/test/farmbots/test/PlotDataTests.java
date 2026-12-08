package farmbots.test;

import static farmbots.test.TestKit.check;
import static farmbots.test.TestKit.equal;
import static farmbots.test.TestKit.thrown;

import farmbots.api.Crop;
import farmbots.api.Farm;
import farmbots.core.Budget;
import farmbots.core.FarmWorld;
import farmbots.core.Plot;
import farmbots.harness.Call;
import farmbots.harness.Case;
import farmbots.harness.Check;
import farmbots.harness.Values;
import farmbots.verify.StructureRules;
import java.util.Arrays;
import java.util.List;
import java.util.concurrent.atomic.AtomicReference;

/**
 * What a case can start from and hand over (M1 step 5a, for the v1 ports): a plot with crops already
 * growing (planted before tick 0, so a crop can start ripe), tile moisture and the data arrays behind
 * farm.prices(), farm.crops(), farm.moisture() and farm.grid(); String[] and int[][] arguments and return
 * values; and array arguments read back after the call, as the player's method left them.
 */
final class PlotDataTests {
    private PlotDataTests() {
    }

    static void register(TestKit kit) {
        kit.test("plot: a crop planted growTicks before tick 0 starts ripe; one planted later starts unripe; other tiles start empty", () -> {
            Plot plot = Plot.of(3, 2).withCrop(0, 0, Crop.WHEAT, -Crop.WHEAT.growTicks()).withCrop(2, 1, Crop.CORN, -2);
            FarmWorld world = new FarmWorld(plot, new Budget(100, 100));
            equal(Crop.WHEAT, world.cropAt(0, 0), "wheat");
            equal(-4, world.plantedAt(0, 0), "planted 4 ticks before the run");
            check(world.ripeAt(0, 0), "wheat is ripe at tick 0");
            equal(Crop.CORN, world.cropAt(2, 1), "corn");
            check(!world.ripeAt(2, 1), "corn needs 6 ticks; it has 2");
            equal(Crop.NONE, world.cropAt(1, 0), "an empty tile");
            equal(Plot.NOT_PLANTED, world.plantedAt(1, 0), "an empty tile was never planted");
            equal(Crop.NONE, plot.cropAt(1, 1), "the plot reports empty tiles too");
        });

        kit.test("plot: withCrop refuses NONE, a tile off the field and a planting after tick 0; each with... leaves the original alone", () -> {
            Plot plot = Plot.of(2, 2);
            thrown(IllegalArgumentException.class, () -> plot.withCrop(0, 0, Crop.NONE, 0));
            thrown(IllegalArgumentException.class, () -> plot.withCrop(2, 0, Crop.WHEAT, 0));
            thrown(IllegalArgumentException.class, () -> plot.withCrop(0, -1, Crop.WHEAT, 0));
            thrown(IllegalArgumentException.class, () -> plot.withCrop(0, 0, Crop.WHEAT, 1));
            thrown(IllegalArgumentException.class, () -> plot.withMoisture(0, 0, -1));
            Plot planted = plot.withCrop(1, 1, Crop.CARROT, 0).withMoisture(1, 0, 7);
            equal(Crop.NONE, plot.cropAt(1, 1), "the original plot is unchanged");
            equal(0, plot.moistureAt(1, 0), "the original moisture is unchanged");
            equal(Crop.CARROT, planted.cropAt(1, 1), "the copy has the carrot");
            equal(7, planted.moistureAt(1, 0), "the copy has the moisture");
        });

        kit.test("plot: data arrays reach the farm as copies: prices, crop names, moisture readings, grid and tile moisture", () -> {
            int[] prices = {5, 9};
            int[][] grid = {{1, 2}, {3}};
            Plot plot = Plot.of(2, 1).withPrices(prices).withCropNames("wheat", "corn").withMoistureReadings(40, 60, 80).withGrid(grid)
                    .withMoisture(1, 0, 55);
            prices[0] = 99;
            grid[1][0] = 99;
            Farm farm = new FarmWorld(plot, new Budget(100, 100));
            equal("[5, 9]", Arrays.toString(farm.prices()), "prices were copied in");
            equal("[wheat, corn]", Arrays.toString(farm.crops()), "crop names");
            equal("[40, 60, 80]", Arrays.toString(farm.moisture()), "moisture readings");
            equal("[[1, 2], [3]]", Arrays.deepToString(farm.grid()), "the grid was copied in");
            equal(55, farm.tileAt(1, 0).moisture(), "tile moisture");
            farm.grid()[0][0] = 42;
            equal(1, farm.grid()[0][0], "a returned grid is a fresh copy");
            thrown(NullPointerException.class, () -> Plot.of(1, 1).withCropNames("wheat", null));
            thrown(NullPointerException.class, () -> Plot.of(1, 1).withGrid(new int[][] {{1}, null}));
        });

        kit.test("values: strings in quotes and grids row by row, for labels and messages; copy keeps a null row", () -> {
            equal("[\"wheat\", \"\", null]", Values.strings("wheat", "", null), "strings");
            equal("[[1, 2], null, []]", Values.grid(new int[][] {{1, 2}, null, {}}), "grid");
            int[][] copy = Values.copy(new int[][] {{1}, null});
            equal(null, copy[1], "a null row stays null");
            equal("pumpkin", Values.crop(Crop.PUMPKIN), "a crop in lowercase");
            equal("nothing", Values.crop(Crop.NONE), "no crop");
            equal("(2, 0)", Values.tile(2, 0), "a tile, column first");
            equal("1 crop", Values.count(1, "crop", "crops"), "one");
            equal("3 crops", Values.count(3, "crop", "crops"), "many");
        });

        kit.test("harness: String[] and int[][] arguments and return values; array arguments are read back as the method left them", () -> {
            AtomicReference<List<String>> seen = new AtomicReference<>();
            Check read = new Check("read", "Read", (state, result) -> {
                seen.compareAndSet(null, List.of(Arrays.toString(state.returnedStringArray()), Arrays.toString(state.argumentStringArray(0)),
                        Arrays.deepToString(state.argumentIntGrid(1)), Arrays.toString(state.argumentIntArray(2))));
                result.pass();
            });
            AdHocSpec spec = AdHocSpec.of(read)
                    .withCases(10, (rng, index) -> new Case("case " + index, Plot.of(1, 1),
                            Call.method("tidy", Call.of(new String[] {"corn", "wheat"}), Call.of(new int[][] {{3, 1}, {2}}), Call.of(new int[] {7, 8}))))
                    .withRules(StructureRules.requiresMethod("tidy", List.of("String[]", "int[][]", "int[]"), "String[]", StructureRules.Caller.HARNESS));
            String source = "public class Strategy {\n"
                    + "    public String[] tidy(String[] names, int[][] grid, int[] readings) {\n"
                    + "        names[0] = \"pumpkin\";\n"
                    + "        grid[0][0] = 0;\n"
                    + "        readings[1] = 0;\n"
                    + "        String[] out = new String[1];\n"
                    + "        out[0] = names[1];\n"
                    + "        return out;\n"
                    + "    }\n"
                    + "}\n";
            check(HarnessRuns.file(spec, source).verdict().passed(), "the program runs");
            equal(List.of("[wheat]", "[pumpkin, wheat]", "[[0, 1], [2]]", "[7, 0]"), seen.get(), "returned and read back");
        });

        kit.test("harness: an int[][] return value is copied out; reading a return or an argument of another type throws", () -> {
            AtomicReference<String> seen = new AtomicReference<>();
            Check read = new Check("read", "Read", (state, result) -> {
                int[][] grid = state.returnedIntGrid();
                grid[0][0] = 9;
                seen.compareAndSet(null, Arrays.deepToString(state.returnedIntGrid()));
                thrown(IllegalStateException.class, state::returnedStringArray);
                thrown(IllegalStateException.class, () -> state.argumentIntArray(0));
                thrown(IllegalStateException.class, () -> state.argumentStringArray(1));
                thrown(IllegalStateException.class, () -> state.argumentIntGrid(-1));
                result.pass();
            });
            AdHocSpec spec = AdHocSpec.of(read)
                    .withCases(10, (rng, index) -> new Case("case " + index, Plot.of(1, 1), Call.method("square", Call.of(index))))
                    .withRules(StructureRules.requiresMethod("square", List.of("int"), "int[][]", StructureRules.Caller.HARNESS));
            String source = "public class Strategy {\n"
                    + "    public int[][] square(int n) {\n"
                    + "        int[][] grid = new int[1][1];\n"
                    + "        grid[0][0] = n * n;\n"
                    + "        return grid;\n"
                    + "    }\n"
                    + "}\n";
            check(HarnessRuns.file(spec, source).verdict().passed(), "the program runs");
            equal("[[0]]", seen.get(), "case 0 returned [[0]], and changing the copy changed nothing");
        });

        kit.test("call: String[] and int[][] arguments are copied in, and refuse null elements or rows", () -> {
            String[] names = {"a"};
            Call.Arg arg = Call.of(names);
            names[0] = "b";
            equal("[a]", Arrays.toString(arg.stringArray()), "copied in");
            equal("String[]", arg.type(), "its type");
            int[][] grid = {{1}};
            Call.Arg rows = Call.of(grid);
            grid[0][0] = 2;
            equal("[[1]]", Arrays.deepToString(rows.intGrid()), "copied in row by row");
            equal("int[][]", rows.type(), "its type");
            thrown(NullPointerException.class, () -> Call.of(new String[] {null}));
            thrown(NullPointerException.class, () -> Call.of(new int[][] {null}));
            thrown(IllegalStateException.class, arg::intGrid);
            thrown(IllegalStateException.class, rows::stringArray);
        });

        kit.test("harness: a case can start on a planted plot, and checks read the crops it changed", () -> {
            AtomicReference<String> seen = new AtomicReference<>();
            Check read = new Check("read", "Read", (state, result) -> {
                seen.compareAndSet(null, state.cropAt(0, 0) + " " + state.cropAt(1, 0) + " " + state.plantedAt(1, 0));
                result.pass();
            });
            AdHocSpec spec = AdHocSpec.of(read).withCases(10,
                    (rng, index) -> new Case("case " + index, Plot.of(2, 1).withCrop(0, 0, Crop.CORN, -6).withCrop(1, 0, Crop.PUMPKIN, -1), Call.run()));
            check(HarnessRuns.body(spec, "drone.harvest();\ndrone.moveEast();\ndrone.harvest();\n").verdict().passed(), "the program runs");
            equal("NONE PUMPKIN -1", seen.get(), "the ripe corn was harvested; the pumpkin planted at tick -1 was not ripe at tick 5");
        });
    }
}
