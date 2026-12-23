public class Strategy {
    public int firstRefused(int[] wants, int free) {
        int left = free;
        for (int i = 0; i < wants.length; i++) {
            if (wants[i] ________ left) {
                return ________;
            }
            left = left - wants[i];
        }
        return -1;
    }
}
