public class Strategy {
    public int test() {
        Silo a = new Silo(9, 2);
        Silo b = new Silo(4, 3);
        return a.room() - b.room();
    }
}
