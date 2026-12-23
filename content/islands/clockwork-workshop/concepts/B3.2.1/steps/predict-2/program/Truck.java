public class Truck extends Vehicle {
    private int load;
    public Truck(int speed, int load) {
        super(speed);
        this.load = load;
    }
    @Override
    public int distance(int hours) { return super.distance(hours) - load; }
}
