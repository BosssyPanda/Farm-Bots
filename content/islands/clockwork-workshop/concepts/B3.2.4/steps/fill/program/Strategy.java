public class Strategy {
    public void run(Drone drone, Farm farm) {
        new Loader(drone).run();
        new Loader(drone).run();
    }
}
