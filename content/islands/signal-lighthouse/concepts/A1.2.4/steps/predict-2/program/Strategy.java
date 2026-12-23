public class Strategy {
    public int onRows() {
        int on = 0;
        for (int row = 0; row < 8; row++) {
            boolean a = row / 4 == 1;
            boolean b = row / 2 % 2 == 1;
            boolean c = row % 2 == 1;
            if ((a && !b) || c) {
                on++;
            }
        }
        return on;
    }
}
