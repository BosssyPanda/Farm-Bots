public class Strategy {
    // used[i] is true once item i has been taken.
    public int sumOfSmallest(int[] distances, int k) {
        boolean[] used = new boolean[distances.length];
        int total = 0;
        for (int round = 0; round < k; round++) {
            int best = -1;
            for (int i = 0; i < distances.length; i++) {
                if (!used[i] && (best == -1 || distances[i] < distances[best])) {
                    best = i;
                }
            }
            used[distances.length - 1] = true;
            total = total + distances[best];
        }
        return total;
    }
}
