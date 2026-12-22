public class Strategy {
    // A cache keeps copies of recent addresses. A hit finds the address in the cache.
    // A miss reads RAM and replaces the oldest copy. 0 means an empty slot.
    public int countHits(int[] requests, int slots) {
        int[] cache = new int[slots];
        int next = 0;
        int hits = 0;
        for (int i = 0; i < requests.length; i++) {
            boolean found = false;
            for (int slot = 0; slot < slots; slot++) {
                if (cache[slot] == requests[i]) {
                    found = ________;
                }
            }
            if (found) {
                hits++;
            } else {
                cache[________] = requests[i];
                next = (next + 1) % ________;
            }
        }
        return hits;
    }
}
