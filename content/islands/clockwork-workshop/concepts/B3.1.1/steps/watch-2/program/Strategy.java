public class Strategy {
    public void run(Drone drone, Farm farm) {
        Bag first = new Bag();
        Bag second = new Bag();
        first.load(3);
        second.load(2);
        drone.watch("first bag", first.seeds());
        drone.watch("second bag", second.seeds());
        first.sow(drone, Crop.WHEAT);
        second.sow(drone, Crop.CORN);
    }
}
