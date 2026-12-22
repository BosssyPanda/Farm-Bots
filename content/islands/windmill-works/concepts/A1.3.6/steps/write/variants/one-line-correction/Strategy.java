public class Strategy {
    public int correction(int speed, int target) {
        return (target - speed) / 2;
    }

    public int[] govern(int speed, int target, int[] gusts) {
        int[] recorded = new int[gusts.length];
        for (int i = 0; i < gusts.length; i++) {
            //<edit>
            speed = speed + gusts[i];
            speed = speed + correction(speed, target);
            //</edit>
            recorded[i] = speed;
        }
        return recorded;
    }
}
