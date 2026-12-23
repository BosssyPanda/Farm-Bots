package farmbots.api;

/**
 * Your farm's Row Cart: it works the row Bossy is in, from his tile east to the end of the row. Each advance picks up
 * the ripe crop on his tile (free: no 2 ticks for the harvest) and carries him one tile east.
 */
public interface RowCart {
    /**
     * Picks up the ripe crop on Bossy's tile, then moves him one tile east. On the last tile of the row it only
     * picks up. Costs 1 tick.
     */
    void advance();

    /** True once the cart has picked up the last tile of this row. Costs no ticks. */
    boolean atEnd();
}
