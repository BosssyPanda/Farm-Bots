public class Strategy {
    public boolean stalls(int[] signal, int handlerTicks) {
        int busy = 0;
        for (int t = 0; t < signal.length; t++) {
            if (signal[t] == 1) {
                busy = busy + ________;
            }
        }
        return busy ________ signal.length;
    }
}
