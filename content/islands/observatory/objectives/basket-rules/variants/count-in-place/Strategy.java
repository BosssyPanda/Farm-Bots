public class Strategy {
    public int together(int[][] baskets, int a, int b) {
        int count = 0;
        for (int i = 0; i < baskets.length; i++) {
            boolean hasA = false;
            boolean hasB = false;
            for (int j = 0; j < baskets[i].length; j++) {
                if (baskets[i][j] == a) {
                    hasA = true;
                }
                if (baskets[i][j] == b) {
                    hasB = true;
                }
            }
            if (hasA && hasB) {
                count++;
            }
        }
        return count;
    }

    public int confidence(int[][] baskets, int a, int b) {
        int withA = 0;
        int both = 0;
        for (int i = 0; i < baskets.length; i++) {
            boolean hasA = false;
            boolean hasB = false;
            for (int j = 0; j < baskets[i].length; j++) {
                if (baskets[i][j] == a) {
                    hasA = true;
                }
                if (baskets[i][j] == b) {
                    hasB = true;
                }
            }
            if (hasA) {
                withA++;
                if (hasB) {
                    both++;
                }
            }
        }
        return 100 * both / withA;
    }
}
