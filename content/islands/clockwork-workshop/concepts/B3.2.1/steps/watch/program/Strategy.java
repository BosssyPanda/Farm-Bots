public class Strategy {
    public void run(Drone drone, Farm farm) {
        Machine machine = new Machine();
        machine.work(drone); // moves Bossy 1 tile east
        Press press = new Press();
        press.work(drone); // moves Bossy 1 tile east, then plants wheat
    }
}
