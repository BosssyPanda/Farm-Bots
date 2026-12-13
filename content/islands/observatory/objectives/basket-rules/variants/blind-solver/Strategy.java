public class Strategy {
    private boolean holds(int[] basket, int item) {
        for (int i = 0; i < basket.length; i++) {
            if (basket[i] == item) {
                return true;
            }
        }
        return false;
    }

    public int together(int[][] baskets, int a, int b) {
        int count = 0;
        for (int i = 0; i < baskets.length; i++) {
            if (holds(baskets[i], a) && holds(baskets[i], b)) {
                count++;
            }
        }
        return count;
    }

    public int confidence(int[][] baskets, int a, int b) {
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
}
