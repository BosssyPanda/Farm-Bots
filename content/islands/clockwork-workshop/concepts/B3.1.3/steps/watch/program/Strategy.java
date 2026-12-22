public class Strategy {
    public void run(Drone drone, Farm farm) {
        Robot a = new Robot();
        Robot b = new Robot();
        drone.watch("a serial", a.serial());
        drone.watch("b serial", b.serial());
        drone.watch("built", Robot.built());
        drone.moveEast();
        drone.plant(Crop.WHEAT);
    }
}
