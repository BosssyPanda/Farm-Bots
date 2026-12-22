public class Strategy {
    public int correction(int speed, int target) {
        return (target - speed) / 2;
    }

    public int[] govern(int speed, int target, int[] gusts) {
        int[] recorded = new int[________];
        for (int i = 0; i < gusts.length; i++) {
            speed = speed + gusts[i];
            int fix = correction(speed, target);
            speed = speed + fix;
            recorded[i] = ________;
        }
        return ________;
    }
}
