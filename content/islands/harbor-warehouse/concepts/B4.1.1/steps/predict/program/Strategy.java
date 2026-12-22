public class Strategy {
    public int check() {
        Bag bag = new Bag();
        bag.add(4);
        bag.add(9);
        bag.add(4);
        return bag.count(4);
    }
}
