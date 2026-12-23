package farmbots.api;

/**
 * Your farm's Bin Silo: 8 bins that hold 10 crops each. When the run ends, every crop kept in a bin pays 2 coins and the
 * crops over 10 in a bin spill and pay nothing. Only crops you harvested in this run can be kept.
 */
public interface Silo {
    /** The 8 bins, all 0 at the start of a run. This is the silo's own array: changing a number changes the bin. */
    int[] bins();

    /** How many crops you have harvested in this run. */
    int waiting();
}
