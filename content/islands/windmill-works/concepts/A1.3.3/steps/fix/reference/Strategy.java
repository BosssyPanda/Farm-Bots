public class Strategy {
    public int[] fcfsWait(int[] minutes) {
        int[] waits = new int[minutes.length];
        int clock = 0;
        for (int i = 0; i < minutes.length; i++) {
            waits[i] = clock;
            clock = clock + minutes[i];
        }
        return waits;
    }
}
