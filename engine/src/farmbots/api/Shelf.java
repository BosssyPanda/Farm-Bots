package farmbots.api;

/**
 * A row of items you can compare and swap but never read directly. Each compare or swap costs
 * 1 tick and is counted. An index outside 0 to size() - 1 throws IllegalArgumentException.
 */
public interface Shelf {
    /** Number of items on the shelf. */
    int size();

    /** Negative if item i is smaller than item j, 0 if they are equal, positive if it is larger. */
    int compare(int i, int j);

    /** Swaps items i and j. */
    void swap(int i, int j);
}
