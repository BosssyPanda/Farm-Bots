public class Strategy {
    public int clamp(int[] signal) {
        int changed = 0;
        for (int i = 0; i < signal.length; i++) {
            int clamped = Math.max(-2000, Math.min(2000, signal[i]));
            if (clamped != signal[i]) {
                signal[i] = clamped;
                changed++;
            }
        }
        return changed;
    }
}
