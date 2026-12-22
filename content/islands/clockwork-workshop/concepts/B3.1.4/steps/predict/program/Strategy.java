public class Strategy {
    public int test() {
        Tractor red = new Tractor("Red", 7);
        Tractor dot = new Tractor("Dot");
        return red.fuel() + dot.fuel();
    }
}
