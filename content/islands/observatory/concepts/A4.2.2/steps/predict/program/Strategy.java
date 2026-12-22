public class Strategy {
    // The next filter score for 1 feature needs 3 sums over all seasons.
    // This method works out 1 of them: the sum of x * y.
    // Filter methods score each feature alone. Wrapper methods train a model on groups of features.
    // Embedded methods pick features while the model trains.
    public int sumOfProducts(int[] x, int[] y) {
        int sum = 0;
        for (int i = 0; i < x.length; i++) {
            sum = sum + x[i] * y[i];
        }
        return sum;
    }
}
