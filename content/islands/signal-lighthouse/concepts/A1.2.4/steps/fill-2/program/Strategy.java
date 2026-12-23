public class Strategy {
    public boolean outputOf(int row) {
        boolean a = row / 4 == 1;
        boolean b = row / ________ % 2 == 1;
        boolean c = row % ________ == 1;
        return a ________ (b || c);
    }
}
