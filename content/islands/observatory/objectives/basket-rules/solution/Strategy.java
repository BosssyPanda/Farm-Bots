public class Strategy {
    // True when the basket holds the item.
    public boolean holds(int[] basket, int item) {
        for (int i = 0; i < basket.length; i++) {
            if (basket[i] == item) {
                return true;
            }
        }
        return false;
    }

    // Each row of baskets is one market basket: the item numbers in it. Return how many baskets hold both item a and item b.
    // together({{1, 2}, {1, 3}, {1, 2, 3}, {2}}, 1, 2) is 2.
    public int together(int[][] baskets, int a, int b) {
        int count = 0;
        for (int i = 0; i < baskets.length; i++) {
            if (holds(baskets[i], a) && holds(baskets[i], b)) {
                count++;
            }
        }
        return count;
    }

    // Return the percentage of the baskets that hold a which also hold b: together * 100 / (baskets that hold a),
    // as a whole number with the fraction dropped. confidence({{1, 2}, {1, 3}, {1, 2, 3}, {2}}, 1, 2) is 66.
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
