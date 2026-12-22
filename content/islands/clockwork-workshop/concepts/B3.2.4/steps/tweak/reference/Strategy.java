public class Strategy {
    public int workDay(int a, int b) {
        Depot depot = new Depot();
        Depot other = new Depot();
        new Loader(depot).run(a);
        return new Loader(/*<edit>*/depot/*</edit>*/).run(b);
    }
}
