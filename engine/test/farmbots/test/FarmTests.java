package farmbots.test;

import static farmbots.test.TestKit.check;
import static farmbots.test.TestKit.equal;
import static farmbots.test.TestKit.thrown;

import farmbots.api.Crop;
import farmbots.api.CrateStack;
import farmbots.api.Ledger;
import farmbots.api.Shelf;
import farmbots.api.Silo;
import farmbots.api.Drone;
import farmbots.api.Farm;
import farmbots.api.PackingPress;
import farmbots.api.RowCart;
import farmbots.api.SeedHopper;
import farmbots.api.SprinklerPost;
import farmbots.cli.FarmCommand;
import farmbots.cli.MiniJson;
import farmbots.core.Budget;
import farmbots.core.Clock;
import farmbots.core.FarmSetup;
import farmbots.core.FarmWorld;
import farmbots.core.JsonOut;
import farmbots.core.Limits;
import farmbots.core.OutputCap;
import farmbots.core.Plot;
import farmbots.core.RunSession;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Set;

/**
 * The player's own farm (farm mode): the living world (water, moisture that falls, growth by moisture), the crop rules,
 * the four Home Farm machines, the unlock lines, and FarmCommand from request to envelope.
 */
final class FarmTests {
    private FarmTests() {
    }

    /** A farm plot with this field, at farm tick tick, with the unlock ids; growth is 0 unless a test says otherwise. */
    private static Plot farm(int width, int height, int tick, String... unlocks) {
        return Plot.of(width, height).withFarm(new FarmSetup(tick, new int[width * height], Set.of(unlocks)));
    }

    private static Plot farmWith(Plot plot, int[] growth, int tick, String... unlocks) {
        return plot.withFarm(new FarmSetup(tick, growth, Set.of(unlocks)));
    }

    private static RunSession session(Plot plot) {
        return new RunSession(new Budget(Limits.FARM_TICK_LIMIT, Fixture.STEPS), new OutputCap(Limits.MAX_STDOUT_BYTES), plot, true);
    }

    /** The drone and farm of a session. */
    private record Run(RunSession session, Drone drone, FarmWorld farm) {
        static Run of(Plot plot) {
            RunSession made = FarmTests.session(plot);
            return new Run(made, made.drone(), made.world());
        }

        /** Spends ticks by moving east and west on a field at least 2 columns wide, starting from an even column. */
        void pass(int ticks) {
            for (int i = 0; i < ticks; i++) {
                if (drone.x() == 0) {
                    drone.moveEast();
                } else {
                    drone.moveWest();
                }
            }
        }
    }

    /** A field of ripe wheat planted long ago: growth full on every tile. */
    private static Plot ripeWheat(int width, int height, int tick, String... unlocks) {
        Plot plot = Plot.of(width, height);
        int[] growth = new int[width * height];
        for (int y = 0; y < height; y++) {
            for (int x = 0; x < width; x++) {
                plot = plot.withFarmCrop(x, y, Crop.WHEAT, 0);
                growth[y * width + x] = 2 * Crop.WHEAT.growTicks();
            }
        }
        return farmWith(plot, growth, tick, unlocks);
    }

    static void register(TestKit kit) {
        kit.test("farm world: water adds 40 for 1 tick, caps at 100, and 70 or more wastes the water", () -> {
            Run r = Run.of(farm(2, 1, 0));
            r.drone.water();
            equal(40, r.farm.moistureAt(0, 0), "after 1 watering");
            equal(1, r.session.runPart(null).ticks(), "water costs 1 tick");
            r.drone.water();
            equal(80, r.farm.moistureAt(0, 0), "after 2 waterings");
            r.drone.water();
            equal(80, r.farm.moistureAt(0, 0), "70 or more: the third watering is wasted");
            Run edge = Run.of(farmWith(Plot.of(2, 1).withMoisture(0, 0, 65), new int[2], 0));
            edge.drone.water();
            equal(100, edge.farm.moistureAt(0, 0), "65 + 40 stops at 100");
        });

        kit.test("farm world: every 10th tick of the farm clock every tile's moisture falls by 1, never below 0", () -> {
            Run r = Run.of(farmWith(Plot.of(2, 1).withMoisture(0, 0, 5).withMoisture(1, 0, 0), new int[2], 0));
            r.pass(9);
            equal(5, r.farm.moistureAt(0, 0), "at tick 9");
            r.pass(1);
            equal(4, r.farm.moistureAt(0, 0), "at tick 10");
            equal(0, r.farm.moistureAt(1, 0), "dry soil stays 0");
            r.pass(10);
            equal(3, r.farm.moistureAt(0, 0), "at tick 20");
            Run later = Run.of(farmWith(Plot.of(2, 1).withMoisture(0, 0, 5), new int[2], 7));
            later.pass(2);
            equal(9, later.farm.currentTick(), "the clock continues from the saved tick");
            equal(5, later.farm.moistureAt(0, 0), "tick 9");
            later.pass(1);
            equal(4, later.farm.moistureAt(0, 0), "the clock's tick 10, not the run's");
        });

        kit.test("farm world: rest() lets exactly 1 tick pass: crops grow and the soil dries, and it is a frame of its own", () -> {
            Run r = Run.of(farmWith(Plot.of(2, 1).withMoisture(0, 0, 10), new int[2], 0));
            r.drone.plant(Crop.WHEAT);
            for (int i = 0; i < 3; i++) {
                r.drone.rest();
            }
            check(!r.farm.ripeAt(0, 0), "3 rests: not ripe");
            r.drone.rest();
            check(r.farm.ripeAt(0, 0), "4 rests after planting: ripe");
            equal(6, r.session.runPart(null).ticks(), "2 to plant, 4 to rest");
            equal(List.of("plant", "rest", "rest", "rest", "rest", "end"), Fixture.kinds(r.session.runPart(null).recording().frames()), "frames");
            Run dry = Run.of(farmWith(Plot.of(2, 1).withMoisture(0, 0, 5), new int[2], 0));
            for (int i = 0; i < 10; i++) {
                dry.drone.rest();
            }
            equal(4, dry.farm.moistureAt(0, 0), "10 rests: the soil lost 1");
        });

        kit.test("farm world: wheat is ripe 4 ticks after planting on soil with moisture 10 or more, 8 on drier soil", () -> {
            Run wet = Run.of(farmWith(Plot.of(2, 1).withMoisture(0, 0, 10), new int[2], 0));
            wet.drone.plant(Crop.WHEAT);
            wet.pass(3);
            check(!wet.farm.ripeAt(0, 0), "wet soil: not ripe 3 ticks after planting");
            wet.pass(1);
            check(wet.farm.ripeAt(0, 0), "wet soil: ripe 4 ticks after planting");
            Run dry = Run.of(farm(2, 1, 0));
            dry.drone.plant(Crop.WHEAT);
            dry.pass(7);
            check(!dry.farm.ripeAt(0, 0), "dry soil: not ripe 7 ticks after planting");
            dry.pass(1);
            check(dry.farm.ripeAt(0, 0), "dry soil: ripe 8 ticks after planting");
        });

        kit.test("farm world: a carrot grows at half speed on soil wetter than 30 and on soil drier than 10", () -> {
            Run mid = Run.of(farmWith(Plot.of(2, 1).withMoisture(0, 0, 25), new int[2], 0, "crop:carrot"));
            mid.drone.plant(Crop.CARROT);
            mid.pass(4);
            check(!mid.farm.ripeAt(0, 0), "carrot on moisture 25: not ripe 4 ticks after planting");
            mid.pass(1);
            check(mid.farm.ripeAt(0, 0), "carrot on moisture 25: ripe after its 5 ticks");
            Run wet = Run.of(farmWith(Plot.of(2, 1).withMoisture(0, 0, 40), new int[2], 0, "crop:carrot"));
            wet.drone.plant(Crop.CARROT);
            wet.pass(9);
            check(!wet.farm.ripeAt(0, 0), "carrot on moisture 40: not ripe after 9 ticks");
            wet.pass(1);
            check(wet.farm.ripeAt(0, 0), "carrot on moisture 40: ripe after 10 ticks");
            Run corn = Run.of(farmWith(Plot.of(2, 1).withMoisture(0, 0, 40), new int[2], 0, "crop:corn"));
            corn.drone.plant(Crop.CORN);
            corn.pass(6);
            check(corn.farm.ripeAt(0, 0), "corn on moisture 40 is not slowed by it: ripe after 6 ticks");
        });

        kit.test("farm world: an ordinary plot is unchanged: moisture never falls and a crop ripens by its planting tick", () -> {
            RunSession ordinary = new RunSession(new Budget(5_000, Fixture.STEPS), new OutputCap(Limits.MAX_STDOUT_BYTES),
                    Plot.of(2, 1).withMoisture(0, 0, 5), true);
            for (int i = 0; i < 40; i++) {
                if (ordinary.drone().x() == 0) {
                    ordinary.drone().moveEast();
                } else {
                    ordinary.drone().moveWest();
                }
            }
            equal(5, ordinary.world().moistureAt(0, 0), "moisture on an ordinary plot never falls");
            equal(false, ordinary.world().isFarm(), "not a farm");
            equal(null, ordinary.farmJson(), "no farm member");
            ordinary.drone().plant(Crop.WHEAT);
            for (int i = 0; i < 4; i++) {
                if (ordinary.drone().x() == 0) {
                    ordinary.drone().moveEast();
                } else {
                    ordinary.drone().moveWest();
                }
            }
            check(ordinary.world().ripeAt(0, 0), "ripe 4 ticks after planting, whatever the moisture");
        });

        kit.test("farm unlocks: a locked crop or machine stops the run with one plain line, wheat is always open", () -> {
            Run r = Run.of(farm(2, 1, 0));
            r.drone.plant(Crop.WHEAT);
            IllegalStateException crop = thrown(IllegalStateException.class, () -> Run.of(farm(2, 1, 0)).drone.plant(Crop.CORN));
            equal("crop:corn is not unlocked yet.", crop.getMessage(), "crop line");
            IllegalStateException machine = thrown(IllegalStateException.class, r.farm::hopper);
            equal("machine:seed-hopper is not unlocked yet.", machine.getMessage(), "machine line");
            equal("machine:sprinkler-post is not unlocked yet.", thrown(IllegalStateException.class, r.farm::post).getMessage(), "post");
            equal("machine:row-cart is not unlocked yet.", thrown(IllegalStateException.class, r.farm::cart).getMessage(), "cart");
            equal("machine:packing-press is not unlocked yet.", thrown(IllegalStateException.class, r.farm::press).getMessage(), "press");
            Run open = Run.of(farm(2, 1, 0, "crop:corn", "machine:seed-hopper"));
            open.drone.plant(Crop.CORN);
            check(open.farm.hopper() != null, "an unlocked machine");
            Fixture f = Fixture.plot(2, 1);
            f.drone.plant(Crop.PUMPKIN);
            equal("Only your own farm has machines.", thrown(IllegalStateException.class, f.world::hopper).getMessage(), "ordinary plot has no machines");
            equal("Only your own farm has seasons.", thrown(IllegalStateException.class, f.world::seasonLength).getMessage(), "no seasons");
        });

        kit.test("farm unlocks: with the content's challenge names the locked line says which challenge opens it", () -> {
            Plot plot = Plot.of(2, 1).withFarm(new FarmSetup(0, new int[2], Set.of(), Map.of("crop:corn", "Valve Check", "machine:row-cart", "Harvest til Done", "machine:silo", "Clamp the Signal on Market Town")));
            Run r = Run.of(plot);
            equal("Corn opens with the challenge Valve Check.", thrown(IllegalStateException.class, () -> r.drone.plant(Crop.CORN)).getMessage(), "crop");
            equal("Row Cart opens with the challenge Harvest til Done.", thrown(IllegalStateException.class, r.farm::cart).getMessage(), "machine");
            equal("machine:seed-hopper is not unlocked yet.", thrown(IllegalStateException.class, r.farm::hopper).getMessage(), "no lesson known: the id");
        });

        kit.test("farm crops: corn on a tile where (x + y) % 2 == 0 is harvested with the checkerboard bonus", () -> {
            Plot plot = Plot.of(2, 2).withMoisture(0, 0, 20).withMoisture(1, 0, 20);
            Run r = Run.of(farmWith(plot, new int[4], 0, "crop:corn"));
            r.drone.plant(Crop.CORN);
            r.drone.moveEast();
            r.drone.plant(Crop.CORN);
            r.pass(4);
            r.drone.moveWest();
            equal(Crop.CORN, r.drone.harvest(), "harvested corn on (0, 0)");
            r.drone.moveEast();
            equal(Crop.CORN, r.drone.harvest(), "harvested corn on (1, 0)");
            String farm = r.session.farmJson();
            check(farm.contains("\"x\":0,\"y\":0,\"crop\":\"CORN\",\"bonus\":\"checkerboard\""), "checkerboard on (0, 0): " + farm);
            check(farm.contains("\"x\":1,\"y\":0,\"crop\":\"CORN\",\"bonus\":null"), "none on (1, 0): " + farm);
        });

        kit.test("farm crops: a pumpkin harvested while its whole row is ripe pumpkins earns the row bonus, once", () -> {
            Plot plot = Plot.of(3, 1).withMoisture(0, 0, 20).withMoisture(1, 0, 20).withMoisture(2, 0, 20);
            Run r = Run.of(farmWith(plot, new int[3], 0, "crop:pumpkin"));
            for (int x = 0; x < 3; x++) {
                r.drone.plant(Crop.PUMPKIN);
                if (x < 2) {
                    r.drone.moveEast();
                }
            }
            while (!r.drone.scan().ripe() || r.farm.currentTick() < 22) {
                r.pass(1);
            }
            r.drone.harvest();
            if (r.drone.x() == 0) {
                r.drone.moveEast();
            } else {
                r.drone.moveWest();
            }
            r.drone.harvest();
            String farm = r.session.farmJson();
            check(farm.contains("\"crop\":\"PUMPKIN\",\"bonus\":\"row\""), "first harvest earns the row bonus: " + farm);
            equal(1, count(farm, "\"bonus\":\"row\""), "once");
        });

        kit.test("farm crops: a sunflower harvested in a strip of ripe sunflowers exactly the season's length long earns the strip bonus", () -> {
            Plot plot = Plot.of(5, 1);
            for (int x = 0; x < 5; x++) {
                plot = plot.withMoisture(x, 0, 20);
            }
            Run r = Run.of(farmWith(plot, new int[5], 0, "crop:sunflower"));
            equal(2, r.farm.seasonLength(), "the first season's strip is 2 long");
            r.drone.plant(Crop.SUNFLOWER);
            r.drone.moveEast();
            r.drone.plant(Crop.SUNFLOWER);
            for (int i = 0; i < 3; i++) {
                r.drone.moveEast();
            }
            r.drone.plant(Crop.SUNFLOWER);
            while (r.farm.currentTick() < 30) {
                r.drone.moveWest();
                r.drone.moveEast();
            }
            r.drone.harvest();
            for (int i = 0; i < 3; i++) {
                r.drone.moveWest();
            }
            r.drone.harvest();
            String farm = r.session.farmJson();
            check(farm.contains("\"x\":4,\"y\":0,\"crop\":\"SUNFLOWER\",\"bonus\":null"), "a lone sunflower: no bonus: " + farm);
            check(farm.contains("\"x\":1,\"y\":0,\"crop\":\"SUNFLOWER\",\"bonus\":\"strip\""), "the strip of 2: bonus: " + farm);
        });

        kit.test("farm seasons: the strip length is 2, 3, 4, 5 and then 2 again, a new one every 600 farm ticks", () -> {
            int[] expected = {2, 3, 4, 5, 2};
            for (int season = 0; season < expected.length; season++) {
                equal(expected[season], Run.of(farm(2, 1, season * 600 + 599)).farm.seasonLength(), "season " + season);
            }
            equal(3, Run.of(farm(2, 1, 600)).farm.seasonLength(), "clock 600 is season 1");
        });

        kit.test("farm machines: the hopper loads in 2 ticks and pours in 1, and says so when empty or when the tile is taken", () -> {
            Run r = Run.of(farm(3, 1, 0, "machine:seed-hopper"));
            SeedHopper hopper = r.farm.hopper();
            equal("The hopper is empty: load a crop first.", thrown(IllegalStateException.class, hopper::pour).getMessage(), "empty");
            hopper.load(Crop.WHEAT);
            equal(2, r.session.runPart(null).ticks(), "load costs 2");
            hopper.pour();
            equal(3, r.session.runPart(null).ticks(), "pour costs 1");
            equal(Crop.WHEAT, r.farm.cropAt(0, 0), "planted");
            check(thrown(IllegalStateException.class, hopper::pour).getMessage().contains("already has WHEAT"), "taken tile");
            thrown(IllegalArgumentException.class, () -> hopper.load(Crop.NONE));
            IllegalStateException locked = thrown(IllegalStateException.class, () -> hopper.load(Crop.PUMPKIN));
            equal("crop:pumpkin is not unlocked yet.", locked.getMessage(), "loading a locked crop");
        });

        kit.test("farm machines: the post waters a 3 by 3 block for 2 ticks, 5 pulses a run, then does nothing for free", () -> {
            Run r = Run.of(farm(3, 3, 0, "machine:sprinkler-post"));
            SprinklerPost post = r.farm.post();
            r.drone.moveEast();
            check(post.pulse(), "pulse 1");
            equal(3, r.session.runPart(null).ticks(), "1 move + 2");
            for (int y = 0; y < 3; y++) {
                for (int x = 0; x < 3; x++) {
                    equal(y < 2 ? 40 : 0, r.farm.moistureAt(x, y), "tile " + x + "," + y + " (the pulse is at (1, 0): rows 0 and 1 only)");
                }
            }
            Run corner = Run.of(farm(3, 3, 0, "machine:sprinkler-post"));
            corner.farm.post().pulse();
            equal(40, corner.farm.moistureAt(1, 1), "the corner pulse reaches (1, 1)");
            equal(0, corner.farm.moistureAt(2, 2), "and not (2, 2)");
            for (int i = 2; i <= 5; i++) {
                check(post.pulse(), "pulse " + i);
            }
            int before = r.session.runPart(null).ticks();
            check(!post.pulse(), "the 6th pulse does nothing");
            equal(before, r.session.runPart(null).ticks(), "and costs nothing");
        });

        kit.test("farm machines: the cart picks up each ripe tile of the row for 1 tick and says when the row is done", () -> {
            Run r = Run.of(ripeWheat(4, 1, 0, "machine:row-cart"));
            RowCart cart = r.farm.cart();
            check(!cart.atEnd(), "not at the end at the start");
            int advances = 0;
            while (!cart.atEnd()) {
                cart.advance();
                advances++;
            }
            equal(4, advances, "one advance per tile");
            equal(4, r.session.runPart(null).ticks(), "1 tick each, the harvests are free");
            equal(3, r.drone.x(), "on the last tile");
            for (int x = 0; x < 4; x++) {
                equal(Crop.NONE, r.farm.cropAt(x, 0), "tile " + x + " harvested");
            }
            equal(4, count(r.session.farmJson(), "\"crop\":\"WHEAT\",\"bonus\":null"), "4 harvest events");
        });

        kit.test("farm machines: the press asks packs(int) about the crops waiting and pays full packs of 6 when the answer is right", () -> {
            Run r = Run.of(ripeWheat(7, 1, 0, "machine:row-cart", "machine:packing-press"));
            PackingPress press = r.farm.press();
            equal("The Packing Press needs your method int packs(int crops) in class Strategy.", thrown(IllegalStateException.class, press::pack).getMessage(), "no packs method");
            List<Integer> asked = new ArrayList<>();
            r.farm.setPacker(crops -> {
                asked.add(crops);
                return crops / 6;
            });
            RowCart cart = r.farm.cart();
            while (!cart.atEnd()) {
                cart.advance();
            }
            equal(1, press.pack(), "7 crops make 1 pack");
            equal(List.of(7), asked, "the press asked about 7 crops");
            equal(0, press.pack(), "1 crop is left: no full pack");
            equal(List.of(7, 1), asked, "asked again with the 1 left");
            r.farm.setPacker(crops -> crops / 6 + 1);
            equal(0, press.pack(), "a wrong answer makes no pack");
            check(r.session.farmJson().contains("\"packs\":[{\"t\":"), "one pack event");
            equal(1, count(r.session.farmJson(), "\"packs\":1}"), "exactly one pack event");
        });

        kit.test("farm frames: water, load and pack are frames of their own, and a pulse lists every tile it wetted", () -> {
            Run r = Run.of(farm(3, 3, 0, "machine:seed-hopper", "machine:sprinkler-post", "machine:packing-press"));
            r.drone.water();
            r.farm.hopper().load(Crop.WHEAT);
            r.farm.post().pulse();
            r.farm.setPacker(crops -> 0);
            r.farm.press().pack();
            List<String> frames = r.session.runPart(null).recording().frames();
            equal(List.of("water", "load", "water", "pack", "end"), Fixture.kinds(frames), "frame kinds");
            check(frames.get(2).contains("\"1,1\":{\"crop\":\"NONE\",\"plantedAt\":-1,\"moisture\":40}"), "the pulse's d lists the 4 tiles it reached: " + frames.get(2));
            equal(4, count(frames.get(2), "\"moisture\":"), "4 tiles around the corner");
        });

        kit.test("farm later crops: a berry pays only if its number is higher than every berry west of it, whether the others are harvested or not", () -> {
            Run all = Run.of(ripeRow(Crop.BERRY, new int[] {3, 1, 4, 1, 5}));
            for (int x = 0; x < 5; x++) {
                all.drone.harvest();
                if (x < 4) {
                    all.drone.moveEast();
                }
            }
            equal(List.of("null+0", "unpaid+0", "null+0", "unpaid+0", "null+0"), bonuses(all), "harvesting all: the records 3, 4 and 5 pay");
            Run skip = Run.of(ripeRow(Crop.BERRY, new int[] {3, 1, 4, 1, 5}));
            skip.drone.harvest();
            skip.drone.moveEast();
            skip.drone.moveEast();
            skip.drone.harvest();
            skip.drone.moveEast();
            skip.drone.moveEast();
            skip.drone.harvest();
            equal(List.of("null+0", "null+0", "null+0"), bonuses(skip), "skipping the others changes nothing");
            equal(4, Run.of(ripeRow(Crop.BERRY, new int[] {3, 1, 4, 1, 5})).farm.tile(2, 0).number(), "the number of the berry at x = 2 is readable");
        });

        kit.test("farm later crops: only the tallest petal flower of a row pays, once; a melon pays when bigger than every melon harvested before", () -> {
            Run petals = Run.of(ripeRow(Crop.PETAL, new int[] {3, 7, 2, 9, 4, 9}));
            for (int x = 0; x < 6; x++) {
                petals.drone.harvest();
                if (x < 5) {
                    petals.drone.moveEast();
                }
            }
            equal(List.of("unpaid+0", "unpaid+0", "unpaid+0", "null+0", "unpaid+0", "unpaid+0"), bonuses(petals), "the first 9 pays, the other 9 does not");
            Run melons = Run.of(ripeRow(Crop.MELON, new int[] {4, 2, 7, 1, 5}));
            for (int x = 0; x < 5; x++) {
                melons.drone.harvest();
                if (x < 4) {
                    melons.drone.moveEast();
                }
            }
            equal(List.of("null+0", "unpaid+0", "null+0", "unpaid+0", "unpaid+0"), bonuses(melons), "melons harvested as they stand: 4 and 7 pay");
        });

        kit.test("farm later crops: a clover adds 1 coin to each crop touching it, and a gourd group pays double only when harvested whole", () -> {
            Plot plot = Plot.of(3, 1).withFarmCrop(0, 0, Crop.WHEAT, 0).withFarmCrop(1, 0, Crop.CLOVER, 0).withFarmCrop(2, 0, Crop.WHEAT, 0);
            Run clover = Run.of(farmWith(plot, new int[] {8, 6, 8}, 0));
            clover.drone.harvest();
            clover.drone.moveEast();
            clover.drone.moveEast();
            clover.drone.harvest();
            equal(List.of("null+1", "null+1"), bonuses(clover), "both wheat touch the clover");
            Plot gourds = Plot.of(4, 1).withFarmCrop(0, 0, Crop.GOURD, 0).withFarmCrop(1, 0, Crop.GOURD, 0).withFarmCrop(3, 0, Crop.GOURD, 0);
            int full = 2 * Crop.GOURD.growTicks();
            Run whole = Run.of(farmWith(gourds, new int[] {full, full, 0, full}, 0));
            whole.drone.harvest();
            whole.drone.moveEast();
            whole.drone.harvest();
            whole.drone.moveEast();
            whole.drone.moveEast();
            whole.drone.harvest();
            equal(List.of("group+0", "group+0", "null+0"), bonuses(whole), "the pair harvested whole pays double, the lone gourd 15");
            Run half = Run.of(farmWith(gourds, new int[] {full, full, 0, full}, 0));
            half.drone.harvest();
            equal(List.of("null+0"), bonuses(half), "half a group stays at the plain value");
        });

        kit.test("farm later machines: the silo keeps up to 10 crops a bin and never more than were harvested; the board and stacker make deals", () -> {
            Run r = Run.of(ripeRow(Crop.WHEAT, new int[6], "machine:bin-silo", "machine:row-cart"));
            RowCart cart = r.farm.cart();
            while (!cart.atEnd()) {
                cart.advance();
            }
            Silo silo = r.farm.silo();
            equal(6, silo.waiting(), "crops harvested this run");
            silo.bins()[0] = 50;
            silo.bins()[1] = 3;
            check(r.session.farmJson().contains("\"what\":\"silo\",\"count\":6"), "13 fit the bins but only 6 were harvested: " + r.session.farmJson());
            int[] boardPrices = new int[64];
            for (int p = 0; p < 64; p++) {
                boardPrices[p] = 3 * p + 1;
            }
            Run board = Run.of(Plot.of(2, 1).withLedger(boardPrices).withFarm(new FarmSetup(0, new int[2], Set.of("machine:price-ledger"))));
            Ledger prices = board.farm.ledger();
            equal(64, prices.size(), "64 prices");
            int lo = 0;
            int hi = 63;
            while (lo < hi) {
                int mid = (lo + hi) / 2;
                if (prices.probe(mid) < 100) {
                    lo = mid + 1;
                } else {
                    hi = mid;
                }
            }
            check(!prices.sell(lo - 1), "the entry before is not the first of 100 or more");
            check(prices.sell(lo), "the first entry of 100 or more");
            check(!prices.sell(lo), "once a run");
            check(board.session.farmJson().contains("\"what\":\"board\",\"count\":7"), "6 probes by halving plus 1 wrong sale: " + board.session.farmJson());
            Run stack = Run.of(farm(2, 1, 0, "machine:crate-stacker"));
            CrateStack stacker = stack.farm.stacker();
            int[] belt = stack.farm.belt();
            equal(6, belt.length, "6 crates");
            int next = 1;
            for (int crate : belt) {
                stacker.push(crate);
                while (!stacker.isEmpty() && stacker.peek() == next) {
                    stacker.pop();
                    next++;
                }
            }
            equal(7, next, "a stack puts all 6 in turn");
            check(stack.session.farmJson().contains("\"what\":\"stacker\",\"count\":6"), "6 in turn");
            thrown(IllegalStateException.class, stacker::pop);
        });

        kit.test("farm later machines: the shelf swaps two melons of Bossy's row, so a sorted row pays every melon", () -> {
            Run r = Run.of(ripeRow(Crop.MELON, new int[] {4, 2, 7, 1, 5}, "machine:sorting-shelf", "machine:row-cart"));
            Shelf s = r.farm.shelf();
            for (int p = 0; p < s.size() - 1; p++) {
                for (int i = 0; i < s.size() - 1 - p; i++) {
                    if (s.compare(i, i + 1) > 0) {
                        s.swap(i, i + 1);
                    }
                }
            }
            RowCart cart = r.farm.cart();
            while (!cart.atEnd()) {
                cart.advance();
            }
            equal(List.of("null+0", "null+0", "null+0", "null+0", "null+0"), bonuses(r), "all 5 melons pay");
            equal(15 + 5, r.session.runPart(null).ticks(), "15 shelf steps and 5 cart steps");
        });

        kit.test("farm bench: one Tractor per row drives its row at the same time, the run spends the slowest tractor's ticks, frames say who", () -> {
            String strategy = "public class Strategy { public void run(Drone drone, Farm farm) { farm.bench().start(); } }";
            String tractor = "public class Tractor {\n    private int row;\n    public Tractor(int row) { this.row = row; }\n"
                    + "    public void drive(Drone drone, Farm farm) {\n"
                    + "        for (int x = 0; x < farm.width(); x++) {\n"
                    + "            drone.harvest();\n"
                    + "            if (row == 1 && x == 1) { drone.moveSouth(); }\n"
                    + "            if (x < farm.width() - 1) { drone.moveEast(); }\n"
                    + "        }\n    }\n}\n";
            RunCommandResult run = runFiles("none", List.of(new String[] {"Strategy.java", strategy}, new String[] {"Tractor.java", tractor}), ripeFarm(4, 3), List.of("machine:assembly-bench"));
            equal("ok", run.status, "status: " + run.runtimeMessage);
            // rows 0 and 2 harvest 4 crops in 4 x 2 + 3 = 11 ticks; row 1 stops after 2 harvests and a mistake at tick 2 + 1 + 2 = 5 ticks
            equal(61L, ((Map<?, ?>) run.farm.get("field")).get("tick"), "the farm clock moved from 50 by the slowest tractor, 11");
            List<?> harvests = (List<?>) run.farm.get("harvests");
            equal(4 + 4 + 2, harvests.size(), "rows 0 and 2 harvest 4 each, row 1 harvests 2 before it stops");
            int unpaid = 0;
            for (Object h : harvests) {
                if ("unpaid".equals(((Map<?, ?>) h).get("bonus"))) {
                    unpaid++;
                }
            }
            equal(2, unpaid, "the stopped tractor's row pays nothing");
            check(run.frames.contains("who=1") && run.frames.contains("who=2") && run.frames.contains("who=3"), "frames carry who 1 to 3");
            equal(11, run.ticks, "the run spent 11 ticks, not 33");
        });

        kit.test("farm bench: no Tractor class stops the run with one plain line, and a tractor never leaves its row", () -> {
            String strategy = "public class Strategy { public void run(Drone drone, Farm farm) { farm.bench().start(); } }";
            RunCommandResult none = runFiles("none", List.<String[]>of(new String[] {"Strategy.java", strategy}), ripeFarm(2, 2), List.of("machine:assembly-bench"));
            equal("runtime_error", none.status, "no Tractor");
            equal("The Tractor Bench needs your class Tractor with Tractor(int row) and drive(Drone drone, Farm farm).", none.runtimeMessage, "its line");
            RunCommandResult locked = runFiles("none", List.<String[]>of(new String[] {"Strategy.java", strategy}), ripeFarm(2, 2), List.of());
            equal("machine:assembly-bench is not unlocked yet.", locked.runtimeMessage, "locked");
        });

        kit.test("review fix 1: a second pass of the Row Cart over the same row works", () -> {
            Run r = Run.of(ripeWheat(4, 1, 0, "machine:row-cart"));
            RowCart cart = r.farm.cart();
            while (!cart.atEnd()) {
                cart.advance();
            }
            for (int x = 0; x < 3; x++) {
                r.drone.moveWest();
            }
            for (int x = 0; x < 4; x++) {
                r.drone.plant(Crop.WHEAT);
                if (x < 3) {
                    r.drone.moveEast();
                }
            }
            for (int i = 0; i < 12; i++) {
                r.drone.rest();
            }
            for (int x = 0; x < 3; x++) {
                r.drone.moveWest();
            }
            check(!cart.atEnd(), "back on the first tile the cart has a row to do");
            int advances = 0;
            while (!cart.atEnd()) {
                cart.advance();
                advances++;
            }
            equal(4, advances, "the second pass made 4 advances");
            equal(8, count(r.session.farmJson(), "\"crop\":\"WHEAT\""), "4 + 4 harvests");
        });

        kit.test("review fix 2: berry, petal and melon rows are judged per planting, not per run", () -> {
            Plot plot = Plot.of(4, 1);
            int[] growth = new int[4];
            for (int x = 0; x < 4; x++) {
                plot = plot.withFarmCrop(x, 0, Crop.BERRY, 0);
                growth[x] = 2 * Crop.BERRY.growTicks();
            }
            Run r = Run.of(plot.withFarm(new FarmSetup(0, growth, Set.of("crop:berry", "crop:petal", "crop:melon"), Map.of(), new int[] {9, 9, 9, 9})));
            for (int x = 0; x < 4; x++) {
                r.drone.harvest();
                if (x < 3) {
                    r.drone.moveEast();
                }
            }
            for (int x = 0; x < 4; x++) {
                r.drone.plant(Crop.BERRY);
                if (x < 3) {
                    r.drone.moveWest();
                }
            }
            for (int i = 0; i < 20; i++) {
                r.drone.rest();
            }
            for (int x = 0; x < 4; x++) {
                r.drone.harvest();
                if (x < 3) {
                    r.drone.moveEast();
                }
            }
            List<String> all = bonuses(r);
            check(all.subList(4, 8).contains("null+0"), "the new berries are compared with each other, not with the old row: " + all);
            Plot petals = Plot.of(2, 1).withFarmCrop(0, 0, Crop.PETAL, 0).withFarmCrop(1, 0, Crop.PETAL, 0);
            int petal = 2 * Crop.PETAL.growTicks();
            Run p = Run.of(petals.withFarm(new FarmSetup(0, new int[] {petal, petal}, Set.of("crop:petal"), Map.of(), new int[] {5, 3})));
            p.drone.harvest();
            p.drone.moveEast();
            p.drone.harvest();
            p.drone.plant(Crop.PETAL);
            p.drone.moveWest();
            p.drone.plant(Crop.PETAL);
            for (int i = 0; i < 12; i++) {
                p.drone.rest();
            }
            p.drone.harvest();
            p.drone.moveEast();
            p.drone.harvest();
            check(bonuses(p).subList(2, 4).contains("null+0"), "the new row's tallest petal pays: " + bonuses(p));
        });

        kit.test("review fix 3: the Crate Stacker pays only for crates that came from the belt, at most 6", () -> {
            Run r = Run.of(farm(2, 1, 0, "machine:crate-stacker"));
            CrateStack stack = r.farm.stacker();
            for (int crate = 1; crate <= 40; crate++) {
                stack.push(crate);
                stack.pop();
            }
            check(r.session.farmJson().contains("\"what\":\"stacker\",\"count\":6"), "6 at most: " + r.session.farmJson());
        });

        kit.test("review fix 4: a lone gourd on a tile of a former group pays 15, not 30", () -> {
            Plot plot = Plot.of(2, 1).withFarmCrop(0, 0, Crop.GOURD, 0).withFarmCrop(1, 0, Crop.GOURD, 0);
            int full = 2 * Crop.GOURD.growTicks();
            Run r = Run.of(plot.withFarm(new FarmSetup(0, new int[] {full, full}, Set.of("crop:gourd"), Map.of())));
            r.drone.harvest();
            r.drone.moveEast();
            r.drone.harvest();
            r.drone.moveWest();
            r.drone.plant(Crop.GOURD);
            for (int i = 0; i < 30; i++) {
                r.drone.rest();
            }
            r.drone.harvest();
            equal(List.of("group+0", "group+0", "null+0"), bonuses(r), "the pair pays double, the lone gourd later does not");
        });

        kit.test("review fix 5: the season changes in the middle of a run when the farm clock passes 600", () -> {
            Run r = Run.of(farm(2, 1, 590));
            equal(2, r.farm.seasonLength(), "season 0 at clock 590");
            for (int i = 0; i < 12; i++) {
                r.drone.rest();
            }
            equal(3, r.farm.seasonLength(), "season 1 at clock 602");
        });

        kit.test("review fix 6: a wrong sale at the Price Board costs 1 step and 1 coin like a look", () -> {
            int[] boardPrices = new int[64];
            for (int p = 0; p < 64; p++) {
                boardPrices[p] = 3 * p + 1;
            }
            Run r = Run.of(Plot.of(2, 1).withLedger(boardPrices).withFarm(new FarmSetup(0, new int[2], Set.of("machine:price-ledger"))));
            Ledger board = r.farm.ledger();
            check(!board.sell(0), "a wrong place");
            equal(1, r.session.runPart(null).ticks(), "a wrong sale takes 1 step");
            for (int i = 0; i < 64 && !board.sell(i); i++) {
                // trying every place
            }
            check(r.session.farmJson().contains("\"what\":\"board\",\"count\":34"), "34 wrong tries before the first place that fits: " + r.session.farmJson());
        });

        kit.test("farm command: a program plants, waters and harvests a 6 by 4 field, and the reply carries the field afterwards and the events", () -> {
            RunCommandResult run = runFarm(PROGRAM, emptyFarm(6, 4, 0), List.of("crop:corn"));
            equal("ok", run.status, "status");
            check(run.farm != null, "a farm member");
            Map<?, ?> field = (Map<?, ?>) run.farm.get("field");
            equal(6L, field.get("width"), "width");
            equal(24, ((List<?>) field.get("tiles")).size(), "24 tiles");
            check(((List<?>) run.farm.get("harvests")).size() == 24, "24 harvests: " + ((List<?>) run.farm.get("harvests")).size());
            check(((Number) field.get("tick")).intValue() > 0 && ((Number) field.get("tick")).intValue() <= 600, "the farm clock moved on");
            equal(run.farm.toString(), runFarm(PROGRAM, emptyFarm(6, 4, 0), List.of("crop:corn")).farm.toString(), "the same program and field give the same reply");
        });

        kit.test("farm command: a run that spends its 600 ticks ends ok with the farm, a crash or a locked crop ends with no farm member", () -> {
            RunCommandResult spent = runFarm("while (true) { drone.water(); }", emptyFarm(2, 1, 0), List.of());
            equal("ok", spent.status, "the tick limit ends a run ok");
            equal(600L, ((Map<?, ?>) spent.farm.get("field")).get("tick"), "the clock is at 600");
            RunCommandResult crash = runFarm("drone.plant(Crop.WHEAT); throw new IllegalStateException(\"boom\");", emptyFarm(2, 1, 0), List.of());
            equal("runtime_error", crash.status, "a crash");
            equal(null, crash.farm, "no farm after a crash: the field stays as it was");
            RunCommandResult locked = runFarm("drone.plant(Crop.CORN);", emptyFarm(2, 1, 0), List.of());
            equal("runtime_error", locked.status, "a locked crop");
            equal("Corn opens with the challenge Valve Check.", locked.runtimeMessage, "its one plain line names the challenge");
            equal(null, locked.farm, "no farm");
        });

        kit.test("farm command: a request with a field too big, the wrong tile count or no save is refused as infra_error", () -> {
            equal("infra_error", runFarm("", emptyFarm(13, 1, 0), List.of()).status, "13 columns");
            equal("infra_error", runFarm("", emptyFarm(2, 9, 0), List.of()).status, "9 rows");
            equal("infra_error", runFarm("", "{\"farm\":{\"tick\":0,\"width\":2,\"height\":1,\"tiles\":[]},\"unlocks\":[]}", List.of()).status, "no tiles");
            equal("infra_error", runFarm("", "{\"farm\":{\"tick\":0,\"width\":2,\"height\":1,\"tiles\":[{\"crop\":\"WHEAT\",\"plantedAt\":0,\"growth\":99,\"moisture\":0},"
                    + "{\"crop\":null,\"plantedAt\":0,\"growth\":0,\"moisture\":0}]},\"unlocks\":[]}", List.of()).status, "growth over twice the grow ticks");
            RunCommandResult noSave = rawFarm("{\"v\":2,\"runId\":\"run-1\",\"mode\":\"farm\",\"objectiveId\":\"farm\",\"wrapper\":\"strategy-body\","
                    + "\"files\":[{\"name\":\"Strategy.java\",\"content\":\"\"}],\"save\":null}");
            equal("infra_error", noSave.status, "no save");
            RunCommandResult wrongId = rawFarm("{\"v\":2,\"runId\":\"run-1\",\"mode\":\"farm\",\"objectiveId\":\"free-plot\",\"wrapper\":\"strategy-body\","
                    + "\"files\":[{\"name\":\"Strategy.java\",\"content\":\"\"}],\"save\":" + emptyFarm(2, 1, 0) + "}");
            equal("infra_error", wrongId.status, "an objective id other than farm");
        });

        kit.test("farm command: the Packing Press runs the player's packs method in a complete class", () -> {
            String source = "public class Strategy {\n"
                    + "    public int packs(int crops) { return crops / 6; }\n"
                    + "    public void run(Drone drone, Farm farm) {\n"
                    + "        RowCart cart = farm.cart();\n"
                    + "        while (!cart.atEnd()) { cart.advance(); }\n"
                    + "        farm.press().pack();\n"
                    + "    }\n"
                    + "}\n";
            RunCommandResult run = runFarmWith("none", source, ripeFarm(7, 1), List.of("machine:row-cart", "machine:packing-press"));
            equal("ok", run.status, "status: " + run.runtimeMessage);
            equal(7, ((List<?>) run.farm.get("harvests")).size(), "7 harvests");
            equal(1, ((List<?>) run.farm.get("packs")).size(), "1 pack event");
        });
    }

    /** A row of ripe crops of one kind with these numbers, at farm clock 0 and everything unlocked that the later crops and machines need. */
    private static Plot ripeRow(Crop crop, int[] numbers, String... unlocks) {
        Plot plot = Plot.of(numbers.length, 1);
        int[] growth = new int[numbers.length];
        for (int x = 0; x < numbers.length; x++) {
            plot = plot.withFarmCrop(x, 0, crop, 0);
            growth[x] = 2 * crop.growTicks();
        }
        return plot.withFarm(new FarmSetup(0, growth, Set.of(unlocks), Map.of(), numbers));
    }

    private static List<String> bonuses(Run r) {
        List<String> out = new ArrayList<>();
        String farm = r.session.farmJson();
        for (java.util.regex.Matcher m = java.util.regex.Pattern.compile("\"bonus\":(null|\"\\w+\"),\"plus\":(\\d)").matcher(farm); m.find();) {
            out.add(m.group(1).replace("\"", "") + "+" + m.group(2));
        }
        return out;
    }

    /** A program: plant wheat on every tile, water, come back and harvest, on a 6 by 4 field. */
    private static final String PROGRAM = "int width = farm.width();\n"
            + "int height = farm.height();\n"
            + "for (int y = 0; y < height; y++) {\n"
            + "    for (int x = 0; x < width; x++) {\n"
            + "        drone.water();\n"
            + "        drone.plant(Crop.WHEAT);\n"
            + "        if (x < width - 1) { drone.moveEast(); }\n"
            + "    }\n"
            + "    if (y < height - 1) { drone.moveSouth(); }\n"
            + "    for (int x = width - 1; x > 0; x--) { drone.moveWest(); }\n"
            + "}\n"
            + "for (int y = height - 1; y >= 0; y--) {\n"
            + "    for (int x = 0; x < width; x++) {\n"
            + "        drone.harvest();\n"
            + "        if (x < width - 1) { drone.moveEast(); }\n"
            + "    }\n"
            + "    if (y > 0) { drone.moveNorth(); }\n"
            + "    for (int x = width - 1; x > 0; x--) { drone.moveWest(); }\n"
            + "}\n";

    private static int count(String text, String part) {
        int found = 0;
        for (int at = text.indexOf(part); at >= 0; at = text.indexOf(part, at + 1)) {
            found++;
        }
        return found;
    }

    private static String emptyFarm(int width, int height, int tick) {
        StringBuilder tiles = new StringBuilder();
        for (int i = 0; i < width * height; i++) {
            tiles.append(i == 0 ? "" : ",").append("{\"crop\":null,\"plantedAt\":0,\"growth\":0,\"moisture\":0}");
        }
        return "{\"farm\":{\"tick\":" + tick + ",\"width\":" + width + ",\"height\":" + height + ",\"tiles\":[" + tiles + "]},\"unlocks\":[]}";
    }

    private static String ripeFarm(int width, int height) {
        StringBuilder tiles = new StringBuilder();
        for (int i = 0; i < width * height; i++) {
            tiles.append(i == 0 ? "" : ",").append("{\"crop\":\"WHEAT\",\"plantedAt\":0,\"growth\":8,\"moisture\":0}");
        }
        return "{\"farm\":{\"tick\":50,\"width\":" + width + ",\"height\":" + height + ",\"tiles\":[" + tiles + "]},\"unlocks\":[]}";
    }

    /** What a farm run answered: its status, the run's farm member (null when absent), its runtime error message, its frames as text and its ticks. */
    private record RunCommandResult(String status, Map<?, ?> farm, String runtimeMessage, String frames, int ticks) {
    }

    private static RunCommandResult runFiles(String wrapper, List<String[]> files, String saveJson, List<String> unlocks) throws Exception {
        StringBuilder ids = new StringBuilder();
        for (String id : unlocks) {
            ids.append(ids.length() == 0 ? "" : ",").append(JsonOut.quote(id));
        }
        String save = saveJson.substring(0, saveJson.lastIndexOf("\"unlocks\":[") + "\"unlocks\":[".length()) + ids + "]}";
        StringBuilder list = new StringBuilder();
        for (String[] file : files) {
            list.append(list.length() == 0 ? "" : ",").append("{\"name\":\"").append(file[0]).append("\",\"content\":").append(JsonOut.quote(file[1])).append('}');
        }
        return rawFarm("{\"v\":2,\"runId\":\"run-1\",\"mode\":\"farm\",\"objectiveId\":\"farm\",\"wrapper\":\"" + wrapper + "\",\"files\":[" + list + "],\"save\":" + save + "}");
    }

    private static RunCommandResult runFarm(String body, String saveJson, List<String> unlocks) throws Exception {
        return runFarmWith("strategy-body", body, saveJson, unlocks);
    }

    private static RunCommandResult runFarmWith(String wrapper, String source, String saveJson, List<String> unlocks) throws Exception {
        StringBuilder ids = new StringBuilder();
        for (String id : unlocks) {
            ids.append(ids.length() == 0 ? "" : ",").append(JsonOut.quote(id));
        }
        String save = saveJson.substring(0, saveJson.lastIndexOf("\"unlocks\":[") + "\"unlocks\":[".length()) + ids + "]}";
        String file = wrapper.equals("none") ? "Strategy.java" : "Strategy.java";
        return rawFarm("{\"v\":2,\"runId\":\"run-1\",\"mode\":\"farm\",\"objectiveId\":\"farm\",\"wrapper\":\"" + wrapper + "\",\"files\":[{\"name\":\""
                + file + "\",\"content\":" + JsonOut.quote(source) + "}],\"save\":" + save + "}");
    }

    private static RunCommandResult rawFarm(String requestJson) throws Exception {
        Path path = Files.createTempFile("farmbots-farm-", ".json");
        try {
            Files.writeString(path, requestJson, StandardCharsets.UTF_8);
            RunCommandTests.Result result = RunCommandTests.execute(path.toString(), out -> out,
                    (sink, errors, halter) -> new FarmCommand(Clock.SYSTEM, RunCommandTests.STARTED_NOW, sink, errors, halter, 6_000, 250, Map.of(), Map.of("crop:corn", "Valve Check")));
            Map<?, ?> envelope = result.envelope();
            Map<?, ?> run = (Map<?, ?>) envelope.get("run");
            Map<?, ?> error = run == null ? null : (Map<?, ?>) run.get("runtimeError");
            return new RunCommandResult((String) envelope.get("status"), run == null ? null : (Map<?, ?>) run.get("farm"),
                    error == null ? null : (String) error.get("message"), run == null ? "" : String.valueOf(run.get("frames")),
                    run == null ? 0 : ((Number) run.get("ticks")).intValue());
        } finally {
            Files.deleteIfExists(path);
        }
    }
}
