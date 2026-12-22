public class Strategy {
    // The cache starts empty with slots slots. Addresses are 1 or more, and 0 means an empty slot.
    // A request is a hit when its address is in a slot. Return the number of hits.
    // For requests {1, 2, 1, 2, 3, 1} and 2 slots it returns 2.
    public int countHits(int[] requests, int slots) {
        int[] cache = new int[slots];
        int next = 0;
        int hits = 0;
        for (int i = 0; i < requests.length; i++) {
            boolean found = false;
            for (int slot = 0; slot < slots; slot++) {
                if (cache[slot] == requests[i]) {
                    found = true;
                }
            }
            if (found) {
                hits++;
            } else {
                cache[next] = requests[i];
                next = (next + 1) % slots;
            }
        }
        return hits;
    }

    // A miss reads RAM and saves a copy: slot 0 first, then slot 1, and so on, then slot 0 again.
    // Return the number of misses. The example returns 4.
    public int countMisses(int[] requests, int slots) {
        return requests.length - countHits(requests, slots);
    }

    // A hit takes 1 tick and a miss takes 10 ticks. Return the ticks of all requests.
    // The example returns 42.
    public int accessTicks(int[] requests, int slots) {
        return countHits(requests, slots) * 1 + countMisses(requests, slots) * 10;
    }
}
