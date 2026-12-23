public class Bin {
    private int crates;
    public void add(int n) {
        crates = crates + n;
    }
    public void remove(int n) {
        crates = crates - n;
    }
    public int count() {
        return crates;
    }
}
