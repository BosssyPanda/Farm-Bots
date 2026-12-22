public class Strategy {
    public int correction(int speed, int target) {
        return (target - speed) / 2;
    }

    public int[] govern(int speed, int target, int[] gusts) {
        int[] recorded = new int[gusts.length];
        for (int i = 0; i < gusts.length; i++) {
            //<edit>
            // Write 3 lines: the gust arrives, the sensor and controller
            // work out the correction, and the actuator (the sails) applies it.
            //</edit>
            recorded[i] = speed;
        }
        return recorded;
    }
}
