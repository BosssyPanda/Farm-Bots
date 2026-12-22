public class Strategy {
    // Dimensionality reduction makes fewer features. Merging is 1 way.
    // New column j is the mean of old columns 2 * j and 2 * j + 1.
    // Another way, projection, mixes all columns into a few new ones.
    // PCA is 1 such method. Its maths is beyond this course.
    public int[] mergePairs(int[] row) {
        int[] merged = new int[row.length / 2];
        for (int j = 0; j < ________; j++) {
            merged[j] = (row[2 * j] + row[________]) / ________;
        }
        return merged;
    }
}
