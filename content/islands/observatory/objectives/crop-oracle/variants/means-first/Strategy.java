public class Strategy {
    public double mean(int[] values) {
        double sum = 0;
        for (int i = 0; i < values.length; i++) {
            sum = sum + values[i];
        }
        return sum / values.length;
    }

    public double slope(int[] rain, int[] harvest) {
        double meanX = mean(rain);
        double meanY = mean(harvest);
        double top = 0;
        double bottom = 0;
        for (int i = 0; i < rain.length; i++) {
            top = top + (rain[i] - meanX) * (harvest[i] - meanY);
            bottom = bottom + (rain[i] - meanX) * (rain[i] - meanX);
        }
        return top / bottom;
    }

    public double intercept(int[] rain, int[] harvest) {
        return mean(harvest) - slope(rain, harvest) * mean(rain);
    }

    public double predict(int[] rain, int[] harvest, int nextRain) {
        return slope(rain, harvest) * nextRain + intercept(rain, harvest);
    }
}
