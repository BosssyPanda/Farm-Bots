public class Strategy {
    public int test() {
        Pond pond = new Pond();
        Bucket first = new Bucket(pond);
        Bucket second = new Bucket(________);
        first.dip(3);
        return second.dip(4);
    }
}
