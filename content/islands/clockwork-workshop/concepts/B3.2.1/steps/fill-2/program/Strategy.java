public class Strategy {
    public int test(int rows) {
        return new Shear().cut(rows);
    }
}
