public class Strategy {
    public int newCentre(int[] points, int c0, int c1) {
        int sum = 0;
        int count = 0;
        for (int i = 0; i < points.length; i++) {
            if (Math.abs(points[i] - c1) < Math.abs(points[i] - c0)) {
                sum = sum + points[i];
                count++;
            }
        }
        return sum / count;
    }
}
