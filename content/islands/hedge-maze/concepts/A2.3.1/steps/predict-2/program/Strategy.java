public class Strategy {
    public int firstBad(int[] parts) {
        for (int i = 0; i < parts.length; i++) {
            if (parts[i] < 0 || parts[i] > 255) {
                return i;
            }
        }
        return -1;
    }
}
