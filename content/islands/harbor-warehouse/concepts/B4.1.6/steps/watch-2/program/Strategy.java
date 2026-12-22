public class Strategy {
    public void run(Drone drone, Farm farm) {
        // This hash function reads only the first letter: P is code 80, and 80 % 6 is 2.
        int pearBucket = "PEAR".charAt(0) % 6;
        int plumBucket = "PLUM".charAt(0) % 6;
        drone.watch("PEAR", pearBucket);
        drone.watch("PLUM", plumBucket);
        for (int i = 0; i < pearBucket; i++) {
            drone.moveEast();
        }
        drone.plant(Crop.PUMPKIN);
        if (pearBucket == plumBucket) {
            drone.moveEast();
        }
        drone.plant(Crop.CORN);
    }
}
