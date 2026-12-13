public class Strategy {
    public int clamp(int[] signal) {
        int[] copy = new int[signal.length];
        int changed = 0;
        for (int i = 0; i < signal.length; i++) {
            copy[i] = signal[i];
            if (copy[i] > 2000) {
                copy[i] = 2000;
                changed++;
            } else if (copy[i] < -2000) {
                copy[i] = -2000;
                changed++;
            }
        }
        return changed;
    }
}
