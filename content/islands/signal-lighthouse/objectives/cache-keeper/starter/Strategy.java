public class Strategy {
    // The cache starts empty with slots slots. Addresses are 1 or more, and 0 means an empty slot.
    // A request is a hit when its address is in a slot. Return the number of hits.
    // For requests {1, 2, 1, 2, 3, 1} and 2 slots it returns 2.
    public int countHits(int[] requests, int slots) {
        return 0;
    }

    // A miss reads RAM and saves a copy: slot 0 first, then slot 1, and so on, then slot 0 again.
    // Return the number of misses. The example returns 4.
    public int countMisses(int[] requests, int slots) {
        return 0;
    }

    // A hit takes 1 tick and a miss takes 10 ticks. Return the ticks of all requests.
    // The example returns 42.
    public int accessTicks(int[] requests, int slots) {
        return 0;
    }
}
