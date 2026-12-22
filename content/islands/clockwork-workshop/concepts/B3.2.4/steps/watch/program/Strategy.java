public class Strategy {
    public void run(Drone drone, Farm farm) {
        new Loader(drone).run(); // the count is 1 and Bossy is at x = 1
        new Loader(drone).run(); // the count is 1 again, a new Meter, and Bossy is at x = 2
    }
}
