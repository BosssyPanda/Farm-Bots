package farmbots.core;

import farmbots.api.Drone;
import farmbots.api.Farm;

/** One Tractor the player's class built: its drive method, ready to run (Tractor Bench). */
@FunctionalInterface
public interface TractorProgram {
    void drive(Drone drone, Farm farm) throws Throwable;
}
