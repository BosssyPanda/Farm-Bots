public class Strategy {
    // k-means repeats assign and update until nothing changes. You choose k:
    // too few groups hide differences, and too many split alike points apart.
    // Update: each centre moves to the mean of the points in its group.
    public int[] update(int[] points, int[] groups, int k) {
        int[] centres = new int[________];
        for (int g = 0; g < k; g++) {
            int sum = 0;
            int count = 0;
            for (int i = 0; i < points.length; i++) {
                if (groups[i] == ________) {
                    sum = sum + points[i];
                    count++;
                }
            }
            centres[g] = sum / ________;
        }
        return centres;
    }
}
