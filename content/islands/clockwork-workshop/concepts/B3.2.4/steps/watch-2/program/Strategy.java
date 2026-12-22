public class Strategy {
    public void run(Drone drone, Farm farm) {
        Meter shared = new Meter();
        new Loader(shared).run(drone);
        new Loader(shared).run(drone);
        new Loader(shared).run(drone);
    }
}
