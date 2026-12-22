public class Strategy {
    public void run(Drone drone, Farm farm) {
        double value = learn(2.0, 12.0, 12.0, 0.25, 0.5);
        for (int i = 0; i < value; i++) {
            drone.moveEast();
        }
        drone.plant(Crop.CORN);
        double next = learn(4.0, 4.0, 4.0, 0.5, 0.5);
        for (int i = 0; i < next; i++) {
            drone.moveEast();
        }
        drone.plant(Crop.WHEAT);
    }

    // Return the new value of an action: old nudged toward reward + discount * bestNext.
    public double learn(double old, double reward, double bestNext, double rate, double discount) {
        //<edit>
        return old * (1 - rate) + rate * (reward + discount * bestNext);
        //</edit>
    }
}
