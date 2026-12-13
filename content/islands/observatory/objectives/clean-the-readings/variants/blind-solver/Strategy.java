public class Strategy {
    public int[] clean(int[] readings) {
        int count = 0;
        for (int i = 0; i < readings.length; i++) {
            if (readings[i] >= 0 && readings[i] <= 100) {
                count++;
            }
        }
        int[] kept = new int[count];
        int next = 0;
        for (int i = 0; i < readings.length; i++) {
            if (readings[i] >= 0 && readings[i] <= 100) {
                kept[next] = readings[i];
                next++;
            }
        }
        return kept;
    }

    public int[] fillGaps(int[] readings) {
        int sum = 0;
        int count = 0;
        for (int i = 0; i < readings.length; i++) {
            if (readings[i] != -1) {
                sum = sum + readings[i];
                count++;
            }
        }
        int mean = sum / count;
        int[] filled = new int[readings.length];
        for (int i = 0; i < readings.length; i++) {
            if (readings[i] == -1) {
                filled[i] = mean;
            } else {
                filled[i] = readings[i];
            }
        }
        return filled;
    }

    public int[] rescale(int[] readings) {
        int min = readings[0];
        int max = readings[0];
        for (int i = 1; i < readings.length; i++) {
            if (readings[i] < min) {
                min = readings[i];
            }
            if (readings[i] > max) {
                max = readings[i];
            }
        }
        int[] scaled = new int[readings.length];
        if (max == min) {
            return scaled;
        }
        for (int i = 0; i < readings.length; i++) {
            scaled[i] = (readings[i] - min) * 100 / (max - min);
        }
        return scaled;
    }
}
