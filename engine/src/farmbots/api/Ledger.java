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
}
