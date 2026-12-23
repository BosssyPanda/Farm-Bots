package farmbots.api;

/**
 * Your farm's Sprinkler Post: a pulse waters Bossy's tile and the tiles around it, a 3 by 3 block, each by 40 (as
 * water() does). The post has 5 pulses a run.
 */
public interface SprinklerPost {
    /**
     * Waters the 3 by 3 block around Bossy's tile and returns true. Costs 2 ticks. After the 5th pulse of the run
     * it does nothing, costs nothing and returns false.
     */
    boolean pulse();
}
