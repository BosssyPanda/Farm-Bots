public class Strategy {
    public int freeSpace(int[] sizes, int capacity) {
        int used = 0;
        for (int i = 0; i < sizes.length; i++) {
            if (used + sizes[i] ________ capacity) {
                used = ________ + sizes[i];
            }
        }
        return capacity - ________;
    }
}
