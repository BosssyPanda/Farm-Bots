public class Registry {
    private ________ Registry instance;
    private int total;
    ________ Registry() {
    }
    public static Registry getInstance() {
        if (instance == ________) {
            instance = new Registry();
        }
        return instance;
    }
    public void add(Drone drone) {
        total = total + 1;
        drone.watch("count", total);
        drone.moveEast();
    }
}
