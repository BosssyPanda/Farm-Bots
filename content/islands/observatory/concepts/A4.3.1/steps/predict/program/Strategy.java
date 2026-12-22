public class Strategy {
    // An error is how far a harvest is from the line. Squared means multiplied by itself.
    // Least squares picks the line whose squared errors add up to the smallest total.
    // slope = (n * sum(x * y) - sum(x) * sum(y)) / (n * sum(x * x) - sum(x) * sum(x))
    // x is the rain and y is the harvest of each of the n seasons.
    public int slope(int[] rain, int[] harvest) {
        int n = rain.length;
        int sumX = 0;
        int sumY = 0;
        int sumXY = 0;
        int sumXX = 0;
        for (int i = 0; i < n; i++) {
            sumX = sumX + rain[i];
            sumY = sumY + harvest[i];
            sumXY = sumXY + rain[i] * harvest[i];
            sumXX = sumXX + rain[i] * rain[i];
        }
        return (n * sumXY - sumX * sumY) / (n * sumXX - sumX * sumX);
    }
}
