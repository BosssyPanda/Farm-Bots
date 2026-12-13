public class Strategy {
    public double slope(int[] rain, int[] harvest) {
        double n = rain.length;
        double sumX = 0;
        double sumY = 0;
        double sumXY = 0;
        double sumXX = 0;
        for (int i = 0; i < rain.length; i++) {
            sumX = sumX + rain[i];
            sumY = sumY + harvest[i];
            sumXY = sumXY + (double) rain[i] * harvest[i];
            sumXX = sumXX + (double) rain[i] * rain[i];
        }
        return (n * sumXY - sumX * sumY) / (n * sumXX - sumX * sumX);
    }

    public double intercept(int[] rain, int[] harvest) {
        double n = rain.length;
        double sumX = 0;
        double sumY = 0;
        for (int i = 0; i < rain.length; i++) {
            sumX = sumX + rain[i];
            sumY = sumY + harvest[i];
        }
        double m = slope(rain, harvest);
        return (sumY - m * sumX) / n;
    }

    public double predict(int[] rain, int[] harvest, int nextRain) {
        return slope(rain, harvest) * nextRain + intercept(rain, harvest);
    }
}
