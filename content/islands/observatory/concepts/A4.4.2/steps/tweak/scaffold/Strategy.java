public class Strategy {
    // accessGap returns the largest percent minus the smallest percent.
    // The search for the largest starts too high, so no value can replace it.
    public int accessGap(int[] access) {
        int most = /*<edit>*/100/*</edit>*/;
        int least = 100;
        for (int i = 0; i < access.length; i++) {
            if (access[i] > most) {
                most = access[i];
            }
            if (access[i] < least) {
                least = access[i];
            }
        }
        return most - least;
    }
}
