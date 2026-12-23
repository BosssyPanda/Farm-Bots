public class Strategy {
    public int onSecond(int[] sizes, int capacity) {
        int used = 0;
        int second = 0;
        for (int i = 0; i < sizes.length; i++) {
            if (used + sizes[i] <= capacity) {
                used = used + sizes[i];
            } else {
                second++;
            }
        }
        return second;
    }
}
