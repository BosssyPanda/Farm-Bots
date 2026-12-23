public class Strategy {
    public int test() {
        Tally t = new Tally();
        t.add(7);
        t.add(7);
        t.add(12);
        t.add(7);
        t.remove(7);
        return t.count(7) * 10 + t.count(12);
    }
}
