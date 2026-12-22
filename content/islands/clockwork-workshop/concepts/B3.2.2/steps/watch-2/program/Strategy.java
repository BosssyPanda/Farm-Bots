public class Strategy {
    public void run(Drone drone, Farm farm) {
        Tool[] rack = {new Hammer(), new Tool(), new Saw(), new Tool()};
        for (int i = 0; i < rack.length; i++) {
            rack[i].work(drone);
        }
    }
}
