public class Strategy {
    // A linear search traverses the array element by element, from index 0, until it finds the target.
    // == tests whether 2 numbers are equal. find gets drone only so Bossy can walk.
    public void run(Drone drone, Farm farm) {
        int[] prices = {12, 7, 30, 18, 25};
        int index = find(drone, prices, 18);
        drone.watch("index", index);
    }

    public int find(Drone drone, int[] prices, int target) {
        for (int i = 0; i < prices.length; i++) {
            drone.watch("price", prices[i]);
            if (prices[i] == target) {
                drone.plant(Crop.CORN);
                return i;
            }
            drone.moveEast();
        }
        // -1 means the target is not in the array.
        return -1;
    }
}
