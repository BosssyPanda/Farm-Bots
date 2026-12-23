public class Strategy {
    public int cacheHits(int[] asked) {
        boolean[] cached = new boolean[10];
        int hits = 0;
        for (int i = 0; i < asked.length; i++) {
            if (cached[asked[i]]) {
                hits++;
            } else {
                cached[asked[i]] = true;
            }
        }
        return hits;
    }
}
