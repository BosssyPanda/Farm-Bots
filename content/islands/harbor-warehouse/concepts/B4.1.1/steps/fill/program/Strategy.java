public class Strategy {
    public int check() {
        Bag bag = new Bag();
        bag.add(5);
        bag.add(8);
        bag.add(5);
        return bag.count(5);
    }
}
