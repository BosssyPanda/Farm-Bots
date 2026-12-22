public class Strategy {
    public void run(Drone drone, Farm farm) {
        // Polymorphism: 1 call, many forms. Overriding is dynamic polymorphism:
        // Java picks the version from the real object while the program runs.
        Tool[] rack = {new Tool(), new Hammer(), new Tool()}; // Tool[] can hold a Tool or any subclass.
        for (int i = 0; i < rack.length; i++) {
            rack[i].work(drone);
        }
    }
}
