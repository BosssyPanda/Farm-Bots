public class Strategy {
    // k-means, in the update part, a centre moves to the mean of the points in its group.
    // The mean is the sum of the points divided by how many there are.
    public int mean(int[] points, int[] groups, int g) {
        int sum = 0;
        int count = 0;
        for (int i = 0; i < points.length; i++) {
            if (groups[i] == g) {
                sum = sum + points[i];
                count++;
            }
        }
        return sum / count;
    }
}
