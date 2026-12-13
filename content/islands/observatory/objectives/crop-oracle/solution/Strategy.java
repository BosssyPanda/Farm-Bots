public class Strategy {
    // The slope of the least-squares line harvest = slope * rain + intercept. With n pairs, x the rain values and
    // y the harvests: (n * sum(x * y) - sum(x) * sum(y)) / (n * sum(x * x) - sum(x) * sum(x)).
    // rain {1, 2, 3} and harvest {5, 7, 9} give 2.0.
    public double slope(int[] rain, int[] harvest) {
        double n = rain.length;
        double sumX = 0;
        double sumY = 0;
        double sumXY = 0;
        double sumXX = 0;
        for (int i = 0; i < rain.length; i++) {
            sumX = sumX + rain[i];
            sumY = sumY + harvest[i];
            sumXY = sumXY + rain[i] * harvest[i];
            sumXX = sumXX + rain[i] * rain[i];
        }
        return (n * sumXY - sumX * sumY) / (n * sumXX - sumX * sumX);
    }

    // The intercept of the same line: (sum(y) - slope * sum(x)) / n, with the sums as doubles.
    // rain {1, 2, 3} and harvest {5, 7, 9} give 3.0.
    public double intercept(int[] rain, int[] harvest) {
        double sumX = 0;
        double sumY = 0;
        for (int i = 0; i < rain.length; i++) {
            sumX = sumX + rain[i];
            sumY = sumY + harvest[i];
        }
        return (sumY - slope(rain, harvest) * sumX) / rain.length;
    }

    // The harvest the line predicts for nextRain: slope * nextRain + intercept.
    // rain {1, 2, 3}, harvest {5, 7, 9} and nextRain 10 give 23.0.
    public double predict(int[] rain, int[] harvest, int nextRain) {
        return slope(rain, harvest) * nextRain + intercept(rain, harvest);
    }
}
