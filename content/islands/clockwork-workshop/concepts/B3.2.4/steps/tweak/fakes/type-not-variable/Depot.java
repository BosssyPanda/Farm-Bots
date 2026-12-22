public class Depot {
    private int fuel = 10;
    public int take(int wanted) {
        fuel = fuel - wanted;
        return fuel;
    }
}
