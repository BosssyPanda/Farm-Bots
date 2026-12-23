public class Strategy {
    public int ticks(int[] requests) {
        int cached = 0;
        int misses = 0;
        for (int i = 0; i < requests.length; i++) {
            if (requests[i] ________ cached) {
                misses++;
                cached = ________;
            }
        }
        return requests.length + 19 * ________;
    }
}
