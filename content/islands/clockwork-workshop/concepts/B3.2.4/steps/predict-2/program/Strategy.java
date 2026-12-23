public class Strategy {
    public int test() {
        Truck a = new Truck();
        Truck b = new Truck();
        a.load(5);
        b.load(2);
        a.load(1);
        return a.level() * 10 + b.level();
    }
}
