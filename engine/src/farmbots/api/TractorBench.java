package farmbots.api;

/**
 * Your farm's Tractor Bench. You write the class {@code Tractor} with a constructor {@code Tractor(int row)} and a method
 * {@code void drive(Drone drone, Farm farm)}. The bench builds one Tractor from your class for each row of your field, and all
 * tractors drive their rows at the same time, so the run only spends the time of the slowest one. A tractor stays in its row;
 * one that makes a mistake just stops, and its row pays nothing.
 */
public interface TractorBench {
    /** Builds the tractors and lets them all drive. Costs the ticks of the slowest tractor. */
    void start();
}
