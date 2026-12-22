public class Strategy {
    public void run(Drone drone, Farm farm) {
        Strip first = new Strip(Crop.WHEAT, Crop.CORN);
        Strip second = new Strip(Crop.CORN, Crop.WHEAT);
        first.sow(drone);
        second.sow(drone);
    }
}
