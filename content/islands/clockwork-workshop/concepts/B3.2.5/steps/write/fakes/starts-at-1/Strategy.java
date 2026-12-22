public class Strategy implements Listener {
    public void heard(Drone drone) { drone.moveEast(); }
    public void run(Drone drone, Farm farm) {
        Bell bell = new Bell();
        bell.addListener(this);
        bell.addListener(this);
        bell.ring(drone);
    }
}
