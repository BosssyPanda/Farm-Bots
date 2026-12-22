public class Strategy {
    public void run(Drone drone, Farm farm) {
        Gear gear = new Gear(3);
        drone.watch("teeth", gear.getTeeth());
        drone.moveEast();
        drone.plant(Crop.WHEAT);
    }
}
