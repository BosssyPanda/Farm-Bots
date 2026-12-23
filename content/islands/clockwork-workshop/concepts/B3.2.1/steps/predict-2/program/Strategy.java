public class Strategy {
    public int test() {
        Vehicle v = new Vehicle(3);
        Truck t = new Truck(5, 2);
        return v.distance(4) + t.distance(4);
    }
}
