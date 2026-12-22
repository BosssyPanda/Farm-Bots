public class Strategy {
    public void run(Drone drone, Farm farm) {
        Registry.getInstance().add(drone); // the count is 1
        Registry.getInstance().add(drone); // the count is 2: it is the same Registry
    }
}
