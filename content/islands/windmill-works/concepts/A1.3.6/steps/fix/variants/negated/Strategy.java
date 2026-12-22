public class Strategy {
    public int correction(int speed, int target) {
        return -(speed - target) / 2;
    }

    public int[] govern(int speed, int target, int[] gusts) {
        int[] recorded = new int[gusts.length];
        for (int i = 0; i < gusts.length; i++) {
            speed = speed + gusts[i];
            int fix = correction(speed, target);
            speed = speed + fix;
            recorded[i] = speed;
        }
        return recorded;
    }
}
