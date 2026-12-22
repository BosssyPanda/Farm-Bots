public class Strategy {
    // Confidence of the rule a to b: the percent of the baskets with a that also hold b.
    public int rule(int[][] baskets, int a, int b) {
        int withA = 0;
        int both = 0;
        for (int i = 0; i < baskets.length; i++) {
            if (holds(baskets[i], a)) {
                withA++;
                if (holds(baskets[i], b)) {
                    both++;
                }
            }
        }
        return both * 100 / withA;
    }
    public boolean holds(int[] basket, int item) {
        for (int j = 0; j < basket.length; j++) {
            if (basket[j] == item) {
                return true;
            }
        }
        return false;
    }
}
