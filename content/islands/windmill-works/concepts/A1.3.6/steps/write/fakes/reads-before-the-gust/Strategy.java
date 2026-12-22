public class Strategy {
    public int correction(int speed, int target) {
        return (target - speed) / 2;
    }

    public int[] govern(int speed, int target, int[] gusts) {
        int[] recorded = new int[gusts.length];
        for (int i = 0; i < gusts.length; i++) {
            //<edit>
            int fix = correction(speed, target);
            speed = speed + gusts[i];
            speed = speed + fix;
            //</edit>
            recorded[i] = speed;
        }
        return recorded;
    }
}
