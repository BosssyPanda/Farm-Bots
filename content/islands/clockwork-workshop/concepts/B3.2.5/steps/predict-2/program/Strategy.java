public class Strategy {
    public int test(int a, int b) {
        SeedFactory factory = new SeedFactory();
        return factory.make(a).bushels() * 10 + factory.make(b).bushels();
    }
}
