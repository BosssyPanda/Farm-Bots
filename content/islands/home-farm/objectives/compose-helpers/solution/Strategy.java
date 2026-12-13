public class Strategy {
    public int cropYield(int water) {
        return water * 2 + 1;
    }

    public int totalYield(int maxWater) {
        int total = 0;
        for (int level = 0; level <= maxWater; level++) {
            total = total + cropYield(level);
        }
        return total;
    }
}
