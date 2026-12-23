package farmbots.api;

/**
 * A list of values you read one entry at a time. Each probe costs 1 tick and is counted. An index
 * outside 0 to size() - 1 throws IllegalArgumentException.
 */
public interface Ledger {
    /** Number of entries. */
    int size();

    /** The value at index i. */
    int probe(int i);

    /**
     * Only on your own farm's Price Board: sells at entry i. When i is the first entry of 100 or more, the stall pays 40
     * coins minus 1 for every probe so far (never below 0) and returns true; otherwise nothing is paid and it returns false.
     * Costs no ticks. Only the first right sale of a run pays. A plain ledger refuses it.
     */
    boolean sell(int i);
}
