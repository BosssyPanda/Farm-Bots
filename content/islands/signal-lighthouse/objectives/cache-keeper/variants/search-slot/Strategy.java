public class Strategy {
    public int countHits(int[] requests, int slots) {
        int[] cache = new int[slots];
        int next = 0;
        int hits = 0;
        for (int request : requests) {
            int where = -1;
            for (int slot = 0; slot < slots; slot++) {
                if (cache[slot] == request) {
                    where = slot;
                }
            }
            if (where >= 0) {
                hits = hits + 1;
            } else {
                cache[next] = request;
                next++;
                if (next == slots) {
                    next = 0;
                }
            }
        }
        return hits;
    }

    public int countMisses(int[] requests, int slots) {
        int misses = 0;
        misses = requests.length - countHits(requests, slots);
        return misses;
    }

    public int accessTicks(int[] requests, int slots) {
        int hits = countHits(requests, slots);
        int ticks = hits;
        ticks = ticks + (requests.length - hits) * 10;
        return ticks;
    }
}
