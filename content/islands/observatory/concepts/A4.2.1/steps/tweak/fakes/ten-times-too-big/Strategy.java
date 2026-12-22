public class Strategy {
    // Rescaling, also called normalization, puts every feature on the same range.
    // Without it, big numbers (sun, 0 to 5000) drown small ones (rain, 0 to 50).
    // Standardization shifts and resizes: mean 0, spread (standard deviation) 1.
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
            scaled[i] = (readings[i] - min) * /*<edit>*/1000/*</edit>*/ / (max - min);
        }
        return scaled;
    }
}
