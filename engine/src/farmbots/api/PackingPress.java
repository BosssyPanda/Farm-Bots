package farmbots.api;

/**
 * Your farm's Packing Press. It packs the crops Bossy has harvested and not yet packed: it asks your method
 * {@code int packs(int crops)} how many full packs of 6 they make, and pays 5 coins for each pack if your answer is
 * right. The crops that do not fill a pack wait for the next time.
 */
public interface PackingPress {
    /**
     * Asks your packs method about the crops waiting and returns the packs made (0 when your answer was wrong or no
     * pack was full; then no crop is used). Costs 2 ticks.
     */
    int pack();
}
