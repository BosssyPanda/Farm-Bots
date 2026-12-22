public class Strategy {
    public void run(Drone drone, Farm farm) {
        Sower sower = new Sower();
        sower.sow(drone);
        sower.work(drone);
        sower.sow(drone);
        sower.work(drone);
        sower.sow(drone);
    }
}
