public class Strategy {
    public void run(Drone drone, Farm farm) {
        // A hash table stores each key in a bucket. A hash function picks the bucket:
        // add up the character codes of the letters ('A' is 65), then take the remainder.
        String key = "FIG";
        int sum = 0;
        for (int i = 0; i < key.length(); i++) {
            sum = sum + key.charAt(i);
        }
        // % gives the remainder on dividing by 8, so the bucket is a number from 0 to 7.
        int bucket = sum % 8;
        drone.watch("sum", sum);
        drone.watch("bucket", bucket);
        for (int i = 0; i < bucket; i++) {
            drone.moveEast();
        }
        drone.plant(Crop.WHEAT);
    }
}
