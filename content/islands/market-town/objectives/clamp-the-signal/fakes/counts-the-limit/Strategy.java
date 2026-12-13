public class Strategy {
    public int clamp(int[] signal) {
        int changed = 0;
        for (int i = 0; i < signal.length; i++) {
            if (signal[i] >= 2000) {
                signal[i] = 2000;
                changed++;
            } else if (signal[i] <= -2000) {
                signal[i] = -2000;
                changed++;
            }
        }
        return changed;
    }
}
