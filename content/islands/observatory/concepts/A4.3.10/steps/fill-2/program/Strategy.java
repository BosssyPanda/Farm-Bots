public class Strategy {
    public int meanError(int[] real, int[] guess) {
        int total = 0;
        for (int i = 0; i < real.length; i++) {
            int off = real[i] - ________;
            total = total + off * ________;
        }
        return total / ________;
    }
}
