public class Strategy {
    // Association rule mining looks for items that appear together.
    // int[][] is an array of arrays. Each row is 1 basket: baskets[i] is basket i.
    // Support is how often items appear together: the number of baskets with both,
    // or that number as a share of all baskets. This code finds those baskets.
    public void run(Drone drone, Farm farm) {
        int[][] baskets = {{1, 2}, {1, 3}, {1, 2, 3}, {2}};
        for (int i = 0; i < baskets.length; i++) {
            if (holds(baskets[i], 1) && holds(baskets[i], 2)) {
                drone.plant(Crop.CORN);
            }
            drone.moveEast();
        }
    }

    // True when the basket holds the item. j is the index of an element in the row.
    public boolean holds(int[] basket, int item) {
        for (int j = 0; j < basket.length; j++) {
            if (basket[j] == item) {
                return true;
            }
        }
        return false;
    }
}
