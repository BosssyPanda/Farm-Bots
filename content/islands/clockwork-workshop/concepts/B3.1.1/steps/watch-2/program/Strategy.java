public class Strategy {
    public void run(Drone drone, Farm farm) {
        Bag first = new Bag();
        Bag second = new Bag();
        drone.watch("first bag", first.load(3));
        drone.watch("second bag", second.load(2));
        first.sow(drone, Crop.WHEAT);
        second.sow(drone, Crop.CORN);
    }
}
