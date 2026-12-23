public class Strategy {
    public int bothHigh(int[] wind, int[] heat, int limit) {
        int count = 0;
        for (int i = 0; i < wind.length; i++) {
            if (wind[i] > limit && heat[i] > limit) {
                count++;
            }
        }
        return count;
    }
}
