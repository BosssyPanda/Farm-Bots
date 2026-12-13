import java.util.ArrayList;

public class Strategy {
    public int[] clean(int[] readings) {
        ArrayList<Integer> kept = new ArrayList<Integer>();
        for (int i = 0; i < readings.length; i++) {
            if (readings[i] >= 0 && readings[i] <= 100) {
                kept.add(readings[i]);
            }
        }
        int[] result = new int[kept.size()];
        for (int i = 0; i < kept.size(); i++) {
            result[i] = kept.get(i);
        }
        return result;
    }

    public int[] fillGaps(int[] readings) {
        int sum = 0;
        int good = 0;
        int i = 0;
        while (i < readings.length) {
            if (readings[i] != -1) {
                sum = sum + readings[i];
                good++;
            }
            i++;
        }
        int mean = sum / good;
        int[] filled = new int[readings.length];
        for (int j = 0; j < readings.length; j++) {
            filled[j] = readings[j];
            if (readings[j] == -1) {
                filled[j] = mean;
            }
        }
        return filled;
    }

    public int smallest(int[] values) {
        int min = values[0];
        for (int i = 1; i < values.length; i++) {
            if (values[i] < min) {
                min = values[i];
            }
        }
        return min;
    }

    public int largest(int[] values) {
        int max = values[0];
        for (int i = 1; i < values.length; i++) {
            if (values[i] > max) {
                max = values[i];
            }
        }
        return max;
    }

    public int[] rescale(int[] readings) {
        int min = smallest(readings);
        int range = largest(readings) - min;
        int[] scaled = new int[readings.length];
        for (int i = 0; i < readings.length; i++) {
            if (range != 0) {
                scaled[i] = (readings[i] - min) * 100 / range;
            }
        }
        return scaled;
    }
}
