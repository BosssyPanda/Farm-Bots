// The farm calls this file. You do not change it.
public class Strategy {
    // Two loaders share one depot. For each i, loader loaders[i] (0 is the first, anything else the second) runs units[i].
    // Return {what the first loader moved, what the second moved, what the depot has left}.
    // workDay(10, {0, 1}, {4, 9}) is {4, 6, 0}: the second loader gets only the 6 that were left.
    public int[] workDay(int fuel, int[] loaders, int[] units) {
        Depot depot = new Depot(fuel);
        Loader first = new Loader(depot);
        Loader second = new Loader(depot);
        for (int i = 0; i < loaders.length; i++) {
            Loader loader;
            if (loaders[i] == 0) {
                loader = first;
            } else {
                loader = second;
            }
            loader.run(units[i]);
        }
        int[] report = new int[3];
        report[0] = first.moved();
        report[1] = second.moved();
        report[2] = depot.left();
        return report;
    }
}
