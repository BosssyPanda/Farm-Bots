public class Strategy {
    // A double keeps decimals. An int drops them when it divides.
    // Least squares slope: (n * sum(x * y) - sum(x) * sum(y)) / (n * sum(x * x) - sum(x) * sum(x)).
    public double slope(int[] rain, int[] harvest) {
        /*<edit>*/double/*</edit>*/ n = rain.length;
        int sumX = 0;
        int sumY = 0;
        int sumXY = 0;
        int sumXX = 0;
        for (int i = 0; i < rain.length; i++) {
            sumX = sumX + rain[i];
            sumY = sumY + harvest[i];
            sumXY = sumXY + rain[i] * harvest[i];
            sumXX = sumXX + rain[i] * rain[i];
        }
        return (n * sumXY - sumX * sumY) / (n * sumXX - sumX * sumX);
    }
}
