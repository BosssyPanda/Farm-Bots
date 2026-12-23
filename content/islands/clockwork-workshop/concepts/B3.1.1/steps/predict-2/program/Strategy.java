public class Strategy {
    public int test() {
        Bin north = new Bin();
        Bin south = new Bin();
        north.add(6);
        south.add(2);
        north.add(1);
        south.add(3);
        return north.count() * 10 + south.count();
    }
}
