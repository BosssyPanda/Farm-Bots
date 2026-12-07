package farmbots.test;

import static farmbots.test.TestKit.check;
import static farmbots.test.TestKit.equal;
import static farmbots.test.TestKit.thrown;

import farmbots.api.Crop;
import farmbots.api.Direction;
import farmbots.api.Drone;
import farmbots.api.Farm;
import farmbots.api.Tile;
import farmbots.core.Budget;
import farmbots.core.BudgetStop;
import farmbots.core.FarmWorld;
import farmbots.core.Limits;
import java.util.List;

/** FarmWorld, DroneImpl and TileImpl through the player API: costs, rules, frames and the deadline. */
final class WorldTests {
    private WorldTests() {
    }

    static void register(TestKit kit) {
        kit.test("drone: a move costs 1 tick, advances the world and records a move frame", () -> {
            Fixture f = Fixture.plot(4, 3);
            f.drone.moveEast();
            equal(1, f.drone.x(), "x");
            equal(0, f.drone.y(), "y");
            equal(Limits.MOVE_TICKS, f.budget.ticks(), "ticks");
            equal(1, f.world.currentTick(), "world tick");
            equal(List.of("move", "end"), Fixture.kinds(f.recorder.finish().frames()), "frames");
        });

        kit.test("drone: moves in all four directions, by name and by Direction", () -> {
            Fixture f = Fixture.plot(3, 3);
            f.drone.moveSouth();
            f.drone.moveEast();
            f.drone.moveNorth();
            f.drone.moveWest();
            f.drone.move(Direction.EAST);
            equal(1, f.drone.x(), "x");
            equal(0, f.drone.y(), "y");
            equal(5, f.budget.ticks(), "ticks");
        });

        kit.test("drone: a move off the field throws IllegalStateException, costs no tick and records no frame", () -> {
            Fixture f = Fixture.plot(2, 2);
            IllegalStateException error = thrown(IllegalStateException.class, f.drone::moveNorth);
            check(error.getMessage().contains("off the field"), "message: " + error.getMessage());
            equal(0, f.budget.ticks(), "ticks");
            equal(List.of("end"), Fixture.kinds(f.recorder.finish().frames()), "frames");
        });

        kit.test("drone: move(null) and plant(null) throw IllegalArgumentException", () -> {
            Fixture f = Fixture.plot(2, 2);
            thrown(IllegalArgumentException.class, () -> f.drone.move(null));
            thrown(IllegalArgumentException.class, () -> f.drone.plant(null));
        });

        kit.test("drone: planting costs 2 ticks and the crop is ripe growTicks later", () -> {
            Fixture f = Fixture.plot(2, 1);
            f.drone.plant(Crop.WHEAT);
            equal(Limits.PLANT_TICKS, f.budget.ticks(), "ticks after planting");
            equal(Crop.WHEAT, f.world.cropAt(0, 0), "crop");
            equal(2, f.world.plantedAt(0, 0), "planted at tick");
            Tile young = f.drone.scan();
            equal(Crop.WHEAT, young.crop(), "scanned crop");
            check(!young.ripe(), "not ripe right after planting");
            for (int i = 0; i < Crop.WHEAT.growTicks() / 2; i++) {
                f.drone.moveEast();
                f.drone.moveWest();
            }
            check(f.drone.scan().ripe(), "ripe after growTicks");
            check(f.world.ripeAt(0, 0), "world agrees");
            equal(Crop.WHEAT, f.drone.harvest(), "harvested crop");
            equal(Crop.NONE, f.world.cropAt(0, 0), "tile is empty again");
            equal(-1, f.world.plantedAt(0, 0), "no planting tick");
        });

        kit.test("drone: harvesting an empty or unripe tile returns NONE, still costs 2 ticks and keeps the crop", () -> {
            Fixture f = Fixture.plot(1, 1);
            equal(Crop.NONE, f.drone.harvest(), "empty tile");
            f.drone.plant(Crop.PUMPKIN);
            equal(Crop.NONE, f.drone.harvest(), "unripe pumpkin");
            equal(Crop.PUMPKIN, f.world.cropAt(0, 0), "pumpkin stays");
            equal(Limits.HARVEST_TICKS * 2 + Limits.PLANT_TICKS, f.budget.ticks(), "ticks");
        });

        kit.test("drone: planting NONE or on an occupied tile throws and costs no tick", () -> {
            Fixture f = Fixture.plot(1, 1);
            thrown(IllegalArgumentException.class, () -> f.drone.plant(Crop.NONE));
            f.drone.plant(Crop.CORN);
            IllegalStateException error = thrown(IllegalStateException.class, () -> f.drone.plant(Crop.CARROT));
            check(error.getMessage().contains("CORN"), "message names the crop: " + error.getMessage());
            equal(Limits.PLANT_TICKS, f.budget.ticks(), "only the first plant cost ticks");
        });

        kit.test("drone: scan costs no tick and records a scan frame", () -> {
            Fixture f = Fixture.plot(2, 2);
            Tile tile = f.drone.scan();
            equal(Crop.NONE, tile.crop(), "crop");
            check(!tile.ripe(), "empty tiles are never ripe");
            equal(0, tile.moisture(), "moisture");
            equal(0, f.budget.ticks(), "ticks");
            equal(List.of("scan", "end"), Fixture.kinds(f.recorder.finish().frames()), "frames");
        });

        kit.test("drone: a plant that would pass the tick budget stops the run before anything changes", () -> {
            Fixture f = new Fixture(2, 1, 1, 100);
            equal(BudgetStop.Reason.TICKS, thrown(BudgetStop.class, () -> f.drone.plant(Crop.WHEAT)).reason(), "reason");
            equal(Crop.NONE, f.world.cropAt(0, 0), "nothing planted");
            equal(0, f.world.currentTick(), "world did not advance");
        });

        kit.test("drone: watch rejects a null or empty name", () -> {
            Fixture f = Fixture.plot(1, 1);
            thrown(IllegalArgumentException.class, () -> f.drone.watch(null, 1));
            thrown(IllegalArgumentException.class, () -> f.drone.watch("", "x"));
        });

        kit.test("farm: each player read costs one engine step", () -> {
            Fixture f = new Fixture(3, 2, 10, 8);
            Farm farm = f.world;
            equal(3, farm.width(), "width");
            equal(2, farm.height(), "height");
            equal(0, farm.tick(), "tick");
            equal(Crop.NONE, farm.tileAt(2, 1).crop(), "tile");
            equal(0, farm.prices().length, "prices");
            equal(0, farm.crops().length, "crops");
            equal(0, farm.moisture().length, "moisture");
            equal(0, farm.grid().length, "grid");
            equal(BudgetStop.Reason.STEPS, thrown(BudgetStop.class, farm::width).reason(), "ninth call");
        });

        kit.test("farm: data arrays are fresh copies on every call", () -> {
            Farm farm = Fixture.plot(2, 2).world;
            check(farm.prices() != farm.prices(), "prices copy");
            check(farm.crops() != farm.crops(), "crops copy");
            check(farm.moisture() != farm.moisture(), "moisture copy");
            check(farm.grid() != farm.grid(), "grid copy");
        });

        kit.test("farm: tileAt outside the field throws IllegalArgumentException", () -> {
            Farm farm = Fixture.plot(2, 2).world;
            thrown(IllegalArgumentException.class, () -> farm.tileAt(2, 0));
            thrown(IllegalArgumentException.class, () -> farm.tileAt(0, -1));
        });

        kit.test("farm: shelf() and ledger() throw IllegalStateException on a plot without them", () -> {
            Farm farm = Fixture.plot(2, 2).world;
            check(thrown(IllegalStateException.class, farm::shelf).getMessage().contains("shelf"), "shelf message");
            check(thrown(IllegalStateException.class, farm::ledger).getMessage().contains("ledger"), "ledger message");
        });

        kit.test("farm: refuses a plot smaller than 1x1", () -> {
            thrown(IllegalArgumentException.class, () -> new FarmWorld(0, 3, new Budget(10, 10)));
            thrown(IllegalArgumentException.class, () -> new FarmWorld(3, 0, new Budget(10, 10)));
        });

        kit.test("drone and farm: every engine call checks the deadline", () -> {
            Fixture f = Fixture.plot(2, 2);
            Drone drone = f.drone;
            f.budget.expire();
            equal(BudgetStop.Reason.TIME, thrown(BudgetStop.class, drone::x).reason(), "drone.x()");
            equal(BudgetStop.Reason.TIME, thrown(BudgetStop.class, () -> drone.watch("n", true)).reason(), "watch");
            equal(BudgetStop.Reason.TIME, thrown(BudgetStop.class, f.world::height).reason(), "farm.height()");
        });

        kit.test("crop: growTicks match v1 (NONE 0, WHEAT 4, CORN 6, PUMPKIN 10, CARROT 5)", () -> {
            equal(List.of(0, 4, 6, 10, 5), List.of(Crop.NONE.growTicks(), Crop.WHEAT.growTicks(), Crop.CORN.growTicks(),
                    Crop.PUMPKIN.growTicks(), Crop.CARROT.growTicks()), "growTicks");
            equal(-1, Direction.NORTH.dy(), "north is up");
        });
    }
}
