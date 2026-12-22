public class Strategy {
    public String test(String name) {
        Tractor dot = new Tractor(name);
        return dot.describe();
    }
}
