public class Strategy {
    public int[] fcfsWait(int[] minutes) {
        int[] waits = new int[minutes.length];
        int clock = 0;
        for (int i = 0; i < minutes.length; i++) {
            clock = clock + minutes[i];
            waits[i] = clock - minutes[i];
        }
        return waits;
    }
}
