public class Strategy {
    public int wastedPolls(int[] signal, int interval) {
        int wasted = 0;
        for (int t = 0; t < signal.length; t++) {
            if (t % interval == 0 && signal[t] == 0) {
                wasted++;
            }
        }
        return wasted;
    }
}
