package farmbots.core;

/**
 * The counted operations of one run or case (AGENTS.md §5.3): shelf compares and swaps and ledger probes,
 * the only ways to read those values, which feed the verdict's ops. ShelfImpl and LedgerImpl count with a
 * plain field increment, no method call, after the operation is done (tear safety, as in Budget); only
 * the player's thread writes, and the harness reads after the case has ended.
 */
public final class OpCounter {
    int compares;
    int swaps;
    int probes;

    public int compares() {
        return compares;
    }

    public int swaps() {
        return swaps;
    }

    public int probes() {
        return probes;
    }
}
