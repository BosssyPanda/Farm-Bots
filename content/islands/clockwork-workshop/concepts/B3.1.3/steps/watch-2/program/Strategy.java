public class Strategy {
    public void run(Drone drone, Farm farm) {
        Stall a = new Stall();
        Stall b = new Stall();
        a.sow(drone, Crop.WHEAT);
        Stall.setPrice(3);
        b.sow(drone, Crop.CORN);
    }
}
