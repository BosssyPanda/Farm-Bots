public class Strategy {
    public int cropYield(int water) {
        return water + water + 1;
    }

    public int totalYield(int maxWater) {
        int total = 0;
        int level = maxWater;
        while (level >= 0) {
            total += cropYield(level);
            level--;
        }
        return total;
    }
}
