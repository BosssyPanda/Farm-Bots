public class Truck {
    private Tank tank;
    public Truck() { tank = new Tank(); }
    public void load(int n) { tank.add(n); }
    public int level() { return tank.level(); }
}
