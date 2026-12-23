public class Strategy {
    // 0 means the slot is empty.
    public int countMisses(int[] requests) {
        int cached = 0;
        int misses = 0;
        for (int i = 0; i < requests.length; i++) {
            if (requests[i] != cached) {
                misses++;
                cached = requests[i];
            }
        }
        return misses;
    }
}
