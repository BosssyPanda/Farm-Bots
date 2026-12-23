public class Strategy {
    public int featuresFor(int steps, int limit) {
        int cells = 1;
        int features = 0;
        while (cells <= limit) {
            cells = cells * steps;
            features++;
        }
        return features;
    }
}
