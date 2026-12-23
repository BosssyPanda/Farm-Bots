public class Strategy {
    public int trueRows() {
        boolean[] a = {false, false, true, true};
        boolean[] b = {false, true, false, true};
        int on = 0;
        for (int row = 0; row < 4; row++) {
            if (!a[row] || b[row]) {
                on++;
            }
        }
        return on;
    }
}
