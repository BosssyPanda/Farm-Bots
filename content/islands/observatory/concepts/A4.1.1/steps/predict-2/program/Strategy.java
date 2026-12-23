public class Strategy {
    public int closest(int[] spot, int target) {
        int best = 0;
        for (int i = 1; i < spot.length; i++) {
            if (Math.abs(spot[i] - target) <= Math.abs(spot[best] - target)) {
                best = i;
            }
        }
        return spot[best];
    }
}
