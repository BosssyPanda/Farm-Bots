public class Strategy {
    public int workDay() {
        Depot depot = new Depot();
        Loader first = new Loader(depot);
        Loader second = new Loader(depot);
        first.run(4);
        return second.run(3);
    }
}
