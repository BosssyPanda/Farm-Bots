public class Strategy {
    public int total(int[] readings) {
        int last = 0;
        int sum = 0;
        for (int i = 0; i < readings.length; i++) {
            if (readings[i] != -1) {
                last = readings[i];
            }
            sum = sum + last;
        }
        return sum;
    }
}
