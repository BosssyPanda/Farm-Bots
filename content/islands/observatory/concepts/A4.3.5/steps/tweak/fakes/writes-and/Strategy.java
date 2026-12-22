public class Strategy {
    // Support: how many baskets hold the items together.
    // A strong rule does not prove a cause: umbrellas and boots sell together because of rain.
    public int together(int[][] baskets, int a, int b) {
        int count = 0;
        for (int i = 0; i < baskets.length; i++) {
            if (holds(baskets[i], a) /*<edit>*/and/*</edit>*/ holds(baskets[i], b)) {
                count++;
            }
        }
        return count;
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
