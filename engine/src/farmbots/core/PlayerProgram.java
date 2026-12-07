package farmbots.core;

import farmbots.api.Drone;
import farmbots.api.Farm;

/** The player's program, ready to run: Strategy.run(drone, farm), or a test's stand-in. */
@FunctionalInterface
public interface PlayerProgram {
    void run(Drone drone, Farm farm) throws Throwable;
}
